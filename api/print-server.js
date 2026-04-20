require('dotenv').config();
const express = require('express');
const cors = require('cors');
const axios = require('axios');
const fs = require('fs');
const path = require('path');
const { exec } = require('child_process');
const os = require('os');
const { createClient } = require('@supabase/supabase-js');

const app = express();
const PORT = process.env.PORT || 3001;
const SECRET = process.env.PRINT_SERVER_SECRET || 'printease123';
const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_KEY = process.env.SUPABASE_ANON_KEY;
const SHOP_ID = process.env.SHOP_ID || 'shop_raj';
const PRINTER_NAME = process.env.PRINTER_NAME || 'Microsoft Print to PDF';

app.use(cors());
app.use(express.json({ limit: '100mb' }));

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);
const processingOrders = new Set();

console.log(`
╔══════════════════════════════════════════╗
║   PrintEase Auto-Print Server v1.0       ║
║   Shop: ${SHOP_ID}
║   Platform: ${os.platform()}
╚══════════════════════════════════════════╝
`);

function startWatching() {
  console.log('👀 Watching for new orders...\n');

  const channelConfig = {
    event: '*',
    schema: 'public',
    table: 'orders',
  };

  // Filter by shop only if specific shop set
  if (SHOP_ID !== 'all') {
    channelConfig.filter = `shop_id=eq.${SHOP_ID}`;
  }

  supabase
    .channel('auto-print')
    .on('postgres_changes', channelConfig, async (payload) => {
      if (payload.eventType === 'INSERT') {
        console.log(`🔔 NEW ORDER: ${payload.new.id}`);
        await processOrder(payload.new);
      } else if (payload.eventType === 'UPDATE' && payload.new.status === 'cancelled') {
        console.log(`🛑 CANCEL REQUEST FOR ORDER: ${payload.new.id}`);
        cancelPrintJob();
      }
    })
    .subscribe((status) => {
      console.log('📡 Realtime:', status);
    });

  // Fallback polling every 3 seconds just in case Realtime drops
  setInterval(checkPending, 3000);
  checkPending();
}

function cancelPrintJob() {
  console.log('🛑 Aborting print jobs in system queue...');
  if (os.platform() === 'win32') {
    exec(`powershell -Command "Get-PrintJob -PrinterName '${PRINTER_NAME}' | Remove-PrintJob"`, (err) => {
      if (err) console.log('⚠️ Could not clear Windows print queue:', err.message);
      else console.log('✅ Windows print queue cleared.');
    });
  } else {
    // Linux / Mac CUPS
    exec(`cancel -a`, (err) => {
      if (err) console.log('⚠️ Could not clear CUPS print queue:', err.message);
      else console.log('✅ CUPS print queue cleared.');
    });
  }
}

async function checkPending() {
  try {
    let query = supabase
      .from('orders')
      .select('*')
      .eq('status', 'queued')
      .order('created_at', { ascending: true });

    // Filter by shop only if specific shop set
    if (SHOP_ID !== 'all') {
      query = query.eq('shop_id', SHOP_ID);
    }

    const { data } = await query;

    if (data && data.length > 0) {
      console.log(`📋 ${data.length} pending order(s) found`);
      for (const order of data) {
        if (!processingOrders.has(order.id)) {
          await processOrder(order);
        }
      }
    }
  } catch (e) {
    console.error('Poll error:', e.message);
  }
}   

async function processOrder(order) {
  if (processingOrders.has(order.id)) return;
  processingOrders.add(order.id);

  console.log(`\n🖨️  ORDER: ${order.id}`);
  console.log(`   👤 ${order.user_name} | 📞 ${order.user_phone}`);
  console.log(`   📄 ${order.file_name}`);
  console.log(`   ⚙️  ${order.paper} | ${order.color} | ${order.sides} | x${order.copies}`);

  const tmpFile = path.join(os.tmpdir(), `pe_${order.id}_${order.file_name}`);

  try {
    // 1. Mark as printing
    await supabase.from('orders')
      .update({ status: 'printing', updated_at: new Date().toISOString() })
      .eq('id', order.id);
    console.log('   ✅ Status → printing');

    // 2. Check file URL
    if (!order.file_url) {
      console.log('   ⚠️ No file URL — marking ready directly');
      await supabase.from('orders')
        .update({ status: 'ready', updated_at: new Date().toISOString() })
        .eq('id', order.id);
      console.log('   ✅ Status → ready\n');
      processingOrders.delete(order.id);
      return;
    }

 // 3. Download file
    console.log(`   📥 Downloading file...`);
    const res = await axios.get(order.file_url, { responseType: 'arraybuffer', timeout: 60000 });
    fs.writeFileSync(tmpFile, res.data);
    console.log('   ✅ File downloaded');

    // 4. Print
    const cmd = getPrintCommand(tmpFile, order);
    console.log(`   🖨️  Command: ${cmd}`);

    await new Promise((resolve, reject) => {
      exec(cmd, (err, stdout, stderr) => {
        // Delay deletion so the print spooler has time to read the file
        setTimeout(() => {
          try { fs.unlinkSync(tmpFile); } catch {}
        }, 60000);
        
        if (err) reject(new Error(stderr || err.message));
        else { console.log('   ✅ Print sent!'); resolve(); }
      });
    });

    // 5. Mark as ready
    await supabase.from('orders')
      .update({ status: 'ready', updated_at: new Date().toISOString() })
      .eq('id', order.id);
    console.log('   ✅ Status → ready\n');

  } catch (err) {
    console.error(`   ❌ Error: ${err.message}`);
    setTimeout(() => {
      try { if (fs.existsSync(tmpFile)) fs.unlinkSync(tmpFile); } catch {}
    }, 60000);
    await supabase.from('orders')
      .update({ status: 'queued', updated_at: new Date().toISOString() })
      .eq('id', order.id);
  } finally {
    processingOrders.delete(order.id);
  }
}

function getPrintCommand(filePath, order) {
  const pages = order.selected_pages && order.selected_pages.length > 0 
    ? order.selected_pages.join(',') 
    : '';

  if (os.platform() === 'win32') {
    const sumatra = 'C:\\Users\\akash\\AppData\\Local\\SumatraPDF\\SumatraPDF.exe';
    
    const settings = [];
    if (pages) settings.push(pages);
    if (order.copies > 1) settings.push(`${order.copies}x`);
    settings.push(order.color === 'Color' ? 'color' : 'monochrome');
    settings.push(order.sides === 'Double-sided' ? 'duplex' : 'simplex');
    if (order.paper) settings.push(`paper=${order.paper}`);

    const settingsStr = settings.length > 0 ? `-print-settings "${settings.join(',')}"` : '';

    return `"${sumatra}" -print-to "${PRINTER_NAME}" ${settingsStr} "${filePath}"`;
  }

  // Linux/macOS CUPS quality setting
  const qualityMap = { 'Draft': 3, 'Standard': 4, 'High': 5 };
  const quality = qualityMap[order.quality] || 4;

  const args = [
    `-n ${order.copies || 1}`,
    `-o sides=${order.sides === 'Double-sided' ? 'two-sided-long-edge' : 'one-sided'}`,
    `-o media=${order.paper || 'A4'}`,
    `-o print-color-mode=${order.color === 'Color' ? 'color' : 'monochrome'}`,
    `-o print-quality=${quality}`
  ];
  if (pages) args.push(`-P ${pages}`);

  return `lp ${args.join(' ')} "${filePath}"`;
}

app.get('/health', (req, res) => {
  res.json({ status: 'ok', shop: SHOP_ID, platform: os.platform() });
});

app.listen(PORT, () => {
  console.log(`🚀 Server running on port ${PORT}`);
  startWatching();
});
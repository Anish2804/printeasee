// src/lib/printer.js
// =====================================================
// Auto Print Service
// Sends jobs directly to printer via IPP protocol / CUPS
// No shopkeeper intervention needed
// =====================================================

const PRINT_SERVER_URL = process.env.REACT_APP_PRINT_SERVER_URL || 'http://localhost:631';
const PRINT_SECRET = process.env.REACT_APP_PRINT_SERVER_SECRET;

// Send print job directly to the shop's printer
export async function sendToPrinter(printJob) {
  const {
    fileUrl,
    fileName,
    shopId,
    printerName,
    orderId,
    settings,
  } = printJob;

  const payload = {
    secret: PRINT_SECRET,
    orderId,
    shopId,
    printerName,
    fileUrl,
    fileName,
    settings: {
      copies: settings.copies || 1,
      colorMode: settings.color === 'Color' ? 'color' : 'monochrome',
      paperSize: settings.paper || 'A4',
      sides: settings.sides === 'Double-sided' ? 'two-sided-long-edge' : 'one-sided',
      quality: settings.quality === 'High' ? 'high' : settings.quality === 'Draft' ? 'draft' : 'normal',
    },
  };

  try {
    // This hits your Node.js print bridge server
    const response = await fetch(`${PRINT_SERVER_URL}/api/print`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${PRINT_SECRET}`,
      },
      body: JSON.stringify(payload),
    });

    if (!response.ok) throw new Error('Print server error: ' + response.status);
    return await response.json();
  } catch (err) {
    console.error('Auto-print failed:', err);
    throw err;
  }
}

// Check printer status
export async function getPrinterStatus(shopId) {
  try {
    const response = await fetch(`${PRINT_SERVER_URL}/api/status/${shopId}`, {
      headers: { Authorization: `Bearer ${PRINT_SECRET}` },
    });
    return await response.json();
  } catch {
    return { online: false, queueLength: 0 };
  }
}

// Calculate price
export function calculatePrice(settings) {
  const { paper, color, sides, copies, pageCount, shopRates } = settings;

  const rates = shopRates || { bw: 1, color: 3, a3Premium: 1 };

  let ratePerPage = color === 'Color' ? rates.color : rates.bw;
  if (paper === 'A3') ratePerPage += rates.a3Premium;
  if (paper === 'Legal') ratePerPage += 0.5;
  if (sides === 'Double-sided') ratePerPage = Math.max(0.5, ratePerPage - 0.5);

  const totalPages = pageCount * copies;
  const subtotal = ratePerPage * totalPages;
  const gst = subtotal * 0.18; // 18% GST
  const total = Math.ceil(subtotal + gst);

  return {
    ratePerPage: parseFloat(ratePerPage.toFixed(2)),
    totalPages,
    subtotal: parseFloat(subtotal.toFixed(2)),
    gst: parseFloat(gst.toFixed(2)),
    total,
  };
}

// Estimate wait time based on queue
export function estimateWaitTime(queueLength, pageCount) {
  // Average ~30 seconds per page, 1 min changeover per order
  const minutesPerOrder = 2;
  const secondsPerPage = 3;
  const totalSeconds = queueLength * minutesPerOrder * 60 + pageCount * secondsPerPage;
  const minutes = Math.ceil(totalSeconds / 60);
  if (minutes < 2) return 'Less than 2 minutes';
  if (minutes < 60) return `~${minutes} minutes`;
  return `~${Math.ceil(minutes / 60)} hour${minutes > 120 ? 's' : ''}`;
}

// Generate unique order ID
export function generateOrderId() {
  const ts = Date.now().toString(36).toUpperCase();
  const rand = Math.random().toString(36).substr(2, 4).toUpperCase();
  return `PE-${ts}-${rand}`;
}

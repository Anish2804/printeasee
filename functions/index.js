// functions/index.js
// =====================================================
// Firebase Cloud Functions
// - sendWhatsApp: Twilio WhatsApp messaging
// - analyzeDocument: Claude AI document analysis
// - sendToPrinter: Auto-print orchestration
// - onOrderCreated: Trigger on new order
// - onOrderUpdated: Trigger on status change
// =====================================================

const functions = require('firebase-functions');
const admin = require('firebase-admin');
const axios = require('axios');
const twilio = require('twilio');
const Anthropic = require('@anthropic-ai/sdk');

admin.initializeApp();
const db = admin.firestore();

// ---- Twilio WhatsApp ----
exports.sendWhatsApp = functions.https.onCall(async (data, context) => {
  const { to, message } = data;
  if (!to || !message) throw new functions.https.HttpsError('invalid-argument', 'to and message required');

  const cfg = functions.config();
  const client = twilio(cfg.twilio.account_sid, cfg.twilio.auth_token);

  try {
    const result = await client.messages.create({
      from: cfg.twilio.whatsapp_from || 'whatsapp:+14155238886',
      to: to.startsWith('whatsapp:') ? to : `whatsapp:${to}`,
      body: message,
    });
    return { success: true, sid: result.sid };
  } catch (err) {
    console.error('WhatsApp error:', err);
    throw new functions.https.HttpsError('internal', err.message);
  }
});

// ---- Claude AI Document Analysis ----
exports.analyzeDocument = functions.https.onCall(async (data, context) => {
  const { fileUrl, fileName, fileType } = data;
  const cfg = functions.config();
  const anthropic = new Anthropic({ apiKey: cfg.anthropic.api_key });

  try {
    const messages = [];

    if (fileType?.startsWith('image/')) {
      // Download and base64 encode image
      const response = await axios.get(fileUrl, { responseType: 'arraybuffer' });
      const base64 = Buffer.from(response.data).toString('base64');
      messages.push({
        role: 'user',
        content: [
          { type: 'image', source: { type: 'base64', media_type: fileType, data: base64 } },
          { type: 'text', text: `Analyze this document for printing. Respond ONLY with valid JSON:
{
  "pageCount": <integer>,
  "contentType": "<text-document|photo|graphic-design|spreadsheet|presentation|mixed>",
  "hasColor": <boolean>,
  "recommendedSettings": {
    "color": "<Color|Black & White>",
    "paper": "<A4|A3|Letter>",
    "sides": "<Single-sided|Double-sided>",
    "quality": "<Draft|Standard|High>",
    "reason": "<one sentence>"
  },
  "summary": "<one sentence>",
  "warnings": ["<string>"]
}` }
        ]
      });
    } else {
      messages.push({
        role: 'user',
        content: `Analyze file "${fileName}" (${fileType}) for optimal printing. Respond ONLY with valid JSON:
{
  "pageCount": <integer>,
  "contentType": "<text-document|photo|graphic-design|spreadsheet|presentation|mixed>",
  "hasColor": <boolean>,
  "recommendedSettings": {
    "color": "<Color|Black & White>",
    "paper": "<A4|A3|Letter>",
    "sides": "<Single-sided|Double-sided>",
    "quality": "<Draft|Standard|High>",
    "reason": "<one sentence>"
  },
  "summary": "<one sentence>",
  "warnings": []
}`
      });
    }

    const msg = await anthropic.messages.create({
      model: 'claude-sonnet-4-20250514',
      max_tokens: 800,
      messages,
    });

    const text = msg.content[0].text.replace(/```json|```/g, '').trim();
    return { success: true, analysis: JSON.parse(text) };
  } catch (err) {
    console.error('AI analysis error:', err);
    return {
      success: false,
      analysis: {
        pageCount: 1, contentType: 'text-document', hasColor: false,
        recommendedSettings: { color: 'Black & White', paper: 'A4', sides: 'Single-sided', quality: 'Standard', reason: 'Default settings.' },
        summary: 'Document uploaded.', warnings: []
      }
    };
  }
});

// ---- Auto-Print Orchestrator ----
exports.sendToPrinter = functions.https.onCall(async (data, context) => {
  const { orderId, shopId, fileUrl, fileName, settings } = data;
  const cfg = functions.config();

  // Get shop's print server URL from Firestore
  const shopDoc = await db.collection('shops').doc(shopId).get();
  const shop = shopDoc.data();
  const printServerUrl = shop?.printServerUrl;

  if (!printServerUrl) {
    throw new functions.https.HttpsError('not-found', 'Shop print server not configured');
  }

  try {
    const response = await axios.post(`${printServerUrl}/api/print`, {
      orderId, fileUrl, fileName, settings,
    }, {
      headers: { Authorization: `Bearer ${cfg.printserver.secret}` },
      timeout: 30000,
    });

    // Update order with print job ID
    await db.collection('orders').doc(orderId).update({
      printJobId: response.data.jobId,
      printSentAt: admin.firestore.FieldValue.serverTimestamp(),
      status: 'printing',
    });

    return { success: true, jobId: response.data.jobId };
  } catch (err) {
    console.error('Print error:', err.message);
    await db.collection('orders').doc(orderId).update({
      printError: err.message,
      status: 'queued', // Keep in queue for manual retry
    });
    throw new functions.https.HttpsError('internal', err.message);
  }
});

// ---- Trigger: New Order Created ----
exports.onOrderCreated = functions.firestore
  .document('orders/{orderId}')
  .onCreate(async (snap, context) => {
    const order = snap.data();
    const orderId = context.params.orderId;
    const cfg = functions.config();

    console.log(`New order: ${orderId} for shop ${order.shopId}`);

    // 1. Increment shop queue count
    await db.collection('shops').doc(order.shopId).update({
      queue: admin.firestore.FieldValue.increment(1),
    });

    // 2. WhatsApp to shopkeeper
    const shopDoc = await db.collection('shops').doc(order.shopId).get();
    const shop = shopDoc.data();

    const shopMsg = `🖨️ *New PrintEase Order #${orderId}*

👤 Customer: ${order.userName}
📞 Phone: ${order.userPhone}
📄 File: ${order.fileName}
📋 ${order.paper} | ${order.color} | ${order.sides}
🔢 Pages: ${order.totalPages} (${order.pageCount} × ${order.copies} copies)
⭐ Quality: ${order.quality}
💰 Amount: ₹${order.pricing?.total}
${order.instructions ? `📝 Note: ${order.instructions}` : ''}

✅ File auto-sent to printer via PrintEase.
👉 Open dashboard to manage order.`;

    try {
      const client = twilio(cfg.twilio.account_sid, cfg.twilio.auth_token);
      await client.messages.create({
        from: cfg.twilio.whatsapp_from || 'whatsapp:+14155238886',
        to: `whatsapp:+91${shop.phone}`,
        body: shopMsg,
      });
    } catch (e) { console.error('WhatsApp shop notify failed:', e.message); }

    // 3. WhatsApp confirmation to user
    const userMsg = `✅ *PrintEase — Order Confirmed!*

Order #${orderId} has been placed at *${shop.name}*.
⏳ Estimated wait: ${order.estimatedWait || '10-15 minutes'}

We'll notify you when your prints are ready! 📲`;

    try {
      const client = twilio(cfg.twilio.account_sid, cfg.twilio.auth_token);
      await client.messages.create({
        from: cfg.twilio.whatsapp_from,
        to: `whatsapp:+91${order.userPhone}`,
        body: userMsg,
      });
    } catch (e) { console.error('WhatsApp user confirm failed:', e.message); }

    // 4. Auto-send to printer
    try {
      await axios.post(`${shop.printServerUrl}/api/print`, {
        orderId, fileUrl: order.fileUrl, fileName: order.fileName,
        settings: {
          copies: order.copies,
          colorMode: order.color === 'Color' ? 'color' : 'monochrome',
          paperSize: order.paper,
          sides: order.sides === 'Double-sided' ? 'two-sided-long-edge' : 'one-sided',
          quality: order.quality?.toLowerCase() || 'normal',
        }
      }, { headers: { Authorization: `Bearer ${cfg.printserver.secret}` }, timeout: 30000 });

      await snap.ref.update({ status: 'printing', autoPrintSentAt: admin.firestore.FieldValue.serverTimestamp() });
    } catch (printErr) {
      console.error('Auto-print failed:', printErr.message);
      // Shopkeeper will see it in dashboard and can manually trigger
    }
  });

// ---- Trigger: Order Status Updated ----
exports.onOrderUpdated = functions.firestore
  .document('orders/{orderId}')
  .onUpdate(async (change, context) => {
    const before = change.before.data();
    const after = change.after.data();
    const orderId = context.params.orderId;
    const cfg = functions.config();

    if (before.status === after.status) return; // No status change

    console.log(`Order ${orderId}: ${before.status} → ${after.status}`);

    // Notify user when order is ready
    if (after.status === 'ready') {
      const shopDoc = await db.collection('shops').doc(after.shopId).get();
      const shop = shopDoc.data();

      const readyMsg = `🎉 *Your prints are READY!*

Order #${orderId} at *${shop.name}* is ready for pickup!

📄 ${after.fileName}
💰 Please pay ₹${after.pricing?.total} at the counter.

📍 ${shop.address}
📞 ${shop.phone}

Thank you for using PrintEase! 🙏`;

      try {
        const client = twilio(cfg.twilio.account_sid, cfg.twilio.auth_token);
        await client.messages.create({
          from: cfg.twilio.whatsapp_from,
          to: `whatsapp:+91${after.userPhone}`,
          body: readyMsg,
        });
      } catch (e) { console.error('Ready notification failed:', e.message); }

      // Decrement queue
      await db.collection('shops').doc(after.shopId).update({
        queue: admin.firestore.FieldValue.increment(-1),
      });
    }

    // Analytics: update shop daily stats
    const today = new Date().toISOString().split('T')[0];
    if (after.status === 'completed') {
      await db.collection('shops').doc(after.shopId)
        .collection('analytics').doc(today)
        .set({
          orders: admin.firestore.FieldValue.increment(1),
          revenue: admin.firestore.FieldValue.increment(after.pricing?.total || 0),
          pages: admin.firestore.FieldValue.increment(after.totalPages || 0),
        }, { merge: true });
    }
  });

// ---- Scheduled: Clean old temp files ----
exports.cleanupOldOrders = functions.pubsub
  .schedule('every 24 hours')
  .onRun(async () => {
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - 30);
    const old = await db.collection('orders')
      .where('status', '==', 'completed')
      .where('createdAt', '<', cutoff)
      .get();
    const batch = db.batch();
    old.docs.forEach(doc => batch.delete(doc.ref));
    await batch.commit();
    console.log(`Cleaned ${old.size} old orders`);
  });

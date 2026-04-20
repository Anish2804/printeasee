// src/lib/whatsapp.js
// =====================================================
// WhatsApp Messaging via Twilio
// Sends automated messages to shopkeepers and users
// =====================================================

// NOTE: In production, these calls must go through your backend
// Never expose Twilio credentials in frontend code
// This module calls your Firebase Cloud Function or backend API

export async function sendWhatsAppToShop(message, shopPhone) {
  // Calls Firebase Cloud Function (keeps credentials safe)
  try {
    const response = await fetch('/api/whatsapp/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        to: `whatsapp:+91${shopPhone.replace(/\D/g, '')}`,
        message,
      }),
    });
    return await response.json();
  } catch (err) {
    console.error('WhatsApp send failed:', err);
    // Fallback: open WhatsApp web
    const encoded = encodeURIComponent(message);
    window.open(`https://wa.me/91${shopPhone.replace(/\D/g, '')}?text=${encoded}`, '_blank');
  }
}

export async function sendWhatsAppToUser(message, userPhone) {
  try {
    const response = await fetch('/api/whatsapp/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        to: `whatsapp:+91${userPhone.replace(/\D/g, '')}`,
        message,
      }),
    });
    return await response.json();
  } catch (err) {
    console.error('WhatsApp user notification failed:', err);
  }
}

// Open WhatsApp directly (fallback for browsers)
export function openWhatsApp(phone, message) {
  const clean = phone.replace(/\D/g, '');
  const encoded = encodeURIComponent(message);
  const url = `https://wa.me/${clean.startsWith('91') ? clean : '91' + clean}?text=${encoded}`;
  window.open(url, '_blank');
}

// Templates
export const templates = {
  newOrder: (order, user) =>
    `🖨️ *PrintEase — New Order #${order.id}*\n\n` +
    `👤 *Customer:* ${user.name}\n` +
    `📞 *Phone:* ${user.phone}\n\n` +
    `📄 *File:* ${order.fileName}\n` +
    `📋 *Paper:* ${order.paper} | ${order.color} | ${order.sides}\n` +
    `🔢 *Pages:* ${order.totalPages} total (${order.pageCount} × ${order.copies} copies)\n` +
    `⭐ *Quality:* ${order.quality}\n` +
    `💰 *Amount:* ₹${order.pricing?.total}\n` +
    (order.instructions ? `📝 *Note:* ${order.instructions}\n` : '') +
    `\n✅ File sent to printer automatically.\n` +
    `👉 Check PrintEase dashboard to manage this order.`,

  orderReady: (order, shopName) =>
    `✅ *Your print is READY!*\n\n` +
    `Order #${order.id} at *${shopName}* is ready for pickup.\n\n` +
    `📄 ${order.fileName}\n` +
    `💰 Please pay ₹${order.pricing?.total} at the counter.\n\n` +
    `Thank you for using PrintEase! 🙏`,

  orderQueued: (order, waitTime) =>
    `⏳ *Order Queued — PrintEase*\n\n` +
    `Your order #${order.id} is in the queue.\n` +
    `Estimated wait: *${waitTime}*\n\n` +
    `We'll notify you when it's ready!`,
};

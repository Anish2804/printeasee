// src/lib/ai.js
// Anthropic API direct browser se call nahi hoti (CORS)
// Isliye smart fallback use kar rahe hain

export async function analyzeDocumentAI(file, base64Data) {
  // Smart analysis based on file type and name
  const fileName = file.name.toLowerCase();
  const fileType = file.type;
  const fileSizeMB = file.size / (1024 * 1024);

  let pageCount = 1;
  let contentType = 'text-document';
  let hasColor = false;
  let colorMode = 'Black & White';
  let paper = 'A4';
  let sides = 'Single-sided';
  let quality = 'Standard';
  let reason = '';

  // Estimate pages from file size
  if (fileType === 'application/pdf') {
    pageCount = Math.max(1, Math.round(fileSizeMB * 8));
    contentType = 'text-document';
  } else if (fileType.startsWith('image/')) {
    pageCount = 1;
    contentType = 'photo';
    hasColor = true;
  } else if (fileType.includes('word')) {
    pageCount = Math.max(1, Math.round(fileSizeMB * 15));
    contentType = 'text-document';
  }

  // Smart settings based on file name keywords
  if (fileName.includes('photo') || fileName.includes('image') ||
      fileName.includes('pic') || fileName.includes('img') ||
      fileType.startsWith('image/')) {
    hasColor = true;
    colorMode = 'Color';
    quality = 'High';
    reason = 'Photo detected — Color and High quality recommended';
  } else if (fileName.includes('certificate') || fileName.includes('cert') ||
             fileName.includes('marksheet') || fileName.includes('result')) {
    colorMode = 'Color';
    quality = 'High';
    reason = 'Certificate detected — Color recommended for official documents';
  } else if (fileName.includes('resume') || fileName.includes('cv')) {
    colorMode = 'Black & White';
    sides = 'Single-sided';
    quality = 'High';
    reason = 'Resume detected — High quality B&W recommended';
  } else if (fileName.includes('presentation') || fileName.includes('ppt') ||
             fileName.includes('slides')) {
    colorMode = 'Color';
    paper = 'A4';
    reason = 'Presentation detected — Color recommended';
    hasColor = true;
  } else if (pageCount > 10) {
    sides = 'Double-sided';
    reason = `${pageCount} pages detected — Double-sided saves paper`;
  } else {
    reason = 'Standard document — B&W recommended to save cost';
  }

  // A3 for large files
  if (fileName.includes('poster') || fileName.includes('banner') ||
      fileName.includes('a3')) {
    paper = 'A3';
    reason = 'Large format document — A3 recommended';
  }

  return {
    pageCount,
    contentType,
    hasColor,
    summary: `${contentType} — ${pageCount} page${pageCount !== 1 ? 's' : ''} detected`,
    estimatedReadTime: `${Math.ceil(pageCount * 0.5)} min read`,
    recommendedSettings: {
      color: colorMode,
      paper,
      sides,
      quality,
      reason,
    },
    warnings: pageCount > 20
      ? [`Large document (${pageCount} pages) — consider double-sided printing`]
      : [],
  };
}

export async function generateWhatsAppMessage(orderDetails, shopDetails, userDetails) {
  const pages = orderDetails.selectedPages?.length > 0
    ? `Pages: ${orderDetails.selectedPages.join(', ')}`
    : `${orderDetails.page_count || orderDetails.pageCount} pages`;

  return `🖨️ *New Print Order — PrintEase*
Order #${orderDetails.orderId || orderDetails.id}

👤 Customer: ${userDetails.name}
📞 Phone: ${userDetails.phone}

📄 File: ${orderDetails.file_name || orderDetails.fileName}
📋 ${orderDetails.paper} | ${orderDetails.color} | ${orderDetails.sides}
🔢 ${pages} × ${orderDetails.copies} copies = ${orderDetails.total_pages || orderDetails.totalPages} total
⭐ Quality: ${orderDetails.quality}
💰 Amount: ₹${orderDetails.totalAmount || orderDetails.total}
${orderDetails.instructions ? `📝 Note: ${orderDetails.instructions}` : ''}

✅ File sent to printer automatically via PrintEase.`;
}

export function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result.split(',')[1]);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}
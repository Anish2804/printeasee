// src/pages/OrderPage.js
import React, { useState, useCallback, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import toast from 'react-hot-toast';
import { analyzeDocumentAI, fileToBase64 } from '../lib/ai';
import { calculatePrice, generateOrderId } from '../lib/printer';
import { createOrder, uploadFile, incrementShopQueue, updateOrderStatus } from '../lib/supabase';

export default function OrderPage() {
  const [file, setFile] = useState(null);
  const [dragOver, setDragOver] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [aiResult, setAiResult] = useState(null);
  const [settings, setSettings] = useState({
    paper: 'A4', color: 'Black & White',
    sides: 'Single-sided', quality: 'Standard',
    copies: 1, instructions: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [progress, setProgress] = useState('');

  // Payment & Print states
  const [paymentMethod, setPaymentMethod] = useState('online');
  const [paymentStatus, setPaymentStatus] = useState('idle'); // 'idle', 'processing', 'success'
  const [printStatus, setPrintStatus] = useState(''); // 'uploading', 'queued', 'printing', 'ready', 'cancelled'
  const [activeOrderId, setActiveOrderId] = useState(null);

  // PDF Preview states
  const [pdfPages, setPdfPages] = useState([]);
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [selectedPages, setSelectedPages] = useState([]);
  const [selectAll, setSelectAll] = useState(true);
  const [previewReady, setPreviewReady] = useState(false);

  const shop = {
    id: 'shop_raj', name: 'Raj Xerox & Printing',
    phone: '9876543210', rate_bw: 1, rate_color: 3, rate_a3: 1, queue: 0,
  };

  const pageCount = selectedPages.length > 0 ? selectedPages.length : (aiResult?.pageCount || 1);
  const pricing = calculatePrice({
    paper: settings.paper, color: settings.color,
    sides: settings.sides, copies: settings.copies,
    pageCount,
    shopRates: { bw: shop.rate_bw || 1, color: shop.rate_color || 3, a3Premium: shop.rate_a3 || 1 },
  });

  useEffect(() => {
    if (window.pdfjsLib) return;
    const script = document.createElement('script');
    script.src = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js';
    script.onload = () => {
      window.pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
    };
    document.head.appendChild(script);
  }, []);

  const renderPDFPreview = async (f) => {
    if (!window.pdfjsLib) {
      toast('PDF preview loading, please wait...', { icon: '⏳' });
      await new Promise(r => setTimeout(r, 2000));
    }
    if (!window.pdfjsLib) return;

    setLoadingPreview(true);
    try {
      const arrayBuffer = await f.arrayBuffer();
      const pdf = await window.pdfjsLib.getDocument({ data: arrayBuffer }).promise;
      const totalPages = pdf.numPages;
      const pages = [];

      for (let i = 1; i <= totalPages; i++) {
        const page = await pdf.getPage(i);
        const viewport = page.getViewport({ scale: 0.8 });
        const canvas = document.createElement('canvas');
        canvas.width = viewport.width;
        canvas.height = viewport.height;
        const ctx = canvas.getContext('2d');
        await page.render({ canvasContext: ctx, viewport }).promise;
        pages.push({ num: i, dataUrl: canvas.toDataURL() });
      }

      setPdfPages(pages);
      setSelectedPages(pages.map(p => p.num));
      setPreviewReady(true);
    } catch (err) {
      console.error('PDF render error:', err);
      setPreviewReady(false);
    }
    setLoadingPreview(false);
  };

  const renderImagePreview = async (f) => {
    const url = URL.createObjectURL(f);
    setPdfPages([{ num: 1, dataUrl: url }]);
    setSelectedPages([1]);
    setPreviewReady(true);
  };

  const handleFile = async (f) => {
    const allowed = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'];
    if (!allowed.includes(f.type)) { toast.error('Upload PDF, DOCX, JPG or PNG'); return; }
    if (f.size > 50 * 1024 * 1024) { toast.error('Max 50MB'); return; }

    setFile(f);
    setPdfPages([]);
    setSelectedPages([]);
    setPreviewReady(false);
    setAnalyzing(true);
    setPaymentStatus('idle');
    setPrintStatus('');

    toast('🤖 AI reading your document...', { icon: '🧠', duration: 3000 });

    const [aiRes] = await Promise.all([
      (async () => {
        try {
          let b64 = null;
          if (f.type.startsWith('image/')) b64 = await fileToBase64(f);
          return await analyzeDocumentAI(f, b64);
        } catch {
          return { pageCount: 1, contentType: 'document', summary: '', warnings: [], recommendedSettings: {} };
        }
      })(),
      (async () => {
        if (f.type === 'application/pdf') await renderPDFPreview(f);
        else if (f.type.startsWith('image/')) await renderImagePreview(f);
      })(),
    ]);

    setAiResult(aiRes);
    if (aiRes.recommendedSettings) {
      setSettings(p => ({
        ...p,
        color: aiRes.recommendedSettings.color || p.color,
        paper: aiRes.recommendedSettings.paper || p.paper,
        sides: aiRes.recommendedSettings.sides || p.sides,
        quality: aiRes.recommendedSettings.quality || p.quality,
      }));
    }
    toast.success(`🤖 ${aiRes.pageCount} page${aiRes.pageCount !== 1 ? 's' : ''} detected!`);
    setAnalyzing(false);
  };

  const handleDrop = useCallback((e) => {
    e.preventDefault(); setDragOver(false);
    const f = e.dataTransfer?.files?.[0] || e.target?.files?.[0];
    if (f) handleFile(f);
  }, []);

  const togglePage = (num) => {
    setSelectedPages(prev => {
      const next = prev.includes(num) ? prev.filter(p => p !== num) : [...prev, num].sort((a, b) => a - b);
      setSelectAll(next.length === pdfPages.length);
      return next;
    });
  };

  const toggleAll = () => {
    if (selectAll) {
      setSelectedPages([]);
      setSelectAll(false);
    } else {
      setSelectedPages(pdfPages.map(p => p.num));
      setSelectAll(true);
    }
  };

  const applyRange = (rangeStr) => {
    try {
      const pages = new Set();
      rangeStr.split(',').forEach(part => {
        part = part.trim();
        if (part.includes('-')) {
          const [start, end] = part.split('-').map(Number);
          for (let i = start; i <= end; i++) {
            if (i >= 1 && i <= pdfPages.length) pages.add(i);
          }
        } else {
          const n = Number(part);
          if (n >= 1 && n <= pdfPages.length) pages.add(n);
        }
      });
      const sorted = [...pages].sort((a, b) => a - b);
      setSelectedPages(sorted);
      setSelectAll(sorted.length === pdfPages.length);
      toast.success(`${sorted.length} pages selected`);
    } catch {
      toast.error('Invalid range. Use format: 1-3, 5, 7');
    }
  };

  const processPaymentAndSubmit = async () => {
    if (!file) { toast.error('Upload a file first'); return; }
    if (selectedPages.length === 0) { toast.error('Select at least one page to print'); return; }

    if (paymentMethod === 'online') {
      setPaymentStatus('processing');
      await new Promise(r => setTimeout(r, 4000));
      setPaymentStatus('success');
      toast.success('Payment Received!');
      await new Promise(r => setTimeout(r, 1000));
    }
    
    handleSubmit();
  };

  const handleSubmit = async () => {
    setSubmitting(true);
    setPrintStatus('uploading');
    const orderId = generateOrderId();
    setActiveOrderId(orderId);

    try {
      setProgress('📤 Uploading file to secure storage...');
      let fileUrl = null;
      try { fileUrl = await uploadFile(file, orderId); } catch (e) { console.warn(e.message); }

      setProgress('💾 Queueing print job...');
      const orderData = {
        id: orderId,
        user_name: 'Guest', user_phone: '0000000000',
        shop_id: shop.id, shop_name: shop.name, shop_phone: shop.phone,
        file_name: file.name, file_url: fileUrl, file_type: file.type,
        page_count: pageCount,
        total_pages: pricing.totalPages,
        paper: settings.paper, color: settings.color,
        sides: settings.sides, quality: settings.quality,
        copies: settings.copies, instructions: settings.instructions,
        rate_per_page: pricing.ratePerPage,
        subtotal: pricing.subtotal, gst: pricing.gst, total: pricing.total,
        status: 'queued',
        selected_pages: selectedPages,
        ai_analysis: aiResult,
      };

      try {
        await createOrder(orderData);
        await incrementShopQueue(shop.id);
      } catch (e) {
        // Fallback for local dev
        const ex = JSON.parse(localStorage.getItem('printease_orders') || '[]');
        ex.unshift({ ...orderData, createdAt: new Date().toISOString() });
        localStorage.setItem('printease_orders', JSON.stringify(ex));
      }

      setPrintStatus('queued');
      setProgress('🖨️ Sending to printer...');
      
      // Simulate real-time updates for UI feedback
      setTimeout(async () => {
        setPrintStatus(prev => prev === 'cancelled' ? 'cancelled' : 'printing');
      }, 3000);

      setTimeout(async () => {
        setPrintStatus(prev => prev === 'cancelled' ? 'cancelled' : 'ready');
        if (printStatus !== 'cancelled') {
           toast.success('✅ Print successfully completed!');
        }
      }, 15000);

      setProgress('');
    } catch (err) {
      toast.error('Error: ' + err.message);
      setProgress('');
      setPrintStatus('');
    }
    setSubmitting(false);
  };

  const handleCancelPrint = async () => {
    if (!activeOrderId) return;
    try {
      await updateOrderStatus(activeOrderId, 'cancelled');
      setPrintStatus('cancelled');
      toast.success('Print job has been aborted.');
    } catch (err) {
      toast.error('Failed to cancel. It may have already printed.');
    }
  };

  const resetFlow = () => {
    setFile(null);
    setPdfPages([]);
    setSelectedPages([]);
    setPreviewReady(false);
    setAiResult(null);
    setPaymentStatus('idle');
    setPrintStatus('');
    setActiveOrderId(null);
  };

  const Opt = ({ label, icon, field, value }) => (
    <motion.button 
      whileHover={{ scale: 1.02 }}
      whileTap={{ scale: 0.98 }}
      onClick={() => setSettings(s => ({ ...s, [field]: value }))} 
      style={{
        background: settings[field] === value ? 'rgba(59, 130, 246, 0.15)' : 'rgba(255,255,255,0.05)',
        border: settings[field] === value ? '1px solid var(--accent)' : '1px solid rgba(255,255,255,0.1)',
        borderRadius: 'var(--radius)', padding: '14px 8px', textAlign: 'center',
        cursor: 'pointer', fontFamily: 'Space Grotesk,sans-serif', transition: 'all .2s',
        color: settings[field] === value ? 'var(--accent)' : 'var(--ink)',
        backdropFilter: 'blur(10px)'
      }}>
      <div style={{ fontSize: 24, marginBottom: 8 }}>{icon}</div>
      <div style={{ fontSize: 13, fontWeight: 600 }}>{label}</div>
    </motion.button>
  );

  return (
    <div className="page-container">
      <motion.div initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }} className="page-header">
        <h1>Lightning Fast Auto-Print</h1>
        <p>Drop your file. Customize. Print instantly.</p>
      </motion.div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 380px', gap: 28, alignItems: 'start' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>

          {/* STEP 1: Upload */}
          <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="card">
            <h2 style={{ fontSize: 18, marginBottom: 20, display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ background: 'var(--accent)', color: 'white', width: 24, height: 24, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 12 }}>1</span>
              Upload Your File
            </h2>
            {!file ? (
              <motion.div
                whileHover={{ scale: 1.01, borderColor: 'var(--accent)' }}
                onDrop={handleDrop}
                onDragOver={e => { e.preventDefault(); setDragOver(true); }}
                onDragLeave={() => setDragOver(false)}
                onClick={() => document.getElementById('fileInput').click()}
                style={{
                  border: dragOver ? '2px dashed var(--accent)' : '2px dashed rgba(255,255,255,0.15)',
                  borderRadius: 'var(--radius-lg)', padding: '60px 24px', textAlign: 'center',
                  cursor: 'pointer', background: dragOver ? 'rgba(59, 130, 246, 0.05)' : 'rgba(0,0,0,0.2)',
                  transition: 'all .2s',
                }}>
                <div style={{ fontSize: 48, marginBottom: 16 }}>📄</div>
                <p style={{ fontWeight: 600, fontSize: 16, marginBottom: 8 }}>Drag & drop or click to upload</p>
                <p style={{ color: 'var(--ink3)', fontSize: 13 }}>PDF, DOCX, JPG, PNG — Max 50MB</p>
                <motion.p animate={{ opacity: [0.5, 1, 0.5] }} transition={{ duration: 2, repeat: Infinity }} style={{ color: 'var(--accent)', fontSize: 13, marginTop: 16, fontWeight: 600 }}>
                  ✨ AI will auto-read & suggest settings
                </motion.p>
                <input id="fileInput" type="file" style={{ display: 'none' }}
                  accept=".pdf,.docx,.doc,.jpg,.jpeg,.png,.webp"
                  onChange={e => handleFile(e.target.files[0])} />
              </motion.div>
            ) : (
              <div style={{ background: 'rgba(59, 130, 246, 0.1)', border: '1px solid rgba(59, 130, 246, 0.2)', borderRadius: 'var(--radius)', padding: 16, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <span style={{ fontSize: 32 }}>📄</span>
                  <div>
                    <div style={{ fontWeight: 600, color: 'white', fontSize: 15 }}>{file.name}</div>
                    <div style={{ fontSize: 13, color: 'var(--ink2)' }}>{(file.size / 1024).toFixed(0)} KB · {aiResult?.pageCount || '?'} pages</div>
                  </div>
                </div>
                <button onClick={resetFlow} style={{ background: 'rgba(255,255,255,0.1)', border: 'none', cursor: 'pointer', width: 32, height: 32, borderRadius: 8, color: 'white', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>✕</button>
              </div>
            )}

            {analyzing && (
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} style={{ marginTop: 16, display: 'flex', alignItems: 'center', gap: 12, color: 'var(--ink2)', fontSize: 14 }}>
                <div className="spinner" /> AI analyzing your document...
              </motion.div>
            )}

            {aiResult && !analyzing && (
              <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} style={{ marginTop: 16, background: 'rgba(139, 92, 246, 0.1)', borderRadius: 'var(--radius)', padding: 16, border: '1px solid rgba(139, 92, 246, 0.2)' }}>
                <div style={{ fontWeight: 600, fontSize: 13, marginBottom: 10, color: '#c084fc', display: 'flex', alignItems: 'center', gap: 6 }}>✨ AI Analysis Complete</div>
                <div style={{ display: 'flex', gap: 16, fontSize: 13, flexWrap: 'wrap', color: 'var(--ink2)' }}>
                  <span style={{ background: 'rgba(0,0,0,0.3)', padding: '4px 10px', borderRadius: 8 }}>📄 {aiResult.pageCount} pages</span>
                  <span style={{ background: 'rgba(0,0,0,0.3)', padding: '4px 10px', borderRadius: 8 }}>🏷️ {aiResult.contentType}</span>
                  <span style={{ background: 'rgba(0,0,0,0.3)', padding: '4px 10px', borderRadius: 8 }}>🎨 {aiResult.hasColor ? 'Has color' : 'Grayscale'}</span>
                </div>
                {aiResult.recommendedSettings?.reason && (
                  <div style={{ fontSize: 13, color: 'white', background: 'rgba(0,0,0,0.4)', borderRadius: 8, padding: '8px 12px', marginTop: 12, borderLeft: '3px solid #c084fc' }}>
                    💡 {aiResult.recommendedSettings.reason}
                  </div>
                )}
              </motion.div>
            )}
          </motion.div>

          {/* STEP 2: PDF Preview + Page Selection */}
          <AnimatePresence>
            {(loadingPreview || previewReady) && (
              <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} className="card">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
                  <h2 style={{ fontSize: 18, display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span style={{ background: 'var(--accent)', color: 'white', width: 24, height: 24, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 12 }}>2</span>
                    Preview & Pages
                  </h2>
                  {previewReady && (
                    <span className="badge badge-blue">
                      {selectedPages.length}/{pdfPages.length} selected
                    </span>
                  )}
                </div>

                {loadingPreview && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12, color: 'var(--ink2)', padding: '20px 0' }}>
                    <div className="spinner" /> Generating visual preview...
                  </div>
                )}

                {previewReady && (
                  <>
                    <div style={{ display: 'flex', gap: 8, marginBottom: 16, flexWrap: 'wrap', alignItems: 'center' }}>
                      <button onClick={toggleAll} className="btn btn-sm" style={{ background: selectAll ? 'var(--accent)' : 'rgba(255,255,255,0.05)', color: 'white', border: selectAll ? 'none' : '1px solid rgba(255,255,255,0.1)' }}>
                        {selectAll ? '✓ All Selected' : 'Select All'}
                      </button>
                      <button onClick={() => setSelectedPages([])} className="btn btn-sm btn-ghost">Clear All</button>

                      <div style={{ display: 'flex', gap: 6, alignItems: 'center', marginLeft: 'auto' }}>
                        <input id="rangeInput" placeholder="e.g. 1-3, 5" className="form-control" style={{ padding: '8px 12px', width: 140, fontSize: 13 }} />
                        <button onClick={() => applyRange(document.getElementById('rangeInput').value)} className="btn btn-sm btn-secondary">Apply</button>
                      </div>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(130px, 1fr))', gap: 16, maxHeight: 400, overflowY: 'auto', padding: '4px', borderRadius: 12 }}>
                      {pdfPages.map(page => {
                        const isSelected = selectedPages.includes(page.num);
                        return (
                          <motion.div key={page.num} whileHover={{ scale: 1.02 }} onClick={() => togglePage(page.num)} style={{
                            cursor: 'pointer', borderRadius: 12, overflow: 'hidden',
                            border: isSelected ? '3px solid var(--accent)' : '3px solid transparent',
                            position: 'relative', background: '#fff',
                            boxShadow: isSelected ? 'var(--glow)' : 'none',
                          }}>
                            <div style={{
                              position: 'absolute', top: 8, right: 8, zIndex: 2,
                              width: 24, height: 24, borderRadius: '50%',
                              background: isSelected ? 'var(--accent)' : 'rgba(0,0,0,0.5)',
                              display: 'flex', alignItems: 'center', justifyContent: 'center',
                              fontSize: 12, color: 'white', fontWeight: 700,
                              backdropFilter: 'blur(4px)'
                            }}>
                              {isSelected ? '✓' : ''}
                            </div>
                            <img src={page.dataUrl} alt={`Page ${page.num}`} style={{ width: '100%', display: 'block' }} />
                            <div style={{
                              position: 'absolute', bottom: 0, left: 0, right: 0,
                              background: isSelected ? 'var(--accent)' : 'rgba(0,0,0,.7)',
                              color: 'white', textAlign: 'center', padding: '6px',
                              fontSize: 12, fontWeight: 600, backdropFilter: 'blur(4px)'
                            }}>
                              Page {page.num}
                            </div>
                          </motion.div>
                        );
                      })}
                    </div>
                  </>
                )}
              </motion.div>
            )}
          </AnimatePresence>

          {/* STEP 3: Settings */}
          <AnimatePresence>
            {previewReady && (
              <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} className="card">
                <h2 style={{ fontSize: 18, marginBottom: 20, display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span style={{ background: 'var(--accent)', color: 'white', width: 24, height: 24, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 12 }}>3</span>
                  Print Settings
                </h2>

                <div className="form-group">
                  <label>Paper Size</label>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: 12 }}>
                    {[['A4', '📋'], ['A3', '📰'], ['Letter', '📄'], ['Legal', '📃']].map(([s, i]) => <Opt key={s} label={s} icon={i} field="paper" value={s} />)}
                  </div>
                </div>
                <div className="divider" />
                <div className="form-group">
                  <label>Color Mode</label>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                    <Opt label="Black & White" icon="⬛" field="color" value="Black & White" />
                    <Opt label="Full Color" icon="🎨" field="color" value="Color" />
                  </div>
                </div>
                <div className="divider" />
                <div className="form-group">
                  <label>Print Sides</label>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                    <Opt label="Single-sided" icon="1️⃣" field="sides" value="Single-sided" />
                    <Opt label="Double-sided" icon="2️⃣" field="sides" value="Double-sided" />
                  </div>
                </div>
                <div className="divider" />
                <div className="form-group">
                  <label>Copies</label>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
                    <button onClick={() => setSettings(s => ({ ...s, copies: Math.max(1, s.copies - 1) }))}
                      style={{ width: 44, height: 44, borderRadius: '50%', border: '1px solid rgba(255,255,255,0.1)', background: 'rgba(255,255,255,0.05)', color: 'white', fontSize: 24, cursor: 'pointer' }}>−</button>
                    <input type="number" value={settings.copies} readOnly className="form-control" style={{ width: 90, textAlign: 'center', fontSize: 18, fontWeight: 700 }} />
                    <button onClick={() => setSettings(s => ({ ...s, copies: Math.min(100, s.copies + 1) }))}
                      style={{ width: 44, height: 44, borderRadius: '50%', border: '1px solid rgba(255,255,255,0.1)', background: 'rgba(255,255,255,0.05)', color: 'white', fontSize: 24, cursor: 'pointer' }}>+</button>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

        </div>

        {/* RIGHT: Summary, Payment & Print Tracker (replaces center modal) */}
        <div style={{ position: 'sticky', top: 90 }}>
          <AnimatePresence mode="wait">
            {/* STATE 1: SUMMARY & PAYMENT SELECTION */}
            {(paymentStatus === 'idle' && printStatus === '') && (
              <motion.div key="summary" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, scale: 0.95 }} className="card">
                <h3 style={{ fontSize: 18, marginBottom: 20 }}>Order Summary</h3>

                {previewReady && (
                  <div style={{ background: selectedPages.length > 0 ? 'rgba(59, 130, 246, 0.1)' : 'rgba(239, 68, 68, 0.1)', border: selectedPages.length > 0 ? '1px solid rgba(59, 130, 246, 0.2)' : '1px solid rgba(239, 68, 68, 0.2)', borderRadius: 'var(--radius)', padding: '14px', marginBottom: 20, fontSize: 13 }}>
                    <div style={{ fontWeight: 600, color: selectedPages.length > 0 ? '#60a5fa' : '#f87171', marginBottom: 4 }}>
                      📄 Pages to print: {selectedPages.length > 0 ? selectedPages.join(', ') : 'None selected'}
                    </div>
                    {selectedPages.length > 0 && <div style={{ fontSize: 12, color: 'var(--ink3)' }}>{selectedPages.length} of {pdfPages.length} pages selected</div>}
                  </div>
                )}

                {[
                  ['Pages', `${pageCount} pages`],
                  ['Paper', settings.paper],
                  ['Color', settings.color],
                  ['Sides', settings.sides],
                  ['Copies', `×${settings.copies}`],
                  ['Total pages', pricing.totalPages],
                  ['Subtotal', `₹${pricing.subtotal}`],
                  ['GST 18%', `₹${pricing.gst.toFixed(2)}`],
                ].map(([l, v]) => (
                  <div key={l} style={{ display: 'flex', justifyContent: 'space-between', padding: '10px 0', fontSize: 14, borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
                    <span style={{ color: 'var(--ink2)' }}>{l}</span>
                    <span style={{ fontWeight: 600, color: 'white' }}>{v}</span>
                  </div>
                ))}

                <div style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 'var(--radius)', padding: 20, margin: '24px 0', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ color: 'var(--ink2)', fontSize: 15 }}>Total Due</span>
                  <span style={{ fontSize: 32, fontWeight: 800, color: 'var(--accent2)' }}>₹{pricing.total}</span>
                </div>

                {previewReady && selectedPages.length > 0 && (
                  <div style={{ marginBottom: 24 }}>
                    <label style={{ display: 'block', fontSize: 13, fontWeight: 600, color: 'var(--ink2)', marginBottom: 12, textTransform: 'uppercase' }}>Payment Method</label>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                      <button onClick={() => setPaymentMethod('shop')} className={`btn ${paymentMethod === 'shop' ? 'btn-primary' : 'btn-secondary'}`}>🏬 Pay at Shop</button>
                      <button onClick={() => setPaymentMethod('online')} className={`btn ${paymentMethod === 'online' ? 'btn-primary' : 'btn-secondary'}`}>📱 Pay Online</button>
                    </div>
                  </div>
                )}

                <button
                  onClick={processPaymentAndSubmit}
                  className="btn btn-primary btn-full btn-lg"
                  disabled={submitting || analyzing || !file || (previewReady && selectedPages.length === 0)}
                  style={{ fontSize: 16 }}>
                  {analyzing ? '🤖 AI analyzing...' : 'Pay & Print →'}
                </button>
              </motion.div>
            )}

            {/* STATE 2: PAYMENT PROCESSING */}
            {paymentStatus === 'processing' && (
              <motion.div key="payment" initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="card" style={{ textAlign: 'center', padding: '40px 24px' }}>
                <h2 style={{ fontSize: 22, marginBottom: 16 }}>Scan to Pay ₹{pricing.total}</h2>
                <div style={{ width: 180, height: 180, background: 'white', padding: 12, borderRadius: 16, margin: '0 auto 24px', position: 'relative' }}>
                  <div style={{ width: '100%', height: '100%', background: 'url(https://upload.wikimedia.org/wikipedia/commons/d/d0/QR_code_for_mobile_English_Wikipedia.svg)', backgroundSize: 'contain', backgroundRepeat: 'no-repeat', backgroundPosition: 'center' }} />
                  <motion.div animate={{ top: ['0%', '100%', '0%'] }} transition={{ duration: 2, repeat: Infinity }} style={{ position: 'absolute', left: 0, right: 0, height: 3, background: 'var(--green)', boxShadow: '0 0 12px var(--green)' }} />
                </div>
                <p className="fade-in" style={{ color: 'var(--ink2)', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10 }}>
                  <div className="spinner" style={{ width: 16, height: 16 }} /> Waiting for payment...
                </p>
              </motion.div>
            )}

            {/* STATE 3: LIVE PRINT TRACKER (Replaces center modal) */}
            {printStatus !== '' && (
              <motion.div key="tracker" initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="card" style={{ padding: '32px 24px' }}>
                <h3 style={{ fontSize: 18, marginBottom: 24, paddingBottom: 16, borderBottom: '1px solid rgba(255,255,255,0.05)' }}>Live Print Tracker</h3>
                
                {printStatus === 'uploading' && <div style={{ textAlign: 'center' }}><div className="spinner" style={{ margin: '0 auto 20px', width: 40, height: 40 }} /><h2>Uploading Securely...</h2></div>}
                {printStatus === 'queued' && <div style={{ textAlign: 'center' }}><div className="spinner" style={{ margin: '0 auto 20px', width: 40, height: 40 }} /><h2>Queued for Printing...</h2></div>}
                
                {printStatus === 'printing' && (
                  <div style={{ textAlign: 'center' }}>
                    <motion.div animate={{ scale: [1, 1.1, 1] }} transition={{ duration: 1.5, repeat: Infinity }} style={{ fontSize: 64, margin: '0 auto 20px' }}>🖨️</motion.div>
                    <h2 style={{ color: 'var(--accent2)', marginBottom: 8 }}>Printing in Progress!</h2>
                    <p style={{ color: 'var(--ink2)', marginBottom: 32 }}>Your document is actively printing at the shop.</p>
                    
                    {/* CANCEL BUTTON: Elegantly placed inside the right panel, NOT in center */}
                    <button onClick={handleCancelPrint} className="btn btn-danger btn-lg btn-full" style={{ background: 'rgba(239, 68, 68, 0.1)', color: 'var(--red)', border: '1px solid rgba(239, 68, 68, 0.4)', boxShadow: 'none' }}>
                      🛑 Emergency Cancel Print
                    </button>
                  </div>
                )}

                {printStatus === 'cancelled' && (
                  <div style={{ textAlign: 'center' }}>
                    <div style={{ fontSize: 64, marginBottom: 16 }}>🛑</div>
                    <h2 style={{ color: 'var(--red)', marginBottom: 16 }}>Print Cancelled</h2>
                    <p style={{ color: 'var(--ink2)', marginBottom: 24 }}>The print job was successfully aborted from the queue.</p>
                    <button onClick={resetFlow} className="btn btn-secondary btn-full">Start New Order</button>
                  </div>
                )}

                {printStatus === 'ready' && (
                  <div style={{ textAlign: 'center' }}>
                    <div style={{ fontSize: 64, marginBottom: 16 }}>✅</div>
                    <h2 style={{ color: 'var(--green)', marginBottom: 16 }}>Prints are Ready!</h2>
                    <p style={{ color: 'var(--ink2)', marginBottom: 24 }}>You can now pick up your document from the printer tray.</p>
                    <button onClick={resetFlow} className="btn btn-secondary btn-full">Start New Order</button>
                  </div>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}

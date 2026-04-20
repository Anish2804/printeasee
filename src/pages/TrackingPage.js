// src/pages/TrackingPage.js
import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../App';
import { supabase } from '../lib/supabase';
import { openWhatsApp } from '../lib/whatsapp';

const STATUS_STEPS = ['queued', 'printing', 'ready'];
const STATUS_LABELS = {
  queued: '⏳ Queued', printing: '🖨️ Printing',
  ready: '✅ Ready', completed: '🏁 Done'
};

export default function TrackingPage() {
  const { user, requireLogin } = useApp();
  const navigate = useNavigate();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) { requireLogin(() => {}); setLoading(false); return; }
    loadOrders();

    // Realtime subscription
    const channel = supabase.channel('tracking-orders')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'orders' }, () => {
        loadOrders();
      }).subscribe();

    return () => supabase.removeChannel(channel);
  }, [user]);

  const loadOrders = async () => {
    if (!user) return;
    setLoading(true);
    try {
      // Fetch by name OR phone — so any match works
      const { data, error } = await supabase
        .from('orders')
        .select('*')
        .or(`user_phone.eq.${user.phone},user_name.eq.${user.name}`)
        .order('created_at', { ascending: false });

      if (error) throw error;

      // Also merge localStorage orders
      const local = JSON.parse(localStorage.getItem('printease_orders') || '[]');
      const dbIds = new Set((data || []).map(o => o.id));
      const localOnly = local.filter(o =>
        !dbIds.has(o.id) &&
        (o.user_phone === user.phone || o.user_name === user.name ||
         o.userName === user.name || o.userPhone === user.phone)
      );

      setOrders([...(data || []), ...localOnly]);
    } catch (e) {
      console.error('Load orders error:', e);
      // Fallback to localStorage only
      const local = JSON.parse(localStorage.getItem('printease_orders') || '[]');
      setOrders(local);
    }
    setLoading(false);
  };

  if (!user) return (
    <div className="page-container">
      <div style={{ textAlign: 'center', padding: '80px 24px' }}>
        <div style={{ fontSize: 48, marginBottom: 16 }}>🔒</div>
        <h2 style={{ marginBottom: 12 }}>Sign in to view your orders</h2>
        <button onClick={() => requireLogin(() => {})} className="btn btn-primary btn-lg">Sign In</button>
      </div>
    </div>
  );

  return (
    <div className="page-container">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 28 }}>
        <div>
          <h1>📦 My Orders</h1>
          <p style={{ color: 'var(--ink3)' }}>Live tracking · Updates automatically</p>
        </div>
        <button onClick={() => navigate('/order')} className="btn btn-primary">+ New Order</button>
      </div>

      {loading && (
        <div className="loading-center">
          <div className="spinner" style={{ width: 32, height: 32 }} />
          <p>Loading orders...</p>
        </div>
      )}

      {!loading && orders.length === 0 && (
        <div style={{ textAlign: 'center', padding: '80px 24px' }}>
          <div style={{ fontSize: 56, marginBottom: 16 }}>📭</div>
          <h2 style={{ fontSize: 22, marginBottom: 10 }}>No orders yet</h2>
          <p style={{ color: 'var(--ink3)', marginBottom: 28 }}>Your print orders will appear here.</p>
          <button onClick={() => navigate('/shops')} className="btn btn-primary btn-lg">Find a Print Shop →</button>
        </div>
      )}

      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        {orders.map((order, idx) => {
          const status = order.status || 'queued';
          const currentStep = STATUS_STEPS.indexOf(status);
          const shopPhone = order.shop_phone || order.shopPhone || '';
          const shopName = order.shop_name || order.shopName || 'Shop';
          const fileName = order.file_name || order.fileName || 'File';
          const totalPages = order.total_pages || order.totalPages || 0;
          const total = order.total || order.pricing?.total || 0;
          const createdAt = order.created_at || order.createdAt;
          const waMsg = `Hi! Checking my PrintEase order #${order.id} — status? 😊`;

          return (
            <div key={order.id || idx} className="card fade-in" style={{
              border: status === 'ready' ? '2px solid var(--green)' : '1px solid rgba(0,0,0,.06)'
            }}>
              {/* Header */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 16 }}>
                <div>
                  <div style={{ fontSize: 12, color: 'var(--ink3)', fontWeight: 600, marginBottom: 4 }}>
                    ORDER #{order.id} · {createdAt ? new Date(createdAt).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : 'Just now'}
                  </div>
                  <div style={{ fontSize: 18, fontWeight: 700 }}>{shopName}</div>
                </div>
                <span className={`badge status-${status}`} style={{ fontSize: 13, padding: '6px 14px' }}>
                  {STATUS_LABELS[status] || status}
                </span>
              </div>

              {/* Progress Steps */}
              <div style={{ display: 'flex', alignItems: 'center', marginBottom: 20 }}>
                {STATUS_STEPS.map((step, i) => {
                  const done = currentStep > i;
                  const active = currentStep === i;
                  return (
                    <React.Fragment key={step}>
                      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                        <div style={{
                          width: 32, height: 32, borderRadius: '50%',
                          background: done ? 'var(--green)' : active ? 'var(--accent)' : 'var(--bg2)',
                          display: 'flex', alignItems: 'center', justifyContent: 'center',
                          color: done || active ? 'white' : 'var(--ink3)',
                          fontSize: 14, fontWeight: 700,
                          animation: active ? 'pulse 1.5s infinite' : 'none',
                        }}>
                          {done ? '✓' : i + 1}
                        </div>
                        <div style={{ fontSize: 11, fontWeight: 600, marginTop: 6, color: done || active ? 'var(--ink)' : 'var(--ink3)', whiteSpace: 'nowrap' }}>
                          {step === 'queued' ? 'Queued' : step === 'printing' ? 'Printing' : 'Ready'}
                        </div>
                      </div>
                      {i < STATUS_STEPS.length - 1 && (
                        <div style={{ flex: 1, height: 2, background: done ? 'var(--green)' : 'var(--bg3)', margin: '0 8px', marginBottom: 20 }} />
                      )}
                    </React.Fragment>
                  );
                })}
              </div>

              {/* Ready Banner */}
              {status === 'ready' && (
                <div style={{ background: 'var(--green-light)', border: '1px solid rgba(26,122,74,.2)', borderRadius: 'var(--radius)', padding: '14px 16px', marginBottom: 16, display: 'flex', gap: 12 }}>
                  <span style={{ fontSize: 24 }}>🎉</span>
                  <div>
                    <p style={{ fontWeight: 700, color: 'var(--green)' }}>Prints ready for pickup!</p>
                    <p style={{ fontSize: 13, color: 'var(--green)' }}>Pay ₹{total} at the counter.</p>
                  </div>
                </div>
              )}

              {/* Specs */}
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 14 }}>
                {[fileName, `${totalPages} pages`, order.paper, order.color, order.sides, `${order.copies} copies`]
                  .filter(Boolean).map(tag => (
                    <span key={tag} style={{ background: 'var(--bg2)', borderRadius: 8, padding: '4px 10px', fontSize: 12, fontWeight: 600, color: 'var(--ink2)' }}>{tag}</span>
                  ))}
                <span style={{ background: 'var(--green-light)', borderRadius: 8, padding: '4px 10px', fontSize: 12, fontWeight: 700, color: 'var(--green)' }}>₹{total}</span>
              </div>

              <div style={{ display: 'flex', gap: 8 }}>
                <button onClick={() => openWhatsApp(shopPhone, waMsg)} className="btn btn-sm btn-whatsapp">📲 Ask Shop</button>
                <button onClick={() => navigate('/order')} className="btn btn-sm btn-ghost">🔁 Reorder</button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
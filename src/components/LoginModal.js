// src/components/LoginModal.js
import React, { useState } from 'react';
import toast from 'react-hot-toast';

export default function LoginModal({ onClose, onLogin }) {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!name.trim()) { toast.error('Please enter your name'); return; }
    const cleanPhone = phone.replace(/\D/g, '');
    if (cleanPhone.length < 10) { toast.error('Enter a valid 10-digit phone number'); return; }
    setLoading(true);
    await new Promise(r => setTimeout(r, 400)); // Brief UX delay
    onLogin({ name: name.trim(), phone: cleanPhone });
    toast.success(`Welcome, ${name.trim()}! 🎉`);
    onClose();
    setLoading(false);
  };

  return (
    <div onClick={onClose} style={{
      position: 'fixed', inset: 0, background: 'rgba(0,0,0,.6)',
      zIndex: 2000, display: 'flex', alignItems: 'center', justifyContent: 'center',
      backdropFilter: 'blur(4px)',
    }}>
      <div onClick={e => e.stopPropagation()} className="slide-up" style={{
        background: 'white', borderRadius: 'var(--radius-xl)', padding: 36,
        width: '100%', maxWidth: 420, margin: 20,
        boxShadow: 'var(--shadow-lg)',
      }}>
        <div style={{ textAlign: 'center', marginBottom: 28 }}>
          <div style={{ fontSize: 40, marginBottom: 12 }}>🖨️</div>
          <h2 style={{ fontSize: 26, marginBottom: 8 }}>Welcome to PrintEase</h2>
          <p style={{ color: 'var(--ink3)', fontSize: 14 }}>
            Just your name & phone number — no password needed.<br />
            Your print shop can contact you when your order is ready.
          </p>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label>Your Name</label>
            <input
              className="form-control"
              placeholder="e.g. Rahul Sharma"
              value={name}
              onChange={e => setName(e.target.value)}
              autoFocus
            />
          </div>
          <div className="form-group">
            <label>Phone Number</label>
            <div style={{ position: 'relative' }}>
              <span style={{
                position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)',
                color: 'var(--ink3)', fontSize: 14, fontWeight: 600,
              }}>+91</span>
              <input
                className="form-control"
                style={{ paddingLeft: 44 }}
                placeholder="98765 43210"
                value={phone}
                onChange={e => setPhone(e.target.value)}
                type="tel"
                maxLength={15}
              />
            </div>
          </div>

          <div style={{ background: 'var(--bg)', borderRadius: 'var(--radius)', padding: '12px 16px', marginBottom: 20, fontSize: 13, color: 'var(--ink3)', display: 'flex', gap: 8 }}>
            <span>🔒</span>
            <span>Your details are only shared with your chosen print shop and used for order updates.</span>
          </div>

          <button type="submit" className="btn btn-primary btn-full btn-lg" disabled={loading}>
            {loading ? <span className="spinner" style={{ width: 18, height: 18, borderWidth: 2 }} /> : 'Continue to PrintEase →'}
          </button>
        </form>

        <button onClick={onClose} style={{
          width: '100%', textAlign: 'center', marginTop: 16, background: 'none',
          border: 'none', color: 'var(--ink3)', cursor: 'pointer', fontSize: 13,
        }}>Cancel</button>
      </div>
    </div>
  );
}

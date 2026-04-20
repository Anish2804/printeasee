// src/pages/HomePage.js
import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../App';

const features = [
  { icon: '📍', title: 'Live Shop Map', desc: 'Find nearby print shops with real-time queue status on Google Maps.' },
  { icon: '🤖', title: 'AI Document Analysis', desc: 'Claude AI reads your file and suggests optimal print settings automatically.' },
  { icon: '🖨️', title: 'Auto-Print', desc: 'Your file is sent directly to the printer — no shopkeeper needed to start printing.' },
  { icon: '📲', title: 'WhatsApp Alerts', desc: 'Instant WhatsApp to the shop + notifications to you when order is ready.' },
  { icon: '💰', title: 'Smart Pricing', desc: 'Auto price calculation in ₹ with GST — see total before you confirm.' },
  { icon: '📦', title: 'Live Tracking', desc: 'Watch your order move: Queued → Printing → Ready in real time.' },
  { icon: '⏳', title: 'Queue Management', desc: 'See how many orders are ahead. Join queue or pick a free shop.' },
  { icon: '📊', title: 'Admin Dashboard', desc: 'Shopkeepers get analytics: revenue, order trends, busy hours & more.' },
];

const steps = [
  { n: '01', title: 'Sign in', desc: 'Just your name & phone. No password.' },
  { n: '02', title: 'Find a Shop', desc: 'Pick a nearby shop by distance, price, or queue length.' },
  { n: '03', title: 'Upload & Configure', desc: 'Upload your file. AI suggests best settings.' },
  { n: '04', title: 'Auto-Print', desc: 'File goes to printer automatically. Track it live.' },
];

export default function HomePage() {
  const { user, requireLogin } = useApp();
  const navigate = useNavigate();

  const handleStart = () => {
    requireLogin(() => navigate('/shops'));
  };

  return (
    <div>
      {/* Hero */}
      <section style={{
        background: 'linear-gradient(135deg, #0D0D0D 0%, #1a1a1a 100%)',
        color: 'white', textAlign: 'center',
        padding: '80px 24px 100px',
      }}>
        <div style={{ maxWidth: 700, margin: '0 auto' }}>
          <div style={{
            display: 'inline-flex', alignItems: 'center', gap: 8,
            background: 'rgba(255,90,31,.15)', border: '1px solid rgba(255,90,31,.3)',
            borderRadius: 20, padding: '6px 16px', fontSize: 13,
            color: 'var(--accent)', marginBottom: 28, fontWeight: 600,
          }}>
            🤖 AI-Powered · Auto-Print · Zero Friction
          </div>
          <h1 style={{ fontSize: 'clamp(36px, 6vw, 64px)', fontWeight: 800, lineHeight: 1.05, marginBottom: 20 }}>
            Print Anything,<br />
            <span style={{ color: 'var(--accent)' }}>Anywhere Near You</span>
          </h1>
          <p style={{ fontSize: 18, color: '#aaa', lineHeight: 1.7, marginBottom: 36, maxWidth: 520, margin: '0 auto 36px' }}>
            Upload your file → AI optimizes settings → File goes straight to the printer. 
            No queuing in shops. No waiting for the shopkeeper.
          </p>
          <div style={{ display: 'flex', gap: 12, justifyContent: 'center', flexWrap: 'wrap' }}>
            <button onClick={handleStart} className="btn btn-primary btn-lg" style={{ fontSize: 17 }}>
              Get Started — It's Free →
            </button>
            <button onClick={() => navigate('/admin')} className="btn btn-lg" style={{
              background: 'rgba(255,255,255,.1)', color: 'white', border: '1px solid rgba(255,255,255,.2)',
            }}>
              📊 Shop Owner Dashboard
            </button>
          </div>
        </div>
      </section>

      {/* Stats bar */}
      <div style={{
        background: 'var(--accent)', color: 'white',
        display: 'flex', justifyContent: 'center', gap: 0, flexWrap: 'wrap',
      }}>
        {[['500+', 'Print Jobs Done'], ['50+', 'Partner Shops'], ['< 2min', 'Avg Queue Time'], ['4.9★', 'User Rating']].map(([val, label]) => (
          <div key={label} style={{ padding: '14px 36px', textAlign: 'center', borderRight: '1px solid rgba(255,255,255,.2)' }}>
            <div style={{ fontSize: 22, fontWeight: 800, fontFamily: 'Syne, sans-serif' }}>{val}</div>
            <div style={{ fontSize: 12, opacity: .8 }}>{label}</div>
          </div>
        ))}
      </div>

      {/* How it works */}
      <section style={{ padding: '72px 24px', background: 'var(--bg)' }}>
        <div style={{ maxWidth: 1000, margin: '0 auto' }}>
          <div style={{ textAlign: 'center', marginBottom: 48 }}>
            <h2 style={{ fontSize: 36, marginBottom: 12 }}>How It Works</h2>
            <p style={{ color: 'var(--ink3)', fontSize: 16 }}>Four steps. Under 2 minutes. Prints without you being there.</p>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 20 }}>
            {steps.map((s, i) => (
              <div key={i} className="card" style={{ position: 'relative', overflow: 'hidden' }}>
                <div style={{ fontSize: 48, fontWeight: 800, color: 'var(--bg3)', fontFamily: 'Syne, sans-serif', lineHeight: 1, marginBottom: 12 }}>{s.n}</div>
                <h3 style={{ fontSize: 18, marginBottom: 8 }}>{s.title}</h3>
                <p style={{ color: 'var(--ink3)', fontSize: 14 }}>{s.desc}</p>
                {i < steps.length - 1 && (
                  <div style={{ position: 'absolute', right: -16, top: '50%', transform: 'translateY(-50%)', fontSize: 20, color: 'var(--accent)', display: 'none' }}>→</div>
                )}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Features */}
      <section style={{ padding: '72px 24px', background: 'white' }}>
        <div style={{ maxWidth: 1100, margin: '0 auto' }}>
          <div style={{ textAlign: 'center', marginBottom: 48 }}>
            <h2 style={{ fontSize: 36, marginBottom: 12 }}>Everything You Need</h2>
            <p style={{ color: 'var(--ink3)' }}>Built with AI at the core — from document analysis to auto-printing.</p>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 20 }}>
            {features.map((f, i) => (
              <div key={i} style={{
                padding: 24, borderRadius: 'var(--radius-lg)', border: '1.5px solid var(--bg3)',
                transition: 'all .2s', cursor: 'default',
              }}
                onMouseEnter={e => { e.currentTarget.style.borderColor = 'var(--accent)'; e.currentTarget.style.transform = 'translateY(-2px)'; e.currentTarget.style.boxShadow = 'var(--shadow-lg)'; }}
                onMouseLeave={e => { e.currentTarget.style.borderColor = 'var(--bg3)'; e.currentTarget.style.transform = ''; e.currentTarget.style.boxShadow = ''; }}
              >
                <div style={{ fontSize: 28, marginBottom: 12 }}>{f.icon}</div>
                <h3 style={{ fontSize: 16, marginBottom: 8 }}>{f.title}</h3>
                <p style={{ color: 'var(--ink3)', fontSize: 14, lineHeight: 1.6 }}>{f.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section style={{ padding: '72px 24px', background: '#0D0D0D', textAlign: 'center' }}>
        <div style={{ maxWidth: 600, margin: '0 auto' }}>
          <h2 style={{ fontSize: 36, color: 'white', marginBottom: 16 }}>Ready to Print Smarter?</h2>
          <p style={{ color: '#888', marginBottom: 32 }}>Join hundreds of users who skip the queue and print from anywhere.</p>
          <button onClick={handleStart} className="btn btn-primary btn-lg" style={{ fontSize: 17 }}>
            Start Printing Now →
          </button>
        </div>
      </section>

      {/* Footer */}
      <footer style={{ background: '#0a0a0a', color: '#555', textAlign: 'center', padding: '20px', fontSize: 13 }}>
        © 2024 PrintEase · Built with 🤖 AI · Made in India 🇮🇳
      </footer>
    </div>
  );
}

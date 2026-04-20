// src/components/Navbar.js
import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';

export default function Navbar() {
  const location = useLocation();
  const navigate = useNavigate();

  const isActive = (path) => location.pathname === path;

  const navLinks = [
    { path: '/', label: 'Home', public: true },
    { path: '/admin', label: '📊 Admin', public: true, highlight: true },
  ];

  const handleNav = (link) => {
    navigate(link.path);
  };

  return (
    <nav style={{
      position: 'fixed', top: 0, left: 0, right: 0, zIndex: 1000,
      background: '#0D0D0D', height: 'var(--nav-height)',
      display: 'flex', alignItems: 'center', justifyContent: 'space-between',
      padding: '0 24px', boxShadow: '0 2px 20px rgba(0,0,0,.3)',
    }}>
      {/* Logo */}
      <Link to="/" style={{ display: 'flex', alignItems: 'center', gap: 8, textDecoration: 'none' }}>
        <div style={{
          width: 32, height: 32, background: 'var(--accent)', borderRadius: 8,
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          fontSize: 16,
        }}>🖨️</div>
        <span style={{ fontFamily: 'Syne, sans-serif', fontSize: 20, fontWeight: 800, color: 'var(--accent)' }}>
          Print<span style={{ color: 'white' }}>Ease</span>
        </span>
      </Link>

      {/* Desktop Nav */}
      <div style={{ display: 'flex', gap: 4, alignItems: 'center' }}>
        {navLinks.map(link => (
          <button
            key={link.path}
            onClick={() => handleNav(link)}
            style={{
              background: isActive(link.path) ? 'rgba(255,90,31,.15)' : 'transparent',
              color: isActive(link.path) ? 'var(--accent)' : link.highlight ? '#FFD700' : '#aaa',
              border: 'none', padding: '8px 14px', borderRadius: 8,
              cursor: 'pointer', fontFamily: 'Space Grotesk, sans-serif',
              fontSize: 13, fontWeight: 600, transition: 'all .18s',
            }}
            onMouseEnter={e => { if (!isActive(link.path)) e.target.style.color = 'white'; }}
            onMouseLeave={e => { if (!isActive(link.path)) e.target.style.color = link.highlight ? '#FFD700' : '#aaa'; }}
          >
            {link.label}
          </button>
        ))}
      </div>
    </nav>
  );
}

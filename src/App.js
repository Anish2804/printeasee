// src/App.js
import React, { useState, useEffect, createContext, useContext } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import HomePage from './pages/HomePage';
import OrderPage from './pages/OrderPage';
import AdminPage from './pages/AdminPage';
import Navbar from './components/Navbar';
import './styles/globals.css';

// ---- App Context ----
export const AppContext = createContext(null);
export const useApp = () => useContext(AppContext);

export default function App() {
  // We've stripped out user login and shop selection context 
  // keeping the context provider empty for any remaining consumers
  const user = { name: 'Guest', phone: '0000000000' };
  const selectedShop = { id: 'shop_raj', name: 'Raj Xerox & Printing', phone: '0000000000', rate_bw: 1, rate_color: 3, rate_a3: 1, queue: 0 };

  return (
    <AppContext.Provider value={{ user, selectedShop, requireLogin: (cb) => cb() }}>
      <Router>
        <div className="app">
          <Navbar />
          <main className="main-content">
            <Routes>
              <Route path="/" element={<OrderPage />} />
              <Route path="/admin" element={<AdminPage />} />
              <Route path="*" element={<Navigate to="/" />} />
            </Routes>
          </main>
          <Toaster
            position="top-right"
            toastOptions={{
              duration: 4000,
              style: { fontFamily: 'Space Grotesk, sans-serif', borderRadius: '12px' },
              success: { iconTheme: { primary: '#1A7A4A', secondary: '#fff' } },
              error: { iconTheme: { primary: '#E02020', secondary: '#fff' } },
            }}
          />
        </div>
      </Router>
    </AppContext.Provider>
  );
}

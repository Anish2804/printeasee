// src/pages/ShopsPage.js
import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../App';
import toast from 'react-hot-toast';
import { watchShops } from '../lib/supabase';
import { openWhatsApp } from '../lib/whatsapp';
import { estimateWaitTime } from '../lib/printer';

const statusConfig = {
  free:     { label:'Available', color:'var(--green)', bg:'var(--green-light)' },
  moderate: { label:'Moderate',  color:'var(--yellow)', bg:'var(--yellow-light)' },
  busy:     { label:'Busy',      color:'var(--red)',   bg:'var(--red-light)' },
};

export default function ShopsPage() {
  const { selectedShop, setSelectedShop } = useApp();
  const navigate = useNavigate();
  const [shops, setShops] = useState([]);
  const [loading, setLoading] = useState(true);
  const [sortBy, setSortBy] = useState('queue');

  useEffect(() => {
    const unsub = watchShops((data) => {
      setShops(data);
      setLoading(false);
    });
    return unsub;
  }, []);

  const sorted = [...shops].sort((a, b) => {
    if (sortBy === 'price') return (a.rate_bw||1) - (b.rate_bw||1);
    if (sortBy === 'rating') return (b.rating||0) - (a.rating||0);
    return (a.queue||0) - (b.queue||0);
  });

  const selectAndOrder = (shop) => {
    setSelectedShop(shop);
    navigate('/order');
    toast.success(`📍 ${shop.name} selected!`);
  };

  if (loading) return (
    <div className="page-container">
      <div className="loading-center"><div className="spinner" style={{width:36,height:36}}/><p>Loading nearby shops...</p></div>
    </div>
  );

  return (
    <div className="page-container">
      <div className="page-header">
        <h1>📍 Nearby Print Shops</h1>
        <p>Live queue status · Tap a shop to select it · Auto-print enabled</p>
      </div>

      {/* Sort */}
      <div style={{display:'flex',gap:8,marginBottom:20,flexWrap:'wrap',alignItems:'center'}}>
        <span style={{fontSize:13,color:'var(--ink3)'}}>Sort by:</span>
        {[['queue','⏳ Least Busy'],['price','💰 Cheapest'],['rating','⭐ Top Rated']].map(([val,label])=>(
          <button key={val} onClick={()=>setSortBy(val)} className="btn btn-sm" style={{background:sortBy===val?'var(--accent)':'white',color:sortBy===val?'white':'var(--ink)',border:'1.5px solid '+(sortBy===val?'var(--accent)':'var(--bg3)')}}>
            {label}
          </button>
        ))}
      </div>

      {/* Visual map placeholder */}
      <div style={{background:'linear-gradient(135deg,#dce8ff,#e8f0ff)',borderRadius:'var(--radius-xl)',height:240,marginBottom:24,overflow:'hidden',position:'relative'}}>
        {sorted.map((s,i)=>{
          const positions=[{top:'28%',left:'20%'},{top:'50%',left:'55%'},{top:'20%',left:'68%'},{top:'65%',left:'32%'},{top:'38%',left:'78%'}];
          const p=positions[i%5];
          const cfg=statusConfig[s.status]||statusConfig.free;
          return (
            <button key={s.id} onClick={()=>setSelectedShop(selectedShop?.id===s.id?null:s)} style={{position:'absolute',...p,background:cfg.color,color:'white',border:selectedShop?.id===s.id?'3px solid white':'none',borderRadius:20,padding:'6px 12px',fontSize:12,fontWeight:700,cursor:'pointer',boxShadow:'0 2px 8px rgba(0,0,0,.25)',fontFamily:'Space Grotesk,sans-serif',transition:'transform .2s',transform:selectedShop?.id===s.id?'scale(1.12)':'scale(1)'}}>
              🖨️ {s.name.split(' ')[0]}
            </button>
          );
        })}
        <div style={{position:'absolute',bottom:'50%',left:'50%',transform:'translate(-50%,50%)',background:'rgba(255,255,255,.9)',borderRadius:20,padding:'8px 20px',fontWeight:600,fontSize:14,color:'var(--blue)'}}>📍 Indore, MP</div>
        <div style={{position:'absolute',bottom:12,right:12,background:'white',borderRadius:10,padding:'7px 12px',fontSize:11,display:'flex',gap:12}}>
          {Object.entries(statusConfig).map(([k,v])=>(<span key={k}><span style={{display:'inline-block',width:8,height:8,borderRadius:'50%',background:v.color,marginRight:4}}/>{v.label}</span>))}
        </div>
        <div style={{position:'absolute',top:12,left:12,background:'rgba(255,255,255,.85)',borderRadius:8,padding:'5px 12px',fontSize:11,color:'var(--ink3)'}}>
          💡 Add Google Maps API key for real map
        </div>
      </div>

      {/* Shop cards */}
      <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fill,minmax(300px,1fr))',gap:16}}>
        {sorted.map(shop=>{
          const cfg=statusConfig[shop.status]||statusConfig.free;
          const qPct=Math.round((shop.queue||0)/(shop.max_queue||10)*100);
          const isSelected=selectedShop?.id===shop.id;
          return (
            <div key={shop.id} className="card" onClick={()=>setSelectedShop(isSelected?null:shop)} style={{cursor:'pointer',border:isSelected?'2px solid var(--accent)':'1px solid rgba(0,0,0,.06)',transition:'all .2s',position:'relative'}}
              onMouseEnter={e=>{e.currentTarget.style.transform='translateY(-2px)';e.currentTarget.style.boxShadow='var(--shadow-lg)';}}
              onMouseLeave={e=>{e.currentTarget.style.transform='';e.currentTarget.style.boxShadow='';}}>
              {isSelected && <div style={{position:'absolute',top:12,right:12,background:'var(--accent)',color:'white',fontSize:11,fontWeight:700,padding:'3px 8px',borderRadius:8}}>SELECTED ✓</div>}
              <div style={{display:'flex',justifyContent:'space-between',alignItems:'flex-start',marginBottom:10}}>
                <div>
                  <div style={{fontSize:16,fontWeight:700,marginBottom:3}}>🖨️ {shop.name}</div>
                  <div style={{fontSize:12,color:'var(--ink3)'}}>📍 {shop.address}</div>
                </div>
                <span className="badge" style={{background:cfg.bg,color:cfg.color,flexShrink:0,marginLeft:8}}>{cfg.label}</span>
              </div>
              <div style={{display:'flex',gap:16,marginBottom:12,flexWrap:'wrap',fontSize:13}}>
                <div>B&W <strong>₹{shop.rate_bw}/pg</strong></div>
                <div>Color <strong>₹{shop.rate_color}/pg</strong></div>
                <div>⭐ <strong>{shop.rating}</strong></div>
                <div>📞 <a href={`tel:${shop.phone}`} onClick={e=>e.stopPropagation()} style={{color:'var(--accent)',fontWeight:600}}>{shop.phone}</a></div>
              </div>
              <div style={{height:6,background:'var(--bg2)',borderRadius:6,overflow:'hidden',marginBottom:6}}>
                <div style={{height:'100%',width:qPct+'%',background:cfg.color,borderRadius:6,transition:'width .5s'}}/>
              </div>
              <div style={{fontSize:12,color:'var(--ink3)',marginBottom:12,display:'flex',justifyContent:'space-between'}}>
                <span>Queue: {shop.queue||0}/{shop.max_queue||10}</span>
                <span>Est. wait: {estimateWaitTime(shop.queue||0,10)}</span>
              </div>
              <div style={{fontSize:12,color:'var(--ink3)',marginBottom:14}}>🕐 {shop.opens}–{shop.closes} · {shop.printer_model}</div>
              <div style={{display:'flex',gap:8,flexWrap:'wrap'}}>
                <button className="btn btn-sm btn-primary" onClick={e=>{e.stopPropagation();selectAndOrder(shop);}}>Print Here →</button>
                <button className="btn btn-sm btn-whatsapp" onClick={e=>{e.stopPropagation();openWhatsApp(shop.phone,`Hi! I found ${shop.name} on PrintEase. Are you accepting print orders?`);}}>📲 WhatsApp</button>
              </div>
            </div>
          );
        })}
      </div>

      {shops.length===0 && !loading && (
        <div style={{textAlign:'center',padding:'60px',color:'var(--ink3)'}}>
          <div style={{fontSize:40,marginBottom:12}}>🏪</div>
          <p>No shops found. Check your Supabase database.</p>
        </div>
      )}
    </div>
  );
}

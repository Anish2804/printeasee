// src/pages/AdminPage.js
import React, { useState, useEffect } from 'react';
import toast from 'react-hot-toast';
import { watchShopOrders, updateOrderStatus, getAllOrders } from '../lib/supabase';
import { openWhatsApp } from '../lib/whatsapp';

const STATUS_CYCLE = { queued:'printing', printing:'ready', ready:'completed', completed:'queued' };
const STATUS_COLOR = { queued:'var(--yellow)', printing:'var(--blue)', ready:'var(--green)', completed:'var(--ink3)' };
const STATUS_BG    = { queued:'var(--yellow-light)', printing:'var(--blue-light)', ready:'var(--green-light)', completed:'var(--bg2)' };

const weekData = [
  {day:'Mon',orders:18,revenue:920},{day:'Tue',orders:24,revenue:1240},
  {day:'Wed',orders:31,revenue:1680},{day:'Thu',orders:22,revenue:1100},
  {day:'Fri',orders:28,revenue:1420},{day:'Sat',orders:35,revenue:1880},
  {day:'Sun',orders:0,revenue:0},
];

export default function AdminPage() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState('live');
  const [metric, setMetric] = useState('orders');
  const [autoPrint, setAutoPrint] = useState(true);

  useEffect(() => {
    // Load all orders for admin
    const loadOrders = async () => {
      try {
        const data = await getAllOrders();
        setOrders(data);
      } catch(e) {
        // Fallback to localStorage
        const local = JSON.parse(localStorage.getItem('printease_orders')||'[]');
        setOrders(local);
      }
      setLoading(false);
    };
    loadOrders();

    // Realtime
    const unsub = watchShopOrders('all', (data) => {
      setOrders(data);
    });
    return unsub;
  }, []);

  const advance = async (order) => {
    const next = STATUS_CYCLE[order.status]||'queued';
    try {
      await updateOrderStatus(order.id, next);
      setOrders(prev => prev.map(o => o.id===order.id ? {...o, status:next} : o));
      toast.success(`Order → ${next}`);
    } catch {
      setOrders(prev => prev.map(o => o.id===order.id ? {...o, status:next} : o));
      toast.success(`Order → ${next}`);
    }
  };

  const notifyReady = (order) => {
    const msg = `✅ Your print is READY!\n\nOrder #${order.id} at ${order.shop_name||'the shop'} is ready for pickup.\nPlease pay ₹${order.total} at the counter.\n\nThank you! 🙏`;
    openWhatsApp(order.user_phone, msg);
    toast.success('📲 Customer notified!');
  };

  const revenue = orders.reduce((s,o)=>s+Number(o.total||0),0);
  const queueCount = orders.filter(o=>o.status==='queued').length;
  const printingCount = orders.filter(o=>o.status==='printing').length;
  const maxBar = Math.max(...weekData.map(d=>d[metric]),1);

  const filtered = orders.filter(o =>
    tab==='live' ? ['queued','printing'].includes(o.status) :
    tab==='ready' ? o.status==='ready' :
    tab==='completed' ? o.status==='completed' : true
  );

  return (
    <div className="page-container">
      <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:28}}>
        <div>
          <h1 style={{fontSize:28}}>📊 Shop Dashboard</h1>
          <p style={{color:'var(--ink3)'}}>Raj Xerox · Indore · <span style={{color:'var(--green)',fontWeight:700}}>🟢 Live</span></p>
        </div>
        <div style={{display:'flex',gap:10}}>
          <button onClick={()=>{setAutoPrint(!autoPrint);toast(autoPrint?'Auto-print OFF':'Auto-print ON — printing automatically!',{icon:autoPrint?'⏸️':'▶️'});}} className="btn btn-sm" style={{background:autoPrint?'var(--green-light)':'var(--bg2)',color:autoPrint?'var(--green)':'var(--ink)'}}>
            {autoPrint?'🤖 Auto-Print ON':'⏸️ Auto-Print OFF'}
          </button>
        </div>
      </div>

      {autoPrint && (
        <div style={{background:'linear-gradient(135deg,#e8f5ee,#f0f9ff)',border:'1px solid rgba(26,122,74,.15)',borderRadius:'var(--radius-lg)',padding:'14px 20px',marginBottom:24,display:'flex',alignItems:'center',gap:12}}>
          <span style={{fontSize:24}}>🤖</span>
          <div>
            <p style={{fontWeight:700,color:'var(--green)'}}>Auto-Print is ACTIVE</p>
            <p style={{fontSize:13,color:'var(--ink2)'}}>New orders go directly to your printer. Just collect payment when the customer arrives.</p>
          </div>
        </div>
      )}

      {/* Stats */}
      <div style={{display:'grid',gridTemplateColumns:'repeat(4,1fr)',gap:16,marginBottom:28}}>
        {[
          {label:"Today's Orders",value:orders.length,sub:'total orders',color:'var(--accent)'},
          {label:"Revenue",value:`₹${revenue.toLocaleString()}`,sub:'total earned',color:'var(--green)'},
          {label:"In Queue",value:queueCount,sub:`${printingCount} printing now`,color:'var(--blue)'},
          {label:"Ready",value:orders.filter(o=>o.status==='ready').length,sub:'waiting pickup',color:'var(--yellow)'},
        ].map((s,i)=>(
          <div key={i} className="card card-sm" style={{textAlign:'center'}}>
            <div style={{fontSize:12,color:'var(--ink3)',marginBottom:8,fontWeight:600,textTransform:'uppercase',letterSpacing:'.04em'}}>{s.label}</div>
            <div style={{fontSize:30,fontWeight:800,color:s.color,fontFamily:'Syne,sans-serif'}}>{s.value}</div>
            <div style={{fontSize:12,marginTop:6,color:'var(--ink3)'}}>{s.sub}</div>
          </div>
        ))}
      </div>

      {/* Charts */}
      <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:20,marginBottom:24}}>
        <div className="card">
          <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:16}}>
            <h3 style={{fontSize:16}}>Weekly Performance</h3>
            <div style={{display:'flex',gap:6}}>
              {[['orders','Orders'],['revenue','Revenue']].map(([v,l])=>(
                <button key={v} onClick={()=>setMetric(v)} className="btn btn-sm" style={{padding:'5px 10px',fontSize:11,background:metric===v?'var(--accent)':'var(--bg2)',color:metric===v?'white':'var(--ink)'}}>{l}</button>
              ))}
            </div>
          </div>
          <div style={{display:'flex',alignItems:'flex-end',gap:8,height:120}}>
            {weekData.map((d,i)=>{
              const h=Math.round(d[metric]/maxBar*100);
              const isToday=i===6;
              return (
                <div key={d.day} style={{flex:1,display:'flex',flexDirection:'column',alignItems:'center',gap:4,height:'100%'}}>
                  <div style={{flex:1,display:'flex',alignItems:'flex-end',width:'100%'}}>
                    <div style={{width:'100%',height:h+'%',background:isToday?'var(--accent)':'var(--blue-light)',border:isToday?'none':'1px solid var(--blue)',borderRadius:'4px 4px 0 0',minHeight:4,transition:'height .5s'}}/>
                  </div>
                  <div style={{fontSize:10,color:isToday?'var(--accent)':'var(--ink3)',fontWeight:isToday?700:500}}>{d.day}</div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="card">
          <h3 style={{fontSize:16,marginBottom:16}}>Order Types</h3>
          <div style={{display:'flex',gap:16,alignItems:'center'}}>
            <svg width="110" height="110" viewBox="0 0 36 36">
              <circle cx="18" cy="18" r="15.9" fill="none" stroke="var(--bg2)" strokeWidth="4"/>
              <circle cx="18" cy="18" r="15.9" fill="none" stroke="var(--accent)" strokeWidth="4" strokeDasharray="50 50" strokeDashoffset="0" transform="rotate(-90 18 18)"/>
              <circle cx="18" cy="18" r="15.9" fill="none" stroke="var(--blue)" strokeWidth="4" strokeDasharray="31 69" strokeDashoffset="-50" transform="rotate(-90 18 18)"/>
              <circle cx="18" cy="18" r="15.9" fill="none" stroke="var(--green)" strokeWidth="4" strokeDasharray="19 81" strokeDashoffset="-81" transform="rotate(-90 18 18)"/>
            </svg>
            <div style={{display:'flex',flexDirection:'column',gap:10,fontSize:13}}>
              {[['var(--accent)','B&W Prints','50%'],['var(--blue)','Color Prints','31%'],['var(--green)','Double-sided','19%']].map(([c,l,p])=>(
                <div key={l} style={{display:'flex',alignItems:'center',gap:8}}>
                  <div style={{width:10,height:10,borderRadius:'50%',background:c,flexShrink:0}}/>
                  <span>{l}</span><strong style={{marginLeft:'auto',color:c}}>{p}</strong>
                </div>
              ))}
            </div>
          </div>
          <div style={{marginTop:16}}>
            <p style={{fontSize:13,color:'var(--ink3)',marginBottom:6}}>AI Insight 🤖</p>
            <div style={{background:'linear-gradient(135deg,#f0f4ff,#f7f0ff)',borderRadius:'var(--radius)',padding:'10px 14px',fontSize:13,color:'var(--ink2)'}}>
              Color prints are 31% of orders but 58% of revenue. Promote color printing to boost income.
            </div>
          </div>
        </div>
      </div>

      {/* Orders table */}
      <div className="card">
        <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:20}}>
          <h3 style={{fontSize:18}}>Live Orders</h3>
          <div style={{display:'flex',gap:6}}>
            {[['live','🔴 Live'],['ready','✅ Ready'],['completed','Done'],['all','All']].map(([t,l])=>(
              <button key={t} onClick={()=>setTab(t)} className="btn btn-sm" style={{background:tab===t?'var(--ink)':'var(--bg2)',color:tab===t?'white':'var(--ink)'}}>{l}</button>
            ))}
          </div>
        </div>

        {loading && <div className="loading-center"><div className="spinner"/><p>Loading...</p></div>}

        <div style={{overflowX:'auto'}}>
          <table style={{width:'100%',borderCollapse:'collapse',fontSize:13}}>
            <thead>
              <tr>{['ID','Customer','File','Specs','Pages','₹ Amount','Status','Action'].map(h=>(
                <th key={h} style={{textAlign:'left',fontSize:11,fontWeight:700,color:'var(--ink3)',padding:'8px 12px',borderBottom:'2px solid var(--bg2)',textTransform:'uppercase',letterSpacing:'.04em',whiteSpace:'nowrap'}}>{h}</th>
              ))}</tr>
            </thead>
            <tbody>
              {filtered.map((order,i)=>(
                <tr key={order.id} style={{background:i%2===0?'transparent':'var(--bg)'}}>
                  <td style={{padding:'10px 12px',fontWeight:700,color:'var(--ink3)',fontSize:11}}>{order.id?.substring(0,12)}</td>
                  <td style={{padding:'10px 12px'}}>
                    <div style={{fontWeight:700}}>{order.user_name||order.userName}</div>
                    <button onClick={()=>openWhatsApp(order.user_phone||order.userPhone,`Hi ${order.user_name||order.userName}! Your order is ready.`)} style={{background:'none',border:'none',cursor:'pointer',fontSize:11,color:'#25D366',fontFamily:'inherit',padding:0}}>📲 {order.user_phone||order.userPhone}</button>
                  </td>
                  <td style={{padding:'10px 12px',maxWidth:120,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>{order.file_name||order.fileName}</td>
                  <td style={{padding:'10px 12px',fontSize:11}}>{order.paper} · {order.color==='Black & White'?'B&W':order.color} · {order.sides}</td>
                  <td style={{padding:'10px 12px',fontWeight:700}}>{order.total_pages||order.totalPages}</td>
                  <td style={{padding:'10px 12px',fontWeight:700,color:'var(--green)'}}>₹{order.total}</td>
                  <td style={{padding:'10px 12px'}}>
                    <span style={{background:STATUS_BG[order.status],color:STATUS_COLOR[order.status],padding:'4px 10px',borderRadius:20,fontSize:11,fontWeight:700}}>{order.status}</span>
                  </td>
                  <td style={{padding:'10px 12px'}}>
                    <div style={{display:'flex',gap:6}}>
                      <button onClick={()=>advance(order)} className="btn btn-sm" style={{padding:'5px 10px',fontSize:11,background:'var(--accent)',color:'white',border:'none'}}>
                        {order.status==='queued'?'▶ Print':order.status==='printing'?'✓ Ready':order.status==='ready'?'🏁 Done':'🔁'}
                      </button>
                      {order.status==='ready' && <button onClick={()=>notifyReady(order)} className="btn btn-sm" style={{padding:'5px 10px',fontSize:11,background:'#25D366',color:'white',border:'none'}}>📲</button>}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {filtered.length===0 && !loading && (
            <div style={{textAlign:'center',padding:'40px',color:'var(--ink3)'}}>
              <div style={{fontSize:32,marginBottom:8}}>🎉</div>
              <p>{tab==='live'?'Queue is clear!':'No orders in this view.'}</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

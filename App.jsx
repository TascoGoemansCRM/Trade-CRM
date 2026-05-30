import { useState, useEffect } from "react";
import { supabase } from "./supabase.js";

// ── STYLE INJECTION ──────────────────────────────────────────────────────────
function injectStyles() {
  if (document.getElementById("crm-styles")) return;
  const link = document.createElement("link");
  link.rel = "stylesheet";
  link.href = "https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,300;0,400;0,500;0,600;1,300;1,400&family=Outfit:wght@300;400;500;600&display=swap";
  document.head.appendChild(link);
  const s = document.createElement("style");
  s.id = "crm-styles";
  s.textContent = `
    *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
    body { background: #080808; color: #F0EBE1; font-family: 'Outfit', sans-serif; }
    ::-webkit-scrollbar { width: 3px; height: 3px; }
    ::-webkit-scrollbar-thumb { background: #C8A86B44; border-radius: 2px; }
    ::placeholder { color: #3A3530 !important; }
    select option { background: #181818; color: #F0EBE1; }
    .fade { animation: fadeUp 0.25s ease forwards; }
    @keyframes fadeUp { from { opacity:0; transform:translateY(6px); } to { opacity:1; transform:translateY(0); } }
    .nav-link:hover { background: #1C1C1C !important; }
    .row:hover { background: #141414 !important; }
    .go-back:hover { color: #C8A86B !important; }
    .pill-btn:hover { filter: brightness(1.15); }
    input[type="date"]::-webkit-calendar-picker-indicator { filter: invert(0.4); cursor:pointer; }
  `;
  document.head.appendChild(s);
}

// ── CONSTANTS ────────────────────────────────────────────────────────────────
const STORES = [
  { id:"g-london",      brand:"Goemans", city:"London" },
  { id:"g-kitchener",   brand:"Goemans", city:"Kitchener" },
  { id:"g-stcat",       brand:"Goemans", city:"St. Catharines" },
  { id:"g-stoneycreek", brand:"Goemans", city:"Stoney Creek" },
  { id:"g-mississauga", brand:"Goemans", city:"Mississauga" },
  { id:"g-vaughan",     brand:"Goemans", city:"Vaughan" },
  { id:"g-markham",     brand:"Goemans", city:"Markham" },
  { id:"g-whitby",      brand:"Goemans", city:"Whitby" },
  { id:"t-toronto",     brand:"Tasco",   city:"Toronto" },
  { id:"t-mississauga", brand:"Tasco",   city:"Mississauga" },
  { id:"t-pickering",   brand:"Tasco",   city:"Pickering" },
  { id:"t-richmond",    brand:"Tasco",   city:"Richmond Hill" },
];
const STRATEGIC_BRANDS = ["Sub-Zero","Wolf","Miele","Fisher & Paykel","JennAir","Thermador","Bosch","LG Studio"];
const OTHER_BRANDS     = ["Samsung","Electrolux","GE Profile","Café","Monogram","Bertazzoni","BlueStar","La Cornue","Gaggenau","Liebherr","Smeg","KitchenAid","Frigidaire","Maytag","Whirlpool","Speed Queen","Asko","Fulgor Milano","ILVE","Zephyr","Best","Broan","Sharp","Panasonic","Other"];
const CONTACT_TYPES = ["Designer","Renovator","Builder","Architect","Developer","Other"];
const ACT_TYPES     = ["Visit","Call","Email","Meeting","Follow-up","Referral Received"];
const REF_STATUSES  = ["Pending","In Progress","Won","Lost"];
const ROLES = [
  { value:"associate",   label:"Sales Associate" },
  { value:"design_team", label:"Design Team" },
  { value:"manager",     label:"Store Manager" },
  { value:"admin",       label:"Admin" },
];
const FEE_RATE = 0.02;

// ── COLORS ───────────────────────────────────────────────────────────────────
const C = {
  bg:"#080808", surface:"#111111", s2:"#181818", s3:"#202020",
  border:"#252525", gold:"#C8A86B", goldDim:"#C8A86B18", goldBdr:"#C8A86B33",
  text:"#F0EBE1", muted:"#666060", dim:"#3A3530",
  success:"#5BA882", warning:"#C8864A", danger:"#B85555", tasco:"#6A8FD0",
  platinum:"#B8D4F0", silver:"#A0A0A8",
};
const TYPE_COLOR = {
  Designer:"#8FA8D0", Renovator:"#D09050", Builder:"#68B88A",
  Architect:"#C07898", Developer:"#9870C8", Other:C.muted,
};
const STATUS_COLOR = { Pending:C.muted,"In Progress":C.warning, Won:C.success, Lost:C.danger };

// ── UTILS ─────────────────────────────────────────────────────────────────────
const today    = () => new Date().toISOString().slice(0,10);
const fmtDate  = d => d ? new Date(d+"T12:00:00").toLocaleDateString("en-CA",{month:"short",day:"numeric",year:"numeric"}) : "—";
const fmtCAD   = n => new Intl.NumberFormat("en-CA",{style:"currency",currency:"CAD",maximumFractionDigits:0}).format(n||0);
const getStore = id => STORES.find(s=>s.id===id);
const storeLabel = id => { const s=getStore(id); return s?`${s.brand} – ${s.city}`:"—"; };
const isAdmin  = u => ["admin","manager"].includes(u?.role);

// ── LUXURY SCORE ──────────────────────────────────────────────────────────────
function calcScore(contact, refs, acts) {
  let s = 0;
  s += ({Designer:25,Architect:25,Renovator:20,Builder:18,Developer:18,Other:8}[contact.type]??8);
  const latest = [...acts].sort((a,b)=>b.date.localeCompare(a.date))[0];
  if (latest) {
    const d = Math.floor((Date.now()-new Date(latest.date+"T12:00:00"))/(86400000));
    s += d<=30?20:d<=90?15:d<=180?10:d<=365?5:0;
  }
  s += refs.length>=5?20:refs.length>=3?15:refs.length>=1?10:0;
  const won = refs.filter(r=>r.status==="Won");
  if (refs.length>0) { const wr=won.length/refs.length; s += wr>=0.75?20:wr>=0.5?15:wr>=0.25?10:5; }
  const wv = won.reduce((a,r)=>a+Number(r.dealValue),0);
  s += wv>=200000?15:wv>=100000?10:wv>=50000?5:wv>0?2:0;
  return Math.min(s,100);
}
function scoreTier(s) {
  if(s>=80) return { label:"Platinum", color:C.platinum };
  if(s>=60) return { label:"Gold",     color:C.gold };
  if(s>=40) return { label:"Silver",   color:C.silver };
  return          { label:"Developing",color:C.muted };
}

// ── CSV EXPORT ────────────────────────────────────────────────────────────────
function downloadCSV(rows, cols, filename) {
  const header = cols.map(c=>c.label).join(",");
  const data   = rows.map(r=>cols.map(c=>`"${(r[c.key]??"").toString().replace(/"/g,'""')}"`).join(","));
  const csv    = [header,...data].join("\n");
  const a      = document.createElement("a");
  a.href       = URL.createObjectURL(new Blob([csv],{type:"text/csv"}));
  a.download   = filename; a.click();
}

// ── TYPOGRAPHY ────────────────────────────────────────────────────────────────
const T = { d:"Cormorant Garamond, Georgia, serif", b:"Outfit, sans-serif" };

// ── UI PRIMITIVES ─────────────────────────────────────────────────────────────
function Btn({ children, onClick, variant="primary", size="md", disabled, full, style:sx }) {
  const base = { fontFamily:T.b, fontWeight:500, border:"none", cursor:disabled?"not-allowed":"pointer", borderRadius:3, transition:"all 0.15s", opacity:disabled?0.4:1, letterSpacing:"0.06em", textTransform:"uppercase", fontSize:size==="sm"?11:12, padding:size==="sm"?"5px 14px":"9px 22px", width:full?"100%":undefined };
  const V = { primary:{ background:C.gold, color:"#080808" }, ghost:{ background:"transparent", color:C.muted, border:`1px solid ${C.border}` }, danger:{ background:C.danger+"18", color:C.danger, border:`1px solid ${C.danger}33` } };
  return <button onClick={disabled?undefined:onClick} className="pill-btn" style={{...base,...V[variant],...sx}}>{children}</button>;
}
const iSt = { background:C.s2, border:`1px solid ${C.border}`, borderRadius:3, padding:"9px 12px", color:C.text, fontFamily:T.b, fontSize:13, outline:"none", width:"100%" };
function Field({ label, children }) {
  return <div style={{ display:"flex", flexDirection:"column", gap:5 }}>{label && <label style={{ fontFamily:T.b, fontSize:10, color:C.muted, letterSpacing:"0.12em", textTransform:"uppercase" }}>{label}</label>}{children}</div>;
}
const Inp = ({ label, ...p }) => <Field label={label}><input style={iSt} {...p} /></Field>;
const Sel = ({ label, children, ...p }) => <Field label={label}><select style={{...iSt,cursor:"pointer"}} {...p}>{children}</select></Field>;
const TA  = ({ label, rows=3, ...p }) => <Field label={label}><textarea style={{...iSt,resize:"vertical"}} rows={rows} {...p} /></Field>;
function Badge({ children, color=C.gold }) {
  return <span style={{ fontFamily:T.b, fontSize:10, fontWeight:600, letterSpacing:"0.1em", textTransform:"uppercase", background:color+"18", color, border:`1px solid ${color}30`, borderRadius:2, padding:"2px 8px", whiteSpace:"nowrap" }}>{children}</span>;
}
function Card({ children, style:sx, pad=20 }) {
  return <div style={{ background:C.surface, border:`1px solid ${C.border}`, borderRadius:6, padding:pad, ...sx }}>{children}</div>;
}
function Modal({ title, onClose, children, width=520 }) {
  return (
    <div style={{ position:"fixed", inset:0, background:"#000000CC", zIndex:999, display:"flex", alignItems:"center", justifyContent:"center", padding:16 }}>
      <div className="fade" style={{ background:C.surface, border:`1px solid ${C.border}`, borderRadius:8, width:"100%", maxWidth:width, maxHeight:"92vh", overflow:"auto" }}>
        <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", padding:"16px 22px", borderBottom:`1px solid ${C.border}` }}>
          <span style={{ fontFamily:T.d, fontSize:20, color:C.text, fontWeight:400 }}>{title}</span>
          <button onClick={onClose} style={{ background:"none", border:"none", color:C.muted, cursor:"pointer", fontSize:22, lineHeight:1, padding:0 }}>×</button>
        </div>
        <div style={{ padding:22 }}>{children}</div>
      </div>
    </div>
  );
}
function Stat({ label, value, sub, color }) {
  return <Card><div style={{ fontFamily:T.b, fontSize:10, color:C.muted, letterSpacing:"0.12em", textTransform:"uppercase", marginBottom:10 }}>{label}</div><div style={{ fontFamily:T.d, fontSize:32, color:color??C.text, fontWeight:300, lineHeight:1 }}>{value}</div>{sub && <div style={{ fontFamily:T.b, fontSize:11, color:C.muted, marginTop:6 }}>{sub}</div>}</Card>;
}
function Empty({ msg }) { return <div style={{ fontFamily:T.b, fontSize:13, color:C.dim, textAlign:"center", padding:"28px 0" }}>{msg}</div>; }
function PageHdr({ eyebrow, title, actions }) {
  return <div style={{ display:"flex", justifyContent:"space-between", alignItems:"flex-end", marginBottom:28 }}><div><div style={{ fontFamily:T.d, fontSize:11, color:C.gold, letterSpacing:"0.3em", textTransform:"uppercase", marginBottom:4 }}>{eyebrow}</div><h1 style={{ fontFamily:T.d, fontSize:30, color:C.text, fontWeight:400, margin:0 }}>{title}</h1></div>{actions && <div style={{ display:"flex", gap:10 }}>{actions}</div>}</div>;
}
const TH = ({children}) => <th style={{ padding:"10px 16px", textAlign:"left", fontSize:10, letterSpacing:"0.12em", textTransform:"uppercase", color:C.muted, fontWeight:500, fontFamily:T.b, whiteSpace:"nowrap" }}>{children}</th>;
const TD = ({children, muted}) => <td style={{ padding:"11px 16px", fontFamily:T.b, fontSize:13, color:muted?C.muted:C.text }}>{children ?? "—"}</td>;

function ScoreRing({ score, size=52 }) {
  const tier=scoreTier(score); const r=20, circ=2*Math.PI*r, dash=(score/100)*circ;
  return <div style={{ display:"flex", flexDirection:"column", alignItems:"center", gap:3 }}><svg width={size} height={size} style={{ transform:"rotate(-90deg)" }}><circle cx={size/2} cy={size/2} r={r} fill="none" stroke={C.s3} strokeWidth={3.5} /><circle cx={size/2} cy={size/2} r={r} fill="none" stroke={tier.color} strokeWidth={3.5} strokeDasharray={`${circ}`} strokeDashoffset={circ-dash} strokeLinecap="round" /><text x={size/2} y={size/2} textAnchor="middle" dominantBaseline="central" style={{ fill:tier.color, fontSize:12, fontFamily:T.b, fontWeight:600, transform:`rotate(90deg)`, transformOrigin:`${size/2}px ${size/2}px` }}>{score}</text></svg><span style={{ fontFamily:T.b, fontSize:9, letterSpacing:"0.1em", textTransform:"uppercase", color:tier.color }}>{tier.label}</span></div>;
}
function StorePill({ storeId }) {
  const st=getStore(storeId); if(!st) return <span style={{ color:C.muted, fontSize:12, fontFamily:T.b }}>—</span>;
  return <><span style={{ fontFamily:T.b, fontSize:10, fontWeight:600, color:st.brand==="Tasco"?C.tasco:C.gold, letterSpacing:"0.05em" }}>{st.brand}</span><span style={{ fontFamily:T.b, fontSize:12, color:C.muted }}> {st.city}</span></>;
}

// ══════════════════════════════════════════════════════════════════════════════
// AUTH
// ══════════════════════════════════════════════════════════════════════════════
function AuthPage({ onLogin }) {
  const [tab,setTab]   = useState("login");
  const [f,setF]       = useState({ name:"",email:"",password:"",store:"",role:"associate" });
  const [err,setErr]   = useState("");
  const [busy,setBusy] = useState(false);
  const set = k => e => setF(p=>({...p,[k]:e.target.value}));

  async function go() {
    setErr(""); setBusy(true);
    try {
      if (tab==="login") {
        const { data, error } = await supabase.auth.signInWithPassword({ email:f.email, password:f.password });
        if (error) { setErr("Incorrect email or password."); return; }
        const { data:profile } = await supabase.from("profiles").select("*").eq("id",data.user.id).single();
        if (!profile) { setErr("Account not fully set up. Please register."); return; }
        onLogin(profile);
      } else {
        if (!f.name||!f.email||!f.password||!f.store) { setErr("All fields required."); return; }
        const { data, error } = await supabase.auth.signUp({ email:f.email, password:f.password });
        if (error) { setErr(error.message); return; }
        const profile = { id:data.user.id, name:f.name, store:f.store, role:f.role, createdAt:today() };
        await supabase.from("profiles").insert(profile);
        onLogin(profile);
      }
    } finally { setBusy(false); }
  }

  const Tab = ({id,label}) => (
    <button onClick={()=>{setTab(id);setErr("");}} style={{ fontFamily:T.b, fontSize:11, letterSpacing:"0.1em", textTransform:"uppercase", background:"none", border:"none", cursor:"pointer", padding:"13px 22px 12px", color:tab===id?C.gold:C.muted, borderBottom:`2px solid ${tab===id?C.gold:"transparent"}`, transition:"all 0.2s" }}>{label}</button>
  );

  return (
    <div style={{ minHeight:"100vh", background:C.bg, display:"flex", alignItems:"center", justifyContent:"center", padding:20 }}>
      <div style={{ position:"fixed", inset:0, pointerEvents:"none", background:"radial-gradient(ellipse 55% 45% at 10% 90%,#C8A86B0A,transparent),radial-gradient(ellipse 45% 35% at 90% 10%,#6A8FD00A,transparent)" }} />
      <div style={{ width:"100%", maxWidth:400 }} className="fade">
        <div style={{ textAlign:"center", marginBottom:36 }}>
          <div style={{ fontFamily:T.d, fontSize:11, color:C.gold, letterSpacing:"0.5em", textTransform:"uppercase", marginBottom:10 }}>Goemans · Tasco</div>
          <div style={{ fontFamily:T.d, fontSize:42, color:C.text, fontWeight:300, lineHeight:1.1 }}>Trade CRM</div>
          <div style={{ width:40, height:1, background:`linear-gradient(90deg,transparent,${C.gold},transparent)`, margin:"18px auto 0" }} />
        </div>
        <Card pad={0}>
          <div style={{ display:"flex", borderBottom:`1px solid ${C.border}`, paddingLeft:4 }}>
            <Tab id="login" label="Sign In" /><Tab id="register" label="Create Account" />
          </div>
          <div style={{ padding:24, display:"flex", flexDirection:"column", gap:14 }}>
            {tab==="register" && <>
              <Inp label="Full Name" value={f.name} onChange={set("name")} placeholder="Your name" />
              <Sel label="Home Store" value={f.store} onChange={set("store")}>
                <option value="">Select your store…</option>
                {STORES.map(s=><option key={s.id} value={s.id}>{s.brand} – {s.city}</option>)}
              </Sel>
              <Sel label="Role" value={f.role} onChange={set("role")}>
                {ROLES.map(r=><option key={r.value} value={r.value}>{r.label}</option>)}
              </Sel>
            </>}
            <Inp label="Email" type="email" value={f.email} onChange={set("email")} placeholder="you@goemans.com" />
            <Inp label="Password" type="password" value={f.password} onChange={set("password")} placeholder="••••••••" />
            {err && <div style={{ fontFamily:T.b, fontSize:12, color:C.danger, background:C.danger+"12", border:`1px solid ${C.danger}25`, borderRadius:3, padding:"8px 12px" }}>{err}</div>}
            <Btn onClick={go} disabled={busy} full style={{ marginTop:4 }}>{busy?"…":tab==="login"?"Sign In":"Create Account"}</Btn>
          </div>
        </Card>
      </div>
    </div>
  );
}

// ══════════════════════════════════════════════════════════════════════════════
// DASHBOARD
// ══════════════════════════════════════════════════════════════════════════════
function Dashboard({ user, contacts, referrals, activities }) {
  const mine   = isAdmin(user)?contacts:contacts.filter(c=>c.assignedTo===user.id);
  const myRefs = referrals.filter(r=>mine.find(c=>c.id===r.contactId));
  const won    = myRefs.filter(r=>r.status==="Won");
  const wonVal = won.reduce((a,r)=>a+Number(r.dealValue),0);
  const ACT_ICON = { Visit:"📍",Call:"📞",Email:"✉️",Meeting:"🤝","Follow-up":"🔔","Referral Received":"⭐" };
  const recentActs = [...activities].filter(a=>mine.find(c=>c.id===a.contactId)).sort((a,b)=>b.date.localeCompare(a.date)).slice(0,6);
  const upcoming   = activities.filter(a=>a.followUpDate&&a.followUpDate>=today()&&mine.find(c=>c.id===a.contactId)).sort((a,b)=>a.followUpDate.localeCompare(b.followUpDate)).slice(0,5);
  const brandMap = {}; myRefs.filter(r=>r.brand).forEach(r=>{ brandMap[r.brand]=(brandMap[r.brand]??0)+Number(r.dealValue||0); });
  const topBrands = Object.entries(brandMap).sort((a,b)=>b[1]-a[1]).slice(0,5);

  return (
    <div className="fade" style={{ padding:"32px 36px", maxWidth:1200 }}>
      <div style={{ marginBottom:32 }}>
        <div style={{ fontFamily:T.d, fontSize:11, color:C.gold, letterSpacing:"0.3em", textTransform:"uppercase", marginBottom:6 }}>Welcome back</div>
        <h1 style={{ fontFamily:T.d, fontSize:38, color:C.text, fontWeight:400, margin:0 }}>{user.name}</h1>
        <div style={{ fontFamily:T.b, fontSize:12, color:C.muted, marginTop:5 }}>{storeLabel(user.store)} &nbsp;·&nbsp; {ROLES.find(r=>r.value===user.role)?.label}</div>
      </div>
      <div style={{ display:"grid", gridTemplateColumns:"repeat(4,1fr)", gap:14, marginBottom:28 }}>
        <Stat label="Trade Partners" value={mine.length}              sub="Active contacts" />
        <Stat label="Total Referrals" value={myRefs.length}           sub={`${won.length} won`}    color={C.gold} />
        <Stat label="Won Revenue"    value={fmtCAD(wonVal)}           sub="Closed deals"           color={C.success} />
        <Stat label="Referral Fees"  value={fmtCAD(wonVal*FEE_RATE)}  sub="2% on won deals"        color={C.gold} />
      </div>
      <div style={{ display:"grid", gridTemplateColumns:"1.6fr 1fr", gap:18 }}>
        <Card>
          <div style={{ fontFamily:T.b, fontSize:10, color:C.muted, letterSpacing:"0.12em", textTransform:"uppercase", marginBottom:18 }}>Recent Activity</div>
          {recentActs.length===0?<Empty msg="No activity logged yet"/>:recentActs.map((a,i)=>{
            const c=mine.find(x=>x.id===a.contactId);
            return <div key={a.id} style={{ display:"flex", gap:12, paddingBottom:i<recentActs.length-1?12:0, marginBottom:i<recentActs.length-1?12:0, borderBottom:i<recentActs.length-1?`1px solid ${C.border}22`:"none" }}>
              <div style={{ width:30, height:30, borderRadius:"50%", background:C.goldDim, border:`1px solid ${C.goldBdr}`, display:"flex", alignItems:"center", justifyContent:"center", flexShrink:0, fontSize:12 }}>{ACT_ICON[a.type]??"●"}</div>
              <div style={{ flex:1, minWidth:0 }}><div style={{ fontFamily:T.b, fontSize:13, color:C.text }}>{a.type} · {c?.name??"—"}{c?.company?<span style={{ color:C.dim }}> · {c.company}</span>:null}</div><div style={{ fontFamily:T.b, fontSize:11, color:C.muted, marginTop:2 }}>{fmtDate(a.date)}{a.notes?` · ${a.notes.slice(0,55)}${a.notes.length>55?"…":""}`:""}</div></div>
            </div>;
          })}
        </Card>
        <div style={{ display:"flex", flexDirection:"column", gap:16 }}>
          <Card>
            <div style={{ fontFamily:T.b, fontSize:10, color:C.muted, letterSpacing:"0.12em", textTransform:"uppercase", marginBottom:14 }}>Partner Types</div>
            {mine.length===0?<Empty msg="Add your first trade partner"/>:CONTACT_TYPES.map(t=>{ const n=mine.filter(c=>c.type===t).length; if(!n)return null;
              return <div key={t} style={{ display:"flex", alignItems:"center", gap:10, marginBottom:9 }}><div style={{ fontFamily:T.b, fontSize:12, color:C.text, width:82 }}>{t}</div><div style={{ flex:1, height:4, background:C.s3, borderRadius:2 }}><div style={{ height:"100%", width:`${(n/mine.length)*100}%`, background:TYPE_COLOR[t]??C.muted, borderRadius:2, transition:"width 0.5s" }} /></div><div style={{ fontFamily:T.b, fontSize:12, color:C.muted, width:18, textAlign:"right" }}>{n}</div></div>;
            })}
          </Card>
          <Card>
            <div style={{ fontFamily:T.b, fontSize:10, color:C.muted, letterSpacing:"0.12em", textTransform:"uppercase", marginBottom:14 }}>Pipeline</div>
            {REF_STATUSES.map(st=><div key={st} style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:9 }}><Badge color={STATUS_COLOR[st]}>{st}</Badge><span style={{ fontFamily:T.b, fontSize:13, color:C.text }}>{myRefs.filter(r=>r.status===st).length}</span></div>)}
          </Card>
          {topBrands.length>0&&<Card>
            <div style={{ fontFamily:T.b, fontSize:10, color:C.muted, letterSpacing:"0.12em", textTransform:"uppercase", marginBottom:14 }}>Top Brands by Value</div>
            {topBrands.map(([brand,val])=><div key={brand} style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:9 }}><div style={{ display:"flex", alignItems:"center", gap:6 }}>{STRATEGIC_BRANDS.includes(brand)&&<span style={{ fontSize:8, color:C.gold }}>★</span>}<span style={{ fontFamily:T.b, fontSize:12, color:STRATEGIC_BRANDS.includes(brand)?C.gold:C.text }}>{brand}</span></div><span style={{ fontFamily:T.d, fontSize:14, color:C.muted }}>{fmtCAD(val)}</span></div>)}
          </Card>}
          {upcoming.length>0&&<Card>
            <div style={{ fontFamily:T.b, fontSize:10, color:C.muted, letterSpacing:"0.12em", textTransform:"uppercase", marginBottom:14 }}>Upcoming Follow-ups</div>
            {upcoming.map((a,i)=>{ const c=mine.find(x=>x.id===a.contactId); return <div key={a.id} style={{ paddingBottom:i<upcoming.length-1?10:0, marginBottom:i<upcoming.length-1?10:0, borderBottom:i<upcoming.length-1?`1px solid ${C.border}`:"none" }}><div style={{ fontFamily:T.b, fontSize:13, color:C.text }}>{c?.name}</div><div style={{ fontFamily:T.b, fontSize:11, color:C.warning, marginTop:2 }}>{fmtDate(a.followUpDate)}</div></div>; })}
          </Card>}
        </div>
      </div>
    </div>
  );
}

// ══════════════════════════════════════════════════════════════════════════════
// CONTACTS PAGE
// ══════════════════════════════════════════════════════════════════════════════
function ContactsPage({ user, contacts, setContacts, referrals, activities, onSelect }) {
  const [search,setSearch]=useState(""); const [fType,setFType]=useState(""); const [fStore,setFStore]=useState("");
  const [showAdd,setShowAdd]=useState(false);
  const [form,setForm]=useState({ name:"",company:"",type:"",email:"",phone:"",store:user.store,notes:"" });
  const set=k=>e=>setForm(p=>({...p,[k]:e.target.value}));

  const visible = contacts.filter(c=>{
    if(!isAdmin(user)&&c.assignedTo!==user.id) return false;
    if(search&&!c.name.toLowerCase().includes(search.toLowerCase())&&!(c.company??"").toLowerCase().includes(search.toLowerCase())) return false;
    if(fType&&c.type!==fType) return false;
    if(fStore&&c.store!==fStore) return false;
    return true;
  });

  async function save() {
    if(!form.name||!form.type) return;
    const row = {...form, assignedTo:user.id, createdAt:today()};
    const { data } = await supabase.from("contacts").insert(row).select().single();
    if(data) setContacts(prev=>[...prev,data]);
    setShowAdd(false); setForm({name:"",company:"",type:"",email:"",phone:"",store:user.store,notes:""});
  }
  async function del(id,e) {
    e.stopPropagation();
    if(!window.confirm("Remove this trade partner?")) return;
    await supabase.from("contacts").delete().eq("id",id);
    setContacts(prev=>prev.filter(c=>c.id!==id));
  }
  function exportContacts() {
    const rows=visible.map(c=>({...c,store:storeLabel(c.store),score:calcScore(c,referrals.filter(r=>r.contactId===c.id),activities.filter(a=>a.contactId===c.id))}));
    downloadCSV(rows,[{key:"name",label:"Name"},{key:"type",label:"Type"},{key:"company",label:"Company"},{key:"email",label:"Email"},{key:"phone",label:"Phone"},{key:"store",label:"Store"},{key:"score",label:"Luxury Score"},{key:"notes",label:"Notes"},{key:"createdAt",label:"Added"}],"trade-partners.csv");
  }

  return (
    <div className="fade" style={{ padding:"32px 36px" }}>
      <PageHdr eyebrow="Directory" title="Trade Partners" actions={[<Btn key="e" variant="ghost" size="sm" onClick={exportContacts}>Export CSV</Btn>,<Btn key="a" onClick={()=>setShowAdd(true)}>+ Add Partner</Btn>]} />
      <div style={{ display:"flex", gap:10, marginBottom:18 }}>
        <input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search name or company…" style={{...iSt,flex:1}} />
        <select value={fType} onChange={e=>setFType(e.target.value)} style={{...iSt,width:150,cursor:"pointer"}}><option value="">All Types</option>{CONTACT_TYPES.map(t=><option key={t}>{t}</option>)}</select>
        {isAdmin(user)&&<select value={fStore} onChange={e=>setFStore(e.target.value)} style={{...iSt,width:200,cursor:"pointer"}}><option value="">All Stores</option>{STORES.map(s=><option key={s.id} value={s.id}>{s.brand} – {s.city}</option>)}</select>}
      </div>
      <Card pad={0}>
        <table style={{ width:"100%", borderCollapse:"collapse" }}>
          <thead><tr style={{ borderBottom:`1px solid ${C.border}` }}><TH>Name</TH><TH>Type</TH><TH>Company</TH><TH>Phone</TH><TH>Store</TH><TH>Score</TH><TH>Added</TH><TH></TH></tr></thead>
          <tbody>
            {visible.length===0?<tr><td colSpan={8}><Empty msg="No contacts found"/></td></tr>:visible.map(c=>{
              const score=calcScore(c,referrals.filter(r=>r.contactId===c.id),activities.filter(a=>a.contactId===c.id)); const tier=scoreTier(score);
              return <tr key={c.id} className="row" onClick={()=>onSelect(c)} style={{ borderBottom:`1px solid ${C.border}22`, cursor:"pointer", transition:"background 0.1s" }}>
                <td style={{ padding:"11px 16px", fontFamily:T.b, fontSize:13, color:C.text, fontWeight:500 }}>{c.name}</td>
                <TD><Badge color={TYPE_COLOR[c.type]??C.muted}>{c.type}</Badge></TD>
                <TD muted>{c.company||null}</TD><TD muted>{c.phone||null}</TD>
                <td style={{ padding:"11px 16px" }}><StorePill storeId={c.store}/></td>
                <td style={{ padding:"8px 16px" }}><span style={{ fontFamily:T.b, fontSize:11, color:tier.color, fontWeight:600 }}>{score}</span><span style={{ fontFamily:T.b, fontSize:10, color:tier.color, opacity:0.7 }}> {tier.label}</span></td>
                <TD muted>{fmtDate(c.createdAt)}</TD>
                <td style={{ padding:"8px 14px", textAlign:"right" }} onClick={e=>del(c.id,e)}><Btn variant="danger" size="sm">Remove</Btn></td>
              </tr>;
            })}
          </tbody>
        </table>
      </Card>
      {showAdd&&<Modal title="Add Trade Partner" onClose={()=>setShowAdd(false)}>
        <div style={{ display:"flex", flexDirection:"column", gap:14 }}>
          <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:12 }}><Inp label="Full Name *" value={form.name} onChange={set("name")} placeholder="Jane Smith" /><Inp label="Company" value={form.company} onChange={set("company")} placeholder="Studio XYZ" /></div>
          <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:12 }}><Sel label="Type *" value={form.type} onChange={set("type")}><option value="">Select…</option>{CONTACT_TYPES.map(t=><option key={t}>{t}</option>)}</Sel><Sel label="Store" value={form.store} onChange={set("store")}>{STORES.map(s=><option key={s.id} value={s.id}>{s.brand} – {s.city}</option>)}</Sel></div>
          <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:12 }}><Inp label="Email" type="email" value={form.email} onChange={set("email")} placeholder="jane@studio.com" /><Inp label="Phone" value={form.phone} onChange={set("phone")} placeholder="416-555-0100" /></div>
          <TA label="Notes" value={form.notes} onChange={set("notes")} placeholder="Initial notes…" />
          <div style={{ display:"flex", gap:10, justifyContent:"flex-end" }}><Btn variant="ghost" onClick={()=>setShowAdd(false)}>Cancel</Btn><Btn onClick={save}>Save Partner</Btn></div>
        </div>
      </Modal>}
    </div>
  );
}

// ══════════════════════════════════════════════════════════════════════════════
// CONTACT DETAIL
// ══════════════════════════════════════════════════════════════════════════════
function ContactDetail({ user, contact, activities, setActivities, referrals, setReferrals, onBack }) {
  const [showAct,setShowAct]=useState(false); const [showRef,setShowRef]=useState(false);
  const [af,setAf]=useState({ type:"Visit",notes:"",date:today(),followUpDate:"" });
  const [rf,setRf]=useState({ description:"",dealValue:"",status:"Pending",date:today(),brand:"" });
  const sa=k=>e=>setAf(p=>({...p,[k]:e.target.value})); const sr=k=>e=>setRf(p=>({...p,[k]:e.target.value}));
  const cActs=[...activities].filter(a=>a.contactId===contact.id).sort((a,b)=>b.date.localeCompare(a.date));
  const cRefs=[...referrals].filter(r=>r.contactId===contact.id).sort((a,b)=>b.date.localeCompare(a.date));
  const wonVal=cRefs.filter(r=>r.status==="Won").reduce((a,r)=>a+Number(r.dealValue),0);
  const score=calcScore(contact,cRefs,cActs); const tier=scoreTier(score);
  const st=getStore(contact.store); const isTasco=st?.brand==="Tasco";

  async function logAct() {
    if(!af.notes) return;
    const row={...af, contactId:contact.id, userId:user.id};
    const { data } = await supabase.from("activities").insert(row).select().single();
    if(data) setActivities(prev=>[...prev,data]);
    setShowAct(false); setAf({type:"Visit",notes:"",date:today(),followUpDate:""});
  }
  async function addRef() {
    if(!rf.description||!rf.dealValue) return;
    const dv=parseFloat(rf.dealValue);
    const row={...rf, contactId:contact.id, dealValue:dv, referralFee:dv*FEE_RATE, createdBy:user.id};
    const { data } = await supabase.from("referrals").insert(row).select().single();
    if(data) setReferrals(prev=>[...prev,data]);
    setShowRef(false); setRf({description:"",dealValue:"",status:"Pending",date:today(),brand:""});
  }
  async function updRef(id,status) {
    await supabase.from("referrals").update({status}).eq("id",id);
    setReferrals(prev=>prev.map(r=>r.id===id?{...r,status}:r));
  }

  return (
    <div className="fade" style={{ padding:"32px 36px", maxWidth:980 }}>
      <button onClick={onBack} className="go-back" style={{ background:"none", border:"none", color:C.muted, fontFamily:T.b, fontSize:11, letterSpacing:"0.1em", textTransform:"uppercase", cursor:"pointer", padding:0, marginBottom:24, transition:"color 0.15s" }}>← Back to Partners</button>
      <div style={{ display:"flex", justifyContent:"space-between", alignItems:"flex-start", marginBottom:28 }}>
        <div style={{ display:"flex", gap:18, alignItems:"center" }}>
          <div style={{ width:54, height:54, borderRadius:"50%", background:(TYPE_COLOR[contact.type]??C.muted)+"18", border:`2px solid ${(TYPE_COLOR[contact.type]??C.muted)}33`, display:"flex", alignItems:"center", justifyContent:"center" }}>
            <span style={{ fontFamily:T.d, fontSize:24, color:TYPE_COLOR[contact.type]??C.muted }}>{contact.name[0]}</span>
          </div>
          <div>
            <div style={{ display:"flex", alignItems:"center", gap:10 }}>
              <h2 style={{ fontFamily:T.d, fontSize:30, color:C.text, fontWeight:400, margin:0 }}>{contact.name}</h2>
              {isTasco&&<span style={{ fontFamily:T.b, fontSize:9, letterSpacing:"0.15em", textTransform:"uppercase", color:C.tasco, border:`1px solid ${C.tasco}44`, padding:"2px 8px", borderRadius:2 }}>Tasco Luxury</span>}
            </div>
            <div style={{ display:"flex", gap:8, alignItems:"center", marginTop:6, flexWrap:"wrap" }}>
              <Badge color={TYPE_COLOR[contact.type]??C.muted}>{contact.type}</Badge>
              {contact.company&&<span style={{ fontFamily:T.b, fontSize:13, color:C.muted }}>{contact.company}</span>}
              {st&&<span style={{ fontFamily:T.b, fontSize:12, color:C.dim }}>{st.brand} – {st.city}</span>}
            </div>
          </div>
        </div>
        <div style={{ display:"flex", gap:14, alignItems:"center" }}>
          <ScoreRing score={score} />
          <div style={{ display:"flex", gap:10, flexDirection:"column" }}><Btn variant="ghost" onClick={()=>setShowAct(true)}>+ Activity</Btn><Btn onClick={()=>setShowRef(true)}>+ Referral</Btn></div>
        </div>
      </div>
      {isTasco&&<div style={{ background:C.tasco+"0C", border:`1px solid ${C.tasco}22`, borderRadius:6, padding:"12px 18px", marginBottom:20, display:"flex", gap:20, alignItems:"center" }}>
        <span style={{ fontFamily:T.b, fontSize:10, color:C.tasco, letterSpacing:"0.12em", textTransform:"uppercase" }}>Luxury Score</span>
        <div style={{ flex:1, height:4, background:C.s3, borderRadius:2 }}><div style={{ height:"100%", width:`${score}%`, background:tier.color, borderRadius:2, transition:"width 0.6s" }} /></div>
        <span style={{ fontFamily:T.b, fontSize:12, color:tier.color, fontWeight:600 }}>{score}/100 · {tier.label}</span>
      </div>}
      <div style={{ display:"grid", gridTemplateColumns:"repeat(4,1fr)", gap:14, marginBottom:22 }}>
        <Card pad={14}><div style={{ fontFamily:T.b, fontSize:10, color:C.muted, letterSpacing:"0.1em", textTransform:"uppercase", marginBottom:8 }}>Email</div><div style={{ fontFamily:T.b, fontSize:13, color:C.text }}>{contact.email||"—"}</div></Card>
        <Card pad={14}><div style={{ fontFamily:T.b, fontSize:10, color:C.muted, letterSpacing:"0.1em", textTransform:"uppercase", marginBottom:8 }}>Phone</div><div style={{ fontFamily:T.b, fontSize:13, color:C.text }}>{contact.phone||"—"}</div></Card>
        <Card pad={14}><div style={{ fontFamily:T.b, fontSize:10, color:C.muted, letterSpacing:"0.1em", textTransform:"uppercase", marginBottom:8 }}>Referrals</div><div style={{ fontFamily:T.d, fontSize:28, color:C.gold, fontWeight:300 }}>{cRefs.length}</div></Card>
        <Card pad={14}><div style={{ fontFamily:T.b, fontSize:10, color:C.muted, letterSpacing:"0.1em", textTransform:"uppercase", marginBottom:8 }}>Won Value</div><div style={{ fontFamily:T.d, fontSize:22, color:C.success, fontWeight:300 }}>{fmtCAD(wonVal)}</div><div style={{ fontFamily:T.b, fontSize:11, color:C.muted, marginTop:4 }}>Fee: {fmtCAD(wonVal*FEE_RATE)}</div></Card>
      </div>
      <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:18 }}>
        <Card>
          <div style={{ fontFamily:T.b, fontSize:10, color:C.muted, letterSpacing:"0.12em", textTransform:"uppercase", marginBottom:16 }}>Activity Log</div>
          {cActs.length===0?<Empty msg="No activities yet"/>:cActs.map((a,i)=>(
            <div key={a.id} style={{ paddingBottom:12, marginBottom:12, borderBottom:i<cActs.length-1?`1px solid ${C.border}22`:"none" }}>
              <div style={{ display:"flex", justifyContent:"space-between", marginBottom:6 }}><Badge color={C.gold}>{a.type}</Badge><span style={{ fontFamily:T.b, fontSize:11, color:C.dim }}>{fmtDate(a.date)}</span></div>
              <div style={{ fontFamily:T.b, fontSize:13, color:C.muted, lineHeight:1.5 }}>{a.notes}</div>
              {a.followUpDate&&<div style={{ fontFamily:T.b, fontSize:11, color:C.warning, marginTop:5 }}>🔔 Follow-up: {fmtDate(a.followUpDate)}</div>}
            </div>
          ))}
        </Card>
        <Card>
          <div style={{ fontFamily:T.b, fontSize:10, color:C.muted, letterSpacing:"0.12em", textTransform:"uppercase", marginBottom:16 }}>Referrals</div>
          {cRefs.length===0?<Empty msg="No referrals yet"/>:cRefs.map((r,i)=>(
            <div key={r.id} style={{ paddingBottom:12, marginBottom:12, borderBottom:i<cRefs.length-1?`1px solid ${C.border}22`:"none" }}>
              <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:6 }}>
                <select value={r.status} onChange={e=>updRef(r.id,e.target.value)} style={{ background:STATUS_COLOR[r.status]+"18", border:`1px solid ${STATUS_COLOR[r.status]}30`, borderRadius:2, padding:"2px 8px", color:STATUS_COLOR[r.status], fontFamily:T.b, fontSize:10, fontWeight:600, letterSpacing:"0.1em", textTransform:"uppercase", cursor:"pointer", outline:"none" }}>{REF_STATUSES.map(s=><option key={s}>{s}</option>)}</select>
                <span style={{ fontFamily:T.b, fontSize:11, color:C.dim }}>{fmtDate(r.date)}</span>
              </div>
              {r.brand&&<div style={{ marginBottom:6, display:"flex", alignItems:"center", gap:5 }}>{STRATEGIC_BRANDS.includes(r.brand)&&<span style={{ fontSize:10, color:C.gold }}>★</span>}<Badge color={STRATEGIC_BRANDS.includes(r.brand)?C.gold:C.muted}>{r.brand}</Badge></div>}
              <div style={{ fontFamily:T.b, fontSize:13, color:C.text, marginBottom:6 }}>{r.description}</div>
              <div style={{ display:"flex", gap:14 }}><span style={{ fontFamily:T.d, fontSize:17, color:C.gold }}>{fmtCAD(r.dealValue)}</span><span style={{ fontFamily:T.b, fontSize:12, color:C.muted }}>Fee: {fmtCAD(r.referralFee)}</span></div>
            </div>
          ))}
        </Card>
      </div>
      {contact.notes&&<Card style={{ marginTop:18 }}><div style={{ fontFamily:T.b, fontSize:10, color:C.muted, letterSpacing:"0.12em", textTransform:"uppercase", marginBottom:10 }}>Notes</div><div style={{ fontFamily:T.b, fontSize:14, color:C.muted, lineHeight:1.7 }}>{contact.notes}</div></Card>}

      {showAct&&<Modal title="Log Activity" onClose={()=>setShowAct(false)}>
        <div style={{ display:"flex", flexDirection:"column", gap:14 }}>
          <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:12 }}><Sel label="Type" value={af.type} onChange={sa("type")}>{ACT_TYPES.map(t=><option key={t}>{t}</option>)}</Sel><Inp label="Date" type="date" value={af.date} onChange={sa("date")} /></div>
          <TA label="Notes *" value={af.notes} onChange={sa("notes")} placeholder="What was discussed or agreed…" rows={4} />
          <Inp label="Schedule Follow-up (optional)" type="date" value={af.followUpDate} onChange={sa("followUpDate")} />
          <div style={{ display:"flex", gap:10, justifyContent:"flex-end" }}><Btn variant="ghost" onClick={()=>setShowAct(false)}>Cancel</Btn><Btn onClick={logAct}>Log Activity</Btn></div>
        </div>
      </Modal>}

      {showRef&&<Modal title="Add Referral" onClose={()=>setShowRef(false)}>
        <div style={{ display:"flex", flexDirection:"column", gap:14 }}>
          <TA label="Description *" value={rf.description} onChange={sr("description")} placeholder="Brief description of the opportunity…" rows={3} />
          <Sel label="Brand" value={rf.brand} onChange={sr("brand")}><option value="">No brand specified</option><optgroup label="★ Strategic Brands">{STRATEGIC_BRANDS.map(b=><option key={b}>{b}</option>)}</optgroup><optgroup label="Other Brands">{OTHER_BRANDS.map(b=><option key={b}>{b}</option>)}</optgroup></Sel>
          {rf.brand&&STRATEGIC_BRANDS.includes(rf.brand)&&<div style={{ background:C.goldDim, border:`1px solid ${C.goldBdr}`, borderRadius:4, padding:"8px 14px", display:"flex", alignItems:"center", gap:6 }}><span style={{ fontSize:12 }}>★</span><span style={{ fontFamily:T.b, fontSize:12, color:C.gold }}>Strategic brand — prioritized for growth</span></div>}
          <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:12 }}><Inp label="Deal Value (CAD) *" type="number" value={rf.dealValue} onChange={sr("dealValue")} placeholder="75000" /><Inp label="Date" type="date" value={rf.date} onChange={sr("date")} /></div>
          <Sel label="Status" value={rf.status} onChange={sr("status")}>{REF_STATUSES.map(s=><option key={s}>{s}</option>)}</Sel>
          {rf.dealValue&&<div style={{ background:C.goldDim, border:`1px solid ${C.goldBdr}`, borderRadius:4, padding:"10px 14px", display:"flex", alignItems:"center", gap:10 }}><span style={{ fontFamily:T.b, fontSize:12, color:C.muted }}>Referral fee (2%):</span><span style={{ fontFamily:T.d, fontSize:24, color:C.gold }}>{fmtCAD(parseFloat(rf.dealValue||0)*FEE_RATE)}</span></div>}
          <div style={{ display:"flex", gap:10, justifyContent:"flex-end" }}><Btn variant="ghost" onClick={()=>setShowRef(false)}>Cancel</Btn><Btn onClick={addRef}>Add Referral</Btn></div>
        </div>
      </Modal>}
    </div>
  );
}

// ══════════════════════════════════════════════════════════════════════════════
// REFERRALS PAGE
// ══════════════════════════════════════════════════════════════════════════════
function ReferralsPage({ user, contacts, referrals, setReferrals }) {
  const [fSt,setFSt]=useState(""); const [fBrand,setFBrand]=useState("");
  const mine=isAdmin(user)?contacts:contacts.filter(c=>c.assignedTo===user.id);
  const allMine=referrals.filter(r=>mine.find(c=>c.id===r.contactId));
  const rows=allMine.filter(r=>(!fSt||r.status===fSt)&&(!fBrand||r.brand===fBrand)).sort((a,b)=>b.date.localeCompare(a.date));
  const wonVal=allMine.filter(r=>r.status==="Won").reduce((a,r)=>a+Number(r.dealValue),0);
  const usedBrands=[...new Set(allMine.map(r=>r.brand).filter(Boolean))];

  async function updStatus(id,status) {
    await supabase.from("referrals").update({status}).eq("id",id);
    setReferrals(prev=>prev.map(r=>r.id===id?{...r,status}:r));
  }
  function exportReferrals() {
    const enriched=rows.map(r=>{ const c=mine.find(x=>x.id===r.contactId); return {...r,partnerName:c?.name??"",company:c?.company??"",store:storeLabel(c?.store??"")}; });
    downloadCSV(enriched,[{key:"partnerName",label:"Partner"},{key:"company",label:"Company"},{key:"store",label:"Store"},{key:"brand",label:"Brand"},{key:"description",label:"Description"},{key:"dealValue",label:"Deal Value"},{key:"referralFee",label:"Referral Fee"},{key:"status",label:"Status"},{key:"date",label:"Date"}],"referrals.csv");
  }

  return (
    <div className="fade" style={{ padding:"32px 36px" }}>
      <PageHdr eyebrow="Pipeline" title="Referrals" actions={[<Btn key="e" variant="ghost" size="sm" onClick={exportReferrals}>Export CSV</Btn>]} />
      <div style={{ display:"grid", gridTemplateColumns:"repeat(6,1fr)", gap:12, marginBottom:24 }}>
        <Stat label="Total" value={allMine.length} />
        {REF_STATUSES.map(s=><Stat key={s} label={s} value={allMine.filter(r=>r.status===s).length} color={STATUS_COLOR[s]} />)}
        <Stat label="Fees Earned" value={fmtCAD(wonVal*FEE_RATE)} color={C.gold} />
      </div>
      <div style={{ display:"flex", gap:8, marginBottom:14, flexWrap:"wrap" }}>
        {["",...REF_STATUSES].map(s=><button key={s} onClick={()=>setFSt(s)} className="pill-btn" style={{ fontFamily:T.b, fontSize:10, letterSpacing:"0.1em", textTransform:"uppercase", padding:"5px 14px", borderRadius:3, cursor:"pointer", border:"none", transition:"all 0.15s", background:fSt===s?C.gold:C.s2, color:fSt===s?"#080808":C.muted }}>{s||"All Status"}</button>)}
        <div style={{ width:1, background:C.border, margin:"0 4px" }} />
        <button onClick={()=>setFBrand("")} className="pill-btn" style={{ fontFamily:T.b, fontSize:10, letterSpacing:"0.1em", textTransform:"uppercase", padding:"5px 14px", borderRadius:3, cursor:"pointer", border:"none", background:!fBrand?C.gold:C.s2, color:!fBrand?"#080808":C.muted }}>All Brands</button>
        {STRATEGIC_BRANDS.filter(b=>usedBrands.includes(b)).map(b=><button key={b} onClick={()=>setFBrand(b)} className="pill-btn" style={{ fontFamily:T.b, fontSize:10, letterSpacing:"0.06em", padding:"5px 12px", borderRadius:3, cursor:"pointer", border:`1px solid ${fBrand===b?C.gold:C.goldBdr}`, background:fBrand===b?C.goldDim:"transparent", color:fBrand===b?C.gold:C.muted }}>★ {b}</button>)}
        {usedBrands.filter(b=>!STRATEGIC_BRANDS.includes(b)).map(b=><button key={b} onClick={()=>setFBrand(b)} className="pill-btn" style={{ fontFamily:T.b, fontSize:10, letterSpacing:"0.06em", padding:"5px 12px", borderRadius:3, cursor:"pointer", border:`1px solid ${fBrand===b?C.muted:C.border}`, background:fBrand===b?C.s3:"transparent", color:fBrand===b?C.text:C.muted }}>{b}</button>)}
      </div>
      <Card pad={0}>
        <table style={{ width:"100%", borderCollapse:"collapse" }}>
          <thead><tr style={{ borderBottom:`1px solid ${C.border}` }}><TH>Partner</TH><TH>Brand</TH><TH>Description</TH><TH>Deal Value</TH><TH>Referral Fee</TH><TH>Status</TH><TH>Date</TH></tr></thead>
          <tbody>
            {rows.length===0?<tr><td colSpan={7}><Empty msg="No referrals found"/></td></tr>:rows.map(r=>{
              const c=mine.find(x=>x.id===r.contactId);
              return <tr key={r.id} className="row" style={{ borderBottom:`1px solid ${C.border}22`, transition:"background 0.1s" }}>
                <td style={{ padding:"12px 16px" }}><div style={{ fontFamily:T.b, fontSize:13, color:C.text, fontWeight:500 }}>{c?.name??"—"}</div>{c?.company&&<div style={{ fontFamily:T.b, fontSize:11, color:C.muted, marginTop:2 }}>{c.company}</div>}</td>
                <td style={{ padding:"12px 16px" }}>{r.brand?<div style={{ display:"flex", alignItems:"center", gap:4 }}>{STRATEGIC_BRANDS.includes(r.brand)&&<span style={{ fontSize:10, color:C.gold }}>★</span>}<Badge color={STRATEGIC_BRANDS.includes(r.brand)?C.gold:C.muted}>{r.brand}</Badge></div>:<span style={{ color:C.dim, fontFamily:T.b, fontSize:12 }}>—</span>}</td>
                <TD muted>{r.description}</TD>
                <td style={{ padding:"12px 16px" }}><span style={{ fontFamily:T.d, fontSize:18, color:C.text }}>{fmtCAD(r.dealValue)}</span></td>
                <td style={{ padding:"12px 16px" }}><span style={{ fontFamily:T.d, fontSize:18, color:C.gold }}>{fmtCAD(r.referralFee)}</span></td>
                <td style={{ padding:"12px 16px" }}><select value={r.status} onChange={e=>updStatus(r.id,e.target.value)} style={{ background:STATUS_COLOR[r.status]+"18", border:`1px solid ${STATUS_COLOR[r.status]}30`, borderRadius:2, padding:"3px 8px", color:STATUS_COLOR[r.status], fontFamily:T.b, fontSize:10, fontWeight:600, letterSpacing:"0.1em", textTransform:"uppercase", cursor:"pointer", outline:"none" }}>{REF_STATUSES.map(s=><option key={s}>{s}</option>)}</select></td>
                <TD muted>{fmtDate(r.date)}</TD>
              </tr>;
            })}
          </tbody>
        </table>
      </Card>
    </div>
  );
}

// ══════════════════════════════════════════════════════════════════════════════
// ACTIVITY LOG
// ══════════════════════════════════════════════════════════════════════════════
function ActivitiesPage({ user, contacts, activities }) {
  const [fType,setFType]=useState("");
  const mine=isAdmin(user)?contacts:contacts.filter(c=>c.assignedTo===user.id);
  const rows=[...activities].filter(a=>mine.find(c=>c.id===a.contactId)).filter(a=>!fType||a.type===fType).sort((a,b)=>b.date.localeCompare(a.date));
  const upcoming=activities.filter(a=>a.followUpDate&&a.followUpDate>=today()&&mine.find(c=>c.id===a.contactId)).sort((a,b)=>a.followUpDate.localeCompare(b.followUpDate)).slice(0,8);
  const ACT_ICON={ Visit:"📍",Call:"📞",Email:"✉️",Meeting:"🤝","Follow-up":"🔔","Referral Received":"⭐" };

  return (
    <div className="fade" style={{ padding:"32px 36px" }}>
      <PageHdr eyebrow="Timeline" title="Activity Log" />
      <div style={{ display:"flex", gap:6, marginBottom:18, flexWrap:"wrap" }}>
        {["",...ACT_TYPES].map(t=><button key={t} onClick={()=>setFType(t)} className="pill-btn" style={{ fontFamily:T.b, fontSize:10, letterSpacing:"0.08em", textTransform:"uppercase", padding:"5px 13px", borderRadius:3, cursor:"pointer", border:"none", transition:"all 0.15s", background:fType===t?C.gold:C.s2, color:fType===t?"#080808":C.muted }}>{t||"All"}</button>)}
      </div>
      <div style={{ display:"grid", gridTemplateColumns:"2fr 1fr", gap:18 }}>
        <Card>
          {rows.length===0?<Empty msg="No activities logged yet"/>:rows.map((a,i)=>{
            const c=mine.find(x=>x.id===a.contactId);
            return <div key={a.id} style={{ display:"flex", gap:14, paddingBottom:i<rows.length-1?14:0, marginBottom:i<rows.length-1?14:0, borderBottom:i<rows.length-1?`1px solid ${C.border}22`:"none" }}>
              <div style={{ display:"flex", flexDirection:"column", alignItems:"center", paddingTop:2 }}><div style={{ width:28, height:28, borderRadius:"50%", background:C.goldDim, border:`1px solid ${C.goldBdr}`, display:"flex", alignItems:"center", justifyContent:"center", fontSize:12, flexShrink:0 }}>{ACT_ICON[a.type]??"●"}</div>{i<rows.length-1&&<div style={{ width:1, flex:1, background:C.border, marginTop:4 }} />}</div>
              <div style={{ flex:1 }}>
                <div style={{ display:"flex", justifyContent:"space-between", marginBottom:5 }}><div style={{ display:"flex", gap:8, alignItems:"center", flexWrap:"wrap" }}><Badge color={C.gold}>{a.type}</Badge><span style={{ fontFamily:T.b, fontSize:13, color:C.text }}>{c?.name??"—"}</span>{c?.company&&<span style={{ fontFamily:T.b, fontSize:12, color:C.muted }}>{c.company}</span>}</div><span style={{ fontFamily:T.b, fontSize:11, color:C.dim, whiteSpace:"nowrap" }}>{fmtDate(a.date)}</span></div>
                <div style={{ fontFamily:T.b, fontSize:13, color:C.muted, lineHeight:1.5 }}>{a.notes}</div>
                {a.followUpDate&&<div style={{ fontFamily:T.b, fontSize:11, color:C.warning, marginTop:4 }}>🔔 Follow-up: {fmtDate(a.followUpDate)}</div>}
              </div>
            </div>;
          })}
        </Card>
        <Card>
          <div style={{ fontFamily:T.b, fontSize:10, color:C.muted, letterSpacing:"0.12em", textTransform:"uppercase", marginBottom:16 }}>Upcoming Follow-ups</div>
          {upcoming.length===0?<Empty msg="Schedule clear"/>:upcoming.map((a,i)=>{ const c=mine.find(x=>x.id===a.contactId); return <div key={a.id} style={{ paddingBottom:12, marginBottom:12, borderBottom:i<upcoming.length-1?`1px solid ${C.border}`:"none" }}><div style={{ fontFamily:T.b, fontSize:13, color:C.text, fontWeight:500 }}>{c?.name}</div><div style={{ fontFamily:T.b, fontSize:11, color:C.warning, margin:"3px 0" }}>{fmtDate(a.followUpDate)}</div><div style={{ fontFamily:T.b, fontSize:12, color:C.muted }}>{(a.notes??"").slice(0,55)}{(a.notes?.length??0)>55?"…":""}</div></div>; })}
        </Card>
      </div>
    </div>
  );
}

// ══════════════════════════════════════════════════════════════════════════════
// LEADERBOARD
// ══════════════════════════════════════════════════════════════════════════════
function LeaderboardPage({ user, users, contacts, referrals, activities }) {
  const [metric,setMetric]=useState("wonValue"); const [fStore,setFStore]=useState("");
  const METRICS=[{id:"wonValue",label:"Won Revenue"},{id:"fees",label:"Fees Earned"},{id:"referrals",label:"Referrals"},{id:"contacts",label:"Trade Partners"},{id:"activities",label:"Activities"},{id:"winRate",label:"Win Rate"}];
  const stats=users.filter(u=>["associate","design_team"].includes(u.role)).filter(u=>!fStore||u.store===fStore).map(u=>{
    const uC=contacts.filter(c=>c.assignedTo===u.id); const uR=referrals.filter(r=>uC.find(c=>c.id===r.contactId));
    const uW=uR.filter(r=>r.status==="Won"); const uA=activities.filter(a=>uC.find(c=>c.id===a.contactId));
    const wonValue=uW.reduce((a,r)=>a+Number(r.dealValue),0); const winRate=uR.length>0?uW.length/uR.length:0;
    return {...u,contacts:uC.length,referrals:uR.length,wonValue,fees:wonValue*FEE_RATE,activities:uA.length,winRate};
  }).sort((a,b)=>b[metric]-a[metric]);

  function exportLb() { downloadCSV(stats,[{key:"name",label:"Name"},{key:"store",label:"Store"},{key:"role",label:"Role"},{key:"contacts",label:"Partners"},{key:"referrals",label:"Referrals"},{key:"wonValue",label:"Won Value"},{key:"fees",label:"Fees"},{key:"activities",label:"Activities"}],"leaderboard.csv"); }
  const MEDALS=["🥇","🥈","🥉"];

  return (
    <div className="fade" style={{ padding:"32px 36px" }}>
      <PageHdr eyebrow="Rankings" title="Leaderboard" actions={[<select key="fs" value={fStore} onChange={e=>setFStore(e.target.value)} style={{...iSt,width:180,cursor:"pointer"}}><option value="">All Stores</option>{STORES.map(s=><option key={s.id} value={s.id}>{s.brand} – {s.city}</option>)}</select>,<Btn key="e" variant="ghost" size="sm" onClick={exportLb}>Export CSV</Btn>]} />
      <div style={{ display:"flex", gap:6, marginBottom:24, flexWrap:"wrap" }}>
        {METRICS.map(m=><button key={m.id} onClick={()=>setMetric(m.id)} className="pill-btn" style={{ fontFamily:T.b, fontSize:10, letterSpacing:"0.1em", textTransform:"uppercase", padding:"5px 14px", borderRadius:3, cursor:"pointer", border:"none", transition:"all 0.15s", background:metric===m.id?C.gold:C.s2, color:metric===m.id?"#080808":C.muted }}>{m.label}</button>)}
      </div>
      {stats.length>=3&&<div style={{ display:"grid", gridTemplateColumns:"1fr 1fr 1fr", gap:14, marginBottom:24 }}>
        {[1,0,2].map(idx=>{ const u=stats[idx]; if(!u)return null; const isTop=idx===0;
          return <Card key={u.id} style={{ textAlign:"center", border:`1px solid ${isTop?C.gold:C.border}`, background:isTop?C.goldDim:C.surface, position:"relative", overflow:"hidden" }}>
            {isTop&&<div style={{ position:"absolute", top:0, left:0, right:0, height:2, background:`linear-gradient(90deg,transparent,${C.gold},transparent)` }} />}
            <div style={{ fontFamily:T.d, fontSize:32, marginBottom:8 }}>{MEDALS[idx]}</div>
            <div style={{ fontFamily:T.d, fontSize:20, color:C.text, fontWeight:400 }}>{u.name}</div>
            <div style={{ fontFamily:T.b, fontSize:11, color:C.muted, marginTop:4, marginBottom:12 }}><StorePill storeId={u.store}/></div>
            <div style={{ fontFamily:T.d, fontSize:isTop?28:22, color:isTop?C.gold:C.text, fontWeight:300 }}>{metric==="wonValue"||metric==="fees"?fmtCAD(u[metric]):metric==="winRate"?`${Math.round(u.winRate*100)}%`:u[metric]}</div>
            <div style={{ fontFamily:T.b, fontSize:10, color:C.muted, marginTop:4, letterSpacing:"0.1em", textTransform:"uppercase" }}>{METRICS.find(m=>m.id===metric)?.label}</div>
          </Card>;
        })}
      </div>}
      <Card pad={0}>
        <table style={{ width:"100%", borderCollapse:"collapse" }}>
          <thead><tr style={{ borderBottom:`1px solid ${C.border}` }}><TH>#</TH><TH>Associate</TH><TH>Store</TH><TH>Partners</TH><TH>Referrals</TH><TH>Won Revenue</TH><TH>Fees Earned</TH><TH>Win Rate</TH><TH>Activities</TH></tr></thead>
          <tbody>
            {stats.length===0?<tr><td colSpan={9}><Empty msg="No associates registered yet"/></td></tr>:stats.map((u,i)=>{
              const isMe=u.id===user.id; const rankColor=i===0?C.gold:i===1?C.silver:i===2?C.warning:C.dim;
              return <tr key={u.id} style={{ borderBottom:`1px solid ${C.border}22`, background:isMe?C.s2+"AA":"transparent" }}>
                <td style={{ padding:"12px 16px", fontFamily:T.d, fontSize:i<3?22:15, color:rankColor, fontWeight:300 }}>{i<3?MEDALS[i]:i+1}</td>
                <td style={{ padding:"12px 16px" }}><div style={{ fontFamily:T.b, fontSize:13, color:C.text, fontWeight:500 }}>{u.name}{isMe?" (you)":""}</div><div style={{ fontFamily:T.b, fontSize:10, color:C.muted, marginTop:2, letterSpacing:"0.06em", textTransform:"uppercase" }}>{ROLES.find(r=>r.value===u.role)?.label}</div></td>
                <td style={{ padding:"12px 16px" }}><StorePill storeId={u.store}/></td>
                <TD>{u.contacts}</TD><TD>{u.referrals}</TD>
                <td style={{ padding:"12px 16px" }}><span style={{ fontFamily:T.d, fontSize:16, color:C.success }}>{fmtCAD(u.wonValue)}</span></td>
                <td style={{ padding:"12px 16px" }}><span style={{ fontFamily:T.d, fontSize:16, color:C.gold }}>{fmtCAD(u.fees)}</span></td>
                <TD>{u.referrals>0?`${Math.round(u.winRate*100)}%`:"—"}</TD><TD>{u.activities}</TD>
              </tr>;
            })}
          </tbody>
        </table>
      </Card>
    </div>
  );
}

// ══════════════════════════════════════════════════════════════════════════════
// TEAM & STORES
// ══════════════════════════════════════════════════════════════════════════════
function TeamPage({ user, users, contacts, referrals, activities }) {
  const [fStore,setFStore]=useState(""); const [fRole,setFRole]=useState(""); const [viewUser,setViewUser]=useState(null);
  const storeSummary=STORES.map(st=>{ const sU=users.filter(u=>u.store===st.id); const sC=contacts.filter(c=>sU.find(u=>u.id===c.assignedTo)); const sR=referrals.filter(r=>sC.find(c=>c.id===r.contactId)); const wonVal=sR.filter(r=>r.status==="Won").reduce((a,r)=>a+Number(r.dealValue),0); const top=sU.map(u=>{ const uC=contacts.filter(c=>c.assignedTo===u.id); const uR=referrals.filter(r=>uC.find(c=>c.id===r.contactId)).filter(r=>r.status==="Won"); return {...u,wv:uR.reduce((a,r)=>a+Number(r.dealValue),0)}; }).sort((a,b)=>b.wv-a.wv)[0]; return {...st,associates:sU.length,contacts:sC.length,wonVal,top}; });
  const visible=users.filter(u=>(!fStore||u.store===fStore)&&(!fRole||u.role===fRole)).sort((a,b)=>a.name.localeCompare(b.name));
  function exportTeam() { const rows=users.map(u=>{ const uC=contacts.filter(c=>c.assignedTo===u.id); const uR=referrals.filter(r=>uC.find(c=>c.id===r.contactId)); const wonVal=uR.filter(r=>r.status==="Won").reduce((a,r)=>a+Number(r.dealValue),0); return {...u,store:storeLabel(u.store),partners:uC.length,refs:uR.length,wonValue:wonVal,fees:wonVal*FEE_RATE}; }); downloadCSV(rows,[{key:"name",label:"Name"},{key:"email",label:"Email"},{key:"store",label:"Store"},{key:"role",label:"Role"},{key:"partners",label:"Partners"},{key:"refs",label:"Referrals"},{key:"wonValue",label:"Won Value"},{key:"fees",label:"Fees"},{key:"createdAt",label:"Joined"}],"team.csv"); }

  const AssocModal=({u,onClose})=>{ const uC=contacts.filter(c=>c.assignedTo===u.id); const uR=referrals.filter(r=>uC.find(c=>c.id===r.contactId)); const uA=activities.filter(a=>uC.find(c=>c.id===a.contactId)); const uW=uR.filter(r=>r.status==="Won"); const wonVal=uW.reduce((a,r)=>a+Number(r.dealValue),0); const st=getStore(u.store);
    return <Modal title={u.name} onClose={onClose} width={680}>
      <div style={{ display:"flex", gap:10, marginBottom:18, flexWrap:"wrap" }}><Badge color={st?.brand==="Tasco"?C.tasco:C.gold}>{st?.brand} – {st?.city}</Badge><Badge color={C.muted}>{ROLES.find(r=>r.value===u.role)?.label}</Badge><span style={{ fontFamily:T.b, fontSize:11, color:C.muted }}>Joined {fmtDate(u.createdAt)}</span></div>
      <div style={{ display:"grid", gridTemplateColumns:"repeat(4,1fr)", gap:10, marginBottom:22 }}>
        {[{l:"Partners",v:uC.length,c:C.text},{l:"Referrals",v:uR.length,c:C.gold},{l:"Won Value",v:fmtCAD(wonVal),c:C.success},{l:"Fees",v:fmtCAD(wonVal*FEE_RATE),c:C.gold}].map(s=><div key={s.l} style={{ background:C.s2, borderRadius:5, padding:"12px 14px" }}><div style={{ fontFamily:T.b, fontSize:10, color:C.muted, letterSpacing:"0.1em", textTransform:"uppercase", marginBottom:6 }}>{s.l}</div><div style={{ fontFamily:T.d, fontSize:22, color:s.c, fontWeight:300 }}>{s.v}</div></div>)}
      </div>
      <div style={{ fontFamily:T.b, fontSize:10, color:C.muted, letterSpacing:"0.12em", textTransform:"uppercase", marginBottom:12 }}>Trade Partners ({uC.length})</div>
      {uC.length===0?<Empty msg="No contacts yet"/>:<div style={{ display:"flex", flexDirection:"column", gap:8, maxHeight:200, overflow:"auto" }}>{uC.map(c=>{ const score=calcScore(c,uR.filter(r=>r.contactId===c.id),uA.filter(a=>a.contactId===c.id)); const tier=scoreTier(score); return <div key={c.id} style={{ display:"flex", justifyContent:"space-between", alignItems:"center", padding:"8px 12px", background:C.s2, borderRadius:4 }}><div><span style={{ fontFamily:T.b, fontSize:13, color:C.text }}>{c.name}</span>{c.company&&<span style={{ fontFamily:T.b, fontSize:11, color:C.muted }}> · {c.company}</span>}</div><div style={{ display:"flex", gap:8, alignItems:"center" }}><Badge color={TYPE_COLOR[c.type]??C.muted}>{c.type}</Badge><span style={{ fontFamily:T.b, fontSize:11, color:tier.color }}>{score} {tier.label}</span></div></div>; })}</div>}
      <div style={{ fontFamily:T.b, fontSize:10, color:C.muted, letterSpacing:"0.12em", textTransform:"uppercase", margin:"18px 0 12px" }}>Recent Activity</div>
      {uA.length===0?<Empty msg="No activities yet"/>:<div style={{ display:"flex", flexDirection:"column", gap:8, maxHeight:160, overflow:"auto" }}>{[...uA].sort((a,b)=>b.date.localeCompare(a.date)).slice(0,5).map(a=>{ const c=uC.find(x=>x.id===a.contactId); return <div key={a.id} style={{ padding:"8px 12px", background:C.s2, borderRadius:4 }}><div style={{ display:"flex", justifyContent:"space-between" }}><div><Badge color={C.gold}>{a.type}</Badge><span style={{ fontFamily:T.b, fontSize:12, color:C.text, marginLeft:6 }}>{c?.name}</span></div><span style={{ fontFamily:T.b, fontSize:11, color:C.dim }}>{fmtDate(a.date)}</span></div>{a.notes&&<div style={{ fontFamily:T.b, fontSize:12, color:C.muted, marginTop:4 }}>{a.notes.slice(0,80)}{a.notes.length>80?"…":""}</div>}</div>; })}</div>}
    </Modal>;
  };

  return (
    <div className="fade" style={{ padding:"32px 36px" }}>
      <PageHdr eyebrow="Management" title="Team & Stores" actions={[<Btn key="e" variant="ghost" size="sm" onClick={exportTeam}>Export CSV</Btn>]} />
      <div style={{ marginBottom:32 }}>
        <div style={{ fontFamily:T.b, fontSize:10, color:C.muted, letterSpacing:"0.12em", textTransform:"uppercase", marginBottom:14 }}>Store Overview</div>
        <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fill,minmax(200px,1fr))", gap:12 }}>
          {storeSummary.map(st=><Card key={st.id} pad={16} style={{ borderLeft:`3px solid ${st.brand==="Tasco"?C.tasco:C.gold}`, cursor:"pointer" }} onClick={()=>setFStore(fStore===st.id?"":st.id)}>
            <div style={{ fontFamily:T.b, fontSize:10, fontWeight:600, color:st.brand==="Tasco"?C.tasco:C.gold, letterSpacing:"0.08em", textTransform:"uppercase", marginBottom:4 }}>{st.brand}</div>
            <div style={{ fontFamily:T.d, fontSize:18, color:C.text, marginBottom:8 }}>{st.city}</div>
            <div style={{ fontFamily:T.b, fontSize:11, color:C.muted, marginBottom:6 }}>{st.associates} associates · {st.contacts} partners</div>
            <div style={{ fontFamily:T.d, fontSize:16, color:C.success }}>{fmtCAD(st.wonVal)}</div>
            {st.top&&<div style={{ fontFamily:T.b, fontSize:10, color:C.muted, marginTop:6 }}>Top: {st.top.name}</div>}
          </Card>)}
        </div>
      </div>
      <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:14 }}>
        <div style={{ fontFamily:T.b, fontSize:10, color:C.muted, letterSpacing:"0.12em", textTransform:"uppercase" }}>Associates ({visible.length})</div>
        <div style={{ display:"flex", gap:10 }}>
          <select value={fStore} onChange={e=>setFStore(e.target.value)} style={{...iSt,width:180,cursor:"pointer"}}><option value="">All Stores</option>{STORES.map(s=><option key={s.id} value={s.id}>{s.brand} – {s.city}</option>)}</select>
          <select value={fRole} onChange={e=>setFRole(e.target.value)} style={{...iSt,width:160,cursor:"pointer"}}><option value="">All Roles</option>{ROLES.map(r=><option key={r.value} value={r.value}>{r.label}</option>)}</select>
        </div>
      </div>
      <Card pad={0}>
        <table style={{ width:"100%", borderCollapse:"collapse" }}>
          <thead><tr style={{ borderBottom:`1px solid ${C.border}` }}><TH>Name</TH><TH>Store</TH><TH>Role</TH><TH>Partners</TH><TH>Referrals</TH><TH>Won Value</TH><TH>Fees</TH><TH>Joined</TH></tr></thead>
          <tbody>
            {visible.length===0?<tr><td colSpan={8}><Empty msg="No users found"/></td></tr>:visible.map(u=>{ const uC=contacts.filter(c=>c.assignedTo===u.id); const uR=referrals.filter(r=>uC.find(c=>c.id===r.contactId)); const wonVal=uR.filter(r=>r.status==="Won").reduce((a,r)=>a+Number(r.dealValue),0); const roleColor={admin:C.danger,manager:C.warning,design_team:C.tasco,associate:C.muted}[u.role]??C.muted;
              return <tr key={u.id} className="row" onClick={()=>setViewUser(u)} style={{ borderBottom:`1px solid ${C.border}22`, cursor:"pointer", transition:"background 0.1s" }}>
                <td style={{ padding:"11px 16px", fontFamily:T.b, fontSize:13, color:C.text, fontWeight:500 }}>{u.name}</td>
                <td style={{ padding:"11px 16px" }}><StorePill storeId={u.store}/></td>
                <TD><Badge color={roleColor}>{ROLES.find(r=>r.value===u.role)?.label}</Badge></TD>
                <TD>{uC.length}</TD><TD>{uR.length}</TD>
                <td style={{ padding:"11px 16px" }}><span style={{ fontFamily:T.d, fontSize:15, color:C.success }}>{fmtCAD(wonVal)}</span></td>
                <td style={{ padding:"11px 16px" }}><span style={{ fontFamily:T.d, fontSize:15, color:C.gold }}>{fmtCAD(wonVal*FEE_RATE)}</span></td>
                <TD muted>{fmtDate(u.createdAt)}</TD>
              </tr>;
            })}
          </tbody>
        </table>
      </Card>
      {viewUser&&<AssocModal u={viewUser} onClose={()=>setViewUser(null)} />}
    </div>
  );
}

// ══════════════════════════════════════════════════════════════════════════════
// APP SHELL
// ══════════════════════════════════════════════════════════════════════════════
function AppShell({ user, onLogout }) {
  const [page,setPage]=useState("dashboard");
  const [contacts,setContacts]=useState([]); const [activities,setActivities]=useState([]);
  const [referrals,setReferrals]=useState([]); const [users,setUsers]=useState([]);
  const [selected,setSelected]=useState(null);

  useEffect(()=>{
    (async()=>{
      const [{ data:c },{ data:a },{ data:r },{ data:u }] = await Promise.all([
        supabase.from("contacts").select("*"),
        supabase.from("activities").select("*"),
        supabase.from("referrals").select("*"),
        supabase.from("profiles").select("*"),
      ]);
      setContacts(c??[]); setActivities(a??[]); setReferrals(r??[]); setUsers(u??[]);
    })();
  },[]);

  const canAdmin=isAdmin(user); const navId=page==="contact-detail"?"contacts":page; const st=getStore(user.store);
  const NAV=[{id:"dashboard",label:"Dashboard",icon:"◈"},{id:"contacts",label:"Trade Partners",icon:"◉"},{id:"referrals",label:"Referrals",icon:"◎"},{id:"activities",label:"Activity Log",icon:"◌"},{id:"leaderboard",label:"Leaderboard",icon:"◆"},...(canAdmin?[{id:"team",label:"Team & Stores",icon:"◐"}]:[])];

  return (
    <div style={{ display:"flex", minHeight:"100vh", background:C.bg }}>
      <aside style={{ width:232, background:C.surface, borderRight:`1px solid ${C.border}`, display:"flex", flexDirection:"column", flexShrink:0 }}>
        <div style={{ padding:"26px 22px 22px", borderBottom:`1px solid ${C.border}` }}>
          <div style={{ fontFamily:T.d, fontSize:11, letterSpacing:"0.4em", color:C.gold, textTransform:"uppercase", marginBottom:10 }}>Trade CRM</div>
          <div style={{ display:"flex", gap:6, alignItems:"baseline" }}><span style={{ fontFamily:T.d, fontSize:18, color:C.text, fontWeight:400 }}>Goemans</span><span style={{ color:C.border, fontSize:14 }}>·</span><span style={{ fontFamily:T.d, fontSize:18, color:C.tasco, fontWeight:400 }}>Tasco</span></div>
        </div>
        <nav style={{ padding:"14px 10px", flex:1 }}>
          {NAV.map(n=><button key={n.id} onClick={()=>setPage(n.id)} className="nav-link" style={{ display:"flex", alignItems:"center", gap:10, width:"100%", padding:"9px 12px", borderRadius:5, marginBottom:2, cursor:"pointer", background:navId===n.id?C.s3:"transparent", border:`1px solid ${navId===n.id?C.border:"transparent"}`, transition:"all 0.15s" }}><span style={{ fontSize:11, color:navId===n.id?C.gold:C.muted }}>{n.icon}</span><span style={{ fontFamily:T.b, fontSize:13, color:navId===n.id?C.text:C.muted }}>{n.label}</span></button>)}
        </nav>
        <div style={{ padding:"14px 16px", borderTop:`1px solid ${C.border}` }}>
          <div style={{ fontFamily:T.b, fontSize:13, color:C.text, marginBottom:2 }}>{user.name}</div>
          <div style={{ fontFamily:T.b, fontSize:11, color:C.muted, marginBottom:3 }}>{st?<><span style={{ color:st.brand==="Tasco"?C.tasco:C.gold }}>{st.brand}</span> — {st.city}</>:"—"}</div>
          <div style={{ fontFamily:T.b, fontSize:10, color:C.dim, letterSpacing:"0.08em", textTransform:"uppercase", marginBottom:12 }}>{ROLES.find(r=>r.value===user.role)?.label}</div>
          <Btn variant="ghost" size="sm" onClick={onLogout} full>Sign Out</Btn>
        </div>
      </aside>
      <main style={{ flex:1, overflow:"auto" }}>
        {page==="dashboard"    &&<Dashboard      user={user} contacts={contacts} referrals={referrals} activities={activities} />}
        {page==="contacts"     &&<ContactsPage   user={user} contacts={contacts} setContacts={setContacts} referrals={referrals} activities={activities} onSelect={c=>{setSelected(c);setPage("contact-detail");}} />}
        {page==="contact-detail"&&selected       &&<ContactDetail user={user} contact={selected} activities={activities} setActivities={setActivities} referrals={referrals} setReferrals={setReferrals} onBack={()=>setPage("contacts")} />}
        {page==="referrals"    &&<ReferralsPage  user={user} contacts={contacts} referrals={referrals} setReferrals={setReferrals} />}
        {page==="activities"   &&<ActivitiesPage user={user} contacts={contacts} activities={activities} />}
        {page==="leaderboard"  &&<LeaderboardPage user={user} users={users} contacts={contacts} referrals={referrals} activities={activities} />}
        {page==="team"&&canAdmin&&<TeamPage      user={user} users={users} contacts={contacts} referrals={referrals} activities={activities} />}
      </main>
    </div>
  );
}

// ══════════════════════════════════════════════════════════════════════════════
// ROOT
// ══════════════════════════════════════════════════════════════════════════════
export default function App() {
  const [user,setUser]=useState(null); const [ready,setReady]=useState(false);

  useEffect(()=>{
    injectStyles();
    supabase.auth.getSession().then(({ data:{ session } })=>{
      if(session) {
        supabase.from("profiles").select("*").eq("id",session.user.id).single()
          .then(({ data })=>{ if(data) setUser(data); setReady(true); });
      } else { setReady(true); }
    });
    const { data:{ subscription } } = supabase.auth.onAuthStateChange((_,session)=>{
      if(!session) setUser(null);
    });
    return ()=>subscription.unsubscribe();
  },[]);

  async function logout() { await supabase.auth.signOut(); setUser(null); }

  if(!ready) return <div style={{ minHeight:"100vh", background:C.bg, display:"flex", alignItems:"center", justifyContent:"center" }}><div style={{ fontFamily:T.d, fontSize:16, color:"#C8A86B33", letterSpacing:"0.4em" }}>LOADING</div></div>;
  return user?<AppShell user={user} onLogout={logout} />:<AuthPage onLogin={setUser} />;
}

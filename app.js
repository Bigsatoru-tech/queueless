// ===== Data layer: Supabase (replaces the old localStorage version) =====
let BID = null;   // id of the business whose queue this page shows
let ME = null;    // id of the signed-in user (owner or anonymous customer)
let STATE = { loaded:false, last:0, paused:false, settings:{name:'My Business', mins:1}, tickets:[] };
const PAGE = (location.pathname.split('/').pop() || 'index.html').replace('.html','');
const ADMIN_PAGES = ['dashboard','manage','settings','analytics'];
const PUBLIC_PAGES = ['customer','display'];

function load(){ return STATE; }

async function refresh(){
  if(!BID) return;
  const [b, t] = await Promise.all([
    sb.from('businesses').select('*').eq('id', BID).single(),
    sb.from('tickets').select('id,number,status,customer_id').eq('business_id', BID).neq('status','left').order('number')
  ]);
  if(b.error || t.error){ console.error(b.error || t.error); return; }
  STATE = { loaded:true, last:b.data.last_ticket, paused:b.data.paused,
    settings:{ name:b.data.name, mins:b.data.avg_mins },
    tickets:t.data.map(x => ({ id:x.id, n:x.number, status:x.status, mine:x.customer_id })) };
  render();
}

async function start(){
  if(ADMIN_PAGES.includes(PAGE)){
    const { data:{ session } } = await sb.auth.getSession();
    if(!session || session.user.is_anonymous){ location.href = 'login.html'; return; }
    ME = session.user.id;
    const { data:biz } = await sb.from('businesses').select('id').eq('owner_id', ME).maybeSingle();
    if(!biz){ await sb.auth.signOut(); alert('No business found for this account. Please sign up.'); location.href = 'signup.html'; return; }
    BID = biz.id;
  } else if(PUBLIC_PAGES.includes(PAGE)){
    BID = new URLSearchParams(location.search).get('b');
    if(!BID){ document.body.innerHTML = '<p style="padding:40px;text-align:center">This queue link is missing its business ID.</p>'; return; }
    let { data:{ session } } = await sb.auth.getSession();
    if(!session) ({ data:{ session } } = await sb.auth.signInAnonymously());
    ME = session && session.user.id;
  } else return;

  await refresh();
  if(!STATE.loaded && PUBLIC_PAGES.includes(PAGE)){
    document.body.innerHTML = '<p style="padding:40px;text-align:center">Queue not found. Check the link.</p>'; return; }
  sb.channel('ql-' + BID)
    .on('postgres_changes', { event:'*', schema:'public', table:'tickets', filter:'business_id=eq.' + BID }, refresh)
    .on('postgres_changes', { event:'*', schema:'public', table:'businesses', filter:'id=eq.' + BID }, refresh)
    .subscribe();
  setInterval(refresh, 10000);   // backup in case a live update is missed
}

// ===== Actions =====
const run = async p => { const { error } = await p; if(error){ console.error(error); alert(error.message); } await refresh(); };
function join(){ return run(sb.rpc('join_queue', { b:BID })); }
function leaveMine(id){ return run(sb.rpc('leave_queue', { t:id })); }
function skipOne(n){ return run(sb.from('tickets').update({ status:'skipped' }).eq('business_id', BID).eq('number', n)); }
function callNext(){ if(STATE.paused) return alert('Queue is paused'); return run(sb.rpc('call_next', { b:BID })); }
function complete(){ return run(sb.from('tickets').update({ status:'done' }).eq('business_id', BID).eq('status','serving')); }
function skip(){ return run(sb.from('tickets').update({ status:'skipped' }).eq('business_id', BID).eq('status','serving')); }
function togglePause(){ return run(sb.from('businesses').update({ paused:!STATE.paused }).eq('id', BID)); }
function saveSettings(name, mins){ return run(sb.from('businesses').update({ name, avg_mins:mins }).eq('id', BID)); }
async function restartQueue(){
  await sb.from('tickets').delete().eq('business_id', BID);
  return run(sb.from('businesses').update({ last_ticket:0, paused:false }).eq('id', BID));
}
async function logOut(){ await sb.auth.signOut(); location.href = 'login.html'; }

// ===== Helpers and shared UI (unchanged) =====
const by = (d,s) => d.tickets.filter(t => t.status === s);
const code = n => 'A' + String(n).padStart(3,'0');
const svg = d => `<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="${d}"/></svg>`;
const LOGO = '<svg class="logo" viewBox="0 0 48 48"><defs><linearGradient id="qg" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#2f6bff"/><stop offset="1" stop-color="#0b1560"/></linearGradient></defs><circle cx="23" cy="23" r="22" fill="url(#qg)"/><circle cx="23" cy="22" r="12" fill="none" stroke="#fff" stroke-width="4"/><path d="M28 28Q34 38 44 39" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round"/><g fill="#fff"><circle cx="18" cy="22" r="2"/><circle cx="23" cy="22" r="2"/><circle cx="28" cy="22" r="2"/></g></svg>';
function sidebar(page){
  const links = [
    ['dashboard','Dashboard','M3 11l9-8 9 8M5 10v10h14V10'],
    ['manage','Manage Queue','M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01'],
    ['settings','Settings','M4 6h16M4 12h16M4 18h16M9 4v4M15 10v4M7 16v4'],
    ['analytics','Analytics','M5 20V11M12 20V4M19 20v-6'],
    ['login','Logout','M10 4H4v16h6M16 8l4 4-4 4M20 12H9']
  ];
  document.body.insertAdjacentHTML('afterbegin', `<nav class="side"><b>${LOGO}<span>QueueLess</span></b>` +
    links.map(([f,l,d]) => `<a class="${f===page?'on':''}" href="${f}.html"${f==='login'?' onclick="logOut();return false"':''}>${svg(d)}<span>${l}</span></a>`).join('') + '</nav>');
        links.map(([f,l,d]) => `<a class="${f===page?'on':''}" href="${f}.html"${f==='login'?' onclick="logOut();return false"':''}>${svg(d)}<span>${l}</span></a>`).join('') + '</nav>';
  const nav = document.querySelector('.side');
  nav.querySelector('b').addEventListener('click', e => { e.stopPropagation(); nav.classList.toggle('open'); });
  document.addEventListener('click', e => { if(!nav.contains(e.target)) nav.classList.remove('open'); });
}
addEventListener('DOMContentLoaded', () => {
  document.querySelector('.phone')?.insertAdjacentHTML('afterbegin', `<h2>${LOGO} QueueLess</h2>`);
  const title = document.querySelector('.screen h2');
  if (title) title.innerHTML = LOGO + ' QueueLess';
});
const stat = (label,v,path) => `<div class="box stat">${path?`<i>${svg(path)}</i>`:''}<div>${label}<strong>${v}</strong></div></div>`;
function stats(){ const d=load(), w=by(d,'waiting');
  return stat('Waiting',w.length) + stat('Next ticket',w[0]?code(w[0].n):'None') +
  stat('Est. wait',w.length*d.settings.mins+' min') + stat('Served',by(d,'done').length); }
function rows(list){
  if(!list.length) return '<p class="empty">🎫 No tickets here yet</p>';
  return '<table><tr><th>Ticket</th><th>Status</th></tr>' + list.map(t =>
    `<tr><td>${code(t.n)}</td><td><span class="pill ${t.status}">${t.status}</span></td></tr>`).join('') + '</table>';
}
addEventListener('DOMContentLoaded', () => start());
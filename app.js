// Fake data for now. Backend: replace load() and save() with API calls.
const fresh = {last:47, paused:false, settings:{name:'My Business', mins:1},
  tickets:Array.from({length:47},(_,i)=>({n:i+1, status:i<42?'done':'waiting'}))};
function load(){ return JSON.parse(localStorage.getItem('ql2')) || structuredClone(fresh); }
function save(d){ localStorage.setItem('ql2', JSON.stringify(d)); render(); }
function skipOne(n){ const d=load(); d.tickets.find(t=>t.n===n).status='skipped'; save(d); }
const by = (d,s) => d.tickets.filter(t => t.status === s);
const code = n => 'A' + String(n).padStart(3,'0');
function join(){ const d=load(); d.tickets.push({n:++d.last, status:'waiting'}); save(d); return d.last; }
function finish(d,status){ by(d,'serving').forEach(t => t.status=status); }
function callNext(){ const d=load(); if(d.paused) return alert('Queue is paused');
  finish(d,'done'); const t=by(d,'waiting')[0]; if(t) t.status='serving'; save(d); }
function complete(){ const d=load(); finish(d,'done'); save(d); }
function skip(){ const d=load(); finish(d,'skipped'); save(d); }
function togglePause(){ const d=load(); d.paused=!d.paused; save(d); }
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
    links.map(([f,l,d]) => `<a class="${f===page?'on':''}" href="${f}.html">${svg(d)}<span>${l}</span></a>`).join('') + '</nav>');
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
addEventListener('storage', () => render());
addEventListener('DOMContentLoaded', () => render());
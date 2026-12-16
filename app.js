(function(){
'use strict';
const D = window.ARCHIVE;
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const ARTISTS = ['윤민','존비킴','김승빈','채도현','터치드','전 멤버'];
const COLOR = {'윤민':'var(--a-yunmin)','존비킴':'var(--a-johnbe)','김승빈':'var(--a-seungbin)','채도현':'var(--a-dohyun)','터치드':'var(--a-touched)','전 멤버':'var(--a-all)'};
const KINDS = ['글','사진','영상','답글'];
const TABS = ['posts','mailbox','schedule','info'];
const PAGE = 48;
const DOW = ['일','월','화','수','목','금','토'];

const posts = D.posts;                    // oldest → newest
const sched = D.schedule;
const byId = new Map(posts.map((p,i)=>[p.id,i]));
const schedById = new Map(sched.map((s,i)=>[s.id,i]));
const fmtDate = d => d.replaceAll('-','.');
const pad = n => String(n).padStart(2,'0');
const dot = a => `<i class="dot" style="background:${COLOR[a]||'var(--a-all)'}" title="${esc(a)}"></i>`;
const names = arr => '<span class="names">'+arr.map(a=>`<span>${dot(a)}${esc(a)}</span>`).join('')+'</span>';
const postsByDay = {}; posts.forEach(p=>{(postsByDay[p.date] ||= []).push(p);});
const schedByDay = {}; sched.forEach(s=>{(schedByDay[s.date] ||= []).push(s);});

/* hidden search text: what the screenshots say + keywords, never shown */
const norm = s => String(s||'').toLowerCase().replace(/\s+/g,'');
const hay = posts.map(p => norm([p.q, p.kw, (p.text||[]).join(' '), p.date, fmtDate(p.date), p.title, p.artists.join(' '), p.kinds.join(' ')].join(' ')));

/* ---------- state from hash ---------- */
let state = {tab:'posts', artist:new Set(), kind:new Set(), month:'', sort:'new', ym:'', q:'', post:''};
let lastListHash = '#/posts';

function parseHash(){
  const h = location.hash.slice(1) || '/posts';
  const [rawPath, query=''] = h.split('?');
  const path = decodeURIComponent(rawPath);
  const q = new URLSearchParams(query);
  const seg = path.split('/').filter(Boolean);
  if (seg[0]==='s' && schedById.has(seg[1])) return {...state, sched:seg[1], post:''};
  if (seg[0]==='p' && byId.has(seg[1])) return {...state, tab:'posts', post:seg[1], sched:''};
  const s = {tab:'posts', artist:new Set(), kind:new Set(), month:'', sort:'new', ym:'', q:'', post:''};
  if (TABS.includes(seg[0])) s.tab = seg[0];
  (q.get('artist')||'').split(',').filter(a=>ARTISTS.includes(a)).forEach(a=>s.artist.add(a));
  (q.get('kind')||'').split(',').filter(k=>KINDS.includes(k)).forEach(k=>s.kind.add(k));
  if (/^\d{4}-\d{2}$/.test(q.get('month')||'')) s.month = q.get('month');
  if (q.get('sort')==='old') s.sort = 'old';
  if (/^\d{4}-\d{2}$/.test(q.get('ym')||'')) s.ym = q.get('ym');
  s.q = (q.get('q')||'').slice(0,60);
  return s;
}
function listHash(s){
  if (s.tab==='mailbox') return '#/mailbox';
  if (s.tab==='info') return '#/info';
  if (s.tab==='schedule') return '#/schedule' + (s.ym ? '?ym='+s.ym : '');
  const q = new URLSearchParams();
  if (s.artist.size) q.set('artist',[...s.artist].join(','));
  if (s.kind.size) q.set('kind',[...s.kind].join(','));
  if (s.month) q.set('month',s.month);
  if (s.sort==='old') q.set('sort','old');
  if (s.q) q.set('q',s.q);
  const qs = q.toString();
  return '#/posts' + (qs ? '?'+qs : '');
}
function go(s, replace){ const h = listHash(s); if (replace) location.replace(h); else location.hash = h; }
const listState = () => ({...state, artist:new Set(state.artist), kind:new Set(state.kind), tab:'posts'});

/* ---------- timeline: one bar per month, height = posts that month ---------- */
const months = [];
(function(){
  const first = posts[0].date.slice(0,7), last = posts[posts.length-1].date.slice(0,7);
  let [y,m] = first.split('-').map(Number);
  const cnt = {}; posts.forEach(p=>{const k=p.date.slice(0,7); cnt[k]=(cnt[k]||0)+1;});
  while (true){ const k = `${y}-${pad(m)}`; months.push([k,cnt[k]||0]); if (k===last) break; m++; if (m>12){m=1;y++;} }
  const max = Math.max(...months.map(x=>x[1]));
  const A=[0xff,0x85,0x4c], B=[0xff,0xb0,0x41];
  const col = t => 'rgb('+A.map((a,i)=>Math.round(a+(B[i]-a)*t)).join(',')+')';
  $('#timeline').innerHTML = months.map(([k,n],i)=>{
    const [yy,mm] = k.split('-');
    const yr = mm==='01' ? `<span class="yr">${yy}</span>` : '';
    return `<button type="button" data-month="${k}" aria-label="${yy}년 ${+mm}월, 게시글 ${n}개" ${n?'':'disabled'}><i style="height:${n?Math.max(5,n/max*100):4}%;background:${col(i/(months.length-1))}"></i><span class="tip">${yy}.${mm} · ${n}개</span>${yr}</button>`;
  }).join('');
})();
$('#timeline').addEventListener('click', e=>{
  const b = e.target.closest('button[data-month]'); if (!b) return;
  const s = listState();
  s.month = state.month===b.dataset.month && state.tab==='posts' ? '' : b.dataset.month;
  go(s);
  $('.tabs').scrollIntoView({block:'start'});
});

/* ---------- mini calendar: pick a day, see its counts ---------- */
const lastDay = posts[posts.length-1].date;
let mini = {sel:lastDay, ym:lastDay.slice(0,7)};
const MON = ['JAN','FEB','MAR','APR','MAY','JUN','JUL','AUG','SEP','OCT','NOV','DEC'];
const yearsAll = []; for (let y=+posts[0].date.slice(0,4); y<=+lastDay.slice(0,4); y++) yearsAll.push(String(y));
function renderMini(){
  const [y,m] = mini.ym.split('-').map(Number);
  $('#mini-years').innerHTML = yearsAll.map(v=>`<button type="button" data-y="${v}" aria-pressed="${v===String(y)}">${v}</button>`).join('');
  $('#mini-months').innerHTML = MON.map((v,i)=>`<button type="button" data-m="${i+1}" aria-pressed="${i+1===m}" aria-label="${i+1}월">${v}</button>`).join('');
  const first = new Date(y,m-1,1), lead = (first.getDay()+6)%7, days = new Date(y,m,0).getDate(), prevDays = new Date(y,m-1,0).getDate();
  let h = ['M','T','W','T','F','S','S'].map((d,i)=>`<span class="wd${i===6?' sun':''}" aria-hidden="true">${d}</span>`).join('');
  for (let i=lead; i>0; i--) h += `<span class="d" aria-hidden="true">${prevDays-i+1}</span>`;
  for (let d=1; d<=days; d++){
    const key = `${y}-${pad(m)}-${pad(d)}`;
    const np = (postsByDay[key]||[]).length, ns = (schedByDay[key]||[]).length;
    h += `<button type="button" data-d="${key}" class="${np||ns?'has':''}" aria-pressed="${key===mini.sel}" aria-label="${m}월 ${d}일, 게시글 ${np}개, 스케줄 ${ns}개">${d}</button>`;
  }
  const tail = (7-(lead+days)%7)%7; for (let i=1;i<=tail;i++) h += `<span class="d" aria-hidden="true">${i}</span>`;
  $('#mini-grid').innerHTML = h;
  const ps = postsByDay[mini.sel]||[], ss = schedByDay[mini.sel]||[];
  const setCount = (el, n, href, label) => { el.querySelector('b').textContent = n; if (n){ el.href = href; el.removeAttribute('aria-disabled'); el.title = label; } else { el.removeAttribute('href'); el.setAttribute('aria-disabled','true'); el.title = ''; } };
  setCount($('#mini-posts'), ps.length, ps.length?'#/p/'+ps[0].id:'', '이 날의 게시글 보기');
  setCount($('#mini-sched'), ss.length, ss.length?'#/s/'+ss[0].id:'', '이 날의 스케줄 보기');
  const [sy,sm,sd] = mini.sel.split('-').map(Number);
  $('#mini-day').textContent = `${sy}.${pad(sm)}.${pad(sd)} (${DOW[new Date(sy,sm-1,sd).getDay()]})`;
}
$('#mini-years').addEventListener('click', e=>{ const b=e.target.closest('[data-y]'); if(!b) return; mini.ym = `${b.dataset.y}-${mini.ym.slice(5)}`; renderMini(); });
$('#mini-months').addEventListener('click', e=>{ const b=e.target.closest('[data-m]'); if(!b) return; mini.ym = `${mini.ym.slice(0,4)}-${pad(b.dataset.m)}`; renderMini(); });
$('#mini-grid').addEventListener('click', e=>{ const b=e.target.closest('[data-d]'); if(!b) return; mini.sel = b.dataset.d; renderMini(); $(`#mini-grid [data-d="${mini.sel}"]`).focus(); });
renderMini();

/* ---------- filters & search ---------- */
$('#f-artist').innerHTML = ARTISTS.map(a=> a==='전 멤버'
  ? `<button type="button" class="chip only-dot" data-artist="${a}" aria-pressed="false" aria-label="전 멤버" title="전 멤버"><i class="dot" style="background:${COLOR[a]}"></i></button>`
  : `<button type="button" class="chip" data-artist="${a}" aria-pressed="false"><i class="dot" style="background:${COLOR[a]}"></i>${a}</button>`).join('');
$('#f-kind').innerHTML = KINDS.map(k=>`<button type="button" class="chip kind" data-kind="${k}" aria-pressed="false">${k}</button>`).join('');
$('#f-artist').addEventListener('click', e=>{const b=e.target.closest('[data-artist]'); if(!b)return; const s=listState(); s.artist.has(b.dataset.artist)?s.artist.delete(b.dataset.artist):s.artist.add(b.dataset.artist); go(s);});
$('#f-kind').addEventListener('click', e=>{const b=e.target.closest('[data-kind]'); if(!b)return; const s=listState(); s.kind.has(b.dataset.kind)?s.kind.delete(b.dataset.kind):s.kind.add(b.dataset.kind); go(s);});
$('#f-month').addEventListener('click', ()=>go({...listState(), month:''}));
$('#f-sort').addEventListener('click', ()=>go({...listState(), sort: state.sort==='new'?'old':'new'}));
let qTimer;
$('#q').addEventListener('input', ()=>{ clearTimeout(qTimer); qTimer = setTimeout(()=>go({...listState(), q:$('#q').value.trim()}, true), 220); });
$('#f-search').addEventListener('submit', e=>{ e.preventDefault(); clearTimeout(qTimer); go({...listState(), q:$('#q').value.trim()}, true); $('#q').blur(); });

function filtered(){
  const nq = norm(state.q);
  const terms = state.q.trim().split(/\s+/).map(norm).filter(Boolean);
  const showAll = state.artist.has('전 멤버');
  let list = posts.filter((p,i) =>
    (showAll || !p.artists.includes('전 멤버')) &&
    (!state.artist.size || p.artists.some(a=>state.artist.has(a))) &&
    (!state.kind.size || p.kinds.some(k=>state.kind.has(k))) &&
    (!state.month || p.date.startsWith(state.month)) &&
    (!nq || hay[i].includes(nq) || terms.every(t=>hay[i].includes(t))));
  if (state.sort==='new') list = list.slice().reverse();
  return list;
}

/* ---------- post cards ---------- */
let current = [], shown = 0;
function card(p){
  const vids = p.media.filter(m=>m.t==='video').length, imgs = p.media.filter(m=>m.t==='image').length, yts = p.media.filter(m=>m.t==='youtube').length;
  const badge = [imgs>1?`사진 ${imgs}`:'', vids?`영상 ${vids}`:'', yts?'유튜브':''].filter(Boolean).join(' · ');
  return `<li><a href="#/p/${p.id}" aria-label="${fmtDate(p.date)} ${esc(p.title)}, ${esc(p.artists.join(', '))}">
    <span class="d">${fmtDate(p.date)}</span>
    <span class="t">${esc(p.title)}<span class="dots">${p.artists.map(dot).join('')}</span></span>
    <span class="th">${p.thumb?`<img src="${p.thumb}" alt="" loading="lazy" decoding="async">`:''}${badge?`<span class="badge">${badge}</span>`:''}</span></a></li>`;
}
function renderMore(){
  const next = current.slice(shown, shown+PAGE);
  $('#grid').insertAdjacentHTML('beforeend', next.map(card).join(''));
  shown += next.length;
}
function renderPosts(){
  document.querySelectorAll('#f-artist .chip').forEach(b=>b.setAttribute('aria-pressed', state.artist.has(b.dataset.artist)));
  document.querySelectorAll('#f-kind .chip').forEach(b=>b.setAttribute('aria-pressed', state.kind.has(b.dataset.kind)));
  if (document.activeElement!==$('#q')) $('#q').value = state.q;
  const fm = $('#f-month');
  fm.hidden = !state.month;
  if (state.month){ const [y,m]=state.month.split('-'); fm.textContent = `${y}년 ${+m}월만 보는 중 ✕`; }
  $('#f-sort').textContent = state.sort==='new' ? '오래된 순으로 보기' : '최신 순으로 보기';
  document.querySelectorAll('#timeline button').forEach(b=>b.classList.toggle('on', b.dataset.month===state.month));
  current = filtered(); shown = 0;
  $('#grid').innerHTML = '';
  const total = state.artist.has('전 멤버') ? posts.length : posts.filter(p=>!p.artists.includes('전 멤버')).length;
  $('#post-count').textContent = current.length===total ? `게시글 ${total}개` : `게시글 ${current.length}개 / 전체 ${total}개`;
  if (!current.length) $('#grid').innerHTML = state.q
    ? `<li class="empty">"${esc(state.q)}"에 맞는 게시글이 없어요. 다른 단어로 찾거나 걸어 둔 필터를 풀어 보세요.</li>`
    : '<li class="empty">조건에 맞는 게시글이 없어요. 위에서 고른 필터를 하나씩 풀어 보세요.</li>';
  renderMore();
}
new IntersectionObserver(es=>{ if (es[0].isIntersecting && state.tab==='posts' && shown<current.length) renderMore(); }, {rootMargin:'900px'}).observe($('#more'));

/* ---------- mailbox with a simple player ---------- */
const ICON = {
  play:'<svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true"><path d="M5 2.5v17l14-8.5z"/></svg>',
  pause:'<svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true"><path d="M5 3h4v16H5zM13 3h4v16h-4z"/></svg>',
  vol:'<svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true"><path d="M3 7.5h3.2L11 3.5v13l-4.8-4H3z"/><path d="M13.5 6.5a5 5 0 0 1 0 7M15.8 4.3a8 8 0 0 1 0 11.4" fill="none" stroke="#fffcff" stroke-width="1.6" stroke-linecap="round"/></svg>',
  mute:'<svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true"><path d="M3 7.5h3.2L11 3.5v13l-4.8-4H3z"/><path d="m13.5 7.5 5 5m0-5-5 5" fill="none" stroke="#fffcff" stroke-width="1.6" stroke-linecap="round"/></svg>',
  more:'<svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="4" r="1.8"/><circle cx="10" cy="10" r="1.8"/><circle cx="10" cy="16" r="1.8"/></svg>'
};
const mmss = s => `${Math.floor(s/60)}:${pad(Math.floor(s%60))}`;
$('#mail').innerHTML = D.mailbox.map((m,i)=>`<li>
  <h3>${esc(m.title)}</h3>
  <p class="who">${dot(m.artist)}${esc(m.artist)}</p>
  <div class="player" data-i="${i}">
    <button type="button" class="pp" aria-label="${esc(m.title)} 재생">${ICON.play}</button>
    <input type="range" min="0" max="${m.dur}" step="0.1" value="0" aria-label="재생 위치">
    <button type="button" class="vol" aria-label="소리 끄기">${ICON.vol}</button>
    <a class="dl" href="${m.src}" download="${esc('터치드_사서함_'+m.title.replace(/[^0-9A-Za-z가-힣]+/g,'_'))}.mp3" aria-label="${esc(m.title)} 내려받기" title="내려받기">${ICON.more}</a>
    <span class="time">0:00/${mmss(m.dur)}</span>
    <audio preload="none" src="${m.src}"></audio>
  </div></li>`).join('');
document.querySelectorAll('.player').forEach(pl=>{
  const a = pl.querySelector('audio'), pp = pl.querySelector('.pp'), r = pl.querySelector('input'), t = pl.querySelector('.time'), v = pl.querySelector('.vol');
  const dur = () => a.duration && isFinite(a.duration) ? a.duration : +r.max;
  const paint = () => { const p = a.currentTime/dur()*100||0; r.style.setProperty('--p', p+'%'); t.textContent = `${mmss(a.currentTime)}/${mmss(dur())}`; };
  pp.onclick = () => a.paused ? a.play() : a.pause();
  a.addEventListener('play', ()=>{ pp.innerHTML = ICON.pause; pp.setAttribute('aria-label', pp.getAttribute('aria-label').replace('재생','일시정지')); });
  a.addEventListener('pause', ()=>{ pp.innerHTML = ICON.play; pp.setAttribute('aria-label', pp.getAttribute('aria-label').replace('일시정지','재생')); });
  a.addEventListener('timeupdate', ()=>{ if (document.activeElement!==r) r.value = a.currentTime; paint(); });
  a.addEventListener('loadedmetadata', ()=>{ r.max = dur(); paint(); });
  r.addEventListener('input', ()=>{ a.currentTime = +r.value; paint(); });
  v.onclick = () => { a.muted = !a.muted; v.innerHTML = a.muted?ICON.mute:ICON.vol; v.setAttribute('aria-label', a.muted?'소리 켜기':'소리 끄기'); };
});
document.addEventListener('play', e=>{ document.querySelectorAll('audio,video').forEach(a=>{ if(a!==e.target) a.pause(); }); }, true);

/* ---------- schedule calendar ---------- */
const ymList = [...new Set([...sched.map(s=>s.date.slice(0,7)), ...months.map(m=>m[0])])].sort();
const years = [...new Set(ymList.map(x=>x.slice(0,4)))];
$('#cal-year').innerHTML = years.map(y=>`<option>${y}</option>`).join('');
$('#cal-mon').innerHTML = Array.from({length:12},(_,i)=>`<option value="${pad(i+1)}">${i+1}월</option>`).join('');
const firstWithSched = sched.length ? sched[0].date.slice(0,7) : ymList[0];
function shiftYm(ym,d){ let [y,m]=ym.split('-').map(Number); m+=d; while(m>12){m-=12;y++;} while(m<1){m+=12;y--;} return `${y}-${pad(m)}`; }
function evLink(s){
  const c = COLOR[s.artists[0]]||'var(--a-all)';
  const t = esc(s.title), who = s.artists.join(', ');
  return `<a class="ev" style="border-color:${c}" href="#/s/${s.id}" title="${t} (${esc(who)})">${t}</a>`;
}
function renderSchedule(){
  const ym = state.ym || firstWithSched;
  const [y,m] = ym.split('-').map(Number);
  $('#cal-title').textContent = `${y}년 ${m}월`;
  $('#cal-year').value = String(y); $('#cal-mon').value = pad(m);
  const first = new Date(y, m-1, 1), startDow = (first.getDay()+6)%7, days = new Date(y, m, 0).getDate();
  let html = ['월','화','수','목','금','토','일'].map(d=>`<div class="dow">${d}</div>`).join('');
  for (let i=0;i<startDow;i++) html += '<div class="day out"></div>';
  for (let d=1; d<=days; d++){
    const key = `${ym}-${pad(d)}`;
    const evs = schedByDay[key]||[], ps = postsByDay[key]||[];
    html += `<div class="day"><div class="day-top"><span class="num">${d}</span>`
      + (ps.length?`<a class="pc" href="#/p/${ps[0].id}" title="이 날의 게시글 ${ps.length}개" aria-label="${m}월 ${d}일 게시글 ${ps.length}개"><img src="icons/posts.svg" alt="">${ps.length}</a>`:'')
      + (evs.length?`<a class="sc" href="#/s/${evs[0].id}" title="이 날의 스케줄 ${evs.length}개" aria-label="${m}월 ${d}일 스케줄 ${evs.length}개"><img src="icons/schedule.svg" alt="">${evs.length}</a>`:'')
      + `</div>${evs.map(evLink).join('')}</div>`;
  }
  const tail = (7 - (startDow+days)%7) % 7; for (let i=0;i<tail;i++) html += '<div class="day out"></div>';
  $('#cal').innerHTML = html;
  const monthEvs = sched.filter(s=>s.date.startsWith(ym));
  $('#cal-list').innerHTML = monthEvs.length ? monthEvs.map(s=>`<li><time datetime="${s.date}">${+s.date.slice(8)}일 (${DOW[new Date(s.date).getDay()]})</time><div><div class="t"><a href="#/s/${s.id}">${esc(s.title)}</a></div>${names(s.artists)}</div></li>`).join('')
    : '<li class="empty" style="display:block">이 달에는 등록된 스케줄이 없어요. 위의 화살표로 다른 달을 보세요.</li>';
}
$('#cal-prev').onclick = ()=>go({...state, ym: shiftYm(state.ym||firstWithSched,-1)});
$('#cal-next').onclick = ()=>go({...state, ym: shiftYm(state.ym||firstWithSched, 1)});
$('#cal-year').onchange = $('#cal-mon').onchange = ()=>go({...state, ym: `${$('#cal-year').value}-${$('#cal-mon').value}`});

/* ---------- embeds ---------- */
function embed(m){
  if (m.t==='youtube') return `<figure class="media yt"><div class="yt-frame"><iframe src="https://www.youtube-nocookie.com/embed/${esc(m.id)}" title="YouTube 영상" loading="lazy" allow="accelerometer; encrypted-media; gyroscope; picture-in-picture; fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe></div><a class="save" href="${esc(m.url)}" target="_blank" rel="noopener">YouTube에서 보기</a></figure>`;
  return `<p class="ext"><a href="${esc(m.url)}" target="_blank" rel="noopener">${esc(m.url)}</a></p>`;
}
const linkify = t => esc(t).replace(/(https?:\/\/[^\s<]+)/g,'<a href="$1" target="_blank" rel="noopener">$1</a>');
const saveLink = (m, label, fallbackName) => m.orig
  ? `<a class="save" href="${esc(m.orig)}" rel="noopener">원본 ${label} 저장</a>`
  : `<a class="save" href="${m.src}" download="${esc(fallbackName)}">${label} 저장</a>`;

/* ---------- post / schedule dialog ---------- */
const dlg = $('#post');
function openDialog(){ if (!dlg.open) dlg.showModal(); dlg.scrollTop = 0; $('#p-copy').textContent = '링크 복사'; }
function setNav(i, list, prefix, word){
  $('#p-prev').disabled = i===0; $('#p-next').disabled = i===list.length-1;
  $('#p-prev').dataset.href = i>0 ? prefix+list[i-1].id : '';
  $('#p-next').dataset.href = i<list.length-1 ? prefix+list[i+1].id : '';
  $('#p-prev').textContent = '이전 '+word; $('#p-next').textContent = '다음 '+word;
}
function openPost(id){
  const i = byId.get(id), p = posts[i];
  $('#post-who').innerHTML = names(p.artists);
  $('#post-title').textContent = `${fmtDate(p.date)} ${p.title}`;
  $('#post-kinds').textContent = p.kinds.join(', ');
  const base = `터치드_${p.date}_${p.title.replace(/[^0-9A-Za-z가-힣]+/g,'')}`;
  $('#post-media').innerHTML = p.media.map((m,n) => (m.t==='youtube'||m.t==='link') ? embed(m) : `<figure class="media">${m.t==='video'
      ? `<video controls playsinline preload="none" poster="${m.poster}" width="${m.w}" height="${m.h}" src="${m.src}"></video>`
      : `<img src="${m.src}" alt="" width="${m.w}" height="${m.h}" loading="lazy" decoding="async">`}
      ${saveLink(m, m.t==='video'?'영상':'사진', `${base}_${n+1}${m.src.slice(m.src.lastIndexOf('.'))}`)}</figure>`).join('')
    + (p.text||[]).map(t=>`<p>${linkify(t)}</p>`).join('');
  const sameDay = postsByDay[p.date]||[];
  $('#post-day').textContent = sameDay.length>1 ? `같은 날 올라온 게시글 ${sameDay.length}개 중 ${sameDay.indexOf(p)+1}번째` : '';
  setNav(i, posts, '#/p/', '글');
  openDialog();
  document.title = `${fmtDate(p.date)} ${p.title} · 터치드 굿덕 아카이브`;
}
function openSched(id){
  const i = schedById.get(id), s = sched[i];
  $('#post-who').innerHTML = names(s.artists);
  $('#post-title').textContent = s.title;
  $('#post-kinds').textContent = `${fmtDate(s.date)} (${DOW[new Date(s.date).getDay()]}) 스케줄`;
  const base = `터치드_스케줄_${s.date}_${s.title.replace(/[^0-9A-Za-z가-힣]+/g,'').slice(0,30)}`;
  $('#post-media').innerHTML = (s.url ? `<p><a href="${esc(s.url)}" target="_blank" rel="noopener">원래 안내 페이지 열기</a></p>` : '')
    + (s.text||[]).map(t=>`<p>${linkify(t)}</p>`).join('')
    + s.images.map((m,n)=> (m.t==='youtube'||m.t==='link') ? embed(m)
      : `<figure class="media"><img src="${m.src}" alt="" width="${m.w}" height="${m.h}" loading="lazy" decoding="async">${saveLink(m,'사진',`${base}_${n+1}${m.src.slice(m.src.lastIndexOf('.'))}`)}</figure>`).join('');
  const ps = postsByDay[s.date]||[];
  $('#post-day').innerHTML = ps.length ? `이 날 올라온 게시글 ${ps.length}개: ` + ps.map(p=>`<a href="#/p/${p.id}">${esc(p.title)}</a>`).join(', ') : '';
  setNav(i, sched, '#/s/', '스케줄');
  openDialog();
  document.title = `${s.title} · 터치드 굿덕 아카이브`;
}
function closeDialog(){ if (dlg.open) dlg.close(); document.title = '터치드 굿덕 아카이브'; }
$('#p-close').onclick = ()=>{ location.hash = lastListHash; };
dlg.addEventListener('cancel', e=>{ e.preventDefault(); location.hash = lastListHash; });
$('#p-prev').onclick = ()=>{ if ($('#p-prev').dataset.href) location.replace($('#p-prev').dataset.href); };
$('#p-next').onclick = ()=>{ if ($('#p-next').dataset.href) location.replace($('#p-next').dataset.href); };
$('#p-copy').onclick = async ()=>{
  try { await navigator.clipboard.writeText(location.href); $('#p-copy').textContent = '링크를 복사했어요'; }
  catch(e){ $('#p-copy').textContent = '주소창의 링크를 복사해 주세요'; }
};
dlg.addEventListener('keydown', e=>{
  if (e.target.closest('video,audio,input')) return;
  if (e.key==='ArrowLeft') $('#p-prev').click();
  if (e.key==='ArrowRight') $('#p-next').click();
});

/* ---------- router ---------- */
let renderedPosts = '';
function showTab(tab){
  TABS.forEach(t=>{ $('#v-'+t).hidden = t!==tab; });
  document.querySelectorAll('.tabs a').forEach(a=>{ if (a.dataset.tab===tab) a.setAttribute('aria-current','page'); else a.removeAttribute('aria-current'); });
  if (tab==='posts'){ const key = listHash(state); if (renderedPosts!==key){ renderedPosts = key; renderPosts(); } }
  if (tab==='schedule') renderSchedule();
}
function route(){
  const s = parseHash();
  state = s;
  const nothingShown = !document.querySelector('main .panel:not([hidden])');
  if (s.sched){
    if (nothingShown){ state = {...s, tab:'schedule', ym:sched[schedById.get(s.sched)].date.slice(0,7)}; lastListHash = listHash(state); showTab('schedule'); }
    openSched(s.sched);
    return;
  }
  if (s.post){
    if (nothingShown){ lastListHash = '#/posts'; showTab('posts'); }
    openPost(s.post);
    return;
  }
  closeDialog();
  lastListHash = listHash(s);
  showTab(s.tab);
}
window.addEventListener('hashchange', route);
route();
})();

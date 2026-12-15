(function(){
'use strict';
const D = window.ARCHIVE;
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const ARTISTS = ['윤민','존비킴','김승빈','채도현','터치드','전 멤버'];
const COLOR = {'윤민':'var(--a-yunmin)','존비킴':'var(--a-johnbe)','김승빈':'var(--a-seungbin)','채도현':'var(--a-dohyun)','터치드':'var(--a-touched)','전 멤버':'var(--a-all)'};
const KINDS = ['글','사진','영상','답글'];
const PAGE = 48;

const posts = D.posts;                    // sorted oldest → newest
const byId = new Map(posts.map((p,i)=>[p.id,i]));
const schedById = new Map(D.schedule.map((s,i)=>[s.id,i]));
const fmtDate = d => d.replaceAll('-','.');
const names = arr => '<span class="names">'+arr.map(a=>`<span><i class="dot" style="background:${COLOR[a]||'var(--muted)'}"></i>${esc(a)}</span>`).join('')+'</span>';

/* ---------- state from hash ---------- */
let state = {tab:'posts', artist:new Set(), kind:new Set(), month:'', sort:'new', ym:'', post:''};
let lastListHash = '#/posts';

function parseHash(){
  const h = decodeURIComponent(location.hash.slice(1) || '/posts');
  const [path, query=''] = h.split('?');
  const q = new URLSearchParams(query);
  const seg = path.split('/').filter(Boolean);
  const s = {tab:'posts', artist:new Set(), kind:new Set(), month:'', sort:'new', ym:'', post:''};
  if (seg[0]==='s' && schedById.has(seg[1])) { return {...state, sched:seg[1], post:''}; }
  if (seg[0]==='p' && byId.has(seg[1])) { s.post = seg[1]; Object.assign(s, {artist:state.artist, kind:state.kind, month:state.month, sort:state.sort, tab:'posts'}); return s; }
  if (['posts','mailbox','schedule'].includes(seg[0])) s.tab = seg[0];
  (q.get('artist')||'').split(',').filter(a=>ARTISTS.includes(a)).forEach(a=>s.artist.add(a));
  (q.get('kind')||'').split(',').filter(k=>KINDS.includes(k)).forEach(k=>s.kind.add(k));
  if (/^\d{4}-\d{2}$/.test(q.get('month')||'')) s.month = q.get('month');
  if (q.get('sort')==='old') s.sort = 'old';
  if (/^\d{4}-\d{2}$/.test(q.get('ym')||'')) s.ym = q.get('ym');
  return s;
}
function listHash(s){
  if (s.tab==='mailbox') return '#/mailbox';
  if (s.tab==='schedule') return '#/schedule' + (s.ym ? '?ym='+s.ym : '');
  const q = new URLSearchParams();
  if (s.artist.size) q.set('artist',[...s.artist].join(','));
  if (s.kind.size) q.set('kind',[...s.kind].join(','));
  if (s.month) q.set('month',s.month);
  if (s.sort==='old') q.set('sort','old');
  const qs = q.toString();
  return '#/posts' + (qs ? '?'+qs : '');
}
function go(s){ location.hash = listHash(s); }

/* ---------- counts & timeline ---------- */
$('#n-posts').textContent = posts.length;
$('#n-mailbox').textContent = D.mailbox.length;
$('#n-schedule').textContent = D.schedule.length;

const months = [];
(function(){
  const first = posts[0].date.slice(0,7), last = posts[posts.length-1].date.slice(0,7);
  let [y,m] = first.split('-').map(Number);
  const cnt = {}; posts.forEach(p=>{const k=p.date.slice(0,7); cnt[k]=(cnt[k]||0)+1;});
  while (true){ const k = `${y}-${String(m).padStart(2,'0')}`; months.push([k,cnt[k]||0]); if (k===last) break; m++; if (m>12){m=1;y++;} }
  const max = Math.max(...months.map(x=>x[1]));
  $('#timeline').innerHTML = months.map(([k,n])=>{
    const [yy,mm] = k.split('-');
    const yr = (mm==='01') ? `<span class="yr">${yy}</span>` : '';
    return `<button type="button" data-month="${k}" aria-label="${yy}년 ${+mm}월, 게시글 ${n}개" ${n?'':'disabled'}><i style="height:${n?Math.max(4,n/max*100):2}%"></i><span class="tip">${yy}.${mm} · ${n}개</span>${yr}</button>`;
  }).join('');
})();
$('#timeline').addEventListener('click', e=>{
  const b = e.target.closest('button[data-month]'); if (!b) return;
  const s = {...state, tab:'posts', artist:new Set(state.artist), kind:new Set(state.kind)};
  s.month = state.month===b.dataset.month ? '' : b.dataset.month;
  go(s);
  document.querySelector('.tabs').scrollIntoView({block:'start'});
});

/* ---------- filters ---------- */
$('#f-artist').innerHTML = ARTISTS.map(a=>`<button type="button" class="chip" data-artist="${a}" aria-pressed="false"><i class="dot" style="background:${COLOR[a]}"></i>${a}</button>`).join('');
$('#f-kind').innerHTML = KINDS.map(k=>`<button type="button" class="chip" data-kind="${k}" aria-pressed="false">${k}</button>`).join('');
$('#f-artist').addEventListener('click', e=>{const b=e.target.closest('[data-artist]'); if(!b)return; const s={...state,artist:new Set(state.artist)}; s.artist.has(b.dataset.artist)?s.artist.delete(b.dataset.artist):s.artist.add(b.dataset.artist); go(s);});
$('#f-kind').addEventListener('click', e=>{const b=e.target.closest('[data-kind]'); if(!b)return; const s={...state,kind:new Set(state.kind)}; s.kind.has(b.dataset.kind)?s.kind.delete(b.dataset.kind):s.kind.add(b.dataset.kind); go(s);});
$('#f-month').addEventListener('click', ()=>go({...state, month:''}));
$('#f-sort').addEventListener('click', ()=>go({...state, sort: state.sort==='new'?'old':'new'}));

function filtered(){
  let list = posts.filter(p =>
    (!state.artist.size || p.artists.some(a=>state.artist.has(a))) &&
    (!state.kind.size || p.kinds.some(k=>state.kind.has(k))) &&
    (!state.month || p.date.startsWith(state.month)));
  if (state.sort==='new') list = list.slice().reverse();
  return list;
}

/* ---------- grid with incremental loading ---------- */
let current = [], shown = 0;
function card(p){
  const vids = p.media.filter(m=>m.t==='video').length, imgs = p.media.filter(m=>m.t==='image').length, yts = p.media.filter(m=>m.t==='youtube').length;
  const badge = [imgs>1?`사진 ${imgs}`:'', vids?`영상 ${vids}`:'', yts?'유튜브':''].filter(Boolean).join(' · ');
  return `<li><a href="#/p/${p.id}"><div class="th">${p.thumb?`<img src="${p.thumb}" alt="" loading="lazy" decoding="async">`:''}${badge?`<span class="badge">${badge}</span>`:''}</div>
  <div class="meta"><b>${esc(p.title)}</b><span>${fmtDate(p.date)}</span>${names(p.artists)}</div></a></li>`;
}
function renderMore(){
  const next = current.slice(shown, shown+PAGE);
  $('#grid').insertAdjacentHTML('beforeend', next.map(card).join(''));
  shown += next.length;
}
function renderPosts(){
  document.querySelectorAll('#f-artist .chip').forEach(b=>b.setAttribute('aria-pressed', state.artist.has(b.dataset.artist)));
  document.querySelectorAll('#f-kind .chip').forEach(b=>b.setAttribute('aria-pressed', state.kind.has(b.dataset.kind)));
  const fm = $('#f-month');
  fm.hidden = !state.month;
  if (state.month){ const [y,m]=state.month.split('-'); fm.textContent = `${y}년 ${+m}월만 보는 중 · 해제`; }
  $('#f-sort').textContent = state.sort==='new' ? '오래된 순으로 보기' : '최신 순으로 보기';
  document.querySelectorAll('#timeline button').forEach(b=>b.classList.toggle('on', b.dataset.month===state.month));
  current = filtered(); shown = 0;
  $('#grid').innerHTML = '';
  $('#post-count').textContent = current.length===posts.length ? `게시글 ${posts.length}개` : `게시글 ${current.length}개 (전체 ${posts.length}개 중)`;
  if (!current.length) $('#grid').innerHTML = '<li class="empty">조건에 맞는 게시글이 없어요. 위에서 선택한 필터를 하나씩 해제해 보세요.</li>';
  renderMore();
}
new IntersectionObserver(es=>{ if (es[0].isIntersecting && state.tab==='posts' && shown<current.length) renderMore(); }, {rootMargin:'800px'}).observe($('#more'));

/* ---------- mailbox ---------- */
$('#mail').innerHTML = D.mailbox.map(m=>{
  const mm = Math.floor(m.dur/60), ss = String(m.dur%60).padStart(2,'0');
  return `<li><h3>${esc(m.title)}</h3><p>${names([m.artist])} · ${mm}:${ss}</p><audio controls preload="none" src="${m.src}"></audio></li>`;
}).join('');
document.addEventListener('play', e=>{ document.querySelectorAll('audio,video').forEach(a=>{ if(a!==e.target) a.pause(); }); }, true);

/* ---------- schedule calendar ---------- */
const sched = D.schedule;
const postsByDay = {}; posts.forEach(p=>{(postsByDay[p.date] ||= []).push(p);});
const ymList = [...new Set([...sched.map(s=>s.date.slice(0,7)), ...months.map(m=>m[0])])].sort();
const years = [...new Set(ymList.map(x=>x.slice(0,4)))];
$('#cal-year').innerHTML = years.map(y=>`<option>${y}</option>`).join('');
$('#cal-mon').innerHTML = Array.from({length:12},(_,i)=>`<option value="${String(i+1).padStart(2,'0')}">${i+1}월</option>`).join('');
const firstWithSched = sched.length ? sched[0].date.slice(0,7) : ymList[0];
function shiftYm(ym,d){ let [y,m]=ym.split('-').map(Number); m+=d; while(m>12){m-=12;y++;} while(m<1){m+=12;y--;} return `${y}-${String(m).padStart(2,'0')}`; }
function evLink(s){
  const c = COLOR[s.artists[0]]||'var(--muted)';
  const t = esc(s.title), who = s.artists.join(', ');
  return `<a class="ev" style="border-color:${c}" href="#/s/${s.id}" title="${t} (${esc(who)})">${t}</a>`;
}
function renderSchedule(){
  const ym = state.ym || firstWithSched;
  const [y,m] = ym.split('-').map(Number);
  $('#cal-title').textContent = `${y}년 ${m}월`;
  $('#cal-year').value = String(y); $('#cal-mon').value = String(m).padStart(2,'0');
  const first = new Date(y, m-1, 1), startDow = first.getDay(), days = new Date(y, m, 0).getDate();
  let html = ['일','월','화','수','목','금','토'].map(d=>`<div class="dow">${d}</div>`).join('');
  for (let i=0;i<startDow;i++) html += '<div class="day out"></div>';
  for (let d=1; d<=days; d++){
    const key = `${ym}-${String(d).padStart(2,'0')}`;
    const evs = sched.filter(s=>s.date===key);
    const ps = postsByDay[key]||[];
    html += `<div class="day"><span class="num">${d}</span>${ps.length?`<a class="pc" href="#/p/${ps[0].id}" title="이 날의 게시글 ${ps.length}개">글 ${ps.length}</a>`:''}${evs.map(evLink).join('')}</div>`;
  }
  const tail = (7 - (startDow+days)%7) % 7; for (let i=0;i<tail;i++) html += '<div class="day out"></div>';
  $('#cal').innerHTML = html;
  const monthEvs = sched.filter(s=>s.date.startsWith(ym));
  $('#cal-list').innerHTML = monthEvs.length ? monthEvs.map(s=>`<li><time datetime="${s.date}">${+s.date.slice(8)}일 (${['일','월','화','수','목','금','토'][new Date(s.date).getDay()]})</time><div><div class="t"><a href="#/s/${s.id}">${esc(s.title)}</a></div>${names(s.artists)}</div></li>`).join('')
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

/* ---------- post dialog ---------- */
const dlg = $('#post');
function openPost(id){
  const i = byId.get(id), p = posts[i];
  $('#post-who').innerHTML = names(p.artists);
  $('#post-title').textContent = `${fmtDate(p.date)} ${p.title}`;
  $('#post-kinds').textContent = p.kinds.join(', ');
  const base = `터치드_${p.date}_${p.title.replace(/[^0-9A-Za-z가-힣]+/g,'')}`;
  const fileName = (m,n) => `${base}_${n}${m.src.slice(m.src.lastIndexOf('.'))}`;
  $('#post-media').innerHTML = p.media.map((m,n) => (m.t==='youtube'||m.t==='link') ? embed(m) : `<figure class="media">${m.t==='video'
      ? `<video controls playsinline preload="none" poster="${m.poster}" width="${m.w}" height="${m.h}" src="${m.src}"></video>`
      : `<img src="${m.src}" alt="" width="${m.w}" height="${m.h}" loading="lazy" decoding="async">`}
      ${m.orig?`<a class="save" href="${esc(m.orig)}" rel="noopener">${m.t==='video'?'원본 영상 저장':'원본 사진 저장'}</a>`:`<a class="save" href="${m.src}" download="${esc(fileName(m,n+1))}">${m.t==='video'?'영상 저장':'사진 저장'}</a>`}</figure>`).join('')
    + (p.text||[]).map(t=>`<p>${linkify(t)}</p>`).join('');
  const sameDay = postsByDay[p.date]||[];
  $('#post-day').textContent = sameDay.length>1 ? `같은 날 올라온 게시글 ${sameDay.length}개 중 ${sameDay.indexOf(p)+1}번째` : '';
  $('#p-prev').disabled = i===0; $('#p-next').disabled = i===posts.length-1;
  $('#p-prev').dataset.href = i>0 ? '#/p/'+posts[i-1].id : '';
  $('#p-next').dataset.href = i<posts.length-1 ? '#/p/'+posts[i+1].id : '';
  $('#p-prev').textContent = '이전 글'; $('#p-next').textContent = '다음 글';
  $('#p-copy').textContent = '링크 복사';
  if (!dlg.open) dlg.showModal();
  dlg.scrollTop = 0;
  document.title = `${fmtDate(p.date)} ${p.title} · 터치드 굿덕 아카이브`;
}
function closePost(){ if (dlg.open) dlg.close(); document.title = '터치드 굿덕 아카이브'; }
$('#p-close').onclick = ()=>{ location.hash = lastListHash; };
dlg.addEventListener('cancel', e=>{ e.preventDefault(); location.hash = lastListHash; });
$('#p-prev').onclick = ()=>{ if ($('#p-prev').dataset.href) location.replace($('#p-prev').dataset.href); };
$('#p-next').onclick = ()=>{ if ($('#p-next').dataset.href) location.replace($('#p-next').dataset.href); };
function openSched(id){
  const i = schedById.get(id), s = D.schedule[i];
  $('#post-who').innerHTML = names(s.artists);
  $('#post-title').textContent = s.title;
  $('#post-kinds').textContent = `${fmtDate(s.date)} (${['일','월','화','수','목','금','토'][new Date(s.date).getDay()]}) 스케줄`;
  const base = `터치드_스케줄_${s.date}_${s.title.replace(/[^0-9A-Za-z가-힣]+/g,'').slice(0,30)}`;
  $('#post-media').innerHTML = (s.url ? `<p><a href="${esc(s.url)}" target="_blank" rel="noopener">원래 안내 페이지 열기</a></p>` : '')
    + (s.text||[]).map(t=>`<p>${linkify(t)}</p>`).join('')
    + s.images.map((m,n)=> (m.t==='youtube'||m.t==='link') ? embed(m) : `<figure class="media"><img src="${m.src}" alt="" width="${m.w}" height="${m.h}" loading="lazy" decoding="async">${m.orig?`<a class="save" href="${esc(m.orig)}" rel="noopener">원본 사진 저장</a>`:`<a class="save" href="${m.src}" download="${esc(base+'_'+(n+1)+m.src.slice(m.src.lastIndexOf('.')))}">사진 저장</a>`}</figure>`).join('');
  const ps = postsByDay[s.date]||[];
  $('#post-day').innerHTML = ps.length ? `이 날 올라온 게시글 ${ps.length}개: ` + ps.map(p=>`<a href="#/p/${p.id}">${esc(p.title)}</a>`).join(', ') : '';
  $('#p-prev').disabled = i===0; $('#p-next').disabled = i===D.schedule.length-1;
  $('#p-prev').dataset.href = i>0 ? '#/s/'+D.schedule[i-1].id : '';
  $('#p-next').dataset.href = i<D.schedule.length-1 ? '#/s/'+D.schedule[i+1].id : '';
  $('#p-prev').textContent = '이전 스케줄'; $('#p-next').textContent = '다음 스케줄';
  $('#p-copy').textContent = '링크 복사';
  if (!dlg.open) dlg.showModal();
  dlg.scrollTop = 0;
  document.title = `${s.title} · 터치드 굿덕 아카이브`;
}
$('#p-copy').onclick = async ()=>{
  try { await navigator.clipboard.writeText(location.href); $('#p-copy').textContent = '링크를 복사했어요'; }
  catch(e){ $('#p-copy').textContent = '주소창의 링크를 복사해 주세요'; }
};
dlg.addEventListener('keydown', e=>{
  if (e.target.closest('video,audio')) return;
  if (e.key==='ArrowLeft') $('#p-prev').click();
  if (e.key==='ArrowRight') $('#p-next').click();
});

/* ---------- router ---------- */
let rendered = {posts:'', schedule:''};
function route(){
  const s = parseHash();
  state = s;
  if (s.sched){
    if (!document.querySelector('main section:not([hidden])')) { state = {...s, tab:'schedule', ym:D.schedule[schedById.get(s.sched)].date.slice(0,7)}; lastListHash = listHash(state); showTab('schedule'); }
    openSched(s.sched);
    return;
  }
  if (s.post){
    if (!rendered.posts) { showTab('posts'); }
    openPost(s.post);
    return;
  }
  closePost();
  lastListHash = listHash(s);
  showTab(s.tab);
}
function showTab(tab){
  ['posts','mailbox','schedule'].forEach(t=>{ $('#v-'+t).hidden = t!==tab; });
  document.querySelectorAll('.tabs a').forEach(a=>{ if (a.dataset.tab===tab) a.setAttribute('aria-current','page'); else a.removeAttribute('aria-current'); });
  if (tab==='posts'){ const key = listHash(state); if (rendered.posts!==key){ rendered.posts = key; renderPosts(); } }
  if (tab==='schedule') renderSchedule();
}
window.addEventListener('hashchange', route);
route();
})();

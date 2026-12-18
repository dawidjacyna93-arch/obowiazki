{
// ---------- stałe i pomocnicze ----------
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const DAYS = [
  ['pon','PON','Poniedziałek'], ['wt','WT','Wtorek'], ['sr','ŚR','Środa'], ['czw','CZW','Czwartek'],
  ['pt','PT','Piątek'], ['sob','SOB','Sobota'], ['nd','ND','Niedziela'], ['inne','INNE','Kiedykolwiek w tygodniu']
];
const DAY = Object.fromEntries(DAYS.map(d => [d[0], d]));
const WEEK = ['pon','wt','sr','czw','pt','sob','nd'];
const ORDER = DAYS.map(d => d[0]);
const DEFAULT_PEOPLE = [
  {id:'p1', name:'Domi',    color:'#e4572e'},
  {id:'p2', name:'Aga',     color:'#2e86de'},
  {id:'p3', name:'Rafał', color:'#20a36b'},
  {id:'p4', name:'Piotrek', color:'#9b5de5'},
  {id:'p5', name:'Mama',    color:'#f08c00'}
];
const pad = n => String(n).padStart(2, '0');
const ymd = d => `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
const todayIdx = () => (new Date().getDay() + 6) % 7;            // 0 = poniedziałek
const todayKey = () => WEEK[todayIdx()];
const weekKey = () => { const d = new Date(); d.setDate(d.getDate() - todayIdx()); return ymd(d); };  // data poniedziałku
const isDone = t => t.done === weekKey();                         // odhaczenie ważne tylko w tym tygodniu
const store = {
  get(k){ try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v){ try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch {} }
};

const S = {
  people: DEFAULT_PEOPLE, tasks: [], ready: false, demo: true,
  me: store.get('obw-me'), tab: store.get('obw-tab') || 'moje', pushOn: store.get('obw-push') === '1',
  filter: (store.get('obw-filter') || '').split(',').filter(Boolean),   // filtr w „Cały dom”: [] = wszyscy
  weekOff: 0                                                            // przeglądany tydzień; po otwarciu zawsze bieżący
};
let api;

const person = id => S.people.find(p => p.id === id);
// zadanie może mieć kilka osób (t.people); starsze zadania mają tylko t.person
const whoIds = t => (Array.isArray(t.people) && t.people.length ? t.people : [t.person]).filter(id => person(id));
const hasPerson = (t, id) => whoIds(t).includes(id);
const isAll = t => S.people.length > 1 && S.people.every(p => hasPerson(t, p.id));
const firstIdx = t => Math.min(...whoIds(t).map(id => S.people.indexOf(person(id))), 99);
const byDay = (a, b) => ORDER.indexOf(a.day) - ORDER.indexOf(b.day);
const byPerson = (a, b) => firstIdx(a) - firstIdx(b) || whoIds(b).length - whoIds(a).length;

// ---------- widoki ----------
const CHECK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.2 4.2L19 7" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';

function note(t, o = {}){
  const d = !o.other && isDone(t), ids = whoIds(t);   // o.other: inny tydzień niż bieżący – bez odhaczania
  const mates = o.who ? ids : ids.filter(id => id !== S.me);   // w „Moje” pokaż, z kim się dzieli zadanie
  const who = !mates.length ? ''
    : isAll(t) ? `${S.people.map(p => `<i style="background:${esc(p.color)}"></i>`).join('')}Wszyscy`
    : mates.map(id => { const p = person(id); return `<i style="background:${esc(p.color)}"></i>${esc(p.name)}`; }).join(' ');
  const meta = [
    !who ? '' : o.who || isAll(t) ? who : `razem z: ${who}`,
    o.day ? esc(DAY[t.day]?.[2]) : ''
  ].filter(Boolean).join(' · ');
  return `<li class="note${d ? ' done' : ''}" data-id="${esc(t.id)}">
    <button class="chk" data-act="toggle" ${o.other ? 'disabled title="Odhaczać można tylko w bieżącym tygodniu"' : ''} aria-label="${d ? 'Cofnij odhaczenie' : 'Odhacz jako zrobione'}: ${esc(t.title)}">${CHECK}</button>
    <button class="txt" data-act="edit"><span class="t">${esc(t.title)}</span>${meta ? `<span class="meta">${meta}</span>` : ''}</button>
  </li>`;
}

function block(title, cls, list, o = {}){
  return `<section class="block ${cls}">
    <h2>${title}${list.length ? ` <span class="count">${list.length}</span>` : ''}</h2>
    ${list.length ? `<ul class="notes${o.small ? ' small' : ''}">${list.map(t => note(t, o)).join('')}</ul>` : `<p class="empty">${o.empty || ''}</p>`}
  </section>`;
}

function pushBanner(){
  if (S.demo) return `<div class="banner"><span>Tryb podglądu: zmiany zapisują się tylko na tym urządzeniu, a powiadomienia są wyłączone. Przykładowe zadania. Po podłączeniu Firebase (INSTRUKCJA.md) dane będą wspólne dla całego domu.</span></div>`;
  if (S.pushOn) return '';
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent);
  const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  if (ios && !standalone) return `<div class="banner"><span>Żeby dostawać przypominajki na iPhonie: w Safari dotknij <b>Udostępnij</b>, potem <b>Do ekranu początkowego</b>, otwórz apkę z nowej ikonki i włącz powiadomienia.</span></div>`;
  return `<div class="banner"><span>Włącz przypominajki: o 8:00 lista na dziś, o 18:00 przypomnienie o tym, czego jeszcze nie odhaczono.</span><button class="btn" data-act="push">Włącz</button></div>`;
}

function picker(){
  return `<section class="hello"><h1>Kim jesteś?</h1><p>Wybierz siebie. Apka zapamięta to na tym telefonie.</p></section>
  <div class="pick">${S.people.map(p => `<button data-act="me" data-pid="${esc(p.id)}" style="--c:${esc(p.color)}">${esc(p.name)}</button>`).join('')}</div>`;
}

function viewMine(){
  const me = person(S.me);
  const ti = todayIdx(), tk = WEEK[ti];
  const mine = S.tasks.filter(t => hasPerson(t, me.id));
  const open = mine.filter(t => !isDone(t));
  const pos = t => WEEK.indexOf(t.day);
  const late = open.filter(t => pos(t) > -1 && pos(t) < ti).sort(byDay);
  const today = open.filter(t => t.day === tk);
  const anytime = open.filter(t => t.day === 'inne');
  const later = open.filter(t => pos(t) > ti).sort(byDay);
  const done = mine.filter(isDone).sort(byDay);
  const date = new Date().toLocaleDateString('pl-PL', {weekday:'long', day:'numeric', month:'long'});
  const allDoneToday = !today.length && mine.some(t => t.day === tk);
  return `<section class="hello"><h1>Cześć, ${esc(me.name)}!</h1><p>${esc(date)}</p></section>
    ${pushBanner()}
    ${late.length ? block('Zaległe z tego tygodnia', 'late', late, {day:true}) : ''}
    ${block('Na dziś', 'today', today, {empty: allDoneToday ? 'Wszystko na dziś zrobione. Brawo!' : 'Na dziś nic. Wolne!'})}
    ${anytime.length ? block('W tym tygodniu, kiedy chcesz', '', anytime) : ''}
    ${later.length ? block('Później w tym tygodniu', '', later, {day:true, small:true}) : ''}
    ${done.length ? `<div class="doneblk">${block('Zrobione', '', done, {small:true})}</div>` : ''}`;
}

function viewHouse(){
  const off = S.weekOff, cur = off === 0;          // 0 = bieżący tydzień, -1 poprzedni, +1 następny…
  const ti = cur ? todayIdx() : off < 0 ? 7 : -1;  // który dzień jest „dziś” (7 = cały tydzień minął)
  const mon = new Date(); mon.setDate(mon.getDate() - todayIdx() + off * 7);
  const dateOf = i => { const d = new Date(mon); d.setDate(mon.getDate() + i); return d; };
  const fmt = d => `${d.getDate()}.${pad(d.getMonth() + 1)}`;
  const range = `${fmt(dateOf(0))} – ${fmt(dateOf(6))}`;
  const label = cur ? 'Ten tydzień' : off === -1 ? 'Poprzedni tydzień' : off === 1 ? 'Następny tydzień' : off < 0 ? `${-off} tyg. temu` : `Za ${off} tyg.`;
  const nav = `<div class="wnav">
      <button class="wbtn" data-act="week" data-d="-1" aria-label="Poprzedni tydzień">‹</button>
      <div class="wlbl"><b>${label}</b><span>${range}</span></div>
      <button class="wbtn" data-act="week" data-d="1" aria-label="Następny tydzień">›</button>
      ${cur ? '' : '<button class="btn ghost wnow" data-act="week" data-d="0">Wróć do tego tygodnia</button>'}
    </div>
    ${cur ? '' : `<p class="hint wnote">Zadania powtarzają się co tydzień. ${off < 0 ? 'Odhaczenia z minionych tygodni nie są zapisywane.' : 'Odhaczać będzie można w tym tygodniu.'}</p>`}`;
  const f = S.filter.filter(id => person(id));                       // pomiń usunięte osoby
  const shown = f.length ? S.people.filter(p => f.includes(p.id)) : S.people;
  const visible = S.tasks.filter(t => whoIds(t).length && (!f.length || whoIds(t).some(id => f.includes(id))));
  const isMine = f.length === 1 && f[0] === S.me;
  const filters = `<div class="filters" role="group" aria-label="Pokaż zadania">
      <button class="fchip" data-act="flt" data-f="all" aria-pressed="${!f.length}">Wszyscy</button>
      <button class="fchip" data-act="flt" data-f="me" aria-pressed="${isMine}">Moje</button>
      <span class="fsep"></span>
      ${S.people.map(p => `<button class="fchip" data-act="flt" data-f="${esc(p.id)}" style="--c:${esc(p.color)}" aria-pressed="${f.includes(p.id)}">${esc(p.name)}</button>`).join('')}
    </div>`;
  const progress = !cur ? '' : shown.map(p => {
    const all = visible.filter(t => hasPerson(t, p.id)), d = all.filter(isDone).length;
    return `<div class="pp" style="--c:${esc(p.color)}"><b>${esc(p.name)}</b><span></span><small>${d} z ${all.length}</small><span class="bar"><i style="width:${all.length ? Math.round(d / all.length * 100) : 0}%"></i></span></div>`;
  }).join('');
  const list = k => visible.filter(t => t.day === k).sort(byPerson);
  const notes = l => l.length ? `<ul class="notes small">${l.map(t => note(t, {who:true, other:!cur})).join('')}</ul>` : '<p class="empty">—</p>';
  const cols = WEEK.map((k, i) => `<section class="day${i === ti ? ' now' : ''}${i < ti ? ' past' : ''}">
      <h2><b>${DAY[k][1]}</b><span class="date">${fmt(dateOf(i))}</span>${i === ti ? '<em>dziś</em>' : ''}</h2>
      ${notes(list(k))}
    </section>`).join('');
  return `<section class="hello"><h1>Cały dom</h1><p>Kto co ma w tygodniu i ile już zrobił</p></section>
    ${S.demo ? pushBanner() : ''}
    ${filters}
    ${nav}
    ${progress ? `<div class="progress">${progress}</div>` : ''}
    <div class="week${cur ? '' : ' other'}">${cols}</div>
    <section class="day anyday"><h2><b>INNE</b> ${DAY.inne[2]}</h2>${notes(list('inne'))}</section>`;
}

function render(){
  const me = person(S.me);
  $('#tabs').hidden = !me;
  $('#add').hidden = !me;
  $('#who').textContent = me ? me.name : '';
  document.querySelectorAll('#tabs button').forEach(b => b.setAttribute('aria-pressed', b.dataset.tab === S.tab));
  $('#view').innerHTML = !S.ready ? '<p class="empty">Ładowanie…</p>' : !me ? picker() : S.tab === 'dom' ? viewHouse() : viewMine();
}

// ---------- arkusz (okienko od dołu) ----------
const dlg = $('#sheet');
function sheet(html){ $('#sheetBody').innerHTML = html; if (!dlg.open) dlg.showModal(); }
function closeSheet(){ if (dlg.open) dlg.close(); }
dlg.addEventListener('click', e => { if (e.target === dlg || e.target.closest('[data-close]')) closeSheet(); });

function openTask(t){
  const isNew = !t;
  t = t || {title:'', person:S.me, people:[S.me], day:todayKey()};
  const sel = whoIds(t);
  sheet(`<form id="tf">
    <h2>${isNew ? 'Nowe zadanie' : 'Zadanie'}</h2>
    <label for="tt">Co trzeba zrobić?</label>
    <input id="tt" name="title" required maxlength="60" value="${esc(t.title)}" placeholder="np. Wynieść śmieci" autocomplete="off">
    <fieldset><legend>Kto? <small>(możesz zaznaczyć kilka osób)</small></legend><div class="chips">
      <label class="chip all"><input type="checkbox" id="tall" ${S.people.every(p => sel.includes(p.id)) ? 'checked' : ''}><span>Wszyscy</span></label>
      ${S.people.map(p =>
      `<label class="chip" style="--c:${esc(p.color)}"><input type="checkbox" name="person" value="${esc(p.id)}" ${sel.includes(p.id) ? 'checked' : ''}><span>${esc(p.name)}</span></label>`).join('')}</div>
      <p class="hint" id="twho" hidden>Zaznacz co najmniej jedną osobę.</p></fieldset>
    <fieldset><legend>Kiedy?</legend><div class="chips">${DAYS.map(([k, s]) =>
      `<label class="chip"><input type="radio" name="day" value="${k}" ${k === t.day ? 'checked' : ''} required><span>${s}</span></label>`).join('')}</div></fieldset>
    <div class="row">
      ${isNew ? '' : '<button type="button" class="btn ghost danger" id="tdel">Usuń</button>'}
      <span></span>
      <button type="button" class="btn ghost" data-close>Anuluj</button>
      <button class="btn">Zapisz</button>
    </div>
  </form>`);
  const boxes = [...$('#tf').querySelectorAll('input[name=person]')], all = $('#tall');
  all.onchange = () => { boxes.forEach(b => b.checked = all.checked); $('#twho').hidden = true; };
  boxes.forEach(b => b.onchange = () => { all.checked = boxes.every(x => x.checked); $('#twho').hidden = true; });
  $('#tf').onsubmit = async e => {
    e.preventDefault();
    const f = new FormData(e.target);
    const people = f.getAll('person').map(String);
    if (!people.length) { $('#twho').hidden = false; return; }
    const d = {title: String(f.get('title')).trim(), person: people[0], people, day: f.get('day')};
    if (!d.title) return;
    closeSheet();
    try { isNew ? await api.add({...d, done:null}) : await api.update(t.id, d); toast(isNew ? 'Dodano.' : 'Zapisano.'); }
    catch (err) { fail(err); }
  };
  const del = $('#tdel');
  if (del) del.onclick = async () => {
    closeSheet();
    const copy = {title:t.title, person:t.person, people:whoIds(t), day:t.day, done:t.done ?? null};
    try { await api.remove(t.id); toast('Usunięto zadanie.', {label:'Cofnij', fn: () => api.add(copy)}); }
    catch (err) { fail(err); }
  };
  if (isNew) setTimeout(() => $('#tt').focus(), 60);
}

function openSettings(){
  const pushTxt = S.demo ? 'W trybie podglądu powiadomienia są wyłączone.'
    : S.pushOn ? 'Włączone na tym telefonie. Przychodzą o 8:00 i 18:00.'
    : 'Wyłączone na tym telefonie.';
  sheet(`<h2>Ustawienia</h2>
    <h3>Kim jestem na tym telefonie</h3>
    <div class="chips">${S.people.map(p =>
      `<label class="chip" style="--c:${esc(p.color)}"><input type="radio" name="me" value="${esc(p.id)}" ${p.id === S.me ? 'checked' : ''}><span>${esc(p.name)}</span></label>`).join('')}</div>
    <h3>Przypominajki</h3>
    <p class="hint">${pushTxt}</p>
    ${!S.demo && !S.pushOn ? '<button class="btn" data-act="push">Włącz powiadomienia</button>' : ''}
    <h3>Domownicy</h3>
    <div id="plist">${S.people.map(personRow).join('')}</div>
    <button type="button" class="btn ghost" id="padd">+ Dodaj osobę</button>
    <p class="hint">Zadania usuniętej osoby przestają być widoczne.</p>
    <div class="row"><span></span><button type="button" class="btn ghost" data-close>Zamknij</button><button type="button" class="btn" id="psave">Zapisz domowników</button></div>`);
  $('#sheetBody').querySelectorAll('input[name=me]').forEach(r => r.onchange = () => setMe(r.value, false));
  $('#plist').onclick = e => { if (e.target.closest('.x')) e.target.closest('.prow').remove(); };
  $('#padd').onclick = () => {
    $('#plist').insertAdjacentHTML('beforeend', personRow({id:'', name:'', color:'#e84393'}));
    $('#plist .prow:last-child input:not([type])').focus();
  };
  $('#psave').onclick = async () => {
    const people = [...document.querySelectorAll('#plist .prow')].map((r, i) => ({
      id: r.dataset.pid || 'p' + Date.now().toString(36) + i,
      name: r.querySelector('input:not([type])').value.trim(),
      color: r.querySelector('input[type=color]').value
    })).filter(p => p.name);
    if (!people.length) return toast('Musi zostać choć jedna osoba.');
    try { await api.savePeople(people); toast('Zapisano domowników.'); closeSheet(); } catch (err) { fail(err); }
  };
}
const personRow = p => `<div class="prow" data-pid="${esc(p.id)}">
  <input type="color" value="${esc(p.color)}" aria-label="Kolor">
  <input value="${esc(p.name)}" maxlength="20" aria-label="Imię" placeholder="Imię">
  <button type="button" class="x" aria-label="Usuń osobę">×</button></div>`;

// ---------- akcje ----------
function setMe(pid, close = true){
  S.me = pid; store.set('obw-me', pid);
  if (S.pushOn && !S.demo) api.push().catch(() => {});   // przypisz telefon do nowej osoby
  if (close) closeSheet();
  render();
}

async function enablePush(){
  if (!('Notification' in window) || !('serviceWorker' in navigator)) {
    return toast('Ten telefon nie obsługuje tu powiadomień. Na iPhonie dodaj apkę do ekranu początkowego.');
  }
  let perm;
  try { perm = await Notification.requestPermission(); } catch {}
  if (perm !== 'granted') return toast('Powiadomienia są zablokowane. Włącz je w ustawieniach telefonu.');
  try {
    await api.push();
    S.pushOn = true; store.set('obw-push', '1');
    closeSheet(); render(); toast('Gotowe! Przypominajki włączone.');
  } catch (err) { fail(err); }
}

let tt;
function toast(msg, action){
  const el = $('#toast');
  el.innerHTML = `<span>${esc(msg)}</span>${action ? `<button>${esc(action.label)}</button>` : ''}`;
  if (action) el.querySelector('button').onclick = () => { el.classList.remove('on'); action.fn(); };
  el.classList.add('on');
  clearTimeout(tt); tt = setTimeout(() => el.classList.remove('on'), action ? 5000 : 2600);
}
function fail(err){ console.error(err); toast('Coś poszło nie tak: ' + (err?.message || err)); }

document.addEventListener('click', async e => {
  const b = e.target.closest('[data-act],[data-tab]');
  if (!b) return;
  if (b.dataset.tab) { S.tab = b.dataset.tab; S.weekOff = 0; store.set('obw-tab', S.tab); render(); scrollTo(0, 0); return; }
  const id = b.closest('[data-id]')?.dataset.id;
  const t = S.tasks.find(x => x.id === id);
  switch (b.dataset.act) {
    case 'toggle': {
      const was = isDone(t);
      try { await api.update(id, {done: was ? null : weekKey(), doneBy: was ? null : S.me}); if (!was) toast('Zrobione. Brawo!'); }
      catch (err) { fail(err); }
      break;
    }
    case 'edit': openTask(t); break;
    case 'new': openTask(); break;
    case 'me': setMe(b.dataset.pid); break;
    case 'week': {
      const d = +b.dataset.d;
      S.weekOff = d === 0 ? 0 : Math.max(-52, Math.min(52, S.weekOff + d));
      render();
      break;
    }
    case 'flt': {
      const v = b.dataset.f;
      let f = S.filter.filter(id => person(id));
      if (v === 'all') f = [];
      else if (v === 'me') f = f.length === 1 && f[0] === S.me ? [] : [S.me];
      else f = f.includes(v) ? f.filter(id => id !== v) : [...f, v];   // kilka osób naraz
      if (f.length === S.people.length) f = [];                         // wszyscy zaznaczeni = bez filtra
      S.filter = f; store.set('obw-filter', f.join(',') || null); render();
      break;
    }
    case 'push': enablePush(); break;
    case 'settings': if (S.ready) openSettings(); break;
  }
});
document.addEventListener('visibilitychange', () => { if (!document.hidden) render(); });  // nowy dzień = nowy widok

// ---------- tryb podglądu (bez Firebase) ----------
function startDemo(){
  const id = () => Math.random().toString(36).slice(2, 9);
  const wk = weekKey();
  const sample = [
    ['Zakupy','p2','pon'], ['Nakarmić rybki','p2','pon'], ['Wynieść śmieci','p3','pon'], ['Pranie','p5','pon'],
    ['Odkurzanie','p3','wt'], ['Obiad x2','p2','sr'], ['Łazienka','p3','sr'], ['Podlać kwiatki','p4','sr'],
    ['Kupić chleb','p4','sr'], ['Barszcz','p5','sr'], ['Zmywarka','p1','czw'], ['Tortille na kolację','p1','czw'],
    ['Pieczarki','p5','czw'], ['Zakupy na weekend','p5','pt'], ['Ogródek','p1','inne'], ['Rachunki','p2','inne'],
    ['Okna w kuchni','p5','inne'], ['Sprzątanie całego domu',['p1','p2','p3','p4','p5'],'sob'], ['Mycie auta',['p3','p4'],'nd']
  ].map(([title, who, day], i) => {
    const people = [].concat(who);
    return {id:id(), title, person:people[0], people, day, done: i % 4 === 1 ? wk : null};
  });
  let s; try { s = JSON.parse(store.get('obw-demo')); } catch {}
  s = s || {people: DEFAULT_PEOPLE, tasks: sample};
  const save = () => { store.set('obw-demo', JSON.stringify(s)); S.people = s.people; S.tasks = s.tasks; S.ready = true; render(); };
  api = {
    add: async t => { s.tasks.push({...t, id:id()}); save(); },
    update: async (tid, p) => { Object.assign(s.tasks.find(t => t.id === tid), p); save(); },
    remove: async tid => { s.tasks = s.tasks.filter(t => t.id !== tid); save(); },
    savePeople: async p => { s.people = p; save(); },
    push: async () => { throw new Error('w trybie podglądu powiadomienia są wyłączone'); }
  };
  save();
}

// ---------- Firebase (wspólne dane + powiadomienia) ----------
async function startFirebase(cfg){
  const B = 'https://www.gstatic.com/firebasejs/10.14.1/';
  const [{initializeApp}, fs, {getAuth, signInAnonymously}, msg] = await Promise.all([
    import(B + 'firebase-app.js'), import(B + 'firebase-firestore.js'),
    import(B + 'firebase-auth.js'), import(B + 'firebase-messaging.js')
  ]);
  const {getFirestore, collection, doc, onSnapshot, addDoc, updateDoc, deleteDoc, setDoc, serverTimestamp} = fs;
  const app = initializeApp(cfg);
  await signInAnonymously(getAuth(app));
  const db = getFirestore(app);
  const houseRef = doc(db, 'config', 'house');

  onSnapshot(collection(db, 'tasks'), snap => {
    S.tasks = snap.docs.map(d => ({id:d.id, ...d.data()}));
    S.ready = true; render();
  }, fail);
  onSnapshot(houseRef, snap => {
    if (!snap.exists()) { setDoc(houseRef, {people: DEFAULT_PEOPLE}); return; }
    S.people = snap.data().people || []; render();
  }, fail);

  let messaging;
  api = {
    add: t => addDoc(collection(db, 'tasks'), {...t, created: serverTimestamp()}),
    update: (tid, p) => updateDoc(doc(db, 'tasks', tid), p),
    remove: tid => deleteDoc(doc(db, 'tasks', tid)),
    savePeople: people => setDoc(houseRef, {people}, {merge:true}),
    push: async () => {
      if (!(await msg.isSupported())) throw new Error('ta przeglądarka nie obsługuje powiadomień push');
      const reg = await navigator.serviceWorker.register('sw.js');
      await navigator.serviceWorker.ready;
      messaging = messaging || msg.getMessaging(app);
      const token = await msg.getToken(messaging, {vapidKey: self.VAPID_KEY, serviceWorkerRegistration: reg});
      if (!token) throw new Error('nie dostałem tokenu powiadomień');
      await setDoc(doc(db, 'tokens', token), {person: S.me, updated: serverTimestamp(), device: navigator.userAgent.slice(0, 150)});
      msg.onMessage(messaging, p => toast(`${p.notification?.title || ''} ${p.notification?.body || ''}`.trim()));
    }
  };

  // odśwież token przy każdym starcie (tokeny czasem się zmieniają)
  if (S.pushOn && S.me && 'Notification' in window && Notification.permission === 'granted') api.push().catch(console.error);
  if ('Notification' in window && Notification.permission === 'denied') { S.pushOn = false; store.set('obw-push', null); }
}

// ---------- start ----------
const cfg = self.FIREBASE_CONFIG;
if (cfg && cfg.apiKey && !/^WKLEJ/.test(cfg.apiKey)) {
  S.demo = false;
  startFirebase(cfg).catch(err => {
    console.error(err);
    $('#view').innerHTML = `<div class="banner"><span>Nie mogę połączyć się z bazą. Sprawdź plik firebase-config.js i internet. (${esc(err.message)})</span></div>`;
  });
} else {
  startDemo();
}
render();
}

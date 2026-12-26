// My homework (student side) for the Ipass Language Hub lessons.
// Works like the IELTS 082026 site: the teacher makes homework on teacher.html, students see it under
// "📌 My homework" on the home page, and when they finish an assigned activity the score and their
// answers go to the teacher's report. Data is kept in the same Google Sheet (tabs "Assignments" and
// "Results") of the teacher's Google Sheet, through the Apps Script in that sheet (kept private – not in this repository).
(function(){
  // TEACHER: the Web app link of the script in your Google Sheet (Deploy → Web app). It ends with /exec
  const SHEET_URL = 'https://script.google.com/macros/s/AKfycby-HKvdNDWTYU6fKARA_vFxhsCuVsG79R2h9LsmfSVfymMQJV149EpZDLduG0C9Xg_S/exec';
  const URL_ = SHEET_URL;
  const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const SKEY = 'hub_student', CACHE = 'hub_asg_cache_v1';
  const get = k => { try{ return localStorage.getItem(k); }catch(e){ return null; } };
  const set = (k, v) => { try{ localStorage.setItem(k, v); }catch(e){} };
  // student = {name, pass} – checked by the Google Sheet script (list of students + password there)
  function student(){ try{ const s = JSON.parse(get(SKEY) || 'null'); return s && s.name && s.pass ? s : null; }catch(e){ return null; } }
  async function login(name, pass){
    name = String(name || '').trim().replace(/\s+/g, ' '); pass = String(pass || '').trim();
    const j = await call({type:'stu_login', name, pass});   // throws "wrong name or password"
    const old = student();
    set(SKEY, JSON.stringify({name: j.name, pass}));
    if(!old || old.name !== j.name){ state = {assignments: [], results: []}; loaded = null; }
    load(); return j.name;
  }
  function logout(){ try{ localStorage.removeItem(SKEY); localStorage.removeItem(CACHE); }catch(e){} state = {assignments: [], results: []}; loaded = null; everLoaded = false; render(); }

  // ---------- everything the teacher can give as homework ----------
  const LESSONS = [
    {key: 'jungle',   file: 'jungle.html',        title: 'Jungle Words',
     acts: {slides:'📖 Slides (learn the words)', game:'🎮 Word Quest game', m:'1 Match', l:'2 Missing letters', g:'3 Fill the gap', s:'4 Say the word', q:'5 Listen and choose', f:'6 Finish the sentence'}},
    {key: 'disc2u1', file: 'discovery2-u1.html', title: 'Discovery 2 · Unit 1',
     acts: {slides:'📖 Slides (learn the phrases)', game:'🎮 Word Quest game', 1:'1 Phrase & meaning', 2:'2 Use the phrase', 3:'3 Listen & choose', 4:'4 Listen & write', 5:'5 Reading', 6:'6 Speaking', 7:'7 Reading aloud (video)'}},
    {key: 'disc2u2', file: 'discovery2-u2.html', title: 'Discovery 2 · Unit 2',
     acts: {slides:'📖 Slides (learn the phrases)', game:'🎮 Word Quest game', 1:'1 Phrase & meaning', 2:'2 Use the phrase', 3:'3 Listen & choose', 4:'4 Listen & write', 5:'5 Which animal?', 6:'6 Reading: The Open Gate', 7:'7 Listening: a walk in the forest', 8:'8 Speaking', 9:'9 Reading aloud (video)'}},
    {key: 'tlu3', file: 'tunglam-discovery2.html', title: 'Discovery 2 · Unit 3',
     acts: {slides:'📖 Slides (learn the phrases)', game:'🎮 Word Quest game', 1:'1 Phrase & meaning', 2:'2 Use the phrase', 3:'3 Listen & choose', 4:'4 Listen & write', 5:'5 Solid, liquid or gas?', 6:'6 Reading: Water Can Change', 7:'7 Listening: Sam and Mia', 8:'8 Speaking', 9:'9 Reading aloud (video)'}},
    {key: 'movers1', file: 'movers-u1.html', title: 'Movers - for Nhật Anh',
     acts: {slides:'📖 Slides (learn the words)', game:'🎮 Word Quest game', 1:'1 Use the word', 4:'2 Colours', 5:'3 Find the person', 6:'4 Taller, the tallest', 7:'5 Listening: Mai and Ben', 8:'6 Yes or no', 9:'7 Speaking', 10:'8 Book listening 5: listen & choose', 11:'9 Book listening 6: the story', 12:'10 Book listening 7: colours'}},
    {key: 'space',    file: 'space.html',         title: 'Space Vocabulary',
     acts: {slides:'📖 Slides (learn the words)', game:'🎮 Word Quest game', 1:'1 Vocabulary', 2:'2 Spelling', 3:'3 Listening', 4:'4 Speaking', 5:'5 Reading', 6:'6 Writing'}},
    {key: 'museum',   file: 'museum.html',        title: 'At the Museum',
     acts: {slides:'📖 Slides (learn the words)', game:'🎮 Word Quest game', 1:'1 Word & meaning', 2:'2 Sentences', 3:'3 Listen & write', 4:'4 Listen & choose', 5:'5 Reading', 6:'6 Speaking', 7:'7 Maze game'}},
    {key: 'routine',  file: 'daily-routine.html', title: 'Unit 5B · Daily routine',
     acts: {game:'🎮 Word Quest game', 1:'1 Listen & answer', 2:'2 Fill in the gaps', 3:'3 Boss Battle', 4:'4 Dice speaking', 5:'5 Video quiz'}},
    {key: 'australia', file: 'australia.html',    title: 'Lesson 6 · Australia',
     acts: {slides:'📖 Slides (learn the words)', game:'1 Word Quest game (meaning → word)', a1:'2 Meaning (drag & drop)', a2:'3 Listen and choose', say:'4 Listen and say', a3:'5 Spell the word', video:'6 Watch, then choose (video)', foot:'7 Penalty shootout (reading quiz)'}}
  ];
  function catalogue(){
    const list = [];
    LESSONS.forEach(L => Object.entries(L.acts).forEach(([k, name]) => list.push({
      id: `${L.key}:${k}`, group: L.title, name, label: `${L.title} · ${name}`, link: `${L.file}#${k}` })));   // #k opens that activity directly
    return list;
  }
  function info(id){ return catalogue().find(x => x.id === id) || {label: id, link: 'index.html'}; }

  // ---------- homework for chosen students ----------
  // assignment.to = ['Nhat Minh', …] (empty = all students). In the sheet it is kept inside the activities
  // list as "to:Nhat Minh", so the Google Sheet script needs no change. Names match like the log-in does
  // (capital letters, spaces and Vietnamese accents don't matter).
  const nameKey = n => String(n || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[đĐ]/g, 'd').toLowerCase().replace(/\s+/g, '');
  const unpack = a => { const all = a.items || []; return {...a, items: all.filter(i => !/^to:/.test(i)), to: (a.to || []).concat(all.filter(i => /^to:/.test(i)).map(i => i.slice(3)))}; };
  const pack = a => { const {to, ...rest} = a; return {...rest, items: (a.items || []).concat((to || []).map(n => 'to:' + n))}; };
  const isFor = (a, name) => !(a.to || []).length || a.to.some(n => nameKey(n) === nameKey(name));

  async function call(body){
    if(!URL_) throw new Error('NOT_SET');
    if(body.type === 'asg_save') body = {...body, assignment: pack(body.assignment)};
    // text/plain keeps it a "simple" request, which Google Apps Script accepts from a web page
    const r = await fetch(URL_, {method:'POST', headers:{'Content-Type':'text/plain;charset=utf-8'}, body: JSON.stringify(body), redirect:'follow'});
    const j = await r.json().catch(() => ({}));
    if(!j.ok){
      const err = new Error(j.error || ('HTTP ' + r.status));
      err.why = j.why || ''; err.sheet = j.sheet || ''; err.version = j.version || 0;
      throw err;
    }
    const need = {asg_list: 'assignments', asg_all: 'assignments', asg_save: 'id', asg_report: 'assignment'}[body.type];
    if(need && !(need in j)) throw new Error('OLD_SCRIPT');
    if(j.assignments) j.assignments = j.assignments.map(unpack);
    if(j.assignment) j.assignment = unpack(j.assignment);
    return j;
  }

  // ---------- load this student's homework ----------
  let state = (() => { try{ return JSON.parse(get(CACHE) || 'null'); }catch(e){ return null; } })() || {assignments: [], results: []};
  state.assignments = (state.assignments || []).map(unpack).filter(a => isFor(a, state.who));
  let loaded = null, lastError = '', everLoaded = false;
  function load(){
    const st = student(); if(!st) return Promise.resolve(state);
    if(state.who && state.who !== st.name){ state = {assignments: [], results: []}; render(); }
    loaded = call({type:'asg_list', name: st.name, pass: st.pass}).then(j => {
      state = {assignments: (j.assignments || []).filter(a => isFor(a, st.name)), results: j.results || [], who: st.name}; everLoaded = true; lastError = '';
      set(CACHE, JSON.stringify(state)); render(); setTimeout(backfillSlides, 0); return state;
    }).catch(e => { lastError = e.message; if(/wrong name or password/.test(e.message)) logout(); else render(true); return state; });
    return loaded;
  }
  // slides finished on this device (maybe before logging in, or before the homework was set) → send the result now
  let backfilling = false;
  async function backfillSlides(){
    if(backfilling) return; backfilling = true;
    try{
      for(const item of assignedIds()){
        if(!/:slides$/.test(item) || best(item)) continue;
        const key = item.split(':')[0];
        if(get('hub_slides_done_' + key) !== '1') continue;
        let n = 0; try{ n = JSON.parse(get('hub_slides_seen_' + key) || '[]').length; }catch(e){}
        n = n || 1;
        await report(item, n, n, Array.from({length: n}, (_, i) => ({q: i + 1, s: 'Slide ' + (i + 1), a: '✔ seen', ok: true, c: ''})));
      }
    } finally { backfilling = false; }
  }
  const assignedIds = () => new Set(state.assignments.flatMap(a => a.items));
  function best(item){ const r = state.results.filter(x => x.item === item); return r.length ? r.reduce((b,x) => (x.score/x.total) > (b.score/b.total) ? x : b) : null; }

  // ---------- send a result (only for activities that are homework) ----------
  // only for the student who is logged in (name + password) · answers = [{q, s: question, a: student's answer, ok, c: correct answer}]
  async function report(item, score, total, answers){
    const st = student(); if(!st || !total) return;
    if(!loaded) load(); try{ await loaded; }catch(e){}
    if(!assignedIds().has(item)) return;
    state.results.push({t: new Date().toISOString(), item, score, total}); set(CACHE, JSON.stringify(state)); render();
    const clip = v => String(v == null ? '' : v).slice(0, 400);
    const ans = answers ? answers.slice(0, 60).map(x => ({q: clip(x.q), s: clip(x.s), a: clip(x.a), ok: !!x.ok, c: clip(x.c)})) : undefined;
    try{ await call({type:'res_add', name: st.name, pass: st.pass, item, label: info(item).label, score, total, answers: ans}); }catch(e){}
  }
  // ---------- students' voice recordings → the teacher's Google Drive (only for homework activities) ----------
  // item = homework id (e.g. "australia:say"), q = number/key of the question, text = what the student had to say,
  // blob = the recording, heard = function that returns what the computer heard (read a moment later)
  async function voice(item, q, text, blob, heard){
    try{
      const st = student(); if(!st) return {ok:false, why:'login'};
      if(!blob || !blob.size) return {ok:false, why:'empty'};
      if(blob.size > (/^video/.test(blob.type || '') ? 6000000 : 2500000)) return {ok:false, why:'big'};
      if(!loaded) load(); try{ await loaded; }catch(e){}
      if(!assignedIds().has(item)) return {ok:false, why:'notset'};
      await new Promise(r => setTimeout(r, 1500));
      const data = await new Promise((res, rej) => { const fr = new FileReader(); fr.onload = () => res(String(fr.result).split(',')[1]); fr.onerror = rej; fr.readAsDataURL(blob); });
      let h = ''; try{ h = heard ? String(heard() || '') : ''; }catch(e){}
      await call({type:'voice_add', name: st.name, pass: st.pass, item, q: String(q), text: String(text || '').slice(0, 300), heard: h.slice(0, 300),
        mime: (blob.type || 'audio/webm').split(';')[0], data});
      return {ok: true};
    }catch(e){ return {ok: false, error: e.message || String(e)}; }
  }

  // turns a lesson's [labels, marks] list ("✔" / "✘ answer") into answers for the teacher
  function fromMarks(labels, marks){
    return (labels || []).map((lab, i) => {
      const m = String((marks || [])[i] || '').trim(), ok = m.startsWith('✔');
      const s = String(lab).replace(/^\d+\.\s*/, '');
      const a = !m ? '' : ok ? (m.slice(1).trim() || '✔ right') : m.replace(/^✘\s*/, '');
      return {q: i + 1, s, a, ok, c: ''};
    });
  }

  // ---------- "📌 My homework" panel (home page: <section id="myHW">) ----------
  function fmt(d){ return new Date(d).toLocaleString('en-GB', {weekday:'short', day:'numeric', month:'short', hour:'2-digit', minute:'2-digit'}); }
  function left(d){
    const ms = new Date(d) - Date.now(); if(ms <= 0) return '⏰ Deadline passed';
    const h = Math.floor(ms/3600000), dd = Math.floor(h/24);
    return dd >= 1 ? `${dd} day${dd>1?'s':''} ${h%24} h left` : h >= 1 ? `${h} h ${Math.floor(ms/60000)%60} min left` : `${Math.max(1,Math.floor(ms/60000))} min left`;
  }
  function render(offline){
    const box = document.getElementById('myHW'); if(!box) return;
    const st = student();
    if(!st){
      if(document.getElementById('hwLogin')) return;   // don't wipe what the student is typing
      box.innerHTML = `<h2 class="hw-h">📌 My homework</h2>` + loginForm('hwLogin');
      bindLogin('hwLogin', () => render());
      return;
    }
    const me = `<span class="hw-me">👤 ${esc(st.name)} <button type="button" id="hwOut">Not you?</button></span>`;
    const list = state.assignments;
    let body;
    if(!list.length){
      body = `<div class="hw hw-empty">${
        lastError === 'NOT_SET' ? 'Homework is not switched on yet.'
        : offline && !everLoaded ? `⚠ Couldn't load your homework right now. Check the internet and reload the page.<span class="hw-err">${esc(lastError)}</span>`
        : everLoaded ? '🎉 No homework right now. When your teacher gives you homework, it will appear here.' : 'Loading your homework…'}</div>`;
    } else {
      const sorted = list.slice().sort((a,b) => new Date(a.due||8e15) - new Date(b.due||8e15));
      body = `<div class="hw-list">${sorted.map(a => {
        const done = a.items.filter(i => best(i)).length, late = a.due && new Date(a.due) < Date.now();
        return `<div class="hw${done===a.items.length?' hw-done':''}${late?' hw-late':''}"><div class="hw-top"><b>${esc(a.title)}</b>
          <span class="hw-due">${a.due ? `Due ${esc(fmt(a.due))} · <span class="hw-left">${esc(left(a.due))}</span>` : 'No deadline'}</span></div>
          ${a.note ? `<p class="hw-note">${esc(a.note)}</p>` : ''}
          ${(() => { const groups = [];   // one line per lesson, its activities side by side
            a.items.forEach(i => { const x = info(i), g = x.group || ''; let G = groups.find(y => y.g === g); if(!G){ G = {g, items: []}; groups.push(G); } G.items.push(i); });
            return groups.map(G => `<div class="hw-les">${G.g ? `<span class="hw-lt">${esc(G.g)}</span>` : ''}<div class="hw-items">${G.items.map(i => { const b = best(i), x = info(i);
              return `<a class="hw-item${b?' ok':''}" href="${esc(x.link)}">${b ? '✓' : '○'} ${esc(x.name || x.label)}${b ? ` <span class="hw-score">${b.score}/${b.total}</span>` : ''}</a>`; }).join('')}</div></div>`).join(''); })()}
          <p class="hw-prog">${done} / ${a.items.length} done${offline ? ' · ⚠ offline' : ''}</p></div>`; }).join('')}</div>`;
    }
    box.innerHTML = `<div class="hw-head"><h2 class="hw-h">📌 My homework</h2>${me}</div>${body}`;
    document.getElementById('hwOut').onclick = logout;
  }

  // log-in form (home page and lessons): your name + password
  function loginForm(id){
    return `<form class="hw-login" id="${id}"><span>🔒 Log in with <b>your name</b> and <b>password</b> to see your homework:</span>
      <input name="n" placeholder="Your full name" maxlength="40" required autocomplete="username">
      <input name="p" type="password" placeholder="Password" maxlength="40" required autocomplete="current-password">
      <button type="submit">Log in</button><span class="hw-msg" style="width:100%;font-weight:700"></span></form>`;
  }
  function bindLogin(id, done){
    const f = document.getElementById(id); if(!f) return;
    f.onsubmit = async e => {
      e.preventDefault(); const m = f.querySelector('.hw-msg'); m.style.color = ''; m.textContent = 'Checking…';
      try{ await login(f.n.value, f.p.value); done && done(); }
      catch(err){ m.style.color = '#d04848'; m.textContent = /wrong name or password/.test(err.message) ? '❌ Wrong name or password. Check how you write your name and try again.' : err.message === 'NOT_SET' ? 'Homework is not switched on yet.' : '❌ Could not connect. Check the internet and try again.'; }
    };
  }

  // lesson pages: a small bar at the top – log in so homework counts
  function lessonBar(){
    const old = document.getElementById('hwBar'); if(old) old.remove();
    const bar = document.createElement('div'); bar.id = 'hwBar';
    bar.style.cssText = 'position:relative;z-index:9998;background:#fff8e1;color:#1d2640;border-bottom:3px solid #F2B33D;padding:8px 14px;font:15px/1.4 "Segoe UI",Arial,sans-serif';
    const st = student();
    if(st){
      bar.innerHTML = `📌 <b>${esc(st.name)}</b> – your homework scores are saved for your teacher. <button type="button" style="font:inherit;border:0;background:none;color:#2f6fdf;text-decoration:underline;cursor:pointer">Not you?</button>`;
      bar.querySelector('button').onclick = () => { logout(); lessonBar(); };
      [['sName', st.name], ['wn', st.name], ['sClass', 'English 6'], ['wc', 'English 6']].forEach(([id, v]) => { const el = document.getElementById(id); if(el && !el.value) el.value = v; });
    } else {
      bar.innerHTML = loginForm('hwBarLogin').replace('class="hw-login"', 'class="hw-login" style="display:flex;gap:8px;flex-wrap:wrap;align-items:center"');
      bar.querySelectorAll('input').forEach(i => i.style.cssText = 'font:inherit;padding:.35em .6em;border-radius:8px;border:1px solid #c9b46a');
      bar.querySelector('button').style.cssText = 'font:inherit;font-weight:700;border:0;border-radius:999px;padding:.35em 1em;background:#2f6fdf;color:#fff;cursor:pointer';
    }
    document.body.prepend(bar);
    if(!st) bindLogin('hwBarLogin', () => lessonBar());
  }

  // ---------- slides first: the first time a lesson is opened, students must go through every slide ----------
  // cfg = {key, total, state: () => [slide index (0 = title), steps shown, steps per slide], onChange(seen, total, done)}
  function slidesGate(cfg){
    const DK = 'hub_slides_done_' + cfg.key, SK = 'hub_slides_seen_' + cfg.key, item = cfg.key + ':slides';
    let seen = new Set((() => { try{ return JSON.parse(get(SK) || '[]'); }catch(e){ return []; } })());
    const g = {
      done(){ return get(DK) === '1' || !!best(item); },
      seen: () => seen.size, total: cfg.total,
      missing: () => Array.from({length: cfg.total}, (_, k) => k + 1).filter(k => !seen.has(k))
    };
    function finish(){
      if(get(DK) === '1') return;
      set(DK, '1');
      report(item, cfg.total, cfg.total, Array.from({length: cfg.total}, (_, i) => ({q: i + 1, s: 'Slide ' + (i + 1), a: '✔ seen', ok: true, c: ''})));
      cfg.onChange && cfg.onChange(seen.size, cfg.total, true);
    }
    function check(){
      if(get(DK) === '1') return;
      let st; try{ st = cfg.state(); }catch(e){ return; }
      const [i, step, steps] = st;
      if(i > 0 && step >= steps && !seen.has(i)){
        seen.add(i); set(SK, JSON.stringify([...seen]));
        cfg.onChange && cfg.onChange(seen.size, cfg.total, false);
        if(seen.size >= cfg.total) finish();
      }
    }
    // check just BEFORE every click / key press (so a fast "Next" on the last part still counts) and just after it
    ['pointerdown', 'click', 'keydown'].forEach(ev => document.addEventListener(ev, () => { check(); setTimeout(check, 0); }, true));
    setInterval(check, 150);
    // homework results from the sheet may say it was done on another device
    (loaded || load()).then(() => { if(g.done()) cfg.onChange && cfg.onChange(cfg.total, cfg.total, true); });
    return g;
  }

  window.HubHW = {nameKey, isFor, voice, slidesGate, lessonBar, load, report, fromMarks, catalogue, info, call, student, login, logout, loginForm, bindLogin, get state(){ return state; }};
  window.Assign = window.HubHW;   // the teacher page uses this name
  document.addEventListener('DOMContentLoaded', () => { render(); load(); });
  let lastLoad = Date.now();
  document.addEventListener('visibilitychange', () => { if(document.visibilityState === 'visible' && Date.now() - lastLoad > 20000){ lastLoad = Date.now(); load(); } });
  setInterval(() => render(), 60000);
})();

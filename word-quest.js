// Word Quest – read the meaning, choose the right word from 4. Shared by all lessons.
// WordQuest.mount(element, {key, words: [{w, mean}], speak(word), next: {label, go()} })
// key = lesson key (homework item "<key>:game"). 20 seconds per question for the speed bonus.
(function(){
  const GT = 20000;
  const CSS = `
.wq-box{background:linear-gradient(160deg,#173a5c,#1f6f8b);color:#fff;border-radius:18px;padding:16px;position:relative;overflow:hidden;font-family:"Segoe UI",Calibri,Arial,sans-serif}
.wq-hud{display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;font-weight:800}
.wq-pts{font-size:1.25em;color:#F2B33D}
.wq-streak{background:#E07B39;color:#fff;border-radius:999px;padding:.15em .8em;font-size:.9em;opacity:0;transition:.3s}
.wq-streak.on{opacity:1}
.wq-bar{height:10px;border-radius:999px;background:#ffffff22;margin:10px 0 4px;overflow:hidden}
.wq-bar i{display:block;height:100%;background:#F2B33D;transition:width .4s}
.wq-time{height:6px;border-radius:999px;background:#ffffff18;overflow:hidden;margin-bottom:12px}
.wq-time i{display:block;height:100%;background:#6FD3A8;width:100%}
.wq-card{background:#fff;color:#173a5c;border-radius:18px;padding:18px 20px;text-align:center;box-shadow:0 8px 24px #0005;animation:wqpop .3s}
@keyframes wqpop{from{transform:scale(.96);opacity:0}}
.wq-lab{font-size:.85em;font-weight:800;color:#B85042;letter-spacing:.05em}
.wq-m{font-size:1.4em;font-weight:700;line-height:1.35;margin-top:6px}
.wq-opts{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-top:14px}
.wq-opts button{font:inherit;font-size:1.2em;font-weight:800;padding:.75em .5em;border-radius:16px;background:#E6F2F6;color:#173a5c;border:4px solid transparent;cursor:pointer;transition:transform .1s}
.wq-opts button:hover:not(:disabled){transform:translateY(-2px);background:#fff}
.wq-opts button:disabled{cursor:default}
.wq-opts button.right{background:#d9f7e6;border-color:#3cb878;animation:wqbump .4s}
.wq-opts button.wrong{background:#fde2e2;border-color:#e05a5a;animation:wqshake .4s}
@keyframes wqbump{50%{transform:scale(1.08)}}
@keyframes wqshake{20%,60%{transform:translateX(-8px)}40%,80%{transform:translateX(8px)}}
.wq-msg{text-align:center;font-weight:800;min-height:1.6em;margin-top:10px;font-size:1.1em}
.wq-float{position:absolute;font-weight:900;color:#F2B33D;font-size:1.6em;pointer-events:none;animation:wqup 1s forwards}
@keyframes wqup{to{transform:translateY(-60px);opacity:0}}
.wq-end,.wq-start{text-align:center;padding:14px 10px}
.wq-stars{font-size:2.6em;letter-spacing:6px}
.wq-big{font-size:2.2em;font-weight:900;color:#F2B33D}
.wq-btn{font:inherit;font-weight:800;font-size:1.15em;border:0;border-radius:999px;padding:.65em 1.8em;background:#F2B33D;color:#173a5c;cursor:pointer;margin:6px}
.wq-btn.ghost{background:#ffffff26;color:#fff}
@media(max-width:600px){.wq-opts{grid-template-columns:1fr}.wq-m{font-size:1.2em}}`;
  let actx = null;
  function beep(ok){ try{ actx = actx || new (window.AudioContext || window.webkitAudioContext)(); const o = actx.createOscillator(), g = actx.createGain(); o.connect(g); g.connect(actx.destination);
    const n = actx.currentTime; o.type = ok ? 'triangle' : 'sawtooth'; o.frequency.setValueAtTime(ok ? 660 : 200, n); if(ok) o.frequency.setValueAtTime(880, n + .09);
    g.gain.setValueAtTime(.12, n); g.gain.exponentialRampToValueAtTime(.001, n + (ok ? .28 : .35)); o.start(n); o.stop(n + .4); }catch(e){} }
  const shuffle = a => { a = a.slice(); for(let i = a.length - 1; i > 0; i--){ const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const esc = s => String(s).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  function tts(w){ try{ if(!('speechSynthesis' in window)) return; speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(w);
    const v = speechSynthesis.getVoices().filter(x => /^en[-_]/i.test(x.lang)).sort((a, b) => (/natural|neural|online|google/i.test(b.name) ? 1 : 0) - (/natural|neural|online|google/i.test(a.name) ? 1 : 0))[0];
    if(v){ u.voice = v; u.lang = v.lang; } else u.lang = 'en-GB'; u.rate = .9; speechSynthesis.speak(u); }catch(e){} }

  function mount(el, cfg){
    if(!document.getElementById('wq-css')){ const s = document.createElement('style'); s.id = 'wq-css'; s.textContent = CSS; document.head.appendChild(s); }
    const W = cfg.words, speak = cfg.speak || tts, N = W.length;
    const G = {q: [], i: 0, pts: 0, first: 0, streak: 0, best: 0, res: [], t0: 0, timer: null, lock: false, tries: 0, wrong: ''};
    el.classList.add('wq-box');
    const $ = s => el.querySelector(s);
    function start(){
      el.innerHTML = `<div class="wq-start"><div style="font-size:52px">🎮</div><h3 style="margin:.3em 0">Word Quest</h3>
        <p style="margin:.2em 0 1em;opacity:.85">Read the meaning and choose the right word. ${N} questions · 10 points each · up to +5 for speed · 🔥 streak bonus</p>
        <button class="wq-btn" data-a="play">▶ Play</button></div>`;
    }
    function play(){ G.q = shuffle(W.map((_, i) => i)); G.i = 0; G.pts = 0; G.first = 0; G.streak = 0; G.best = 0; G.res = []; round(); }
    function round(){
      clearInterval(G.timer); G.lock = false; G.tries = 0; G.wrong = '';
      const d = W[G.q[G.i]], opts = shuffle([d.w, ...shuffle(W.filter(x => x.w !== d.w)).slice(0, 3).map(x => x.w)]);
      el.innerHTML = `<div class="wq-hud"><span>Question ${G.i + 1} / ${N}</span><span class="wq-streak${G.streak >= 2 ? ' on' : ''}">🔥 ${G.streak} in a row</span><span class="wq-pts">⭐ ${G.pts}</span></div>
        <div class="wq-bar"><i style="width:${G.i / N * 100}%"></i></div><div class="wq-time"><i></i></div>
        <div class="wq-card"><div class="wq-lab">WHICH WORD MEANS…?</div><div class="wq-m">${esc(d.mean)}</div>
        <div class="wq-opts">${opts.map(o => `<button data-w="${esc(o)}">${esc(o)}</button>`).join('')}</div></div><div class="wq-msg"></div>`;
      G.t0 = Date.now();
      G.timer = setInterval(() => { const left = Math.max(0, 1 - (Date.now() - G.t0) / GT), b = $('.wq-time i');
        if(b){ b.style.width = left * 100 + '%'; b.style.background = left > .5 ? '#6FD3A8' : left > .2 ? '#F2A65A' : '#e05a5a'; } if(!left) clearInterval(G.timer); }, 100);
    }
    function pick(b){
      if(G.lock) return; const d = W[G.q[G.i]], ok = b.dataset.w === d.w; G.tries++; speak(cfg.speakTarget ? d.w : b.dataset.w);
      const msg = $('.wq-msg');
      if(ok){
        G.lock = true; clearInterval(G.timer); b.classList.add('right'); beep(true);
        const first = G.tries === 1; let p;
        if(first){ G.first++; G.streak++; G.best = Math.max(G.best, G.streak); p = 10 + Math.max(0, Math.round(5 * (1 - (Date.now() - G.t0) / GT))) + (G.streak >= 3 ? 5 : 0); }
        else { G.streak = 0; p = 3; }
        G.pts += p; G.res.push({w: d.w, mean: d.mean, ok: first, pick: first ? d.w : G.wrong});
        const r = b.getBoundingClientRect(), box = el.getBoundingClientRect(), f = document.createElement('div');
        f.className = 'wq-float'; f.textContent = '+' + p; f.style.left = (r.left - box.left + r.width / 2 - 20) + 'px'; f.style.top = (r.top - box.top - 10) + 'px'; el.appendChild(f);
        $('.wq-pts').textContent = '⭐ ' + G.pts; const st = $('.wq-streak'); st.textContent = `🔥 ${G.streak} in a row`; st.classList.toggle('on', G.streak >= 2);
        msg.textContent = first ? (G.streak >= 3 ? '🔥 On fire! Streak bonus +5' : ['🎉 Great!', '✅ Correct!', '🌟 Super!', '👏 Well done!'][G.i % 4]) : '✅ Yes – now you know it!';
        msg.style.color = '#6FD3A8';
        el.querySelectorAll('.wq-opts button').forEach(x => x.disabled = true);
        setTimeout(() => { G.i++; G.i < N ? round() : end(); }, 1300);
      } else {
        if(G.tries === 1) G.wrong = b.dataset.w;
        b.classList.add('wrong'); b.disabled = true; beep(false); G.streak = 0; $('.wq-streak').classList.remove('on');
        msg.textContent = '❌ Not this one – try again!'; msg.style.color = '#FF9A9A';
      }
    }
    function end(){
      clearInterval(G.timer); const n = G.first, stars = n === N ? 3 : n >= N * .7 ? 2 : n >= N * .4 ? 1 : 0;
      el.innerHTML = `<div class="wq-end"><div class="wq-stars">${'⭐'.repeat(stars)}${'☆'.repeat(3 - stars)}</div><div class="wq-big">${G.pts} points</div>
        <p style="margin:.4em 0">Right the first time: <b>${n}/${N}</b> · Best streak: <b>🔥 ${G.best}</b></p>
        ${n < N ? `<p style="opacity:.85;margin:.2em 0">Words to practise: ${G.res.filter(r => !r.ok).map(r => `<b>${esc(r.w)}</b>`).join(', ')}</p>` : ''}
        <button class="wq-btn ghost" data-a="play">↺ Play again</button>${cfg.next ? `<button class="wq-btn" data-a="next">${esc(cfg.next.label)}</button>` : ''}</div>`;
      try{ localStorage.setItem('wq_played_' + cfg.key, '1'); }catch(e){}
      cfg.onScore && cfg.onScore(n, N);
      try{ window.HubHW && HubHW.report(cfg.key + ':game', n, N, G.res.map((r, k) => ({q: k + 1, s: r.mean, a: r.pick || '', ok: r.ok, c: r.w}))); }catch(e){}
    }
    el.addEventListener('click', e => {
      const a = e.target.closest('[data-a]'); if(a){ if(a.dataset.a === 'play') play(); if(a.dataset.a === 'next' && cfg.next) cfg.next.go(); return; }
      const b = e.target.closest('.wq-opts button'); if(b && !b.disabled) pick(b);
    });
    start();
  }
  const played = key => { try{ return localStorage.getItem('wq_played_' + key) === '1'; }catch(e){ return false; } };
  window.WordQuest = {mount, played};
})();

// English 6 teacher page → 📝 Test design (copied from the IELTS L19 · L20 site, made for A1 students).
// The teacher clicks words / grammar points from the lessons (hub-words.js) and her own extra items,
// then makes a printable test: ⚡ instantly from the lesson data, or ✨ with AI (Worker mode "test").
// Everything is kept in this browser only (localStorage): the choice, own items and the last tests.
(function () {
  const AI_URL = "https://ielts-l19-l20.dothithanhdung.workers.dev";   // the AI of the IELTS L19 · L20 site (same Gemini key)
  const LEVEL = "Vietnamese Grade 6 students, CEFR A1 (beginners). Use very short, simple sentences (5-12 words), easy everyday words and only present simple unless a grammar point asks for something else";
  const toast = t => (window.toast ? window.toast(t) : alert(t));
  const e = v => String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const ls = {
    get(k, d) { try { const v = localStorage.getItem("e6td-" + k); return v == null ? d : JSON.parse(v) } catch (x) { return d } },
    set(k, v) { try { localStorage.setItem("e6td-" + k, JSON.stringify(v)) } catch (x) { } },
  };
  const TYPES = [
    ["gap", "Complete the sentences (word box)", true],
    ["mcq", "Choose A, B or C", true],
    ["meaning", "Meaning → write the word (first letters given)", true],
    ["vi", "Translate sentences Vietnamese → English (AI)", false],
    ["error", "Find and correct the mistake", false, "ai"],
    ["rewrite", "Rewrite the sentence (same meaning)", false, "ai"],
  ];
  const T = {
    sel: new Set(ls.get("sel", [])),
    types: new Set(ls.get("types", TYPES.filter(t => t[2]).map(t => t[0]))),
    own: ls.get("own", { words: [], grammar: [] }),
    count: ls.get("count", ""), level: ls.get("level", ""), note: "",
    hist: ls.get("hist", []),      // [{id, title, date, html, how}]
    cur: ls.get("cur", ""),        // id of the test on screen
    busy: false, msg: "", filter: "",
  };
  const save = () => { ls.set("sel", [...T.sel]); ls.set("types", [...T.types]); ls.set("own", T.own); ls.set("count", T.count); ls.set("level", T.level) };

  // ---- what can be chosen ----
  const strip = h => String(h || "").replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();
  function groups() {
    const G = [];
    for (const l of window.VOCAB_LESSONS || []) {
      const parts = l.parts ? l.parts.map(p => ({ id: l.id + "/" + p.id, name: `${l.unit} · ${p.name}`, short: p.name, unit: l.unit, words: p.words || [] })) : [{ id: l.id, name: `${l.unit} · ${l.title.replace(/ and Listening$/, "")}`, short: l.title.replace(/ and Listening$/, ""), unit: l.unit, words: l.words || [] }];
      for (const p of parts) if (p.words.length) G.push({ id: p.id, name: p.name, unit: p.unit, short: p.short, items: p.words.map(w => ({ key: "w:" + p.id + ":" + w[0], w: w[0], m: w[1] || "", vi: w[2] || "", ipa: w[3] || "", ex: w[4] || "", src: `${p.unit} ${p.short}`, unit: p.unit, short: p.short, gid: p.id })) });
    }
    const gram = [];
    for (const l of window.VOCAB_LESSONS || []) {
      const ref = l.ref && l.ref.match(/Grammar reference:[^–-]*[–-]\s*(.+)$/i);
      if (ref) gram.push({ key: "g:" + l.id, w: ref[1].trim(), note: strip(l.intro).slice(0, 300), src: l.unit, unit: l.unit, short: ref[1].trim(), grammar: true, gid: "grammar", words: (l.words || []).map(w => w[0]) });
      for (const g of l.grammar || []) gram.push({ key: "g:" + l.id + ":" + g.name, w: g.name, note: strip(g.note), src: l.unit, unit: l.unit, short: g.name, grammar: true, gid: "grammar" });
    }
    T.own.grammar.forEach((g, i) => gram.push({ key: "og:" + g.name, w: g.name, note: g.note || "", src: "", grammar: true, own: i, gid: "grammar" }));
    G.push({ id: "grammar", name: "✏️ Grammar points", items: gram, grammar: true });
    G.push({ id: "own", name: "➕ My own words", items: T.own.words.map((x, i) => ({ key: "o:" + x.w, w: x.w, m: x.m || "", vi: x.vi || "", ex: x.ex || "", src: "", short: "Own words", own: i, gid: "own" })), own: true });
    return G;
  }
  const allItems = () => groups().flatMap(g => g.items);
  const chosen = () => allItems().filter(x => T.sel.has(x.key));

  // ---- the page ----
  function html() {
    const G = groups(), ch = chosen();
    const chip = x => `<label class="pkc td-c" title="${e(x.grammar ? x.note : [x.m, x.vi].filter(Boolean).join(" – "))}" data-find="${e((x.w + " " + (x.m || "") + " " + (x.vi || "")).toLowerCase())}"><input type="checkbox" class="tdI" value="${e(x.key)}" ${T.sel.has(x.key) ? "checked" : ""}><span>${e(x.w)}</span>${x.own != null ? `<button type="button" class="td-x" data-tdrm="${e(x.key)}" title="Remove">×</button>` : ""}</label>`;
    const sec = g => { const n = g.items.filter(x => T.sel.has(x.key)).length;
      return `<details class="pksec td-g" data-g="${e(g.id)}" ${n || g.id === G[0].id || g.grammar || g.own ? "open" : ""}><summary><b>${e(g.name)}</b> <span class="note pkn">${n ? n + " chosen" : ""}</span>${g.items.length ? ` <button type="button" class="td-mini" data-tdall="${e(g.id)}">All</button><button type="button" class="td-mini" data-tdnone="${e(g.id)}">None</button>` : ""}</summary>
      <div class="pkchips">${g.items.map(chip).join("") || `<span class="note">${g.grammar ? "Add a grammar point below (e.g. Present perfect vs past simple)." : "Add your own words below."}</span>`}</div>
      ${g.grammar ? `<form class="inline td-add" data-tdadd="grammar"><input name="a" placeholder="Grammar point, e.g. Present perfect vs past simple" style="flex:2"><input name="b" placeholder="Note for the AI (optional), e.g. for/since, ever/never" style="flex:2"><button type="submit">Add</button></form>` : ""}
      ${g.own ? `<form class="inline td-add" data-tdadd="words"><input name="a" placeholder="Word or phrase" style="flex:1"><input name="b" placeholder="Meaning (English)" style="flex:2"><input name="c" placeholder="Vietnamese (optional)" style="flex:1"><button type="submit">Add</button></form><p class="note" style="margin:4px 0 0">Tip: paste many at once, one per line: <i>word - meaning - tiếng Việt</i>, into the first box.</p>` : ""}</details>` };
    const tests = T.hist.map(h => `<button type="button" class="td-mini ${h.id === T.cur ? "on" : ""}" data-tdopen="${e(h.id)}" title="${e(h.date)}">${e(h.title.slice(0, 40))}</button>`).join("");
    return `<div id="td"><section class="card"><h2>📝 Test design</h2>
    <p class="note">Click the words and grammar points you want in the test, choose the kinds of questions, then make the test. You can change any text of the test before you print or copy it.</p>
    <input id="tdFind" placeholder="🔍 Find a word…" value="${e(T.filter)}" style="margin:6px 0 10px">
    ${G.map(sec).join("")}
    <div class="td-sum"><b id="tdN">${ch.length} chosen</b> <span class="note" id="tdList">${e(ch.map(x => x.w).join(" · "))}</span>${ch.length ? ` <button type="button" class="td-mini" data-tdclear="1">Clear all</button>` : ""}</div>
    <h3 style="margin:16px 0 6px">Kinds of questions</h3>
    <div class="pkchips">${TYPES.map(([k, l, , ai]) => `<label class="pkc"><input type="checkbox" class="tdT" value="${k}" ${T.types.has(k) ? "checked" : ""}><span>${e(l)}${ai ? " <small class=\"note\">(AI only)</small>" : ""}</span></label>`).join("")}</div>
    <div class="td-opts">
      <label>Number of questions <input id="tdCount" type="number" min="4" max="50" placeholder="auto" value="${e(T.count)}"></label>
      <label style="flex:3">Note for the AI (optional) <input id="tdNote" placeholder="e.g. harder distractors; topic: school life; 2 questions on each phrasal verb" value="${e(T.note)}"></label>
    </div>
    <div class="inline" style="margin-top:12px"><button type="button" class="pri" data-tdmake="ai" ${T.busy ? "disabled" : ""}>${T.busy ? "⏳ The AI is writing the test…" : "✨ Make test with AI (new sentences)"}</button><button type="button" data-tdmake="quick">⚡ Quick test from the lesson sentences</button></div>
    <p class="note" id="tdMsg" style="color:var(--red)">${e(T.msg)}</p>
    <p class="note" style="margin:0">✨ AI writes new sentences and can test grammar points (Gemini, about 10–30 seconds, A1 level). ⚡ Quick uses the example sentences and meanings from the lessons: instant, vocabulary only (only the translation sentences need the AI).</p>
    </section>
    <section class="card" id="tdOutCard" ${T.cur ? "" : "hidden"}><div class="inline td-tools"><h2 style="margin:0;flex:1">Your test</h2>
      <label class="pkc"><input type="checkbox" id="tdKey" ${ls.get("printKey", true) ? "checked" : ""}><span>Answer key on a new page</span></label>
      <button type="button" class="pri" data-tdprint="1">🖨️ Print / PDF</button><button type="button" data-tdcopy="1">📋 Copy</button><button type="button" data-tddoc="1">⬇️ Word file</button><button type="button" class="del" data-tddel="1">Delete</button></div>
      <p class="note" style="margin:6px 0">✏️ Click anywhere in the test to change the text; changes are kept in this browser.${tests ? ` Earlier tests: ${tests}` : ""}</p>
      <div id="tdPaper" class="td-paper" contenteditable="true" spellcheck="false">${fixOld((T.hist.find(h => h.id === T.cur) || {}).html)}</div></section></div>`;
  }
  const draw = () => { const r = document.getElementById("td"); if (r) r.outerHTML = html(); filterChips() };
  function filterChips() {
    const q = T.filter.trim().toLowerCase();
    document.querySelectorAll("#td .td-c").forEach(c => c.hidden = !!q && !c.dataset.find.includes(q));
    if (q) document.querySelectorAll("#td details.td-g").forEach(d => { if (d.querySelector(".td-c:not([hidden])")) d.open = true });
  }
  function counts() {
    const ch = chosen(); const n = document.getElementById("tdN"); if (!n) return;
    n.textContent = ch.length + " chosen"; document.getElementById("tdList").textContent = ch.map(x => x.w).join(" · ");
    document.querySelectorAll("#td details.td-g").forEach(d => { const k = d.querySelectorAll(".tdI:checked").length; d.querySelector(".pkn").textContent = k ? k + " chosen" : "" });
  }

  // ---- helpers for making questions ----
  const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1));[a[i], a[j]] = [a[j], a[i]] } return a };
  const rx = s => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const IRR = { go: "go|goes|going|went|gone", take: "take|takes|taking|took|taken", give: "give|gives|giving|gave|given", find: "find|finds|finding|found", put: "put|puts|putting", set: "set|sets|setting", run: "run|runs|running|ran", hang: "hang|hangs|hanging|hung", get: "get|gets|getting|got|gotten", make: "make|makes|making|made", do: "do|does|doing|did|done", be: "be|is|are|am|was|were|been|being", have: "have|has|having|had", come: "come|comes|coming|came", write: "write|writes|writing|wrote|written", read: "read|reads|reading", think: "think|thinks|thinking|thought", feel: "feel|feels|feeling|felt", keep: "keep|keeps|keeping|kept", break: "break|breaks|breaking|broke|broken", bring: "bring|brings|bringing|brought", catch: "catch|catches|catching|caught", grow: "grow|grows|growing|grew|grown", learn: "learn|learns|learning|learnt|learned", teach: "teach|teaches|teaching|taught", sign: "sign|signs|signing|signed", look: "look|looks|looking|looked", join: "join|joins|joining|joined" };
  const PRON = /^(your|yourself|someone|somebody|something|sb|sth|one's|oneself)$/i;
  // find the word (in any form) in its example sentence → [before, found, after] or null
  function findIn(w, ex) {
    if (!ex) return null;
    const toks = w.replace(/[()]/g, "").split(/\s+/).filter(Boolean);
    while (toks.length > 1 && PRON.test(toks[toks.length - 1])) toks.pop();   // "look forward to something" → "look forward to"
    const part = (t, i) => PRON.test(t) ? "[\\w']+" : IRR[t.toLowerCase()] && i === 0 ? `(?:${IRR[t.toLowerCase()]})` : i === 0 || toks.length === 1 ? rx(t.replace(/(e|y)$/i, "")) + "[\\w']*" : rx(t);
    for (const sep of ["\\s+", "\\s+(?:[\\w']+\\s+){0,2}?"]) {
      const m = ex.match(new RegExp("\\b" + toks.map(part).join(sep) + "\\b", "i"));
      if (m) return [ex.slice(0, m.index), m[0], ex.slice(m.index + m[0].length)];
      if (toks.length === 1) break;
    }
    return null;
  }
  const GAP = "…………………………………";
  const SP = "&nbsp;".repeat(12);   // space between options A, B, C (kept in print, copy and Word)
  // older saved tests: give the options real spaces
  const fixOld = h => String(h || "").replace(/<span class="tdp-sp"><\/span>/g, SP);
  // put word w in the same form as "found" is of "base" (e.g. base take up, found took up → w give up becomes gave up)
  const IRR5 = { go: ["goes", "going", "went", "gone"], take: ["takes", "taking", "took", "taken"], give: ["gives", "giving", "gave", "given"], find: ["finds", "finding", "found", "found"], put: ["puts", "putting", "put", "put"], set: ["sets", "setting", "set", "set"], run: ["runs", "running", "ran", "run"], hang: ["hangs", "hanging", "hung", "hung"], get: ["gets", "getting", "got", "got"], make: ["makes", "making", "made", "made"], do: ["does", "doing", "did", "done"], be: ["is", "being", "was", "been"], have: ["has", "having", "had", "had"], come: ["comes", "coming", "came", "come"], write: ["writes", "writing", "wrote", "written"], read: ["reads", "reading", "read", "read"], think: ["thinks", "thinking", "thought", "thought"], feel: ["feels", "feeling", "felt", "felt"], keep: ["keeps", "keeping", "kept", "kept"], break: ["breaks", "breaking", "broke", "broken"], bring: ["brings", "bringing", "brought", "brought"], grow: ["grows", "growing", "grew", "grown"], teach: ["teaches", "teaching", "taught", "taught"], learn: ["learns", "learning", "learnt", "learnt"] };
  function forms(v) {
    v = v.toLowerCase(); if (IRR5[v]) return IRR5[v];
    const dbl = /^(stop|plan|shop|swim|begin|forget|sit|chat|drop)$/.test(v), stem = dbl ? v + v.slice(-1) : v;
    const s = /(s|sh|ch|x|o)$/.test(v) ? v + "es" : /[^aeiou]y$/.test(v) ? v.slice(0, -1) + "ies" : v + "s";
    const ing = /ie$/.test(v) ? v.slice(0, -2) + "ying" : /[^e]e$/.test(v) ? v.slice(0, -1) + "ing" : stem + "ing";
    const ed = /e$/.test(v) ? v + "d" : /[^aeiou]y$/.test(v) ? v.slice(0, -1) + "ied" : stem + "ed";
    return [s, ing, ed, ed];
  }
  function like(w, base, found) {
    const b = base.split(" ")[0].toLowerCase(), f = found.split(" ")[0].toLowerCase(), W = w.split(" ");
    const cap = t => /^[A-Z]/.test(found) ? t[0].toUpperCase() + t.slice(1) : t;
    const i = b === f ? -1 : forms(b).indexOf(f);
    if (i < 0 || /^(be|a|an|the)$/.test(W[0].toLowerCase())) return cap(w);
    W[0] = cap(forms(W[0])[i]);
    return W.join(" ").replace(/\byour\b/, /\bmy\b/.test(found) ? "my" : "your");
  }
  const firstLetters = w => w.split(/\s+/).map(t => (t[0] || "") + "……………………").join("&nbsp; ");
  // first letters are given only for difficult answers: 3+ words, or a long word
  const hard = w => { const t = w.split(/\s+/).filter(Boolean); return t.length >= 3 || t.some(x => x.replace(/\W/g, "").length >= 9) };

  // ⚡ Quick test from the lesson data
  function quick(items) {
    const types = TYPES.map(t => t[0]).filter(t => T.types.has(t) && ["gap", "mcq", "meaning", "vi"].includes(t));
    if (!types.length) types.push("gap", "mcq", "meaning");
    const vocab = items.filter(x => !x.grammar);
    const gr = items.filter(x => x.grammar && x.words && x.words.length);   // e.g. "Phrasal verbs" → the lesson's phrasal verbs
    const pool = [...vocab]; for (const g of gr) for (const w of g.words) { const it = allItems().find(x => !x.grammar && x.w === w); if (it && !pool.includes(it)) pool.push(it) }
    if (!pool.length) return { error: "⚡ Quick tests need vocabulary items. Grammar points you added yourself can only be tested with ✨ AI." };
    const want = Math.min(50, +T.count || pool.length);
    let list = shuffle(pool); while (list.length < want && pool.length) list = list.concat(shuffle(pool)); list = list.slice(0, want);
    const can = (x, t) => t === "gap" || t === "mcq" ? !!findIn(x.w, x.ex) : t === "vi" ? true : !!x.m;
    const bucket = Object.fromEntries(types.map(t => [t, []]));
    let k = 0;
    for (const x of list) { let put = false;
      for (let j = 0; j < types.length && !put; j++) { const t = types[(k + j) % types.length]; if (can(x, t) && !bucket[t].some(y => y.w === x.w)) { bucket[t].push(x); put = true } }
      if (!put) { const t = types.find(t => can(x, t)) || (x.m ? "meaning" : null); if (t) (bucket[t] = bucket[t] || []).push(x) }
      k++ }
    // wrong options: similar length and kind of word first (from the same lesson part, then the other chosen words)
    const pos = x => /\(adjective\)|^(showing|having|feeling|very|not)\b/i.test(x.m) ? "adj" : /\(adverb\)/i.test(x.m) ? "adv" : /^(a|an|the)\b/i.test(x.m) ? "n" : /^(to\s)?[a-z]+\b/i.test(x.m) && x.w.split(" ").length > 1 ? "v" : "";
    const others = x => { const n = x.w.split(" ").length, p = pos(x);
      return shuffle(allItems().filter(y => !y.grammar && y.w !== x.w && (y.gid === x.gid || pool.includes(y))))
        .map(y => [y, (y.w.split(" ").length === n ? 2 : Math.abs(y.w.split(" ").length - n) === 1 ? 1 : 0) + (pos(y) === p ? 2 : 0) + (y.gid === x.gid ? 1 : 0)])
        .sort((a, b) => b[1] - a[1]).map(a => a[0]) };
    const parts = [];
    for (const t of ["gap", "mcq", "meaning", "vi"]) { const L = bucket[t]; if (!L || !L.length) continue;
      if (t === "gap") { let changed = false;
        const qs = L.map(x => { const [a, f, b] = findIn(x.w, x.ex); if (f.toLowerCase() !== x.w.toLowerCase()) changed = true; return { q: a + "___" + b, answer: f, item: x.w, src: x.src } });
        const extra = shuffle(allItems().filter(y => !y.grammar && !L.some(z => z.w === y.w) && L.some(z => z.gid === y.gid))).slice(0, 2).map(y => y.w);
        parts.push({ kind: "box", instructions: `Complete the sentences with words or phrases from the box.${extra.length ? ` There ${extra.length > 1 ? "are two extra words" : "is one extra word"}.` : ""}${changed ? " Change the form if necessary." : ""}`, box: shuffle([...new Set(L.map(x => x.w))].concat(extra)), extra, questions: qs }) }
      if (t === "mcq") parts.push({ kind: "mcq", instructions: "Choose the correct answer A, B or C.", questions: L.map(x => { const [a, f, b] = findIn(x.w, x.ex);
        const wrong = [...new Set(others(x).map(y => like(y.w, x.w, f)))].filter(w => w.toLowerCase() !== f.toLowerCase()).slice(0, 2);
        const opts = shuffle([f, ...wrong]); return { q: a + "___" + b, options: opts, answer: "ABC"[opts.indexOf(f)], item: x.w, src: x.src } }) });
      if (t === "meaning") parts.push({ kind: "letters", instructions: "Read the meanings and write the word or phrase in English. For difficult words, the first letter of each word is given.", questions: L.map(x => ({ q: x.m, hint: hard(x.w) ? firstLetters(x.w) : "", answer: x.w, item: x.w, src: x.src })) });
      if (t === "vi") parts.push({ kind: "lines", instructions: "Translate the sentences from Vietnamese into English. Use the words and phrases you have learnt.", needAI: L });
    }
    return { title: "", parts };
  }

  // ---- turn a test {title, parts} into the printable page (DD's handout style) ----
  function heading(items) {
    const units = [...new Set(items.map(x => x.unit).filter(Boolean))].sort().reverse();
    const shorts = [...new Set(items.map(x => x.grammar ? x.w : x.short).filter(Boolean))];
    return { line: "ENGLISH 6" + (units.length ? " – " + units.join(" · ") : ""), sub: shorts.join(" · ") };
  }
  function paper(test, items) {
    const H = heading(items); let n = 0, total = 0;
    const title = (test.title || ("VOCABULARY TEST – " + H.sub)).toUpperCase();
    const body = [], key = [];
    (test.parts || []).forEach((p, pi) => {
      const kind = p.kind || ({ gap: "box", mcq: "mcq", meaning: "letters", para: "para" }[p.type]) || "lines";
      const label = `Part ${"ABCDEFGH"[pi]}.`;
      const qs = (p.questions || []).filter(q => q && (q.q || q.answer));
      const box = (p.box || []).filter(Boolean);
      let h = `<p class="tdp-ins"><b>${label}</b> ${e(p.instructions || "")}</p>`, k = `<p class="tdp-kh"><b>${label}</b></p>`;
      if (box.length) h += `<p class="tdp-box">${box.map(e).join("   •   ")}</p>`;
      if (kind === "para") {
        if (p.intro) h += `<p class="tdp-cue">${e(p.intro).replace(/\n/g, "<br>")}</p>`;
        const ans = [];
        const txt = e(p.text || "").replace(/\{([^}]+)\}/g, (m, a) => { ans.push(a); total++; return `<b>(${++n})</b> ${"…".repeat(22)}` });
        h += txt.split(/\n+/).map(t => `<p class="tdp-para">${t}</p>`).join("");
        k += ans.map((a, i) => `<p class="tdp-k">${n - ans.length + i + 1}.  ${e(a)}</p>`).join("");
      }
      for (const q of qs) { n++; total++;
        const qt = e(q.q || "").replace(/_{2,}/g, `<span class="tdp-gap">${kind === "mcq" ? "………" : GAP}</span>`);
        if (kind === "mcq") { const o = (q.options || []).slice(0, 4);
          h += `<p class="tdp-q"><span class="tdp-n">${n}.</span> ${qt}</p><p class="tdp-opt">${o.map((x, i) => `<b>${"ABCD"[i]}</b>&nbsp;&nbsp;${e(String(x).replace(/^[A-D][).:]\s+/, ""))}`).join(SP)}</p>`;
          const L = String(q.answer || "").trim().toUpperCase()[0], oi = "ABCD".indexOf(L);
          k += `<p class="tdp-k">${n}.  ${e(L)}${oi >= 0 && o[oi] ? " – " + e(o[oi]) : ""}${q.src ? ` <span class="tdp-src">(${e(q.src)})</span>` : ""}</p>`; }
        else if (kind === "letters") { h += `<p class="tdp-q"><span class="tdp-n">${n}.</span> ${qt}&nbsp;&nbsp;→&nbsp;&nbsp;${q.hint && String(q.answer || "").trim() ? firstLetters(e(String(q.answer).trim())) : GAP}</p>`; k += `<p class="tdp-k">${n}.  ${e(q.answer)}</p>` }
        else if (kind === "box") { h += `<p class="tdp-q"><span class="tdp-n">${n}.</span> ${/_{2,}/.test(q.q || "") ? qt : qt + " " + GAP}</p>`; k += `<p class="tdp-k">${n}.  ${e(q.answer)}${q.src ? ` <span class="tdp-src">(${e(q.src)})</span>` : ""}</p>` }
        else { h += `<p class="tdp-q"><span class="tdp-n">${n}.</span> ${qt}${/_{2,}/.test(q.q || "") ? "" : `<br><span class="tdp-line">${"…".repeat(38)}${kind === "lines" && q.answer && String(q.answer).split(" ").length > 4 ? "<br>" + "…".repeat(38) : ""}</span>`}</p>`; k += `<p class="tdp-k">${n}.  ${e(q.answer)}</p>` }
      }
      if (p.extra && p.extra.length) k += `<p class="tdp-k">Extra words: ${p.extra.map(e).join(", ")}</p>`;
      body.push(h); key.push(k);
    });
    return `<div class="tdp-test"><p class="tdp-l1">${e(H.line)}</p><h1 class="tdp-t">${e(title)}</h1>${H.sub ? `<p class="tdp-sub">${e(H.sub)}</p>` : ""}
    <p class="tdp-name">Name: ……………………………………………   Class: ………   Date: ……………   Score: ……… / ${total}</p>${body.join("")}</div>
    <div class="tdp-key"><h2 class="tdp-kt">ANSWER KEY (for the teacher)</h2><p class="tdp-k">One mark for each correct answer (total ${total}).</p>${key.join("")}</div>`;
  }

  // ---- ask the AI (Worker mode "test") → {test} or {error} ----
  async function askAI(vocab, gram, types, count) {
    try {
      const r = await fetch(AI_URL, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ mode: "test", level: LEVEL, items: vocab.map(x => ({ w: x.w, m: x.m, vi: x.vi, ex: x.ex, src: x.src })), grammar: gram.map(g => ({ name: g.w, note: g.note + (g.words && g.words.length ? " Lesson words: " + g.words.join(", ") : ""), src: g.src })), types, count, note: T.note }) });
      const j = await r.json().catch(() => ({}));
      if (r.ok && Array.isArray(j.parts)) return { test: j };
      return { error: j.error === "Missing question or answer" ? "The AI test maker is not switched on yet: Cloudflare is still running an older copy of the Worker. Open Cloudflare → Workers & Pages → ielts-l19-l20 → Edit code, replace ALL the code with the newest setup/worker.js, then press Deploy."
        : r.status === 429 ? `The free AI limit is busy right now. Try again in ${j.retryAfter || 30} seconds${j.kind === "day" ? " (today's free limit may be used up)" : ""}.`
        : "The AI could not make the test (" + (j.error || r.status) + "). Please try again." };
    } catch (err) { return { error: "No connection to the AI (" + err.message + "). Please try again." } }
  }

  // ---- make the test ----
  async function make(how) {
    const items = chosen();
    if (!items.length) { T.msg = "Click some words or grammar points first."; draw(); return }
    T.count = document.getElementById("tdCount").value; T.note = document.getElementById("tdNote").value; save();
    let test;
    let warn = "";
    if (how === "quick") { test = quick(items); if (test.error) { T.msg = test.error; draw(); return }
      // Vietnamese sentences to translate are written by the AI (the lessons have no Vietnamese sentences)
      const vp = test.parts.find(p => p.needAI);
      if (vp) { T.busy = true; draw();
        const r = await askAI(vp.needAI, [], ["vi"], vp.needAI.length); T.busy = false;
        const ap = r.test && r.test.parts.find(p => (p.questions || []).length);
        if (ap) vp.questions = ap.questions; else { test.parts = test.parts.filter(p => p !== vp); warn = "The translation part was left out: " + (r.error || "the AI sent no sentences.") }
        delete vp.needAI } }
    else {
      T.busy = true; T.msg = ""; draw();
      const r = await askAI(items.filter(x => !x.grammar), items.filter(x => x.grammar), [...T.types], +T.count || 0);
      T.busy = false;
      if (r.error) { T.msg = r.error; draw(); return }
      test = r.test;
    }
    const id = Date.now().toString(36);
    const title = (test.title || "VOCABULARY TEST – " + heading(items).sub);
    T.hist.unshift({ id, title: (how === "quick" ? "⚡ " : "✨ ") + title, date: new Date().toLocaleString("en-GB"), html: paper(test, items) });
    T.hist = T.hist.slice(0, 12); T.cur = id; T.msg = warn; ls.set("hist", T.hist); ls.set("cur", id);
    draw(); document.getElementById("tdOutCard")?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  // ---- print, copy, Word ----
  const PCSS = `.tdp-test,.tdp-key{font-family:"Times New Roman",Times,serif;font-size:12.5pt;line-height:1.5;color:#000}
  .tdp-l1{text-align:center;margin:0;font-size:11pt}.tdp-t{text-align:center;font-size:16pt;margin:4px 0 0;color:#000}.tdp-sub{text-align:center;margin:0 0 8px;font-style:italic}
  .tdp-name{margin:10px 0 14px}.tdp-ins{margin:14px 0 6px}.tdp-box{border:1px solid #000;padding:6px 10px;text-align:center;margin:6px 0 10px}
  .tdp-q{margin:4px 0}.tdp-opt{margin:0 0 6px 28px}.tdp-sp{display:inline-block;width:48px}.tdp-cue{margin:6px 0 8px 14px}.tdp-para{margin:6px 0;line-height:1.9}
  .tdp-k{margin:2px 0}.tdp-kh{margin:10px 0 2px}.tdp-kt{font-size:14pt;margin:0 0 6px;color:#000}.tdp-src{color:#555;font-size:10.5pt}.tdp-key{margin-top:28px;border-top:1px dashed #999;padding-top:12px}`;
  function paperHTML(withKey) {
    const p = document.getElementById("tdPaper").cloneNode(true);
    if (!withKey) p.querySelector(".tdp-key")?.remove();
    return p.innerHTML;
  }
  function printIt() {
    const withKey = document.getElementById("tdKey").checked; ls.set("printKey", withKey);
    const w = window.open("", "_blank");
    if (!w) { toast("Please allow pop-ups to print."); return }
    w.document.write(`<!DOCTYPE html><html><head><meta charset="utf-8"><title>${e((T.hist.find(h => h.id === T.cur) || {}).title || "Test")}</title><style>@page{size:A4;margin:16mm 16mm}body{margin:0}${PCSS}.tdp-key{page-break-before:always;break-before:page;border:0;margin:0;padding:0}</style></head><body>${paperHTML(withKey)}</body></html>`);
    w.document.close(); w.focus(); setTimeout(() => w.print(), 300);
  }
  async function copyIt() {
    const withKey = document.getElementById("tdKey").checked;
    const h = `<style>${PCSS}</style>` + paperHTML(withKey);
    const div = document.createElement("div"); div.innerHTML = paperHTML(withKey);
    div.querySelectorAll("p,h1,h2").forEach(p => p.append("\n"));
    const text = div.textContent.replace(/\n{3,}/g, "\n\n");
    try { await navigator.clipboard.write([new ClipboardItem({ "text/html": new Blob([h], { type: "text/html" }), "text/plain": new Blob([text], { type: "text/plain" }) })]); toast("Copied – paste it into Word or Google Docs") }
    catch (err) { try { await navigator.clipboard.writeText(text); toast("Copied as plain text") } catch (x) { toast("Could not copy – select the test and press Ctrl+C") } }
  }
  function wordIt() {
    const withKey = document.getElementById("tdKey").checked, t = (T.hist.find(h => h.id === T.cur) || {}).title || "Test";
    const doc = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40"><head><meta charset="utf-8"><title>${e(t)}</title><style>@page{size:21cm 29.7cm;margin:1.6cm}${PCSS}.tdp-key{page-break-before:always;border:0}</style></head><body>${paperHTML(withKey)}</body></html>`;
    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob(["﻿" + doc], { type: "application/msword" }));
    a.download = t.replace(/^[⚡✨]\s*/, "").replace(/[^\w\- ]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 60) + ".doc"; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }

  // ---- events (only inside #td) ----
  document.addEventListener("change", ev => {
    const el = ev.target; if (!el.closest("#td")) return;
    if (el.classList.contains("tdI")) { el.checked ? T.sel.add(el.value) : T.sel.delete(el.value); save(); counts() }
    if (el.classList.contains("tdT")) { el.checked ? T.types.add(el.value) : T.types.delete(el.value); save() }
    if (el.id === "tdKey") ls.set("printKey", el.checked);
    if (el.id === "tdCount") { T.count = el.value; save() }
    if (el.id === "tdNote") T.note = el.value;
  });
  document.addEventListener("input", ev => {
    if (ev.target.id === "tdFind") { T.filter = ev.target.value; filterChips() }
    if (ev.target.id === "tdPaper") { const h = T.hist.find(x => x.id === T.cur); if (h) { h.html = ev.target.innerHTML; clearTimeout(T.saveT); T.saveT = setTimeout(() => ls.set("hist", T.hist), 600) } }
  });
  document.addEventListener("click", ev => {
    const b = ev.target.closest("#td button"); if (!b) return;
    const d = b.dataset;
    if (d.tdall || d.tdnone) { ev.preventDefault(); const g = groups().find(x => x.id === (d.tdall || d.tdnone)); g.items.forEach(x => d.tdall ? T.sel.add(x.key) : T.sel.delete(x.key)); save(); b.closest("details").querySelectorAll(".tdI").forEach(c => c.checked = !!d.tdall); b.closest("details").open = true; counts(); return }
    if (d.tdrm) { ev.preventDefault(); const k = d.tdrm; if (k.startsWith("o:")) T.own.words = T.own.words.filter(x => "o:" + x.w !== k); else T.own.grammar = T.own.grammar.filter(x => "og:" + x.name !== k); T.sel.delete(k); save(); draw(); return }
    if (d.tdclear) { T.sel.clear(); save(); draw(); return }
    if (d.tdmake) { make(d.tdmake); return }
    if (d.tdopen) { T.cur = d.tdopen; ls.set("cur", T.cur); draw(); return }
    if (d.tdprint) { printIt(); return }
    if (d.tdcopy) { copyIt(); return }
    if (d.tddoc) { wordIt(); return }
    if (d.tddel) { if (!d.sure) { d.sure = 1; b.textContent = "Tap again to delete"; return } T.hist = T.hist.filter(h => h.id !== T.cur); T.cur = T.hist[0]?.id || ""; ls.set("hist", T.hist); ls.set("cur", T.cur); draw(); return }
  });
  document.addEventListener("submit", ev => {
    const f = ev.target; if (!f.matches("#td form.td-add")) return; ev.preventDefault(); ev.stopImmediatePropagation();
    const a = f.a.value.trim(), b = f.b.value.trim(), c = f.c ? f.c.value.trim() : ""; if (!a) return;
    if (f.dataset.tdadd === "grammar") { if (!T.own.grammar.some(x => x.name === a)) T.own.grammar.push({ name: a, note: b }); T.sel.add("og:" + a) }
    else {
      const lines = a.includes("\n") || /\s[-–]\s/.test(a) && !b ? a.split(/\n/) : null;
      const add = (w, m, vi) => { w = w.trim(); if (!w) return; if (!T.own.words.some(x => x.w === w)) T.own.words.push({ w, m: (m || "").trim(), vi: (vi || "").trim() }); T.sel.add("o:" + w) };
      if (lines) lines.forEach(l => { const [w, m, vi] = l.split(/\s+[-–]\s+|\t/); add(w, m, vi) }); else add(a, b, c);
    }
    save(); draw(); document.querySelector(`#td form[data-tdadd="${f.dataset.tdadd}"] input`)?.focus();
  }, true);
  // paste many own words at once into the first box
  document.addEventListener("paste", ev => { const i = ev.target; if (!i.matches?.('#td form[data-tdadd="words"] input[name=a]')) return; const t = ev.clipboardData.getData("text"); if (!t.includes("\n")) return;
    ev.preventDefault(); t.split(/\r?\n/).forEach(l => { const [w, m, vi] = l.split(/\s+[-–]\s+|\t/); if (w && w.trim() && !T.own.words.some(x => x.w === w.trim())) { T.own.words.push({ w: w.trim(), m: (m || "").trim(), vi: (vi || "").trim() }); T.sel.add("o:" + w.trim()) } }); save(); draw() });

  window.TD = { html, after: filterChips, _findIn: findIn, _quick: quick, _groups: groups };
})();

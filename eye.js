// Show / hide eye for every password box on the page (also boxes that are drawn later).
// The same file is used on all of DD's sites. The password is hidden again when the form is sent.
(function () {
  "use strict";
  const svg = body => `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
  const EYE = '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>';
  const SHOW = svg(EYE), HIDE = svg(EYE + '<path d="M4 4l16 16"/>');

  const css = document.createElement("style");
  css.textContent = `.pw-wrap{position:relative;display:flex;box-sizing:border-box;max-width:100%}
.pw-wrap>input{flex:1 1 auto;min-width:0;max-width:100%;margin:0;padding-right:50px!important}
.pw-wrap>input::-ms-reveal{display:none}
.pw-wrap>button.pw-eye{position:absolute;top:0;right:0;bottom:0;width:46px;min-width:0;min-height:0;height:auto;margin:0;padding:0;border:0;background:none;box-shadow:none;color:inherit;opacity:.75;display:grid;place-items:center;cursor:pointer;transform:none}
.pw-wrap>button.pw-eye:hover,.pw-wrap>button.pw-eye[aria-pressed=true]{opacity:1}
.pw-wrap>button.pw-eye:focus-visible{outline:3px solid currentColor;outline-offset:-5px;border-radius:12px}`;
  document.head.appendChild(css);

  function set(input, btn, show) {
    input.type = show ? "text" : "password";
    btn.style.color = getComputedStyle(input).color;   // visible on dark and light boxes
    btn.innerHTML = show ? HIDE : SHOW;
    btn.title = show ? "Hide password" : "Show password";
    btn.setAttribute("aria-label", btn.title);
    btn.setAttribute("aria-pressed", String(show));
  }

  function add(input) {
    input.dataset.eye = "1";
    const cs = getComputedStyle(input), inRow = /flex/.test(getComputedStyle(input.parentElement).display);
    const wrap = document.createElement("pw-box"), btn = document.createElement("button");
    wrap.className = "pw-wrap";   // own tag name, so the page's rules for span / div don't touch it
    wrap.style.margin = cs.margin;
    if (cs.maxWidth !== "none") wrap.style.maxWidth = cs.maxWidth;
    if (inRow) { wrap.style.flex = cs.flex; wrap.style.minWidth = `max(150px, ${parseFloat(cs.minWidth) || 0}px)`; } else wrap.style.width = "100%";
    btn.type = "button"; btn.className = "pw-eye";
    const focused = document.activeElement === input;
    input.before(wrap); wrap.append(input, btn);
    input.autocapitalize = "off"; input.spellcheck = false;   // a shown password must not be "corrected" by a phone
    input.setAttribute("autocorrect", "off");
    set(input, btn, false);
    if (focused) input.focus();
    btn.addEventListener("mousedown", e => e.preventDefault());   // keep the cursor (and phone keyboard) in the box
    btn.addEventListener("click", () => {
      const at = input.selectionStart;
      set(input, btn, input.type === "password");
      if (document.activeElement === input) try { input.setSelectionRange(at, at); } catch (e) { /* not important */ }
    });
    if (input.form) input.form.addEventListener("submit", () => set(input, btn, false), true);
  }

  const scan = () => document.querySelectorAll("input[type=password]:not([data-eye])").forEach(add);
  scan();
  new MutationObserver(scan).observe(document.documentElement, { childList: true, subtree: true });
})();

/* Welcome slides before sign-in (first visit on a device, or "Take the tour" on the sign-in screen).
   Big illustration on top, coloured card at the bottom with title, text, dots, Skip and Next. Swipe, arrow keys or tap the dots. */
(E => {
  const FLAG = 'sal_onb';
  const SL = [
    { c: '#68a9ee', t: 'Your salary, always in your pocket', s: 'See every payslip, deduction and overtime hour the moment it is ready. No paper, no waiting.',
      svg: `<svg viewBox="0 0 320 320" aria-hidden="true"><defs><linearGradient id="oa" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#9cc8f7"/><stop offset="1" stop-color="#5b9be6"/></linearGradient><linearGradient id="ob" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#eaf2fd"/></linearGradient><linearGradient id="oc" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffd76a"/><stop offset="1" stop-color="#f2a93b"/></linearGradient><filter id="osh" x="-20%" y="-20%" width="140%" height="150%"><feDropShadow dx="0" dy="10" stdDeviation="9" flood-color="#2a5fa8" flood-opacity=".28"/></filter></defs>
        <circle cx="160" cy="150" r="108" fill="url(#oa)" opacity=".55"/>
        <g class="ob-float" filter="url(#osh)"><rect x="96" y="52" width="128" height="226" rx="24" fill="#1d3b6e"/><rect x="104" y="64" width="112" height="202" rx="16" fill="url(#ob)"/><rect x="144" y="56" width="32" height="5" rx="2.5" fill="#35558c"/>
          <rect x="114" y="78" width="60" height="9" rx="4.5" fill="#bcd3f3"/><rect x="114" y="94" width="40" height="6" rx="3" fill="#d6e4f8"/>
          <rect x="114" y="112" width="92" height="54" rx="12" fill="#4f8fe0"/><text x="124" y="134" font-size="9" fill="#d9e8ff" font-family="Arial">TAKE-HOME</text><text x="124" y="156" font-size="19" font-weight="700" fill="#fff" font-family="Arial">Rs 84,250</text>
          <rect x="114" y="176" width="92" height="9" rx="4.5" fill="#e3edfb"/><rect x="114" y="176" width="64" height="9" rx="4.5" fill="#5fb98a"/>
          <rect x="114" y="194" width="92" height="9" rx="4.5" fill="#e3edfb"/><rect x="114" y="194" width="38" height="9" rx="4.5" fill="#f2a93b"/>
          <rect x="114" y="216" width="92" height="30" rx="10" fill="#1d3b6e"/><text x="160" y="236" font-size="11" text-anchor="middle" fill="#fff" font-family="Arial" font-weight="700">Open payslip</text></g>
        <g class="ob-bob"><circle cx="246" cy="92" r="26" fill="url(#oc)" filter="url(#osh)"/><text x="246" y="100" font-size="22" text-anchor="middle" font-weight="700" fill="#fff" font-family="Arial">Rs</text></g>
        <g class="ob-bob2"><circle cx="78" cy="214" r="20" fill="#5fb98a" filter="url(#osh)"/><path d="M69 214l7 7 14-15" stroke="#fff" stroke-width="5" fill="none" stroke-linecap="round" stroke-linejoin="round"/></g></svg>` },
    { c: '#6aa8e8', t: 'Loans and advances, crystal clear', s: 'Know exactly what you owe, what is recovered every month and the day it will be finished.',
      svg: `<svg viewBox="0 0 320 320" aria-hidden="true"><defs><linearGradient id="pa" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#9cc8f7"/><stop offset="1" stop-color="#5b9be6"/></linearGradient><linearGradient id="pc" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffd76a"/><stop offset="1" stop-color="#e9a030"/></linearGradient><linearGradient id="pd" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#eaf2fd"/></linearGradient><filter id="psh" x="-20%" y="-20%" width="140%" height="150%"><feDropShadow dx="0" dy="9" stdDeviation="8" flood-color="#2a5fa8" flood-opacity=".28"/></filter></defs>
        <circle cx="160" cy="150" r="108" fill="url(#pa)" opacity=".55"/>
        <g class="ob-float" filter="url(#psh)"><rect x="68" y="70" width="184" height="150" rx="22" fill="url(#pd)"/><text x="88" y="98" font-size="11" fill="#7a8da8" font-family="Arial">REMAINING</text><text x="88" y="124" font-size="24" font-weight="700" fill="#1d3b6e" font-family="Arial">Rs 36,000</text>
          <rect x="88" y="140" width="144" height="12" rx="6" fill="#e3edfb"/><rect x="88" y="140" width="92" height="12" rx="6" fill="#4f8fe0"/><text x="88" y="172" font-size="10" fill="#7a8da8" font-family="Arial">64% repaid</text><text x="232" y="172" font-size="10" text-anchor="end" fill="#7a8da8" font-family="Arial">Finishes Mar 2027</text>
          <rect x="88" y="184" width="64" height="22" rx="11" fill="#e8f6ee"/><text x="120" y="199" font-size="10" text-anchor="middle" fill="#2f9a63" font-family="Arial" font-weight="700">Rs 9,000 / mo</text></g>
        <g class="ob-bob"><ellipse cx="220" cy="262" rx="44" ry="11" fill="#1d3b6e" opacity=".12"/><g><rect x="182" y="226" width="76" height="14" rx="7" fill="url(#pc)"/><rect x="186" y="214" width="68" height="14" rx="7" fill="url(#pc)"/><rect x="190" y="202" width="60" height="14" rx="7" fill="url(#pc)"/><rect x="194" y="190" width="52" height="14" rx="7" fill="#ffe08a"/></g></g>
        <g class="ob-bob2"><circle cx="84" cy="250" r="22" fill="#f2a93b" filter="url(#psh)"/><circle cx="84" cy="250" r="14" fill="none" stroke="#fff" stroke-width="3" stroke-dasharray="60 100"/><text x="84" y="255" font-size="13" text-anchor="middle" font-weight="700" fill="#fff" font-family="Arial">%</text></g></svg>` },
    { c: '#6fa6ea', t: 'A smart assistant that never sleeps', s: 'Ask about your pay in plain words, and get a pop-up on your phone the moment something changes.',
      svg: `<svg viewBox="0 0 320 320" aria-hidden="true"><defs><linearGradient id="qa" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#9cc8f7"/><stop offset="1" stop-color="#5b9be6"/></linearGradient><radialGradient id="qb" cx=".32" cy=".28" r=".85"><stop offset="0" stop-color="#fff"/><stop offset=".2" stop-color="#b9cdff"/><stop offset=".6" stop-color="#5a56e6"/><stop offset="1" stop-color="#241f6b"/></radialGradient><filter id="qsh" x="-20%" y="-20%" width="140%" height="150%"><feDropShadow dx="0" dy="9" stdDeviation="8" flood-color="#2a5fa8" flood-opacity=".3"/></filter></defs>
        <circle cx="160" cy="150" r="108" fill="url(#qa)" opacity=".55"/>
        <g class="ob-float" filter="url(#qsh)"><circle cx="160" cy="152" r="62" fill="url(#qb)"/><rect x="126" y="132" width="68" height="40" rx="20" fill="#fff" opacity=".95"/><circle cx="145" cy="152" r="7" fill="#241f6b"/><circle cx="175" cy="152" r="7" fill="#241f6b"/><circle cx="147" cy="150" r="2.2" fill="#fff"/><circle cx="177" cy="150" r="2.2" fill="#fff"/><path d="M150 164q10 8 20 0" stroke="#241f6b" stroke-width="3" fill="none" stroke-linecap="round"/><rect x="156" y="82" width="8" height="16" rx="4" fill="#9aa8ff"/><circle cx="160" cy="80" r="7" fill="#ffd76a"/></g>
        <g class="ob-bob"><rect x="196" y="66" width="86" height="40" rx="16" fill="#fff" filter="url(#qsh)"/><path d="M206 106l-4 12 16-12z" fill="#fff"/><text x="239" y="84" font-size="10" text-anchor="middle" fill="#1d3b6e" font-family="Arial" font-weight="700">My balance?</text><text x="239" y="98" font-size="9" text-anchor="middle" fill="#7a8da8" font-family="Arial">Rs 36,000</text></g>
        <g class="ob-bob2"><rect x="40" y="206" width="104" height="44" rx="16" fill="#4f8fe0" filter="url(#qsh)"/><path d="M130 250l6 12-18-12z" fill="#4f8fe0"/><text x="92" y="225" font-size="10" text-anchor="middle" fill="#fff" font-family="Arial" font-weight="700">Payslip ready</text><text x="92" y="239" font-size="9" text-anchor="middle" fill="#d9e8ff" font-family="Arial">Tap to open</text></g>
        <g class="ob-bob"><circle cx="262" cy="214" r="24" fill="#f2a93b" filter="url(#qsh)"/><path d="M262 202a10 10 0 0 0-10 10v8l-4 5h28l-4-5v-8a10 10 0 0 0-10-10z" fill="#fff"/><circle cx="262" cy="232" r="3.4" fill="#fff"/></g></svg>` }
  ];
  const dots = [[26, 36, 7], [292, 62, 5], [50, 120, 4], [286, 150, 9], [24, 196, 5], [296, 238, 4], [66, 282, 6], [258, 286, 5]];
  let i = 0, drag = null;

  function render(skipFlag) {
    const g = E.$('gate'); if (!g) return; g.style.display = 'flex'; i = Math.max(0, Math.min(i, SL.length - 1));
    g.innerHTML = `<div class="ob" role="region" aria-label="Welcome">
      <div class="ob-stage"><div class="ob-bg">${dots.map((d, k) => `<i style="left:${d[0] / 3.2}%;top:${d[1] / 3.2}%;width:${d[2] * 1.6}px;height:${d[2] * 1.6}px;animation-delay:${k * .35}s"></i>`).join('')}</div>
        <div class="ob-track" style="transform:translateX(${-i * 100}%)">${SL.map((s, k) => `<div class="ob-s ${k === i ? 'on' : ''}" aria-hidden="${k !== i}">${s.svg}</div>`).join('')}</div></div>
      <div class="ob-card" style="--c:${SL[i].c}"><div class="ob-txt" key="${i}"><h2>${E.esc(SL[i].t)}</h2><p>${E.esc(SL[i].s)}</p></div>
        <div class="ob-nav"><button class="ob-b" data-a="obSkip">${i === SL.length - 1 ? '' : 'Skip'}</button><div class="ob-dots" role="tablist">${SL.map((s, k) => `<button class="${k === i ? 'on' : ''}" data-a="obGo" data-id="${k}" aria-label="Slide ${k + 1}"></button>`).join('')}</div><button class="ob-b" data-a="obNext">${i === SL.length - 1 ? 'Get started' : 'Next'}</button></div></div></div>`;
    wire();
  }
  function go(n) { if (n === i) return; i = n; const g = E.$('gate'); if (!g || !g.querySelector('.ob')) return render();
    try {
    g.querySelector('.ob-track').style.transform = `translateX(${-i * 100}%)`; g.querySelectorAll('.ob-s').forEach((s, k) => { s.classList.toggle('on', k === i); s.setAttribute('aria-hidden', k !== i); });
    const card = g.querySelector('.ob-card'), t = g.querySelector('.ob-txt'); card.style.setProperty('--c', SL[i].c); t.style.animation = 'none'; void t.offsetWidth; t.style.animation = '';
    t.innerHTML = `<h2>${E.esc(SL[i].t)}</h2><p>${E.esc(SL[i].s)}</p>`; g.querySelectorAll('.ob-dots button').forEach((d, k) => d.classList.toggle('on', k === i));
    const last = i === SL.length - 1; g.querySelector('[data-a=obSkip]').textContent = last ? '' : 'Skip'; g.querySelector('[data-a=obNext]').textContent = last ? 'Get started' : 'Next'; try { navigator.vibrate && !(E.prefs && E.prefs.nohaptic) && navigator.vibrate(6); } catch (e) { } 
    } catch (e) { render(); } }
  function wire() {
    const st = E.$('gate').querySelector('.ob-stage'); if (!st || !st.addEventListener) return;
    st.addEventListener('pointerdown', e => { drag = { x: e.clientX, y: e.clientY }; });
    st.addEventListener('pointerup', e => { if (!drag) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag = null; if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy)) go(Math.max(0, Math.min(SL.length - 1, i + (dx < 0 ? 1 : -1)))); });
    st.addEventListener('pointercancel', () => { drag = null; });
  }
  const done = () => { try { localStorage.setItem(FLAG, '1'); } catch (e) { } E.obActive = false; E.gate('signin'); };
  E.A.obSkip = done; E.A.obGo = v => go(+v); E.A.obNext = () => (i >= SL.length - 1 ? done() : go(i + 1));
  E.A.gTour = ev => { if (ev && ev.preventDefault) ev.preventDefault(); i = 0; E.obActive = true; render(); };
  document.addEventListener('keydown', e => { if (!E.obActive) return; if (e.key === 'ArrowRight') E.A.obNext(); else if (e.key === 'ArrowLeft') go(Math.max(0, i - 1)); else if (e.key === 'Escape') done(); });
  /* show the slides instead of the sign-in form the first time this device opens the app */
  const gate = E.gate; E.gate = (state, msg) => {
    let first = false; try { first = state === 'signin' && !msg && !localStorage.getItem(FLAG); } catch (e) { }
    if (first) { i = 0; E.obActive = true; return render(); } E.obActive = false; return gate(state, msg);
  };
  E.slides = SL;
})(window.ERP);

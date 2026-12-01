/* Phone layer: hamburger drawer + bottom tabs (the CSS only shows them under 800px). */
(E => {
  const body = document.body;
  E.boots.push(() => {
    const top = document.querySelector('.top'), b = document.createElement('button'); b.id = 'mbtn'; b.className = 'btn'; b.textContent = '☰'; b.setAttribute('aria-label', 'Menu'); top.insertBefore(b, top.firstChild);
    const sc = document.createElement('div'); sc.id = 'mscrim'; document.body.appendChild(sc);
    const bar = document.createElement('nav'); bar.id = 'mbar'; document.body.appendChild(bar);
    b.onclick = () => body.classList.toggle('mopen'); sc.onclick = () => body.classList.remove('mopen');
    const tabs = E.can('editor') ? [['dashboard', '🏠', 'Home'], ['workers', '👥', 'Workers'], ['payrun', '🏁', 'Run'], ['slips', '📚', 'Slips']] : [['dashboard', '🏠', 'Home'], ['slips', '📚', 'Slips'], ['ledger', '📒', 'Loans'], ['chat', '💬', 'Chat']];
    bar.innerHTML = tabs.map(t => `<button data-t="${t[0]}"><span>${t[1]}</span>${t[2]}</button>`).join('') + '<button data-t="__more"><span>☰</span>More</button>';
    bar.onclick = e => { const x = e.target.closest('button'); if (!x) return; if (x.dataset.t === '__more') body.classList.toggle('mopen'); else { body.classList.remove('mopen'); location.hash = '#/' + x.dataset.t; } };
    const mark = () => { const c = E.cur() === 'worker' ? 'workers' : E.cur() === 'payslip' ? 'payrun' : E.cur(); bar.querySelectorAll('button').forEach(x => x.classList.toggle('on', x.dataset.t === c)); };
    window.addEventListener('hashchange', () => { body.classList.remove('mopen'); mark(); }); mark();
    document.addEventListener('click', e => { if (e.target.closest('[data-nav]')) body.classList.remove('mopen'); });
  });
  const off = () => body.classList.toggle('offline', !navigator.onLine); addEventListener('online', off); addEventListener('offline', off); off();
})(window.ERP);

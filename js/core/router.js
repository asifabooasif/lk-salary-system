/* Hash router + grouped drawer menu + one place for every click.
   #/<screen>/<optional id>      e.g.  #/workers   #/worker/abc123   #/payslip/abc123
   Screens register with  E.route(id, title, fn(param), {min:'viewer', live:true})
   and appear in the menu with  E.nav(group, id, icon, label, minRole). */
(E => {
  E.route = (id, title, fn, o) => { E.R[id] = Object.assign({ title, fn, min: 'viewer', live: true }, o || {}); };
  E.nav = (g, id, ico, label, min) => { E.N.push({ g, id, ico, label, min: min || 'viewer' }); };
  const ORD = ['Overview', 'People', 'Payroll', 'Communication', 'Reports', 'System'];
  const IC = { Overview: '▦', People: '👷', Payroll: '💰', Communication: '💬', Reports: '📊', System: '⚙️' };
  let cur = 'dashboard', curParam = '', lastKey = '';
  E.cur = () => cur; E.param = () => curParam;
  E.groupOpen = () => { try { return JSON.parse(localStorage.getItem('sal_nav') || '{}'); } catch (e) { return {}; } };

  E.go = keep => {
    { const a = E.$('app'); if (a && a.style.display === 'none') return; } /* not signed in yet: the sign-in screen is showing, nothing to render */
    const h = location.hash.replace(/^#\/?/, '').split('/');
    let id = h[0] || 'dashboard', p = decodeURIComponent(h.slice(1).join('/') || '');
    let r = E.R[id];
    if (!r || !E.can(r.min)) { id = 'dashboard'; p = ''; r = E.R[id]; }
    if (!r) return;
    cur = id; curParam = p;
    const key = id + '/' + p, sc = keep && key === lastKey ? window.scrollY : 0;
    /* menu */
    const op = E.groupOpen(), vis = E.N.filter(n => E.can(n.min));
    const gs = ORD.concat([...new Set(vis.map(n => n.g))].filter(x => !ORD.includes(x)));
    const owner = id === 'worker' ? 'workers' : id === 'payslip' ? 'payrun' : id;
    let html = '';
    gs.forEach(g => {
      const it = vis.filter(n => n.g === g); if (!it.length) return;
      const open = g === 'Overview' || it.some(n => n.id === owner) || op[g];
      html += `<div class="nl ng ${open ? 'open' : ''}" data-grp="${g}"><span>${IC[g] || '•'} ${g}</span><i>▸</i></div><div class="nb" style="display:${open ? 'block' : 'none'}">` +
        it.map(n => `<div class="ni ${owner === n.id ? 'on' : ''}" data-nav="${n.id}"><span>${n.ico}</span><span>${n.label}</span></div>`).join('') + '</div>';
    });
    E.$('nav').innerHTML = html;
    const title = typeof r.title === 'function' ? r.title(p) : r.title;
    E.$('pt').textContent = title; document.title = title + ' · Lanka Shoe Salary';
    E.post = [];
    try { E.$('v').innerHTML = r.fn(p); }
    catch (e) { E.$('v').innerHTML = '<div class="card bad">Error: ' + E.esc(e.message) + '</div>'; console.error(e); }
    const jobs = E.post; E.post = [];
    jobs.forEach(f => { try { f(); } catch (e) { console.error(e); } });
    window.scrollTo(0, sc); lastKey = key;
  };
  addEventListener('hashchange', () => E.go());

  /* live data changed: redraw, but never while the user is typing or has a pop-up open, and never on form screens */
  E.refresh = E.debounce(() => {
    const r = E.R[cur]; if (!r || r.live === false || E.modalOpen() || !E.$('app') || E.$('app').style.display === 'none') return;
    const a = document.activeElement;
    if (a && /^(INPUT|SELECT|TEXTAREA)$/.test(a.tagName) && E.$('v').contains(a)) return;
    E.go(true);
  }, 400);

  document.addEventListener('click', e => {
    const gh = e.target.closest('[data-grp]');
    if (gh) { const b = gh.nextElementSibling, o = b.style.display === 'none'; b.style.display = o ? 'block' : 'none'; gh.classList.toggle('open', o); const m = E.groupOpen(); m[gh.dataset.grp] = o; localStorage.setItem('sal_nav', JSON.stringify(m)); return; }
    const n = e.target.closest('[data-nav]');
    if (n) { location.hash = '#/' + n.dataset.nav; return; }
    const a = e.target.closest('[data-a]');
    if (a && E.A[a.dataset.a]) {
      let r; try { r = E.A[a.dataset.a](a.dataset.id, e, a); } catch (err) { E.toast(E.explain(err), 'error'); return; }
      if (r && r.catch) r.catch(err => E.toast(E.explain(err), 'error'));
    }
  });
  ['input', 'change'].forEach(t => document.addEventListener(t, e => E.hooks.forEach(h => { try { h(e); } catch (err) { console.error(err); } })));
})(window.ERP);

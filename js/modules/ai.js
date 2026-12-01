/* AI Agent: four levels, all computed privately in the browser from your own payroll data (nothing is sent anywhere).
     Level 1  Watch      rules + statistics that scan every worker, loan, advance and slip and raise alerts
     Level 2  Analyst    forecast of next payroll, loan / advance recovery projection, department cost, worker risk ranking
     Level 3  Copilot    ask questions in plain English ("who owes most?", "net salary of Kamal last month")
     Level 4  Autopilot  prepares work for you (draft slips) - always as DRAFTS, a person finalises
   Every figure is an estimate or a count taken from saved data; the screen says how it was worked out. */
(E => {
  E.nav('Overview', 'ai', '🤖', 'AI Agent', 'editor');
  const C = () => E.calc, r2 = v => Math.round((Number(v) || 0) * 100) / 100;
  const st = { tab: 'over', msgs: [{ w: 'bot', h: 'Hello, I am your payroll copilot. Ask me about balances, salaries, payroll cost or who still needs a slip. Tap a suggestion below to start.' }] };
  const act = () => (E.D.workers || []).filter(w => (w.status || 'Active') === 'Active');
  const paid = () => (E.D.salarySlips || []).filter(s => s.status === 'Paid');
  const base = w => (w.salary || 0) + (w.allowances || 0);
  const med = a => { if (!a.length) return 0; const s = a.slice().sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
  const ents = () => ['loan', 'advance'].flatMap(k => E.D[k === 'loan' ? 'loans' : 'advances'].filter(e => e.status === 'Active').map(e => ({ k, e })));
  const short = n => Math.abs(n) >= 1e6 ? (n / 1e6).toFixed(1) + 'M' : Math.abs(n) >= 1e3 ? Math.round(n / 1e3) + 'k' : String(Math.round(n));
  const pct = n => (n >= 0 ? '+' : '') + Math.round(n * 100) + '%';
  const wlink = (id, t) => `<a class="lnk" href="#/ledger/${id}">${E.esc(t || E.wname(id))}</a>`;

  /* ================= LEVEL 1 : WATCH ================= */
  function watch() {
    const out = [], cm = E.thisMonth(), day = new Date().getDate(), ws = act(), ps = paid();
    const add = (sev, title, detail, link) => out.push({ sev, title, detail, link });
    if (E.healthIssues) { const h = E.healthIssues(), bad = h.filter(i => i.sev === 'bad'); if (bad.length) add('bad', `${bad.length} balance / slip inconsistenc${bad.length > 1 ? 'ies' : 'y'}`, bad[0].msg, E.can('admin') ? '#/datatools' : ''); else if (h.length) add('warn', `${h.length} data warning(s)`, h[0].msg, E.can('admin') ? '#/datatools' : ''); }
    const noSal = ws.filter(w => !(w.salary > 0)); if (noSal.length) add('bad', `${noSal.length} active worker(s) have no basic salary`, noSal.slice(0, 4).map(w => w.name).join(', '), '#/workers');
    const missing = ws.filter(w => !ps.some(s => s.workerId === w.id && s.month === cm));
    if (missing.length) add(day >= 20 ? 'warn' : 'info', `${missing.length} worker(s) without a paid slip for ${E.mlabel(cm)}`, missing.slice(0, 5).map(w => w.name).join(', ') + (missing.length > 5 ? '…' : ''), '#/payrun');
    const dr = (E.D.salarySlips || []).filter(s => s.month === cm && s.status === 'Draft').length; if (dr) add('info', `${dr} draft slip(s) waiting to be finalised`, 'Drafts do not change any balance until finalised.', '#/payrun');
    ws.forEach(w => {
      const due = ents().filter(x => x.e.workerId === w.id).reduce((s, x) => s + C().planDeduction(x.e, cm), 0), b = base(w);
      if (b > 0 && due / b > .4) add(due / b > .6 ? 'bad' : 'warn', `${w.name}: loans & advances take ${Math.round(due / b * 100)}% of salary`, `${E.fmt(due)} due this month on a ${E.fmt(b)} salary. Consider a lower installment.`, '#/ledger/' + w.id);
      const sl = ps.filter(s => s.workerId === w.id).sort((a, b2) => b2.month.localeCompare(a.month));
      if (sl.length >= 4) { const last = sl[0].net || 0, usual = med(sl.slice(1, 6).map(s => s.net || 0)); if (usual > 0 && Math.abs(last - usual) / usual > .3) add('warn', `${w.name}: net pay changed ${pct((last - usual) / usual)} in ${E.mlabel(sl[0].month)}`, `${E.fmt(last)} vs usual ${E.fmt(usual)}. Check overtime, no-pay and one-off items.`, '#/slips'); }
      if (sl.length && (sl[0].basic || 0) + (sl[0].totalAdditions || 0) > 0 && (sl[0].net || 0) / ((sl[0].basic || 0) + (sl[0].totalAdditions || 0)) < .2) add('bad', `${w.name}: take-home is under 20% of gross`, `${E.mlabel(sl[0].month)} net ${E.fmt(sl[0].net)}.`, '#/ledger/' + w.id);
      const adv = (E.D.advances || []).filter(a => a.workerId === w.id).flatMap(a => (a.history && a.history.length ? a.history : [{ date: a.issueDate }])).filter(h => h.date && (Date.now() - new Date(h.date)) < 180 * 864e5).length;
      if (adv >= 3) add('warn', `${w.name} took ${adv} advances in the last 6 months`, 'Frequent advances can signal cash stress.', '#/ledger/' + w.id);
    });
    (E.D.advances || []).filter(a => a.status === 'Active' && !(a.paid > 0) && a.startMonth && a.startMonth <= E.addMonth(cm, -2)).forEach(a => add('warn', `${E.wname(a.workerId)}: advance not recovered since ${E.mlabel(a.startMonth)}`, `${E.fmt(a.remaining)} still owed, nothing deducted yet.`, '#/advances'));
    const pm = E.addMonth(cm, -1); if (day >= 10 && ps.some(s => s.month === pm) && !E.locked(pm)) add('info', `${E.mlabel(pm)} is not closed yet`, 'Closing locks the slips so numbers cannot change by accident.', '#/close');
    const ending = ents().filter(x => x.e.installment > 0 && C().monthsLeft(x.e) <= 2); if (ending.length) add('ok', `${ending.length} balance(s) finish within 2 months`, 'Good news for cash flow.', '');
    if (!out.some(o => o.sev === 'bad' || o.sev === 'warn')) out.unshift({ sev: 'ok', title: 'All clear', detail: 'No risks found in your payroll data.', link: '' });
    const w = { bad: 12, warn: 4, info: 1 }; const score = Math.max(0, 100 - out.reduce((s, o) => s + (w[o.sev] || 0), 0));
    const ord = { bad: 0, warn: 1, info: 2, ok: 3 }; out.sort((a, b2) => ord[a.sev] - ord[b2.sev]);
    return { list: out, score };
  }

  /* ================= LEVEL 2 : ANALYST ================= */
  function trend() {
    const by = {}; paid().forEach(s => { by[s.month] = (by[s.month] || 0) + (s.net || 0); });
    return Object.keys(by).sort().slice(-6).map(m => ({ m, v: r2(by[m]) }));
  }
  function forecast() {
    const cm = E.thisMonth(), ws = act(), ps = paid();
    const target = ws.some(w => !ps.some(s => s.workerId === w.id && s.month === cm)) ? cm : E.addMonth(cm, 1);
    const months = [...new Set(ps.map(s => s.month))].filter(m => m < target).sort().slice(-3), n = months.length;
    const sl = ps.filter(s => months.includes(s.month)), K = C().KIND;
    const ld = s => (s.loansDeducted || []).concat(s.advancesDeducted || []).reduce((a, x) => a + (x.amount || 0), 0);
    const avgAdd = n ? sl.reduce((a, s) => a + (s.totalAdditions || 0), 0) / n : 0, avgDed = n ? sl.reduce((a, s) => a + (s.totalDeductions || 0) - ld(s), 0) / n : 0;
    const avgEmp = n ? sl.reduce((a, s) => a + (s.employer || []).reduce((b, x) => b + (x.amount || 0), 0), 0) / n : 0;
    const gross = ws.reduce((a, w) => a + base(w), 0), rec = ents().filter(x => ws.some(w => w.id === x.e.workerId)).reduce((a, x) => a + C().planDeduction(x.e, target), 0);
    const net = Math.max(0, gross + avgAdd - avgDed - rec);
    return { target, n, gross, avgAdd, avgDed, avgEmp, rec, net, lo: net * .96, hi: net * 1.04, conf: n >= 3 ? 'High' : n ? 'Medium' : 'Low' };
  }
  function recovery() {
    const cm = E.thisMonth(), out = []; for (let i = 0; i < 6; i++) out.push({ m: E.addMonth(cm, i), v: 0 });
    ents().forEach(({ e }) => { let rem = e.remaining || 0; out.forEach(o => { if (rem <= 0.01 || (e.paidMonths || []).includes(o.m)) return; const d = Math.min(C().dueInstallment(e, o.m), rem); o.v += d; rem -= d; }); });
    return out.map(o => ({ m: o.m, v: r2(o.v) }));
  }
  function risk() {
    const cm = E.thisMonth();
    return act().map(w => {
      const mine = ents().filter(x => x.e.workerId === w.id), due = mine.reduce((s, x) => s + C().planDeduction(x.e, cm), 0), owed = mine.reduce((s, x) => s + (x.e.remaining || 0), 0), b = base(w) || 1;
      const adv = (E.D.advances || []).filter(a => a.workerId === w.id).flatMap(a => (a.history && a.history.length ? a.history : [{ date: a.issueDate }])).filter(h => h.date && (Date.now() - new Date(h.date)) < 180 * 864e5).length;
      const sc = Math.min(100, Math.round(Math.min(due / b, 1) * 100 * .6 + Math.min(adv, 5) * 6 + Math.min(owed / (b * 3), 1) * 20));
      return { w, due, owed, adv, sc };
    }).filter(r => r.owed > 0 || r.adv).sort((a, b) => b.sc - a.sc);
  }
  function depts() {
    const ps = paid(); if (!ps.length) return { m: '', rows: [] }; const m = ps.map(s => s.month).sort().pop(), by = {};
    ps.filter(s => s.month === m).forEach(s => { const d = (E.worker(s.workerId) || {}).department || 'Unassigned'; const o = by[d] = by[d] || { gross: 0, net: 0, n: 0 }; o.gross += (s.basic || 0) + (s.totalAdditions || 0); o.net += s.net || 0; o.n++; });
    return { m, rows: Object.keys(by).map(d => Object.assign({ d }, by[d])).sort((a, b) => b.gross - a.gross) };
  }
  const bars = (arr, fut) => { const mx = Math.max(1, ...arr.map(x => x.v)); return `<div class="ai-bars">${arr.map((x, i) => `<div><b>${short(x.v)}</b><em class="${fut ? 'f' : ''}" style="height:${Math.max(4, x.v / mx * 100)}%;animation-delay:${i * 80}ms"></em><span>${E.mlabel(x.m).slice(0, 3)}</span></div>`).join('')}</div>`; };
  const meter = (v, c) => `<div class="ai-meter"><i style="width:${Math.min(100, v)}%;background:${c || 'linear-gradient(90deg,#22d3ee,#6366f1)'}"></i></div>`;
  const ring = (score, small) => { const c = 2 * Math.PI * 45, o = c * (1 - score / 100), col = score >= 80 ? '#34d399' : score >= 55 ? '#fbbf24' : '#f87171'; return `<div class="ai-ring"><svg viewBox="0 0 100 100"><circle class="bg" cx="50" cy="50" r="45"/><circle class="fg" cx="50" cy="50" r="45" style="--c:${c.toFixed(1)};--o:${o.toFixed(1)};stroke:${col}"/></svg><b>${score}</b>${small ? '' : '<small>HEALTH</small>'}</div>`; };
  const icon = { bad: '🚨', warn: '⚠️', info: '💡', ok: '✅' };
  const find = (f, i) => `<div class="ai-f ${f.sev}" style="animation-delay:${i * 50}ms"><i>${icon[f.sev]}</i><div><b>${E.esc(f.title)}</b><span>${E.esc(f.detail)}${f.link ? ` · <a class="lnk" href="${f.link}">Open →</a>` : ''}</span></div></div>`;

  /* ================= LEVEL 3 : COPILOT ================= */
  const MON = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
  function pickWorker(q) {
    let best = null, bs = 0; (E.D.workers || []).forEach(w => { const toks = String(w.name || '').toLowerCase().split(/\s+/).filter(t => t.length >= 3); const s = toks.filter(t => q.includes(t)).length + (q.includes(String(w.empId || '').toLowerCase()) && w.empId ? 2 : 0); if (s > bs) { bs = s; best = w; } }); return best;
  }
  function pickMonth(q) {
    const cm = E.thisMonth(), y = (q.match(/20\d\d/) || [cm.slice(0, 4)])[0], iso = q.match(/(20\d\d)-(\d\d)/); if (iso) return iso[0];
    if (/last month|previous month/.test(q)) return E.addMonth(cm, -1); if (/this month|current month/.test(q)) return cm;
    const i = MON.findIndex(m => new RegExp('\\b' + m).test(q)); if (i >= 0) return y + '-' + String(i + 1).padStart(2, '0');
    return null;
  }
  const tbl = rows => '<table>' + rows.map(r => '<tr>' + r.map((c, i) => `<td${i ? ' style="text-align:right"' : ''}>${c}</td>`).join('') + '</tr>').join('') + '</table>';
  function answer(raw) {
    const q = raw.toLowerCase(), w = pickWorker(q), cm = E.thisMonth(), ps = paid(); let mo = pickMonth(q);
    const latest = ps.length ? ps.map(s => s.month).sort().pop() : cm;
    if (/\b(help|what can you)\b/.test(q)) return 'I can answer: <b>who owes most</b>, <b>loan / advance of &lt;name&gt;</b>, <b>net salary of &lt;name&gt; last month</b>, <b>total payroll for October</b>, <b>who has no slip</b>, <b>forecast next month</b>, <b>highest paid</b>, <b>department cost</b>, <b>risk</b>, <b>health score</b>.';
    if (/forecast|predict|next month|expect/.test(q)) { const f = forecast(); return `Estimated take-home payroll for <b>${E.mlabel(f.target)}</b>: <b>${E.fmt(f.net)}</b> (range ${E.fmt(f.lo)} – ${E.fmt(f.hi)}), confidence ${f.conf}.` + tbl([['Basic + allowances of active workers', E.fmt(f.gross)], ['Typical additions (overtime etc.)', '+' + E.fmt(f.avgAdd)], ['Typical other deductions (EPF…)', '−' + E.fmt(f.avgDed)], ['Loan & advance recoveries due', '−' + E.fmt(f.rec)]]) + (f.avgEmp ? `<br>Employer contributions on top: about ${E.fmt(f.avgEmp)}.` : ''); }
    if (/health|score|alert|issue|problem|risk/.test(q) && !w) { if (/risk/.test(q)) { const r = risk().slice(0, 5); return r.length ? 'Highest repayment-stress workers:' + tbl(r.map(x => [wlink(x.w.id, x.w.name), x.sc + '/100'])) : 'Nobody has outstanding loans or advances.'; } const h = watch(); return `Payroll health is <b>${h.score}/100</b>. ` + (h.list.slice(0, 3).map(f => '• ' + E.esc(f.title)).join('<br>')); }
    if (/no slip|missing|pending|not paid|unpaid|who.*(slip|paid)/.test(q) && !w) { const m = mo || cm, miss = act().filter(x => !ps.some(s => s.workerId === x.id && s.month === m)); return miss.length ? `${miss.length} active worker(s) have no paid slip for ${E.mlabel(m)}:<br>` + miss.slice(0, 15).map(x => E.esc(x.name)).join(', ') + ' <a class="lnk" href="#/payrun">Open Payroll Run →</a>' : `Everyone has a paid slip for ${E.mlabel(m)} 🎉`; }
    if (/depart/.test(q)) { const d = depts(); return d.rows.length ? `Cost by department, ${E.mlabel(d.m)}:` + tbl(d.rows.map(r => [E.esc(r.d) + ` (${r.n})`, E.fmt(r.gross)])) : 'No paid slips yet.'; }
    if (/highest|top|most paid|biggest/.test(q) && /paid|salary|net|earn|highest/.test(q)) { const m = mo || latest, r = ps.filter(s => s.month === m).sort((a, b) => b.net - a.net).slice(0, 5); return r.length ? `Highest net pay, ${E.mlabel(m)}:` + tbl(r.map(s => [E.esc(E.wname(s.workerId)), E.fmt(s.net)])) : 'No paid slips for that month.'; }
    if (/owe|owed|outstanding|balance|remaining|pending loan/.test(q) || /loan|advance/.test(q)) {
      if (w) { const mine = ents().filter(x => x.e.workerId === w.id); return mine.length ? `${E.esc(w.name)} owes <b>${E.fmt(mine.reduce((s, x) => s + (x.e.remaining || 0), 0))}</b>:` + tbl(mine.map(x => [E.esc(x.e.type) + (x.k === 'loan' ? ' (loan)' : ' (advance)'), E.fmt(x.e.remaining) + ' · ' + E.fmt(x.e.installment) + '/mo'])) + wlink(w.id, 'Open full ledger →') : `${E.esc(w.name)} has no active loans or advances.`; }
      const by = {}; ents().forEach(x => { by[x.e.workerId] = (by[x.e.workerId] || 0) + (x.e.remaining || 0); }); const r = Object.keys(by).sort((a, b) => by[b] - by[a]).slice(0, 6), tot = Object.values(by).reduce((a, b) => a + b, 0);
      return r.length ? `Total outstanding: <b>${E.fmt(tot)}</b> across ${r.length >= 6 ? 'many' : r.length} worker(s). Largest:` + tbl(r.map(id => [wlink(id), E.fmt(by[id])])) : 'Nobody owes anything 🎉';
    }
    if (/payroll|total|cost|spend|paid out/.test(q) && !w) { const m = mo || latest, s = ps.filter(x => x.month === m); return s.length ? `${E.mlabel(m)}: <b>${s.length}</b> slips, net paid <b>${E.fmt(s.reduce((a, x) => a + x.net, 0))}</b>, gross ${E.fmt(s.reduce((a, x) => a + (x.basic || 0) + (x.totalAdditions || 0), 0))}, deductions ${E.fmt(s.reduce((a, x) => a + (x.totalDeductions || 0), 0))}.` : `No paid slips for ${E.mlabel(m)}.`; }
    if (w) { const m = mo || latest, s = ps.find(x => x.workerId === w.id && x.month === m); if (s) return `${E.esc(w.name)}, ${E.mlabel(m)}: net <b>${E.fmt(s.net)}</b> (basic ${E.fmt(s.basic)}, additions +${E.fmt(s.totalAdditions)}, deductions −${E.fmt(s.totalDeductions)}). Slip ${E.esc(s.slipNo)}.`; const any = ps.filter(x => x.workerId === w.id).sort((a, b) => b.month.localeCompare(a.month))[0]; return any ? `No paid slip for ${E.esc(w.name)} in ${E.mlabel(m)}. Latest is ${E.mlabel(any.month)}: net ${E.fmt(any.net)}.` : `${E.esc(w.name)} has no paid slips yet. Basic salary on file: ${E.fmt(w.salary)}.`; }
    return 'I did not understand that yet. Try: <i>who owes most</i>, <i>forecast next month</i>, <i>net salary of &lt;name&gt; last month</i>, or type <b>help</b>.';
  }
  E.aiAnswer = answer;
  E.A.aiAsk = v => {
    const q = (v && v.length > 1 ? v : E.val('ai_q')); if (!q) return; st.msgs.push({ w: 'me', h: E.esc(q) }, { w: 'bot', typing: true }); E.go(true);
    setTimeout(() => { let h; try { h = answer(q); } catch (e) { h = 'Sorry, I could not work that out: ' + E.esc(e.message); } st.msgs = st.msgs.filter(m => !m.typing); st.msgs.push({ w: 'bot', h }); E.go(true); }, 550);
  };
  document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target && e.target.id === 'ai_q') E.A.aiAsk(); });

  /* ================= LEVEL 4 : AUTOPILOT ================= */
  E.A.aiDrafts = () => E.once('aid', async () => {
    E.need('editor'); const cm = E.thisMonth(); if (E.locked(cm)) throw new Error(E.mlabel(cm) + ' is closed (locked).');
    const todo = act().filter(w => w.salary > 0 && !(E.D.salarySlips || []).some(s => s.workerId === w.id && s.month === cm && s.status !== 'Reversed'));
    if (!todo.length) return E.toast('Everyone already has a slip for ' + E.mlabel(cm), 'success');
    let ok = 0; const bad = [];
    for (let i = 0; i < todo.length; i++) { const w = todo[i]; try { await E.postSlip(w.id, cm, 'Prepared by AI Autopilot', E.buildRows(w.id, cm, null), 'Draft'); ok++; } catch (e) { bad.push(w.name + ': ' + e.message); } const p = E.$('ai_pg'); if (p) p.style.width = Math.round((i + 1) / todo.length * 100) + '%'; }
    E.log('AI Autopilot', 'slip', `Prepared ${ok} draft slip(s) for ${cm}`);
    E.toast(`${ok} draft slip(s) prepared` + (bad.length ? `, ${bad.length} skipped (${bad[0]})` : ''), bad.length ? 'error' : 'success'); E.go(true);
  });

  /* ================= SCREEN ================= */
  const TABS = [['over', '✨ Overview'], ['l1', '🛡 Watch', 'Level 1'], ['l2', '📊 Analyst', 'Level 2'], ['l3', '💬 Copilot', 'Level 3'], ['l4', '🚀 Autopilot', 'Level 4']];
  E.A.aiTab = t => { st.tab = t; E.go(); };
  E.route('ai', 'AI Agent', () => {
    const W = watch(), tabs = `<div class="ai-tabs">${TABS.map(t => `<button class="${st.tab === t[0] ? 'on' : ''}" data-a="aiTab" data-id="${t[0]}">${t[1]}${t[2] ? `<small>${t[2]}</small>` : ''}</button>`).join('')}</div>`;
    const bad = W.list.filter(f => f.sev === 'bad').length, warn = W.list.filter(f => f.sev === 'warn').length;
    const hero = `<div class="ai-hero"><div class="ai-orb">🤖</div><div style="flex:1;min-width:230px"><h2>Factory AI Agent</h2><p>Watches every salary, loan and advance, forecasts your next payroll, answers questions and prepares work. Private: it runs inside your browser on your own data.</p><p style="margin-top:8px">${bad ? `🚨 ${bad} critical` : '✅ No critical issues'} · ⚠️ ${warn} warning(s) · ${act().length} active workers</p></div>${ring(W.score)}</div>`;
    let body = '';
    if (st.tab === 'over') {
      const f = forecast(), t = trend();
      body = `<div class="ai-grid"><div class="ai-card"><h3>🛡 Top findings</h3>${W.list.slice(0, 4).map(find).join('')}<button class="btn sm" data-a="aiTab" data-id="l1">See all →</button></div>
        <div class="ai-card"><h3>🔮 Next payroll forecast</h3><div style="font-size:26px;font-weight:700">${E.fmt(f.net)}</div><div class="muted">${E.mlabel(f.target)} · range ${E.fmt(f.lo)} – ${E.fmt(f.hi)} · confidence ${f.conf}</div>${t.length ? bars(t.concat([{ m: f.target, v: f.net }]).slice(-6), false) : ''}<button class="btn sm" data-a="aiTab" data-id="l2">Open analyst →</button></div>
        <div class="ai-card"><h3>💬 Ask the copilot</h3><p class="muted" style="margin-bottom:10px">Plain-English questions about balances, salaries and cost.</p><div class="ai-chips" style="border:0;padding:0">${['Who owes the most?', 'Who has no slip this month?', 'Forecast next month', 'Highest paid last month'].map(x => `<button data-a="aiGo" data-id="${E.esc(x)}">${x}</button>`).join('')}</div></div></div>`;
    } else if (st.tab === 'l1') {
      body = `<div class="ai-card"><h3>🛡 Level 1 · Watch <span class="muted" style="font-weight:400">health score ${W.score}/100 = 100 − 12 per critical − 4 per warning − 1 per tip</span></h3>${W.list.map(find).join('')}</div>`;
    } else if (st.tab === 'l2') {
      const f = forecast(), t = trend(), rc = recovery(), rk = risk().slice(0, 6), d = depts();
      body = `<div class="ai-grid"><div class="ai-card"><h3>🔮 Forecast · ${E.mlabel(f.target)}</h3><div style="font-size:26px;font-weight:700">${E.fmt(f.net)}</div><div class="muted">Range ${E.fmt(f.lo)} – ${E.fmt(f.hi)} · confidence ${f.conf} (${f.n} month(s) of history)</div>${tbl([['Basic + allowances (active workers)', E.fmt(f.gross)], ['Typical additions', '+' + E.fmt(f.avgAdd)], ['Typical other deductions', '−' + E.fmt(f.avgDed)], ['Loan / advance recoveries due', '−' + E.fmt(f.rec)], ['Employer contributions (extra cash)', E.fmt(f.avgEmp)]])}<p class="muted" style="margin-top:6px">An estimate from your last 3 paid months; real slips decide the final figure.</p></div>
        <div class="ai-card"><h3>📈 Net paid, last months</h3>${t.length ? bars(t) : E.empty('No paid slips yet')}</div>
        <div class="ai-card"><h3>💸 Recovery of loans &amp; advances, next 6 months</h3>${bars(rc, true)}<p class="muted">Cash you will get back through slips, from today's balances and installments.</p></div>
        <div class="ai-card"><h3>🏭 Cost by department · ${E.mlabel(d.m)}</h3>${d.rows.length ? d.rows.map(r => `<div style="margin:8px 0"><div style="display:flex;justify-content:space-between"><span>${E.esc(r.d)} <span class="muted">(${r.n})</span></span><b>${E.fmt(r.gross)}</b></div>${meter(r.gross / d.rows[0].gross * 100)}</div>`).join('') : E.empty('No paid slips yet')}</div>
        <div class="ai-card"><h3>🎯 Repayment-stress ranking</h3>${rk.length ? rk.map(r => `<div style="display:flex;gap:10px;align-items:center;margin:9px 0"><div style="flex:1">${wlink(r.w.id, r.w.name)}<div class="muted" style="font-size:11px">${E.fmt(r.owed)} owed · ${E.fmt(r.due)}/month${r.adv ? ' · ' + r.adv + ' advance(s) in 6 mo' : ''}</div></div><div style="width:90px">${meter(r.sc, r.sc >= 50 ? 'linear-gradient(90deg,#f59e0b,#ef4444)' : r.sc >= 25 ? 'linear-gradient(90deg,#22d3ee,#f59e0b)' : 'linear-gradient(90deg,#22d3ee,#34d399)')}</div><b style="width:34px;text-align:right">${r.sc}</b></div>`).join('') + '<p class="muted">Score 0–100: share of salary taken each month (60%), advances in 6 months (up to 30), size of balance vs 3 months\' pay (20).</p>' : E.empty('Nobody owes anything')}</div></div>`;
    } else if (st.tab === 'l3') {
      body = `<div class="ai-chat"><div class="ai-msgs" id="ai_msgs">${st.msgs.map(m => m.typing ? '<div class="ai-b bot"><span class="ai-dots"><span></span><span></span><span></span></span></div>' : `<div class="ai-b ${m.w}">${m.h}</div>`).join('')}</div>
        <div class="ai-chips">${['Who owes the most?', 'Who has no slip this month?', 'Forecast next month', 'Highest paid last month', 'Department cost', 'Risk', 'Help'].map(x => `<button data-a="aiGo" data-id="${x}">${x}</button>`).join('')}</div>
        <div class="ai-in"><input id="ai_q" placeholder="Ask about salaries, loans, advances, payroll cost…" autocomplete="off"><button class="btn p" data-a="aiAsk" data-id="">Send ➤</button></div></div><p class="muted" style="margin-top:8px">Answers come from your saved data using built-in rules, so they are exact counts and sums. Nothing leaves this device.</p>`;
      E.post.push(() => { const m = E.$('ai_msgs'); if (m) m.scrollTop = m.scrollHeight; });
    } else {
      const cm = E.thisMonth(), todo = act().filter(w => w.salary > 0 && !(E.D.salarySlips || []).some(s => s.workerId === w.id && s.month === cm && s.status !== 'Reversed')), h = E.healthIssues ? E.healthIssues().filter(i => i.sev === 'bad').length : 0;
      body = `<div class="ai-card"><h3>🚀 Level 4 · Autopilot <span class="muted" style="font-weight:400">prepares the work, you approve it</span></h3>
        <div class="ai-act"><i>📝</i><div><b>Prepare draft slips for ${E.mlabel(cm)}</b><div class="muted">${todo.length ? `${todo.length} active worker(s) have no slip yet: ${todo.slice(0, 5).map(w => E.esc(w.name)).join(', ')}${todo.length > 5 ? '…' : ''}. Drafts use each worker's salary, components, one-offs, attendance and loan / advance installments. They change no balance until you finalise.` : 'Everyone already has a slip this month.'}</div><div class="ai-prog"><i id="ai_pg"></i></div></div><button class="btn p" data-a="aiDrafts" ${todo.length && E.can('editor') ? '' : 'disabled'}>Prepare drafts</button></div>
        <div class="ai-act"><i>🩺</i><div><b>Repair balances</b><div class="muted">${h ? h + ' loan / advance balance(s) disagree with the slips.' : 'All balances match the slips.'}</div></div>${E.can('admin') ? '<a class="btn" href="#/datatools">Open Data Tools</a>' : ''}</div>
        <div class="ai-act"><i>🖨</i><div><b>Print the AI report</b><div class="muted">Health score, findings, forecast and risks on one page.</div></div><button class="btn" onclick="window.print()">Print / Save PDF</button></div></div>`;
    }
    return hero + tabs + body;
  });
  E.A.aiGo = q => E.A.aiAsk(q);

  /* compact card on top of the Dashboard */
  const wrapDash = () => {
    const d = E.R.dashboard; if (!d || d.aiWrapped) return; const dash = d.fn; d.aiWrapped = true;
    d.fn = p => {
      let extra = ''; if (E.can('editor')) { try { const W = watch(), top = W.list[0]; extra = `<div class="ai-mini" data-nav="ai">${ring(W.score, true)}<div class="t"><b>🤖 AI Agent · health ${W.score}/100</b><br><span>${E.esc(top.title)}</span></div><span>Open ➜</span></div>`; } catch (e) { extra = ''; } }
      return extra + dash(p);
    };
  };
  E.aiWrapDash = wrapDash; wrapDash(); if (window.addEventListener) window.addEventListener('load', wrapDash);
})(window.ERP);

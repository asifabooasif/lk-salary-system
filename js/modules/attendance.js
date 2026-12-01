/* Attendance (new): one tap per worker per day. Stored as ONE document per worker per month (attendance/att_<workerId>_<YYYY-MM>) so it stays cheap.
   The pay slip builder reads it to suggest overtime pay and no-pay days (you can still change or switch off any line). */
(E => {
  E.nav('People', 'attendance', '🗓', 'Attendance', 'editor');
  let day = E.today(), view = 'day';
  const docId = (w, m) => 'att_' + w + '_' + m, find = (w, m) => E.D.attendance.find(a => a.id === docId(w, m));
  E.attMonth = (wid, m) => { const a = find(wid, m); if (!a || !a.days) return null; const r = { P: 0, H: 0, A: 0, L: 0, ot: 0 }; Object.values(a.days).forEach(d => { if (r[d.s] !== undefined) r[d.s]++; r.ot += Number(d.ot) || 0; }); return r; };
  E.attSummaryHtml = wid => { const ms = E.D.attendance.filter(a => a.workerId === wid).map(a => a.month).sort().reverse(); return E.tbl(['Month', 'Present', 'Half', 'Absent', 'Leave', ['OT hours', 'r']], ms.map(m => { const r = E.attMonth(wid, m); return [E.mlabel(m), r.P, r.H, r.A, r.L, r.ot]; }), 'No attendance recorded'); };
  E.route('attendance', 'Attendance', () => {
    const m = day.slice(0, 7), dd = day.slice(8), ws = E.activeWorkers().filter(w => !w.joinDate || w.joinDate <= day);
    const tabs = `<div class="tabs"><div class="tb ${view === 'day' ? 'on' : ''}" data-a="atView" data-id="day">Day sheet</div><div class="tb ${view === 'month' ? 'on' : ''}" data-a="atView" data-id="month">Month summary</div></div>`;
    if (view === 'month') return tabs + `<div class="bar"><input type="month" id="at_m" data-hook="atm" value="${m}"><button class="btn" data-a="atCsv">⬇ CSV</button></div>` + E.tbl(['Worker', 'Present', 'Half', 'Absent', 'Leave', ['OT hours', 'r']], ws.map(w => { const r = E.attMonth(w.id, m) || { P: 0, H: 0, A: 0, L: 0, ot: 0 }; return [E.esc(w.name), r.P, r.H, r.A, r.L, r.ot]; }), 'No workers');
    const lock = E.locked(m);
    return tabs + `<div class="bar"><button class="btn" data-a="atShift" data-id="-1">◀</button><input type="date" id="at_d" data-hook="atd" value="${day}"><button class="btn" data-a="atShift" data-id="1">▶</button><span class="gap"></span><button class="btn" data-a="atAllP" ${lock ? 'disabled' : ''}>✓ Mark all present</button></div>${lock ? '<div class="ban r">🔒 This month is closed.</div>' : ''}
    ${E.tbl(['Worker', 'Status', ['OT hours', 'r']], ws.map(w => { const a = find(w.id, m), d = (a && a.days && a.days[dd]) || {}; return [`<b>${E.esc(w.name)}</b> <span class="muted">${E.esc(w.empId)}</span>`, ['P', 'H', 'A', 'L'].map(s => `<button class="btn sm ${d.s === s ? 'p' : ''}" data-a="atSet" data-id="${w.id}|${s}" ${lock ? 'disabled' : ''}>${{ P: 'Present', H: 'Half', A: 'Absent', L: 'Leave' }[s]}</button>`).join(' '), `<input type="number" step="0.5" min="0" style="width:80px" value="${d.ot || ''}" data-hook="ato" data-id="${w.id}" ${lock ? 'disabled' : ''}>`]; }), 'No active workers')}`;
  }, { min: 'editor' });
  const write = (wid, m, dd, patch) => E.fs.collection('attendance').doc(docId(wid, m)).set({ workerId: wid, month: m, days: { [dd]: patch }, modifiedBy: E.who(), modifiedAt: E.today() }, { merge: true });
  E.A.atView = v => { view = v; E.go(); };
  E.A.atShift = n => { const d = new Date(day + 'T00:00:00'); d.setDate(d.getDate() + +n); day = d.toISOString().slice(0, 10); E.go(); };
  E.A.atSet = v => { const [w, s] = v.split('|'), m = day.slice(0, 7); if (E.locked(m)) return; const cur = ((find(w, m) || {}).days || {})[day.slice(8)] || {}; return write(w, m, day.slice(8), { s: cur.s === s ? firebase.firestore.FieldValue.delete() : s }); };
  E.A.atAllP = () => { const m = day.slice(0, 7), b = E.batch(); E.activeWorkers().filter(w => !w.joinDate || w.joinDate <= day).forEach(w => { const cur = ((find(w.id, m) || {}).days || {})[day.slice(8)] || {}; if (!cur.s) b.set(E.fs.collection('attendance').doc(docId(w.id, m)), { workerId: w.id, month: m, days: { [day.slice(8)]: { s: 'P' } }, modifiedBy: E.who(), modifiedAt: E.today() }, { merge: true }); }); return b.commit().then(() => E.toast('Marked', 'success')); };
  E.A.atCsv = () => { const m = day.slice(0, 7); E.csv('attendance_' + m + '.csv', [['Worker', 'Present', 'Half', 'Absent', 'Leave', 'OT hours']].concat(E.activeWorkers().map(w => { const r = E.attMonth(w.id, m) || { P: 0, H: 0, A: 0, L: 0, ot: 0 }; return [w.name, r.P, r.H, r.A, r.L, r.ot]; }))); };
  E.hooks.push(e => {
    const t = e.target; if (!t.dataset) return;
    if (t.dataset.hook === 'atd' && e.type === 'change' && t.value) { day = t.value; E.go(); }
    if (t.dataset.hook === 'atm' && e.type === 'change' && t.value) { day = t.value + '-01'; E.go(); }
    if (t.dataset.hook === 'ato' && e.type === 'change') { const m = day.slice(0, 7); if (!E.locked(m)) write(t.dataset.id, m, day.slice(8), { ot: parseFloat(t.value) || 0 }); }
  });
})(window.ERP);

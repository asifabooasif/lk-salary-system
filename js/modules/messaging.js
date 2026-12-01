/* Slip delivery: WhatsApp (wa.me link the user taps - never an automatic pop-up), e-mail through EmailJS, and bulk WhatsApp messages. */
(E => {
  E.waNumber = phone => {
    if (!phone) return '';
    let p = String(phone).replace(/[\s\-()]/g, '');
    const cc = ((E.D.whatsappSettings || {}).countryCode || '+94').replace('+', '');
    if (p.startsWith('+')) p = p.slice(1); else if (p.startsWith('00')) p = p.slice(2); else if (p.startsWith('0')) p = cc + p.slice(1); else if (p.length <= 9) p = cc + p;
    return /^\d{8,15}$/.test(p) ? p : '';
  };
  const TPL = `*{{company_name}}* - Salary Slip\n\nDear {{worker_name}},\n\nYour salary slip for *{{month}}* is ready.\n\n📋 *Slip details*\n• Slip #: {{slip_number}}\n• Basic: {{basic_salary}}\n• Additions: {{total_additions}}\n• Deductions: {{total_deductions}}\n• *Net salary: {{net_salary}}*\n\nPlease contact HR for any questions.\n{{company_name}}`;
  E.waTemplate = () => (E.D.whatsappSettings || {}).template || TPL;
  E.fillTemplate = (t, slip, w) => {
    const c = E.D.company || {}, m = { company_name: c.name || 'Company', worker_name: w.name, month: slip ? E.mlabel(slip.month) : E.mlabel(E.thisMonth()), slip_number: slip ? slip.slipNo : '', basic_salary: slip ? E.fmt(slip.basic) : '', total_additions: slip ? E.fmt(slip.totalAdditions) : '', total_deductions: slip ? E.fmt(slip.totalDeductions) : '', net_salary: slip ? E.fmt(slip.net) : '', employee_id: w.empId, position: w.position, department: w.department, date: E.today() };
    return t.replace(/\{\{(\w+)\}\}/g, (a, k) => k in m ? (m[k] ?? '') : a);
  };
  const open = (id, toast) => {
    const s = E.D.salarySlips.find(x => x.id === id), w = s && E.worker(s.workerId); if (!w) return;
    const n = E.waNumber(w.whatsapp); if (!n) return E.toast('This worker has no valid WhatsApp number', 'error');
    window.open('https://wa.me/' + n + '?text=' + encodeURIComponent(E.fillTemplate(E.waTemplate(), s, w)), '_blank', 'noopener');
    E.log('WhatsApp opened', 'slip', `${w.name} #${s.slipNo}`, w.id);
  };
  E.A.slipWaId = id => open(id); E.A.slipWa = () => { const s = E.curSlip(); if (s && s.id) open(s.id); };
  E.A.slipMailId = id => E.emailById(id); E.A.slipMail = () => { const s = E.curSlip(); if (s && s.id) E.emailById(s.id); };

  E.sendSlipEmail = async (slip, w, quiet) => {
    const es = E.D.emailSettings || {};
    if (!es.emailjsServiceId || !es.emailjsTemplateId || !w.email) { if (!quiet) E.toast('E-mail is not set up (Settings → E-mail)', 'error'); return false; }
    if (typeof emailjs === 'undefined') { if (!quiet) E.toast('E-mail library not loaded', 'error'); return false; }
    try {
      if (es.emailjsPublicKey) emailjs.init(es.emailjsPublicKey); const c = E.D.company || {};
      await emailjs.send(es.emailjsServiceId, es.emailjsTemplateId, { to_email: w.email, to_name: w.name, from_name: es.senderName || c.name || 'Lanka Shoe', reply_to: es.replyTo || c.email || '', slip_number: slip.slipNo, month: E.mlabel(slip.month), basic_salary: E.fmt(slip.basic), total_additions: E.fmt(slip.totalAdditions), total_deductions: E.fmt(slip.totalDeductions), net_salary: E.fmt(slip.net), company_name: c.name || 'Lanka Shoe', employee_id: w.empId, position: w.position, department: w.department, issue_date: E.today() });
      E.log('Slip e-mailed', 'slip', `${w.email} #${slip.slipNo}`, w.id); return true;
    } catch (e) { if (!quiet) E.toast('E-mail failed: ' + (e.text || e.message), 'error'); return false; }
  };
  E.emailById = async id => {
    const s = E.D.salarySlips.find(x => x.id === id), w = s && E.worker(s.workerId); if (!w || !w.email) return E.toast('Worker has no e-mail address', 'error');
    if (!confirm('Send slip #' + s.slipNo + ' to ' + w.email + '?')) return;
    if (await E.sendSlipEmail(s, w)) E.toast('E-mail sent', 'success');
  };
  E.A.testEmail = async () => {
    E.need('admin'); const to = prompt('Send a test e-mail to:', E.me.email); if (!to) return;
    const ok = await E.sendSlipEmail({ slipNo: 'TEST-001', month: E.thisMonth(), basic: 10000, totalAdditions: 2000, totalDeductions: 1500, net: 10500 }, { email: to, name: 'Test', empId: 'TEST', position: 'Test', department: 'Test', id: null });
    if (ok) E.toast('Test e-mail sent', 'success');
  };
  E.A.testWa = () => { const p = prompt('Test WhatsApp number (e.g. 0771234567):'); const n = E.waNumber(p); if (!n) return E.toast('Invalid number', 'error'); window.open('https://wa.me/' + n + '?text=' + encodeURIComponent(E.fillTemplate(E.waTemplate(), { slipNo: 'TEST-001', month: E.thisMonth(), basic: 10000, totalAdditions: 2000, totalDeductions: 1500, net: 10500 }, { name: 'Test User', empId: 'TEST' })), '_blank', 'noopener'); };

  /* bulk WhatsApp: one tap per worker (browsers block many pop-ups at once) */
  E.A.bulkWa = () => {
    E.need('admin'); const ws = E.activeWorkers().filter(w => E.waNumber(w.whatsapp));
    E.modal('Bulk WhatsApp message', `<div class="f">Message (placeholders: {{worker_name}} {{company_name}} {{month}} {{date}})<textarea id="bw_t" style="min-height:130px">${E.esc('Dear {{worker_name}},\n\n')}</textarea></div><div class="bar"><select id="bw_d" data-hook="bwd">${E.opts(E.depts(), '', 'All departments')}</select></div><div id="bw_l">${bwList('')}</div>
      <p class="muted">Tap “Send” next to each person: WhatsApp opens with the message ready. (Browsers block opening many windows at once, so this is one tap each.)</p>`, '<button class="btn" data-a="close">Close</button>', true);
  };
  const bwList = dept => { const ws = E.activeWorkers().filter(w => E.waNumber(w.whatsapp) && (!dept || w.department === dept)); return ws.length ? ws.map(w => `<div class="bar" style="margin-bottom:4px"><span style="flex:1">${E.esc(w.name)} <span class="muted">${E.esc(w.whatsapp)}</span></span><button class="btn sm wa" data-a="bwSend" data-id="${w.id}">Send</button></div>`).join('') : E.empty('No workers with a WhatsApp number'); };
  E.hooks.push(e => { if (e.target.id === 'bw_d' && e.type === 'change') E.$('bw_l').innerHTML = bwList(e.target.value); });
  E.A.bwAll = () => { };
  E.A.bwSend = id => { const w = E.worker(id), n = E.waNumber(w.whatsapp); window.open('https://wa.me/' + n + '?text=' + encodeURIComponent(E.fillTemplate(E.$('bw_t').value, null, w)), '_blank', 'noopener'); };
})(window.ERP);

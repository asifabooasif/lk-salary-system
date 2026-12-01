/* The pay slip document: on-screen preview, Print / Save-as-PDF (supports Sinhala & Tamil names), and a jsPDF file download.
   Design comes from Pay Slip Design (payslipDesign/config). */
(E => {
  const D = () => E.D.payslipDesign || {}, Co = () => E.D.company || {};
  E.qr = text => new Promise(res => { try { if (typeof QRCode === 'undefined' || !D().showQR && D().showQR !== undefined) return res(''); QRCode.toDataURL(text, { margin: 1, width: 120 }, (e, u) => res(e ? '' : u)); } catch (e) { res(''); } });
  const qrText = (s, w) => `LANKASHOE|${s.slipNo}|${(w || {}).empId || ''}|${s.month}|${s.net}`;
  const money = n => E.fmt(n);

  E.slipHtml = (slip, qr) => {
    const w = E.worker(slip.workerId) || {}, d = D(), c = Co(), pc = d.primaryColor || '#1e40af', ec = d.earningsColor || '#059669', dc = d.deductionsColor || '#dc2626', t = d.template || 'modern';
    const name = E.esc(c.name || 'LANKA SHOE'), logo = d.logo ? `<img src="${d.logo}" style="max-width:${d.logoSize || 80}px;max-height:${d.logoSize || 80}px;object-fit:contain">` : '';
    const pos = d.logoPosition || 'left', gross = (slip.basic || 0) + (slip.totalAdditions || 0);
    const sub = `<div style="font-size:12px;opacity:.9">${E.esc(c.address || '')}</div><div style="font-size:11px;opacity:.8">${E.esc(c.phone || '')} ${c.email ? '| ' + E.esc(c.email) : ''}</div>`;
    const flex = `display:flex;align-items:center;gap:18px;${pos === 'center' ? 'justify-content:center;flex-direction:column;text-align:center;' : pos === 'right' ? 'flex-direction:row-reverse;' : ''}`;
    let head = '';
    if (t === 'modern') head = `<div style="${flex}background:linear-gradient(135deg,${pc},${pc}cc);color:#fff;padding:22px;margin:-26px -26px 18px">${logo ? `<div>${logo}</div>` : ''}<div style="flex:1"><div style="font-size:24px;font-weight:700">${name}</div>${sub}</div></div>`;
    else if (t === 'corporate') head = `<div style="${flex}background:${pc};color:#fff;padding:18px;margin:-26px -26px 18px">${logo ? `<div style="background:#fff;padding:6px;border-radius:6px">${logo}</div>` : ''}<div style="flex:1"><div style="font-size:22px;font-weight:700;letter-spacing:1px">${name}</div>${sub}</div></div>`;
    else if (t === 'classic') head = `<div style="text-align:center;border-bottom:3px double ${pc};padding-bottom:12px;margin-bottom:16px">${logo}<div style="font-size:24px;color:${pc};font-family:serif;font-weight:700">${name}</div><div style="font-size:12px;color:#666">${E.esc(c.address || '')}</div><div style="font-size:11px;color:#888">${E.esc(c.phone || '')} ${c.email ? '| ' + E.esc(c.email) : ''}</div></div>`;
    else if (t === 'elegant') head = `<div style="text-align:center;padding:20px;margin:-26px -26px 18px;background:#f1f5f9;border-bottom:3px solid ${pc}">${logo}<div style="font-size:27px;color:${pc};font-family:Georgia,serif;letter-spacing:2px">${name}</div><div style="width:60px;height:2px;background:${pc};margin:8px auto"></div><div style="font-size:12px;color:#666;font-style:italic">${E.esc(c.address || '')}</div></div>`;
    else head = `<div style="display:flex;justify-content:space-between;align-items:center;padding-bottom:12px;margin-bottom:16px;border-bottom:1px solid #ddd"><div>${logo}<div style="font-size:19px;color:${pc};font-weight:700">${name}</div><div style="font-size:11px;color:#888">${E.esc(c.address || '')}</div></div><div style="text-align:right;font-size:11px;color:#888">${E.esc(c.phone || '')}<br>${E.esc(c.email || '')}</div></div>`;
    const row = (x, bg) => `<tr style="background:${bg || ''}"><td style="border-bottom:1px solid #eee">${E.esc(x.name)}</td><td style="text-align:right;border-bottom:1px solid #eee">${money(x.amount)}</td></tr>`;
    const ear = (slip.earnings || []).map(x => row(x)).join(''), ded = (slip.deductions || []).length ? slip.deductions.map(x => row(x, x.kind === 'loan' ? '#fef3c7' : x.kind === 'advance' ? '#fce7f3' : '')).join('') : '<tr><td colspan="2" style="text-align:center;color:#999">No deductions</td></tr>';
    const wm = d.showWatermark ? `<div style="position:absolute;top:50%;left:50%;transform:translate(-50%,-50%) rotate(-30deg);font-size:56px;font-weight:700;color:rgba(0,0,0,.04);white-space:nowrap;pointer-events:none">${name}</div>` : '';
    return `<div class="slip" style="border-color:${pc};${d.border === 'double' ? 'border-style:double;border-width:5px;' : d.border === 'none' ? 'border:none;' : d.border === 'thick' ? 'border-width:4px;' : ''}">${wm}${head}
      <div style="text-align:center;font-size:19px;font-weight:700;color:${pc}">${E.esc(d.slipTitle || 'SALARY PAY SLIP')}</div>
      <div style="text-align:center;color:#64748b;font-size:12.5px;margin:4px 0 16px">Slip #${E.esc(slip.slipNo || '-')} · ${E.mlabel(slip.month)} · ${E.esc(slip.status || '')}</div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px 16px;background:#f8fafc;border-radius:8px;padding:12px;margin-bottom:16px;font-size:12.5px"><div><b>Name:</b> ${E.esc(w.name || '-')}</div><div><b>Join date:</b> ${E.esc(w.joinDate || '-')}</div><div><b>Emp ID:</b> ${E.esc(w.empId || '-')}</div>${d.showBank !== false ? `<div><b>Bank:</b> ${E.esc(w.bank || '-')}</div>` : '<div></div>'}<div><b>Position:</b> ${E.esc(w.position || '-')}</div>${d.showBank !== false ? `<div><b>Account:</b> ${E.esc(w.account || '-')}</div>` : '<div></div>'}<div><b>Department:</b> ${E.esc(w.department || '-')}</div>${d.showTax !== false ? `<div><b>NIC / Tax ID:</b> ${E.esc(w.taxId || '-')}</div>` : '<div></div>'}</div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:16px;margin-bottom:16px"><div><div style="font-weight:700;color:${ec};border-bottom:2px solid ${ec};padding-bottom:4px;margin-bottom:6px">EARNINGS</div><table style="width:100%;border-collapse:collapse"><tbody>${ear}<tr style="background:#d1fae5;font-weight:700"><td>Total earnings</td><td style="text-align:right">${money(gross)}</td></tr></tbody></table></div>
      <div><div style="font-weight:700;color:${dc};border-bottom:2px solid ${dc};padding-bottom:4px;margin-bottom:6px">DEDUCTIONS</div><table style="width:100%;border-collapse:collapse"><tbody>${ded}<tr style="background:#fee2e2;font-weight:700"><td>Total deductions</td><td style="text-align:right">${money(slip.totalDeductions || 0)}</td></tr></tbody></table></div></div>
      <div style="background:${pc};color:#fff;border-radius:10px;padding:16px;text-align:center"><div style="font-size:12px;opacity:.9">NET SALARY</div><div style="font-size:30px;font-weight:700">${money(slip.net || 0)}</div></div>
      ${slip.notes ? `<p style="margin-top:10px;font-size:12px;color:#555"><b>Notes:</b> ${E.esc(slip.notes)}</p>` : ''}
      ${d.showSignatures !== false ? `<div style="display:flex;justify-content:space-between;align-items:flex-end;margin-top:34px"><div style="text-align:center">${d.stamp ? `<img src="${d.stamp}" style="max-width:${d.stampSize || 80}px;max-height:${d.stampSize || 80}px;opacity:.85"><br>` : ''}<div style="border-top:1px solid #333;width:150px;padding-top:4px;font-size:11px;margin-top:${d.stamp ? 4 : 40}px">${E.esc(d.sign1Label || 'Employee Signature')}</div></div>${qr ? `<img src="${qr}" width="70" height="70" alt="QR">` : ''}<div style="text-align:center"><div style="border-top:1px solid #333;width:150px;padding-top:4px;font-size:11px;margin-top:40px">${E.esc(d.sign2Label || 'Authorized Signature')}</div></div></div>` : (qr ? `<div style="text-align:right;margin-top:14px"><img src="${qr}" width="70" height="70"></div>` : '')}
      ${d.showFooter !== false && d.footerText ? `<p style="text-align:center;margin-top:16px;font-size:11px;color:#64748b;font-style:italic">${E.esc(d.footerText)}</p>` : ''}
      ${slip.finalizedBy ? `<p style="text-align:center;margin-top:6px;font-size:10px;color:#94a3b8">Finalised by ${E.esc(slip.finalizedBy)} on ${new Date(slip.finalizedAt).toLocaleString()}</p>` : ''}</div>`;
  };

  let cur = null;
  E.slipPreview = async slip => {
    cur = slip; const w = E.worker(slip.workerId), qr = await E.qr(qrText(slip, w));
    const real = !!slip.id;
    E.modal('Pay slip ' + (slip.slipNo || ''), E.slipHtml(slip, qr),
      `<button class="btn" data-a="close">Close</button>${real && w && w.whatsapp ? '<button class="btn wa" data-a="slipWa">WhatsApp</button>' : ''}${real && w && w.email ? '<button class="btn" data-a="slipMail">✉ Email</button>' : ''}<button class="btn" data-a="slipPrint">🖨 Print / Save PDF</button><button class="btn p" data-a="slipPdf">⬇ PDF file</button>`, true);
  };
  E.curSlip = () => cur;
  E.A.slipView = id => { const s = E.D.salarySlips.find(x => x.id === id); if (s) E.slipPreview(s); };
  E.A.slipPrint = async () => { if (cur) E.printSlip(cur); };
  E.A.slipPdf = async () => { if (cur) E.slipPdf(cur); };

  /* printing through a hidden frame: uses the browser's fonts, so Sinhala / Tamil text prints correctly */
  E.printSlip = async slip => {
    const w = E.worker(slip.workerId), qr = await E.qr(qrText(slip, w)), css = [...document.styleSheets].map(s => { try { return [...s.cssRules].map(r => r.cssText).join('\n'); } catch (e) { return ''; } }).join('\n');
    const f = document.createElement('iframe'); f.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0'; document.body.appendChild(f);
    const doc = f.contentWindow.document; doc.open(); doc.write(`<!doctype html><html><head><meta charset="utf-8"><title>Slip ${E.esc(slip.slipNo || '')}</title><style>${css} body{background:#fff;padding:12px;display:block} .slip{max-width:780px;margin:auto}</style></head><body>${E.slipHtml(slip, qr)}</body></html>`); doc.close();
    setTimeout(() => { try { f.contentWindow.focus(); f.contentWindow.print(); } catch (e) { E.toast('Printing is not available here', 'error'); } setTimeout(() => f.remove(), 3000); }, 400);
  };

  /* jsPDF file (standard fonts: Latin letters only; use Print / Save PDF for Sinhala or Tamil names) */
  E.slipPdf = async slip => {
    if (!window.jspdf) return E.toast('PDF library not loaded. Use Print / Save PDF.', 'error');
    const w = E.worker(slip.workerId) || {}, c = Co(), d = D(), hex = x => { x = (x || '#1e40af').replace('#', ''); return [parseInt(x.substr(0, 2), 16), parseInt(x.substr(2, 2), 16), parseInt(x.substr(4, 2), 16)]; };
    const pc = hex(d.primaryColor), ec = hex(d.earningsColor || '#059669'), dc = hex(d.deductionsColor || '#dc2626');
    const { jsPDF } = window.jspdf, doc = new jsPDF({ unit: 'mm', format: d.paperSize || 'a4' }), pw = doc.internal.pageSize.getWidth(), ph = doc.internal.pageSize.getHeight(), mx = 14, cw = pw - mx * 2;
    const fs = d.fontSize === 'small' ? 9 : d.fontSize === 'large' ? 12 : 10, t = d.template || 'modern', band = t === 'modern' || t === 'corporate';
    const img = (data, x, y, s) => { try { const fm = (data.match(/^data:image\/(\w+)/) || [])[1] || 'png'; doc.addImage(data, fm.toUpperCase() === 'JPG' ? 'JPEG' : fm.toUpperCase(), x, y, s, s); return true; } catch (e) { return false; } };
    if (d.border && d.border !== 'none') { doc.setDrawColor(...pc); doc.setLineWidth(d.border === 'thick' ? 1.5 : 0.4); doc.rect(5, 5, pw - 10, ph - 10); if (d.border === 'double') doc.rect(7, 7, pw - 14, ph - 14); }
    let y = 14; const ls = (d.logoSize || 80) * 0.2646; let tx = pw / 2, al = 'center';
    if (band) { doc.setFillColor(...pc); doc.rect(0, 0, pw, 42, 'F'); }
    if (d.logo) { const lx = d.logoPosition === 'center' ? (pw - ls) / 2 : d.logoPosition === 'right' ? pw - mx - ls : mx; if (img(d.logo, lx, band ? 6 : y, Math.min(ls, band ? 30 : ls)) && d.logoPosition === 'left' && band) { tx = mx + Math.min(ls, 30) + 6; al = 'left'; } if (!band) y += ls + 3; }
    doc.setFont('helvetica', 'bold'); doc.setFontSize(21); doc.setTextColor(...(band ? [255, 255, 255] : pc));
    doc.text(c.name || 'LANKA SHOE', tx, band ? 16 : y + 6, { align: al }); doc.setFont('helvetica', 'normal'); doc.setFontSize(9); doc.setTextColor(...(band ? [235, 240, 255] : [100, 100, 100]));
    doc.text(c.address || '', tx, band ? 23 : y + 12, { align: al }); doc.text(`${c.phone || ''} ${c.email ? '| ' + c.email : ''}`, tx, band ? 29 : y + 17, { align: al });
    y = band ? 52 : y + 28; doc.setDrawColor(...pc); doc.setLineWidth(0.5);
    doc.setFont('helvetica', 'bold'); doc.setFontSize(15); doc.setTextColor(...pc); doc.text(d.slipTitle || 'SALARY PAY SLIP', pw / 2, y, { align: 'center' }); y += 6;
    doc.setFont('helvetica', 'normal'); doc.setFontSize(10); doc.setTextColor(100); doc.text(`Slip #${slip.slipNo} | ${slip.month} | ${slip.status}`, pw / 2, y, { align: 'center' }); y += 5; doc.line(mx, y, pw - mx, y); y += 7;
    doc.setFontSize(fs - 1); doc.setTextColor(30, 41, 59); const c2 = pw / 2 + 4, kv = (l, v, x, yy) => { doc.setFont('helvetica', 'normal'); doc.text(l, x, yy); doc.setFont('helvetica', 'bold'); doc.text(String(v || '-'), x + 26, yy); };
    kv('Name:', w.name, mx, y); kv('Join date:', w.joinDate, c2, y); y += 5; kv('Emp ID:', w.empId, mx, y); if (d.showBank !== false) kv('Bank:', w.bank, c2, y); y += 5; kv('Position:', w.position, mx, y); if (d.showBank !== false) kv('Account:', w.account, c2, y); y += 5; kv('Dept:', w.department, mx, y); if (d.showTax !== false) kv('NIC / Tax:', w.taxId, c2, y); y += 8;
    const gross = (slip.basic || 0) + (slip.totalAdditions || 0), tbl = (title, col, rows, totalLabel, total, fill) => {
      doc.setFont('helvetica', 'bold'); doc.setFontSize(fs); doc.setTextColor(...col); doc.text(title, mx, y); y += 2;
      const body = rows.length ? rows.map(x => [x.name, money(x.amount)]) : [['None', '-']]; body.push([{ content: totalLabel, styles: { fontStyle: 'bold', fillColor: fill } }, { content: money(total), styles: { fontStyle: 'bold', fillColor: fill, halign: 'right' } }]);
      doc.autoTable({ startY: y, head: [['Description', 'Amount']], body, theme: 'grid', headStyles: { fillColor: col, textColor: 255, halign: 'center', fontSize: fs - 1 }, styles: { fontSize: fs - 1, cellPadding: 2.5 }, columnStyles: { 0: { cellWidth: cw - 45 }, 1: { halign: 'right', cellWidth: 45 } }, margin: { left: mx, right: mx } });
      y = doc.lastAutoTable.finalY + 7;
    };
    if (!doc.autoTable) return E.toast('PDF table library not loaded. Use Print / Save PDF.', 'error');
    tbl('EARNINGS', ec, slip.earnings || [], 'TOTAL EARNINGS', gross, [209, 250, 229]); tbl('DEDUCTIONS', dc, slip.deductions || [], 'TOTAL DEDUCTIONS', slip.totalDeductions || 0, [254, 226, 226]);
    doc.setFillColor(...pc); doc.roundedRect(mx, y, cw, 20, 3, 3, 'F'); doc.setTextColor(255); doc.setFontSize(10); doc.setFont('helvetica', 'normal'); doc.text(`Gross ${money(gross)}   Deductions ${money(slip.totalDeductions || 0)}`, mx + 5, y + 8); doc.setFont('helvetica', 'bold'); doc.setFontSize(16); doc.text('NET ' + money(slip.net || 0), pw - mx - 5, y + 13, { align: 'right' }); y += 28;
    const sy = Math.max(y + 14, ph - 40);
    if (d.showSignatures !== false) { doc.setDrawColor(30); doc.setTextColor(30); doc.setFontSize(9); doc.line(mx + 4, sy, mx + 54, sy); doc.line(pw - mx - 54, sy, pw - mx - 4, sy); doc.text(d.sign1Label || 'Employee Signature', mx + 29, sy + 5, { align: 'center' }); doc.text(d.sign2Label || 'Authorized Signature', pw - mx - 29, sy + 5, { align: 'center' }); if (d.stamp) img(d.stamp, pw / 2 - 12, sy - 24, Math.min((d.stampSize || 80) * 0.2646, 28)); }
    const qr = await E.qr(qrText(slip, w)); if (qr) img(qr, pw - mx - 22, sy + 8, 18);
    doc.setFontSize(8); doc.setTextColor(100, 116, 139); if (d.showFooter !== false && d.footerText) doc.text(d.footerText, pw / 2, ph - 16, { align: 'center' }); doc.text(`Generated ${E.today()} | Slip #${slip.slipNo}`, pw / 2, ph - 11, { align: 'center' });
    doc.save(`PaySlip_${w.empId || 'X'}_${slip.month}_${slip.slipNo}.pdf`); E.toast('PDF downloaded', 'success');
  };
})(window.ERP);

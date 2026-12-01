(E => {
  const $ = id => document.getElementById(id);
  E.$ = $;
  E.val = id => ($(id)?.value || '').trim();
  E.num = id => parseFloat($(id)?.value) || 0;
  E.esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  E.uid = () => 'x' + Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4);
  E.today = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };
  E.thisMonth = () => E.today().slice(0, 7);
  const MN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  E.MN = MN;
  E.mlabel = m => m && /^\d{4}-\d{2}$/.test(m) ? MN[+m.slice(5) - 1] + ' ' + m.slice(0, 4) : (m || '-');
  E.addMonth = (m, k) => { const [y, mo] = m.split('-').map(Number); const d = new Date(y, mo - 1 + k, 1); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); };
  E.daysIn = m => { const [y, mo] = m.split('-').map(Number); return new Date(y, mo, 0).getDate(); };
  E.r2 = v => Math.round((Number(v) || 0) * 100) / 100;

  /* money, using the currency chosen in Pay Slip Design */
  E.fmt = n => {
    const d = E.D.payslipDesign || {};
    const num = Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    const cur = d.currency || 'Rs';
    return d.currencyPosition === 'after' ? num + ' ' + cur : cur + ' ' + num;
  };

  /* double-click guard */
  const busy = new Set();
  E.once = async (key, fn) => { if (busy.has(key)) return; busy.add(key); try { return await fn(); } finally { busy.delete(key); } };

  E.toast = (m, t) => {
    const e = document.createElement('div'); e.className = 'ts ' + (t || ''); e.textContent = m; $('ts').appendChild(e);
    setTimeout(() => e.remove(), t === 'error' ? 6000 : 3500);
  };
  E.modal = (t, b, f, w) => {
    $('mw').innerHTML = `<div class="m ${w ? 'w' : ''}"><div class="mh"><span>${E.esc(t)}</span><button data-a="close" aria-label="Close">✕</button></div><div class="mb">${b}</div><div class="mf">${f || ''}</div></div>`;
    $('mw').classList.add('o');
  };
  E.closeM = () => { const c = E.modalCtx; E.modalCtx = null; $('mw').classList.remove('o'); $('mw').innerHTML = ''; if (c && c.onClose) c.onClose(); };
  E.A.close = E.closeM;
  E.modalOpen = () => $('mw').classList.contains('o');

  /* promise-based confirm / alert used by modules (loans.js, close.js, datatools.js) */
  E.confirm = (msg, fn) => {
    if (typeof fn === 'function') { if (confirm(msg)) return fn(); return; }
    return Promise.resolve(confirm(msg));
  };
  E.alert = (msg, title) => E.modal(title || 'Notice', `<p style="line-height:1.6">${msg}</p>`, '<button class="btn p" data-a="close">OK</button>');

  document.addEventListener('keydown', e => { if (e.key === 'Escape' && E.modalOpen()) E.closeM(); });

  E.kpi = (l, v, s, c) => `<div class="k ${c || ''}"><small>${l}</small><div>${v}</div><i>${s || ''}</i></div>`;
  E.tag = (t, c) => `<span class="tag ${c || ''}">${E.esc(t)}</span>`;
  E.statusTag = s => E.tag(s, { Paid: 'ok', Active: 'warn', Completed: 'ok', Draft: 'gray', Reversed: 'bad', Inactive: 'gray' }[s] || '');
  E.empty = (t, i) => `<div class="empty"><div>${i || '📭'}</div><p>${E.esc(t || 'Nothing here yet')}</p></div>`;

  /* responsive table: on phones every row becomes a card (cells carry their column name in data-l)
     heads: ['Name', ['Amount','r'], ...]   rows: [[cell,cell,..], {c:[..], a:'data-a="x" data-id="1" class="clickable"'}] */
  E.tbl = (heads, rows, emptyMsg) => {
    if (!rows.length) return E.empty(emptyMsg);
    const H = heads.map(h => Array.isArray(h) ? h : [h, '']);
    return `<div class="tw"><table class="rt"><thead><tr>${H.map(h => `<th class="${h[1]}">${h[0]}</th>`).join('')}</tr></thead><tbody>` +
      rows.map(r => { const c = Array.isArray(r) ? r : r.c, a = Array.isArray(r) ? '' : (r.a || ''); return `<tr ${a}>` + c.map((x, i) => `<td class="${H[i][1]}" data-l="${E.esc(String(H[i][0]).replace(/<[^>]*>/g, ''))}">${x}</td>`).join('') + '</tr>'; }).join('') + '</tbody></table></div>';
  };
  E.opts = (list, cur, first) => (first !== undefined ? `<option value="">${E.esc(first)}</option>` : '') + list.map(o => { const v = Array.isArray(o) ? o[0] : o, l = Array.isArray(o) ? o[1] : o; return `<option value="${E.esc(v)}" ${String(v) === String(cur) ? 'selected' : ''}>${E.esc(l)}</option>`; }).join('');
  E.yearOpts = cur => { const y = new Date().getFullYear(); const a = []; for (let i = y - 4; i <= y + 1; i++) a.push(String(i)); return E.opts(a, cur, 'All years'); };
  E.monthOpts = cur => E.opts(MN.map((m, i) => [String(i + 1).padStart(2, '0'), m]), cur, 'All months');

  /* "show more" paging for long lists */
  E.lim = {};
  E.page = (key, arr, n) => { n = n || 100; const l = E.lim[key] || n; return { rows: arr.slice(0, l), more: arr.length > l ? `<div style="text-align:center;margin:10px"><button class="btn" data-a="more" data-id="${key}">Show more (${arr.length - l} left)</button></div>` : '' }; };
  E.A.more = k => { E.lim[k] = (E.lim[k] || 100) + 100; E.go(true); };

  /* files */
  E.download = (name, text, type) => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\ufeff' + text], { type: (type || 'text/plain') + ';charset=utf-8' })); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500); };
  E.csvCell = v => { v = v == null ? '' : String(v); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
  E.csv = (name, rows) => E.download(name, rows.map(r => r.map(E.csvCell).join(',')).join('\n'), 'text/csv');
  /* shrink a picked image so it fits inside a Firestore document */
  E.imgData = (file, max, q) => new Promise((res, rej) => {
    const fr = new FileReader(); fr.onerror = () => rej(new Error('Could not read the file'));
    fr.onload = () => { const im = new Image(); im.onerror = () => rej(new Error('Not an image')); im.onload = () => {
      const k = Math.min(1, max / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k);
      const x = c.getContext('2d'); x.drawImage(im, 0, 0, c.width, c.height);
      res(c.toDataURL(file.type === 'image/jpeg' ? 'image/jpeg' : 'image/png', q || 0.85)); };
      im.src = fr.result; };
    fr.readAsDataURL(file);
  });
  E.debounce = (f, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => f(...a), ms); }; };

  /* theme */
  E.A.theme = () => { const h = document.documentElement, t = h.dataset.theme === 'dark' ? 'professional' : 'dark'; h.dataset.theme = t; localStorage.setItem('sal_t', t); };
})(window.ERP);
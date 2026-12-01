/* Team chat between people who can sign in (matched by e-mail): direct, group, and announcements to everyone.
   Rooms and messages carry a "participants" list of e-mails (announcements use "*"), which is what the Firestore rules check.
   Old chat data from the single-file app used worker IDs as participants and is not shown here. */
(E => {
  E.nav('Communication', 'chat', '💬', 'Chat');
  const me = () => (E.me.email || '').toLowerCase();
  const rooms = new Map(), msgs = new Map(); let cur = '', filter = 'all'; const seen = JSON.parse(localStorage.getItem('sal_seen') || '{}');
  const unsub = [];
  E.boots.push(async () => {
    const q = (col, key) => ['*', me()].forEach(p => unsub.push(E.fs.collection(col).where('participants', 'array-contains', p).orderBy('createdAt', 'desc').limit(key ? 300 : 100).onSnapshot(s => {
      s.docChanges().forEach(ch => { const d = Object.assign({ id: ch.doc.id }, ch.doc.data()); if (col === 'chatRooms') rooms.set(d.id, d); else { if (!msgs.has(d.roomId)) msgs.set(d.roomId, new Map()); const had = msgs.get(d.roomId).has(d.id); msgs.get(d.roomId).set(d.id, d); if (!had && ch.type === 'added' && d.senderEmail !== me() && Date.now() - d.createdAt < 20000) E.notify(d.senderName || 'New message', d.text || 'Attachment'); } });
      draw();
    }, err => console.warn('chat listener', col, err.code))));
    q('chatRooms', false); q('chatMessages', true);
  });
  const nameOf = em => { const u = E.D.users.find(x => (x.email || x.id).toLowerCase() === em); const w = E.D.workers.find(x => (x.email || '').toLowerCase() === em); return (w && w.name) || (u && u.name) || em; };
  const title = r => r.type === 'direct' ? nameOf(r.participants.find(p => p !== me()) || me()) : (r.name || 'Chat');
  const last = id => { const m = [...(msgs.get(id) || new Map()).values()].sort((a, b) => a.createdAt - b.createdAt); return m; };
  const unread = r => last(r.id).filter(m => m.senderEmail !== me() && m.createdAt > (seen[r.id] || 0)).length;
  E.chatUnread = () => [...rooms.values()].reduce((a, r) => a + unread(r), 0);
  E.route('chat', 'Chat', () => { E.post.push(draw); return `<div class="bar"><button class="btn p" data-a="chNew">➕ New chat</button>${['all', 'direct', 'group', 'announcement'].map(f => `<button class="btn sm ${filter === f ? 'p' : ''}" data-a="chFilter" data-id="${f}">${{ all: 'All', direct: 'Direct', group: 'Groups', announcement: '📢' }[f]}</button>`).join('')}</div><div class="chat ${cur ? 'open' : ''}" id="chat"><div class="cl" id="cl"></div><div class="cm" id="cm"></div></div>`; });
  function draw() {
    const cl = E.$('cl'); if (!cl) return;
    const rs = [...rooms.values()].filter(r => filter === 'all' || r.type === filter).sort((a, b) => ((last(b.id).slice(-1)[0] || b).createdAt || 0) - ((last(a.id).slice(-1)[0] || a).createdAt || 0));
    cl.innerHTML = rs.map(r => { const l = last(r.id).slice(-1)[0], u = unread(r); return `<div class="ci ${r.id === cur ? 'on' : ''}" data-a="chOpen" data-id="${r.id}"><div class="av" style="background:${r.type === 'announcement' ? '#d97706' : r.type === 'group' ? '#7c3aed' : 'var(--ac)'}">${E.esc((title(r)[0] || '?').toUpperCase())}</div><div class="t"><b>${r.type === 'announcement' ? '📢 ' : ''}${E.esc(title(r))}</b><span>${E.esc(l ? (l.text || '📎 ' + (l.fileName || 'file')) : 'No messages yet')}</span></div>${u ? `<span class="dot">${u}</span>` : ''}</div>`; }).join('') || E.empty('No chats yet. Start one!', '💬');
    const cm = E.$('cm'), r = rooms.get(cur);
    if (!r) { cm.innerHTML = E.empty('Select a chat', '💬'); return; }
    const ms = last(cur); seen[cur] = Date.now(); localStorage.setItem('sal_seen', JSON.stringify(seen));
    const canPost = r.type !== 'announcement' || E.can('editor');
    cm.innerHTML = `<div class="hd"><button class="btn sm" data-a="chBack" id="chb">←</button><span>${E.esc(title(r))}</span><span class="muted" style="font-size:11px">${r.type === 'direct' ? '' : r.type === 'announcement' ? 'Everyone' : r.participants.length + ' members'}</span></div><div class="msgs" id="msgs">${ms.map(m => `<div class="msg ${m.senderEmail === me() ? 'me' : ''}">${m.senderEmail !== me() && r.type !== 'direct' ? `<span class="s">${E.esc(m.senderName || nameOf(m.senderEmail))}</span>` : ''}${E.esc(m.text || '')}${m.fileUrl ? (/^data:image/.test(m.fileUrl) ? `<br><img src="${m.fileUrl}" style="max-width:220px;border-radius:8px">` : `<br><a href="${m.fileUrl}" download="${E.esc(m.fileName || 'file')}">📎 ${E.esc(m.fileName || 'file')}</a>`) : ''}<small>${new Date(m.createdAt).toLocaleString([], { hour: '2-digit', minute: '2-digit', day: 'numeric', month: 'short' })}</small></div>`).join('')}</div>
      ${canPost ? `<div class="cin"><label class="btn">📎<input type="file" id="ch_f" style="display:none" data-hook="chf"></label><input id="ch_t" placeholder="Type a message…" maxlength="2000"><button class="btn p" data-a="chSend">Send</button></div>` : '<div class="cin muted">Only editors and admins can post announcements.</div>'}`;
    const box = E.$('msgs'); if (box) box.scrollTop = box.scrollHeight;
    const inp = E.$('ch_t'); if (inp && !inp._b) { inp._b = 1; inp.addEventListener('keydown', e => { if (e.key === 'Enter') E.A.chSend(); }); }
  }
  E.A.chOpen = id => { cur = id; E.$('chat').classList.add('open'); draw(); }; E.A.chBack = () => { cur = ''; E.$('chat').classList.remove('open'); draw(); };
  E.A.chFilter = f => { filter = f; E.go(); };
  E.A.chSend = async () => {
    const t = E.val('ch_t'), r = rooms.get(cur); if (!t || !r) return; E.$('ch_t').value = '';
    await E.fs.collection('chatMessages').add({ roomId: cur, participants: r.participants, senderEmail: me(), senderName: E.who(), text: t, createdAt: Date.now() });
  };
  E.hooks.push(async e => { if (e.target.id !== 'ch_f' || e.type !== 'change') return; const f = e.target.files[0], r = rooms.get(cur); if (!f || !r) return; if (f.size > 500 * 1024) return E.toast('File too large (max 500 KB). Share big files by link.', 'error'); const fr = new FileReader(); fr.onload = () => E.fs.collection('chatMessages').add({ roomId: cur, participants: r.participants, senderEmail: me(), senderName: E.who(), text: '', fileUrl: fr.result, fileName: f.name, createdAt: Date.now() }); fr.readAsDataURL(f); });
  E.A.chNew = () => {
    const people = E.D.users.filter(u => u.active !== false && (u.email || u.id).toLowerCase() !== me());
    E.modal('New chat', `<div class="f">Type<select id="cn_t" data-hook="cnt">${E.opts([['direct', 'Direct message'], ['group', 'Group chat']].concat(E.can('editor') ? [['announcement', 'Announcement to everyone']] : []), 'direct')}</select></div><div class="f" id="cn_nw" style="display:none">Name<input id="cn_n" placeholder="e.g. Production team"></div><div id="cn_pw"><b>People</b><div style="max-height:260px;overflow:auto;border:1px solid var(--bd);border-radius:10px;padding:8px;margin-top:6px">${people.map(u => `<label style="display:flex;gap:8px;padding:5px"><input type="checkbox" class="cn_p" value="${E.esc((u.email || u.id).toLowerCase())}"> ${E.esc(nameOf((u.email || u.id).toLowerCase()))} <span class="muted">${E.esc(u.email || u.id)}</span></label>`).join('') || '<span class="muted">No other users yet. Add them under Users & Access.</span>'}</div></div><div class="f" id="cn_mw" style="display:none">Message<textarea id="cn_m"></textarea></div>`, '<button class="btn" data-a="close">Cancel</button><button class="btn p" data-a="chCreate">Create</button>');
  };
  E.hooks.push(e => { if (e.target.id === 'cn_t' && e.type === 'change') { const v = e.target.value; E.$('cn_nw').style.display = v === 'group' || v === 'announcement' ? '' : 'none'; E.$('cn_pw').style.display = v === 'announcement' ? 'none' : ''; E.$('cn_mw').style.display = v === 'announcement' ? '' : 'none'; } });
  E.A.chCreate = () => E.once('chc', async () => {
    const t = E.val('cn_t'), sel = [...document.querySelectorAll('.cn_p:checked')].map(x => x.value), now = Date.now();
    if (t === 'direct') { if (sel.length !== 1) return E.toast('Pick one person', 'error'); const ex = [...rooms.values()].find(r => r.type === 'direct' && r.participants.includes(sel[0]) && r.participants.includes(me())); if (ex) { E.closeM(); return E.A.chOpen(ex.id); } }
    if (t === 'group' && (!E.val('cn_n') || !sel.length)) return E.toast('Enter a name and pick people', 'error');
    if (t === 'announcement' && (!E.val('cn_n') || !E.val('cn_m'))) return E.toast('Enter a title and message', 'error');
    const parts = t === 'announcement' ? ['*'] : [...new Set([me()].concat(sel))];
    const ref = await E.fs.collection('chatRooms').add({ type: t, name: t === 'direct' ? '' : E.val('cn_n'), participants: parts, createdBy: me(), createdAt: now });
    if (t === 'announcement') await E.fs.collection('chatMessages').add({ roomId: ref.id, participants: parts, senderEmail: me(), senderName: E.who(), text: E.val('cn_m'), createdAt: now });
    E.closeM(); cur = ref.id; rooms.set(ref.id, { id: ref.id, type: t, name: E.val('cn_n'), participants: parts, createdAt: now }); E.go();
  });
})(window.ERP);

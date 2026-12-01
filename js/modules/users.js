/* Users & access: who can sign in and with which role. Roles: admin (everything) / editor (workers, slips, loans, attendance) / viewer (only their own record). */
(E => {
  E.nav('System', 'users', '🛡', 'Users & Access', 'admin');
  E.route('users', 'Users & Access', () => {
    const def = E.cfg.defaultAdmin.toLowerCase(), us = E.D.users.slice().sort((a, b) => (a.email || '').localeCompare(b.email || ''));
    return `<div class="bar"><span class="muted">Roles: <b>Admin</b> everything · <b>Editor</b> workers, slips, loans, attendance · <b>Viewer</b> sees only the worker record that has their email</span><span class="gap"></span><button class="btn p" data-a="usAdd">➕ Add user</button></div>
    ${E.tbl(['Email', 'Name', 'Role', 'Linked worker', 'Last sign-in', 'Status', ''], us.map(u => { const em = (u.email || u.id).toLowerCase(), w = E.D.workers.find(x => (x.email || '').toLowerCase() === em); return [`<b>${E.esc(u.email || u.id)}</b>`, E.esc(u.name || ''), E.tag((u.role || 'viewer').toUpperCase(), u.role === 'admin' ? 'bad' : u.role === 'editor' ? 'ok' : 'gray'), w ? E.esc(w.name) : '<span class="muted">—</span>', u.lastLoginAt ? new Date(u.lastLoginAt).toLocaleString() : '—', u.active === false ? E.tag('Suspended', 'bad') : E.tag('Active', 'ok'), em === def ? E.tag('built-in', 'gray') : `<button class="btn sm" data-a="usEdit" data-id="${E.esc(u.id)}">Edit</button> <button class="btn sm d" data-a="usDel" data-id="${E.esc(u.id)}">✕</button>`]; }), 'No users')}`;
  }, { min: 'admin' });
  const form = u => { u = u || {}; return `<div class="f">Email *<input id="us_e" type="email" value="${E.esc(u.email || '')}" ${u.email ? 'readonly' : ''}></div><div class="f">Name<input id="us_n" value="${E.esc(u.name || '')}"></div><div class="g2"><div class="f">Role<select id="us_r">${E.opts([['admin', 'Admin (full access)'], ['editor', 'Editor'], ['viewer', 'Viewer (own record only)']], u.role || 'viewer')}</select></div><div class="f">Status<select id="us_a">${E.opts([['true', 'Active'], ['false', 'Suspended']], u.active === false ? 'false' : 'true')}</select></div></div><p class="muted">The person signs in with Google or e-mail+password using this exact address, and must verify the address.</p>`; };
  E.A.usAdd = () => E.modal('Add user', form(), '<button class="btn" data-a="close">Cancel</button><button class="btn p" data-a="usSave">Save</button>');
  E.A.usEdit = id => E.modal('Edit user', form(E.D.users.find(u => u.id === id)), '<button class="btn" data-a="close">Cancel</button><button class="btn p" data-a="usSave">Save</button>');
  E.A.usSave = () => E.once('us', async () => {
    E.need('admin'); const em = E.val('us_e').toLowerCase(); if (!/^\S+@\S+\.\S+$/.test(em)) return E.toast('Enter a valid email', 'error');
    const role = E.val('us_r'), active = E.val('us_a') !== 'false';
    if (em === E.me.email.toLowerCase() && (role !== 'admin' || !active)) return E.toast('You cannot remove your own admin access', 'error');
    await E.fs.collection(E.cfg.usersCol).doc(em).set({ email: em, name: E.val('us_n'), role, active, updatedAt: new Date().toISOString(), updatedBy: E.me.email }, { merge: true });
    E.log('Saved user', 'system', em + ' → ' + role + (active ? '' : ' (suspended)')); E.closeM(); E.toast('Saved', 'success');
  });
  E.A.usDel = id => { const u = E.D.users.find(x => x.id === id); if (!u || !confirm('Remove access for ' + (u.email || id) + '?')) return; if ((u.email || id).toLowerCase() === E.me.email.toLowerCase()) return E.toast('You cannot remove yourself', 'error'); return E.fs.collection(E.cfg.usersCol).doc(id).delete().then(() => { E.log('Removed user', 'system', u.email || id); E.toast('Removed', 'success'); }); };
})(window.ERP);

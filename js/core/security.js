/* Security code for dangerous actions (reverse a slip, erase data, restore backup, unlock a month ...).
   The old app had the code '7860' typed inside the page for everyone to read. Now it is stored only as a salted SHA-256 hash in
   adminPrivate/security, a document that only admins can read. Real protection is still the role system + firestore.rules;
   this code is the "are you sure, and are you really you?" step on top. After 5 wrong tries the screen locks for 5 minutes. */
(E => {
  const SALT = 'lk-salary-ref-v1';
  const doc = () => E.fs.collection('adminPrivate').doc('security');
  E.sha = async s => { const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(SALT + s)); return Array.from(new Uint8Array(b)).map(x => x.toString(16).padStart(2, '0')).join(''); };
  const tries = () => { try { return JSON.parse(localStorage.getItem('sal_tries') || '{"n":0,"t":0}'); } catch (e) { return { n: 0, t: 0 }; } };
  const setTries = t => localStorage.setItem('sal_tries', JSON.stringify(t));
  let cur = null;

  /* resolves true only when the correct code was typed (or a first code was just created) */
  E.askCode = desc => new Promise(async resolve => {
    if (!E.can('admin')) { E.toast('Admin access is required', 'error'); return resolve(false); }
    const t = tries();
    if (t.n >= 5 && Date.now() - t.t < 300000) { E.toast('Too many wrong codes. Try again in a few minutes.', 'error'); return resolve(false); }
    let h = null;
    try { const s = await doc().get(); h = s.exists ? s.data().refHash : null; } catch (e) { E.toast(E.explain(e), 'error'); return resolve(false); }
    cur = { h, resolve };
    E.modalCtx = { onClose: () => resolve(false) };
    E.modal(h ? '🔐 Security code' : '🔐 Create your security code',
      `<p style="margin-bottom:12px">${E.esc(desc || '')}</p>` + (h
        ? `<div class="f">Security code<input id="sc_in" type="password" autocomplete="off" style="text-align:center;letter-spacing:4px;font-size:18px"></div>`
        : `<p class="muted" style="margin-bottom:10px">No security code is set yet. Choose one now (at least 4 characters). You will need it for reversals, erasing and restoring data.</p>
           <div class="f">New code<input id="sc_in" type="password" autocomplete="new-password"></div>
           <div class="f">Repeat code<input id="sc_in2" type="password" autocomplete="new-password"></div>`),
      `<button class="btn" data-a="close">Cancel</button><button class="btn p" data-a="scOk">${h ? 'Verify' : 'Save and continue'}</button>`);
    setTimeout(() => { const i = E.$('sc_in'); if (i) i.focus(); }, 50);
  });
  E.A.scOk = async () => {
    if (!cur) return;
    const v = E.val('sc_in'), c = cur;
    try {
      if (!c.h) {
        if (v.length < 4) return E.toast('Use at least 4 characters', 'error');
        if (v !== E.val('sc_in2')) return E.toast('The two codes do not match', 'error');
        await doc().set({ refHash: await E.sha(v), updatedAt: new Date().toISOString(), updatedBy: E.me.email });
        setTries({ n: 0, t: 0 }); cur = null; E.modalCtx = null; E.closeM(); E.toast('Security code saved', 'success'); c.resolve(true); return;
      }
      if (await E.sha(v) === c.h) { setTries({ n: 0, t: 0 }); cur = null; E.modalCtx = null; E.closeM(); c.resolve(true); return; }
      const t = tries(); setTries({ n: t.n + 1, t: Date.now() });
      E.toast('Wrong code' + (t.n + 1 >= 5 ? ' – locked for 5 minutes' : ''), 'error'); E.$('sc_in').value = '';
    } catch (e) { E.toast(E.explain(e), 'error'); }
  };
  /* run fn only after the code check */
  E.secure = async (desc, fn) => { if (await E.askCode(desc)) return fn(); };
  /* change the code (old one must be typed first) */
  E.changeCode = async nv => { E.need('admin'); if (!nv || nv.length < 4) throw new Error('Use at least 4 characters'); await doc().set({ refHash: await E.sha(nv), updatedAt: new Date().toISOString(), updatedBy: E.me.email }); };
  E.hasCode = async () => { try { const s = await doc().get(); return s.exists && !!s.data().refHash; } catch (e) { return false; } };
  document.addEventListener('keydown', e => { if (e.key === 'Enter' && cur && E.$('sc_in') && document.activeElement && /^sc_in/.test(document.activeElement.id)) E.A.scOk(); });
})(window.ERP);

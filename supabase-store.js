(function () {
  const $ = id => document.getElementById(id);
  const config = window.SVI_SUPABASE || {};
  const account = $('cloudAccount');
  const quoteStatus = () => $('estimateStatus');
  let client = window.sviSupabaseClient || null;

  function setStatus(message) {
    const status = quoteStatus();
    if (status) status.textContent = message;
  }

  function clearDialog() {
    document.getElementById('cloudDialog')?.remove();
  }

  function renderAccount(session) {
    if (!account) return;
    account.innerHTML = '';
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'cloud-account-button';
    if (session?.user) {
      button.textContent = session.user.email || 'Cloud account';
      button.title = 'Open cloud account options';
      button.addEventListener('click', () => showAccountDialog(session.user));
    } else if (client) {
      button.textContent = 'Sign in to cloud';
      button.addEventListener('click', showSignInDialog);
    } else {
      button.textContent = 'Cloud setup pending';
      button.disabled = true;
    }
    account.append(button);
  }

  function formField(label, type, id, autocomplete) {
    return `<label>${label}<input id="${id}" type="${type}" autocomplete="${autocomplete}" required></label>`;
  }

  function showSignInDialog() {
    clearDialog();
    const dialog = document.createElement('div');
    dialog.id = 'cloudDialog';
    dialog.className = 'cloud-dialog-backdrop';
    dialog.innerHTML = `<div class="cloud-dialog" role="dialog" aria-modal="true" aria-labelledby="cloudDialogTitle"><button class="cloud-close" type="button" aria-label="Close">×</button><p class="eyebrow">CLOUD QUOTATION LIBRARY</p><h2 id="cloudDialogTitle">Sign in to your account</h2><p>Saved estimates will be available in every browser where you sign in.</p><form id="cloudAuthForm">${formField('Email','email','cloudEmail','email')}${formField('Password','password','cloudPassword','current-password')}<small id="cloudAuthMessage" class="cloud-message"></small><button class="primary" type="submit">Sign in</button><button id="cloudCreate" class="secondary" type="button">Create account</button></form></div>`;
    document.body.append(dialog);
    dialog.querySelector('.cloud-close').addEventListener('click', clearDialog);
    dialog.addEventListener('click', event => { if (event.target === dialog) clearDialog(); });
    const message = dialog.querySelector('#cloudAuthMessage');
    const credentials = () => ({ email: dialog.querySelector('#cloudEmail').value.trim(), password: dialog.querySelector('#cloudPassword').value });
    dialog.querySelector('#cloudAuthForm').addEventListener('submit', async event => {
      event.preventDefault();
      message.textContent = 'Signing in…';
      const { error } = await client.auth.signInWithPassword(credentials());
      message.textContent = error ? error.message : 'Signed in.';
      if (!error) clearDialog();
    });
    dialog.querySelector('#cloudCreate').addEventListener('click', async () => {
      const values = credentials();
      if (!values.email || !values.password) { message.textContent = 'Enter an email address and password first.'; return; }
      message.textContent = 'Creating account…';
      const { error } = await client.auth.signUp({ ...values, options: { emailRedirectTo: `${location.origin}${location.pathname}` } });
      message.textContent = error ? error.message : 'Check your email to confirm the account, then sign in.';
    });
  }

  function showAccountDialog(user) {
    clearDialog();
    const dialog = document.createElement('div');
    dialog.id = 'cloudDialog';
    dialog.className = 'cloud-dialog-backdrop';
    dialog.innerHTML = `<div class="cloud-dialog" role="dialog" aria-modal="true"><button class="cloud-close" type="button" aria-label="Close">×</button><p class="eyebrow">CLOUD QUOTATION LIBRARY</p><h2>Signed in</h2><p>${user.email || 'Your account'} can open saved quotations from any browser.</p><button id="cloudSignOut" class="secondary" type="button">Sign out</button></div>`;
    document.body.append(dialog);
    dialog.querySelector('.cloud-close').addEventListener('click', clearDialog);
    dialog.addEventListener('click', event => { if (event.target === dialog) clearDialog(); });
    dialog.querySelector('#cloudSignOut').addEventListener('click', async () => { await client.auth.signOut(); clearDialog(); });
  }

  async function loadCloudEstimates(user) {
    const { data, error } = await client.from('quotations').select('id,label,snapshot,saved_at').eq('owner_id', user.id).order('saved_at', { ascending: false });
    if (error) { setStatus(`Cloud quotations could not be loaded: ${error.message}`); return; }
    const records = (data || []).map(row => ({ id: row.id, label: row.label, updatedAt: row.saved_at, snapshot: row.snapshot }));
    window.dispatchEvent(new CustomEvent('svi:cloud-estimates', { detail: records }));
    setStatus(`${records.length} saved quotation${records.length === 1 ? '' : 's'} loaded from your cloud account.`);
  }

  async function syncCloudEstimates(records) {
    const { data: { user } } = await client.auth.getUser();
    if (!user) return;
    const rows = records.map(record => ({ id: record.id, owner_id: user.id, label: record.label, snapshot: record.snapshot, saved_at: record.updatedAt }));
    const { error } = await client.from('quotations').upsert(rows, { onConflict: 'id' });
    if (error) { setStatus(`Cloud save failed: ${error.message}`); return; }
    setStatus('Quotation saved to your cloud account.');
  }

  async function boot() {
    if (!config.url || !config.publishableKey || !window.supabase?.createClient) { renderAccount(null); return; }
    client = window.sviSupabaseClient || window.supabase.createClient(config.url, config.publishableKey, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } });
    window.sviSupabaseClient = client;
    window.addEventListener('svi:save-estimates', event => syncCloudEstimates(event.detail));
    client.auth.onAuthStateChange((_event, session) => {
      renderAccount(session);
      if (session?.user) loadCloudEstimates(session.user);
    });
    const { data: { session } } = await client.auth.getSession();
    renderAccount(session);
    if (session?.user) await loadCloudEstimates(session.user);
  }

  boot();
})();

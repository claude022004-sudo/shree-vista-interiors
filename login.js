(function () {
  const config = window.SVI_SUPABASE || {};
  const message = document.getElementById('message');
  const redirect = new URLSearchParams(location.search).get('redirect') || 'index.html';
  const safeRedirect = redirect.startsWith('/') ? redirect : 'index.html';
  const finish = () => location.replace(safeRedirect);
  const show = text => { message.textContent = text; };

  async function boot() {
    if (!config.url || !config.publishableKey || !window.supabase?.createClient) {
      show('Cloud sign-in is not configured. Please contact Shree Vista Interiors.');
      return;
    }
    const client = window.supabase.createClient(config.url, config.publishableKey, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
    });
    const { data: { session } } = await client.auth.getSession();
    if (session) return finish();
    if (new URLSearchParams(location.search).get('reason') === 'timeout') show('Your session expired after 10 seconds of inactivity. Please sign in again.');
    const credentials = () => ({ email: document.getElementById('email').value.trim(), password: document.getElementById('password').value });
    document.getElementById('authForm').addEventListener('submit', async event => {
      event.preventDefault();
      show('Signing in…');
      const { error } = await client.auth.signInWithPassword(credentials());
      if (error) return show(error.message);
      finish();
    });
    document.getElementById('create').addEventListener('click', async () => {
      const values = credentials();
      if (!values.email || !values.password) return show('Enter your email address and a password of at least 6 characters.');
      show('Creating account…');
      const { error, data } = await client.auth.signUp({ ...values, options: { emailRedirectTo: new URL(safeRedirect, location.href).href } });
      if (error) return show(error.message);
      if (data.session) finish(); else show('Check your email to confirm your account, then sign in.');
    });
  }

  boot().catch(() => show('Sign-in could not be started. Please refresh and try again.'));
})();

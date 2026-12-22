(function () {
  const config = window.SVI_SUPABASE || {};
  const loginUrl = new URL('login.html', location.href);
  const goToLogin = reason => {
    loginUrl.searchParams.set('redirect', `${location.pathname}${location.search}`);
    if (reason) loginUrl.searchParams.set('reason', reason);
    location.replace(loginUrl.href);
  };

  async function protect() {
    if (!config.url || !config.publishableKey || !window.supabase?.createClient) return goToLogin('setup');
    const client = window.sviSupabaseClient || window.supabase.createClient(config.url, config.publishableKey, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
    });
    window.sviSupabaseClient = client;
    const { data: { session } } = await client.auth.getSession();
    if (!session) return goToLogin();
    document.documentElement.classList.remove('auth-checking');

    let timeout;
    const extendSession = () => {
      clearTimeout(timeout);
      timeout = setTimeout(async () => {
        await client.auth.signOut();
        goToLogin('timeout');
      }, 86400000);
    };
    ['click', 'keydown', 'pointerdown', 'scroll', 'touchstart'].forEach(event => addEventListener(event, extendSession, { passive: true }));
    extendSession();
  }

  document.documentElement.classList.add('auth-checking');
  protect().catch(() => goToLogin('error'));
})();

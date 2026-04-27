// SRAS Supabase client bootstrap (no UI changes required)
// - Loads supabase-js v2 from CDN if not already present
// - Exposes `window.SRAS_SUPABASE` and a readiness promise `window.SRAS_SUPABASE_READY`
(function () {
  const CDN = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2';

  function getConfig() {
    const url = (
      window.SRAS_SUPABASE_URL ||
      localStorage.getItem('SRAS_SUPABASE_URL') ||
      'https://lxckstgsbprvpywncncl.supabase.co'
    ).trim();
    const anon = (
      window.SRAS_SUPABASE_ANON_KEY ||
      localStorage.getItem('SRAS_SUPABASE_ANON_KEY') ||
      'sb_publishable_LKlBsuGvswZdrK93weHgBw_F5WUFPq0'
    ).trim();
    return { url, anon };
  }

  function looksPlaceholder(v) {
    return !v || v.includes('YOUR_SUPABASE_');
  }

  function loadScript(src) {
    return new Promise((resolve, reject) => {
      const existing = document.querySelector(`script[src="${src}"]`);
      if (existing) {
        existing.addEventListener('load', () => resolve());
        existing.addEventListener('error', () => reject(new Error('Failed to load Supabase SDK')));
        // if already loaded, resolve soon
        if (window.supabase) resolve();
        return;
      }
      const s = document.createElement('script');
      s.src = src;
      s.async = true;
      s.onload = () => resolve();
      s.onerror = () => reject(new Error('Failed to load Supabase SDK'));
      document.head.appendChild(s);
    });
  }

  async function init() {
    const { url, anon } = getConfig();
    window.SRAS_SUPABASE_CONFIG = { url, anon };
    if (looksPlaceholder(url) || looksPlaceholder(anon)) {
      console.warn('[SRAS] Supabase not configured yet. Set SRAS_SUPABASE_URL and SRAS_SUPABASE_ANON_KEY.');
      return null;
    }
    if (!/^https:\/\//i.test(url)) {
      throw new Error('[SRAS] Supabase URL must be HTTPS.');
    }

    if (!window.supabase?.createClient) {
      await loadScript(CDN);
    }
    if (!window.supabase?.createClient) {
      throw new Error('[SRAS] Supabase SDK not loaded (window.supabase missing)');
    }
    console.log('Supabase ready:', window.supabase);

    // Quick connectivity probe so "Failed to fetch" becomes actionable
    try {
      const res = await fetch(`${url.replace(/\/+$/, '')}/auth/v1/settings`, {
        method: 'GET',
        headers: { apikey: anon }
      });
      if (!res.ok) {
        const txt = await res.text().catch(() => '');
        throw new Error(`[SRAS] Supabase probe failed (${res.status}). ${txt || 'Check API key and project URL.'}`);
      }
    } catch (probeErr) {
      if (probeErr instanceof TypeError && /fetch/i.test(probeErr.message || '')) {
        throw new Error('[SRAS] Cannot reach Supabase host. Please verify your Project URL in supabaseClient.js.');
      }
      throw probeErr;
    }

    const client = window.supabase.createClient(url, anon);

    window.SRAS_SUPABASE = { client };
    return client;
  }

  window.SRAS_SUPABASE_READY = init().catch((error) => {
    console.error('[SRAS] Supabase init error:', error);
    window.SRAS_SUPABASE_INIT_ERROR = error;
    return null;
  });
})();


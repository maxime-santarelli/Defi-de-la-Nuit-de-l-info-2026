'use strict';

(() => {
  const allowedOrigins = ['https://maxime-santarelli.github.io', 'https://mastr00.github.io'];
  const embedded = new URLSearchParams(location.search).has('embedded');
  if (!embedded || !allowedOrigins.includes(location.origin)) return;

  const api = 'https://ugbakwikjbvgtnwmjzgj.supabase.co/functions/v1/memoria-detective';
  const storageKey = 'memoria:detective:serveur:v1';
  let token;
  try {
    token = localStorage.getItem(storageKey);
  } catch {
    token = null;
  }

  function remember(session) {
    token = session;
    try {
      if (token) localStorage.setItem(storageKey, token);
      else localStorage.removeItem(storageKey);
    } catch {
      // The current visit can still continue without browser storage.
    }
  }

  window.MemoriaRemoteAPI = async (action, body) => {
    const request = () => {
      const headers = { 'Content-Type': 'application/json' };
      if (token) headers['X-Memoria-Session'] = token;
      return fetch(api, {
        method: 'POST',
        headers,
        body: JSON.stringify({ action, body }),
        credentials: 'omit',
      });
    };
    let response;
    try {
      response = await request();
      if (response.status === 401 && action === 'load') {
        remember(null);
        response = await request();
      }
    } catch {
      throw new Error(
        'Impossible de joindre le serveur Data Detective. Vérifiez la connexion puis réessayez.',
      );
    }
    const payload = await response.json().catch(() => null);
    if (!response.ok || !payload?.session)
      throw new Error(payload?.error || 'Le serveur Data Detective est momentanément indisponible.');
    remember(payload.session);
    return payload.result;
  };
})();

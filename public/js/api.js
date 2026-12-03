/* Cliente HTTP centralizado para la API de InventaPyME. */

import { state, logout } from './state.js';
import { navigate } from './router.js';
import { toast } from './ui/toast.js';

export async function api(path, method = 'GET', body, { signal } = {}) {
  const headers = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (state.token) headers.Authorization = `Bearer ${state.token}`;

  let response;
  try {
    response = await fetch(`/api/${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal,
    });
  } catch (error) {
    if (error.name === 'AbortError') throw error;
    throw new Error('No se pudo conectar con el servidor');
  }

  let data = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }

  if (response.status === 401 && !['login', 'registro'].includes(path)) {
    const hadSession = !!state.token;
    const alreadyOnLogin = state.view === 'login';

    logout();
    if (!alreadyOnLogin) navigate('login');
    if (hadSession) toast('Tu sesión expiró. Inicia sesión de nuevo.', 'error');

    const error = new Error('Tu sesión expiró. Inicia sesión de nuevo.');
    error.handled = true;
    throw error;
  }

  if (!response.ok) {
    throw new Error(data?.error || `Error ${response.status}`);
  }

  return data;
}

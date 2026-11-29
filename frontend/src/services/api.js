import axios from 'axios';

/**
 * Centralized Axios client.
 * - Uses httpOnly JWT cookie (`withCredentials: true`) — never touches MongoDB
 *   credentials or stores raw JWTs in localStorage.
 * - Reads the `lf_csrf_token` cookie and sends `X-CSRF-Token` on mutations.
 */
const api = axios.create({
  baseURL: '/api',
  withCredentials: true,
  headers: { 'Content-Type': 'application/json' },
});

function getCookie(name) {
  const match = document.cookie.match(new RegExp(`(?:^|; )${name}=([^;]*)`));
  return match ? decodeURIComponent(match[1]) : null;
}

api.interceptors.request.use((config) => {
  const method = (config.method || 'get').toUpperCase();
  if (!['GET', 'HEAD', 'OPTIONS'].includes(method)) {
    const csrf = getCookie('lf_csrf_token');
    if (csrf) {
      config.headers['X-CSRF-Token'] = csrf;
    }
  }
  return config;
});

export function extractError(err) {
  const data = err?.response?.data;
  return {
    status: err?.response?.status || 0,
    error: data?.error || 'REQUEST_FAILED',
    message: data?.message || err?.message || 'An unexpected error occurred.',
    requiredPermission: data?.requiredPermission || null,
    currentRole: data?.currentRole || null,
    details: data?.details || null,
  };
}

export default api;

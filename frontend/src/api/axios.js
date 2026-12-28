import axios from 'axios';

const BASE_URL = (
  import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8000/api/v1'
).replace(/\/+$/, '');
let refreshPromise = null;

const clearAuthSession = () => {
  ['access_token', 'refresh_token', 'user', 'tenant_slug'].forEach((key) =>
    localStorage.removeItem(key)
  );
};

const redirectToLogin = () => {
  clearAuthSession();
  if (window.location.pathname !== '/login') {
    window.location.assign('/login');
  }
};

const api = axios.create({
  baseURL: BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// ---------------------------------------------------------------------------
//  Intercepteur requête : JWT + X-Tenant-Slug dynamique
// ---------------------------------------------------------------------------
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('access_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  const tenantSlug = localStorage.getItem('tenant_slug');
  if (tenantSlug) {
    config.headers['X-Tenant-Slug'] = tenantSlug;
  }

  return config;
});

// ---------------------------------------------------------------------------
//  Intercepteur réponse : refresh automatique du JWT
// ---------------------------------------------------------------------------
const AUTH_ENDPOINTS = [
  '/auth/login/',
  '/auth/refresh/',
  '/auth/register/',
  '/auth/password-reset/',
  '/auth/password-reset/confirm/',
  '/auth/verify-email/',
  '/auth/verify-email/resend/',
];

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    // ✅ Guard : certaines erreurs n'ont pas de config (network, abort)
    const original = error.config;
    if (!original) return Promise.reject(error);

    const url = original.url || '';
    const isAuthEndpoint = AUTH_ENDPOINTS.some((p) => url.includes(p));

    if (
      error.response?.status === 401 &&
      !original._retry &&
      !isAuthEndpoint
    ) {
      original._retry = true;
      const refresh = localStorage.getItem('refresh_token');

      if (refresh) {
        try {
          if (!refreshPromise) {
            refreshPromise = axios
              .post(`${BASE_URL}/auth/refresh/`, { refresh })
              .then((response) => {
                const { access, refresh: rotatedRefresh } = response.data;
                if (!access) throw new Error('La réponse de renouvellement est invalide.');
                localStorage.setItem('access_token', access);
                if (rotatedRefresh) {
                  localStorage.setItem('refresh_token', rotatedRefresh);
                }
                return access;
              })
              .finally(() => {
                refreshPromise = null;
              });
          }
          const newAccess = await refreshPromise;
          original.headers.Authorization = `Bearer ${newAccess}`;
          return api(original);
        } catch (refreshError) {
          redirectToLogin();
          return Promise.reject(refreshError);
        }
      }

      redirectToLogin();
    }

    return Promise.reject(error);
  }
);

export default api;
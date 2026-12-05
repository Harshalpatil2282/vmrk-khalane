const TOKEN_KEY = 'vmrk_khalane_token';
const USER_KEY = 'vmrk_khalane_user';

export function getStoredToken() {
  return localStorage.getItem(TOKEN_KEY) || '';
}

export function getStoredUser() {
  try {
    const raw = localStorage.getItem(USER_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function saveSession(token, user) {
  localStorage.setItem(TOKEN_KEY, token);
  localStorage.setItem(USER_KEY, JSON.stringify(user));
}

export function clearSession() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
}

async function request(path, options = {}) {
  const token = getStoredToken();
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {}),
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(path, {
    ...options,
    headers,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

export const api = {
  auth: {
    login: (username, password) =>
      request('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ username, password }),
      }),
    me: () => request('/api/auth/me'),
    logout: () => request('/api/auth/logout', { method: 'POST' }),
  },
  camps: {
    list: () => request('/api/camps'),
    get: (id) => request(`/api/camps/${id}`),
    create: (payload) =>
      request('/api/camps', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    update: (id, payload) =>
      request(`/api/camps/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
      }),
    remove: (id) => request(`/api/camps/${id}`, { method: 'DELETE' }),
    downloadCsvUrl: (id) => `/api/camps/${id}/export?token=${encodeURIComponent(getStoredToken())}`,
  },
  patients: {
    list: ({ campId, doctorNo, status, search } = {}) => {
      const params = new URLSearchParams();
      if (campId) params.set('campId', campId);
      if (doctorNo !== undefined && doctorNo !== '') params.set('doctorNo', doctorNo);
      if (status) params.set('status', status);
      if (search) params.set('search', search);
      return request(`/api/patients?${params.toString()}`);
    },
    doctorQueue: (campId, doctorNo) => {
      const params = new URLSearchParams({ campId, doctorNo: String(doctorNo) });
      return request(`/api/patients/doctor-queue?${params.toString()}`);
    },
    register: (payload) =>
      request('/api/patients', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    complete: (id, payload) =>
      request(`/api/patients/${id}/complete`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
      }),
    update: (id, payload) =>
      request(`/api/patients/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
      }),
    remove: (id) => request(`/api/patients/${id}`, { method: 'DELETE' }),
  },
  users: {
    list: () => request('/api/users'),
    create: (payload) =>
      request('/api/users', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    update: (id, payload) =>
      request(`/api/users/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
      }),
    remove: (id) => request(`/api/users/${id}`, { method: 'DELETE' }),
  },
};

export function formatTime(isoDate) {
  if (!isoDate) return '-';
  const d = new Date(isoDate);
  if (Number.isNaN(d.getTime())) return '-';
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: true });
}

export function formatDateTime(isoDate) {
  if (!isoDate) return '-';
  const d = new Date(isoDate);
  if (Number.isNaN(d.getTime())) return '-';
  return d.toLocaleString([], {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

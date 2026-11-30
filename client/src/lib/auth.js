import { useSyncExternalStore } from 'react';
import { getGoogleIdToken, signOutGoogle } from './firebase.js';

const API_ROOT = '/auth';
const listeners = new Set();
let snapshot = { data: null, isPending: true };
let sessionRequest;

function publish(data, isPending = false) {
  snapshot = { data, isPending };
  listeners.forEach((listener) => listener());
}

function normalizeUser(user) {
  if (!user) return null;
  return {
    ...user,
    id: String(user.userId ?? user._id ?? user.id),
    email: user.email ?? '',
    name: user.name ?? user.email?.split('@')[0] ?? 'Digione member',
    image: user.avatarUrl ?? user.image ?? null,
    role: user.role ?? 'buyer',
  };
}

async function request(path, { method = 'GET', body } = {}) {
  const response = await fetch(`/api${path}`, {
    method,
    credentials: 'include',
    headers: body === undefined ? {} : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = response.status === 204 ? null : await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error(data?.message ?? data?.error ?? `Request failed (${response.status}).`);
  }
  return data;
}

async function refreshSession() {
  if (sessionRequest) return sessionRequest;
  publish(snapshot.data, true);
  sessionRequest = request('/me')
    .then((result) => {
      const user = normalizeUser(result?.user);
      const data = user ? { user, session: { authenticated: true } } : null;
      publish(data);
      return data;
    })
    .catch(() => {
      publish(null);
      return null;
    })
    .finally(() => {
      sessionRequest = null;
    });
  return sessionRequest;
}

// Resolve the existing backend's httpOnly session cookie on page load. The
// browser keeps the cookie; JavaScript never reads or stores session secrets.
void refreshSession();

export const authClient = {
  useSession() {
    const state = useSyncExternalStore(
      (listener) => (listeners.add(listener), () => listeners.delete(listener)),
      () => snapshot,
      () => snapshot,
    );
    return state;
  },

  async getSession() {
    if (snapshot.isPending) await refreshSession();
    return { data: snapshot.data };
  },

  refresh: refreshSession,

  async verifyEmail({ email, otp }) {
    try {
      const data = await request(`${API_ROOT}/verify-email`, { method: 'POST', body: { email, otp } });
      return { data, error: null };
    } catch (error) {
      return { data: null, error: { message: error.message } };
    }
  },

  async requestPasswordReset({ email }) {
    try {
      const data = await request(`${API_ROOT}/forgot-password`, { method: 'POST', body: { email } });
      return { data, error: null };
    } catch (error) {
      return { data: null, error: { message: error.message } };
    }
  },

  async resetPassword({ token, password }) {
    try {
      const data = await request(`${API_ROOT}/reset-password`, { method: 'POST', body: { token, password } });
      return { data, error: null };
    } catch (error) {
      return { data: null, error: { message: error.message } };
    }
  },

  signIn: {
    async email({ email, password }) {
      try {
        const result = await request(`${API_ROOT}/login/email`, { method: 'POST', body: { email, password } });
        const user = normalizeUser(result?.user);
        publish(user ? { user, session: { authenticated: true } } : null);
        return { data: snapshot.data, error: null };
      } catch (error) {
        return { data: null, error: { message: error.message } };
      }
    },

    async social({ provider, callbackURL } = {}) {
      if (provider !== 'google') return { error: { message: 'This sign-in provider is not supported.' } };
      try {
        const token = await getGoogleIdToken();
        const result = await request(`${API_ROOT}/login`, { method: 'POST', body: { token } });
        const user = normalizeUser(result?.user);
        publish(user ? { user, session: { authenticated: true } } : null);
        if (callbackURL) window.location.assign(callbackURL);
        return { data: snapshot.data, error: null };
      } catch (error) {
        return { error: { message: error.message } };
      }
    },
  },

  signUp: {
    async email({ name, email, password }) {
      try {
        const data = await request(`${API_ROOT}/register`, { method: 'POST', body: { name, email, password } });
        return { data, error: null };
      } catch (error) {
        return { data: null, error: { message: error.message } };
      }
    },
  },

  async signOut() {
    try {
      await request(`${API_ROOT}/logout`);
    } finally {
      await signOutGoogle().catch(() => {});
      publish(null);
    }
    return { data: null };
  },
};

// The backend uses an httpOnly cookie instead of a browser-readable bearer token.
export async function getAccessToken() {
  return null;
}

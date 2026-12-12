'use client';

import { createContext, useContext, useEffect, useSyncExternalStore, ReactNode } from 'react';
import { useRouter } from 'next/navigation';

export interface AuthUser {
  userId: number;
  fullName: string;
  email: string;
  role: string;
}

interface AuthSnapshot {
  user: AuthUser | null;
  token: string | null;
  isHydrated: boolean;
}

interface AuthContextType {
  user: AuthUser | null;
  token: string | null;
  isLoading: boolean;
  saveAuth: (data: AuthUser & { token: string }) => void;
  logout: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const SERVER_SNAPSHOT: AuthSnapshot = {
  user: null,
  token: null,
  isHydrated: false,
};

let cachedRawToken: string | null = null;
let cachedRawUser: string | null = null;
let cachedSnapshot: AuthSnapshot = {
  user: null,
  token: null,
  isHydrated: true,
};

function getClientSnapshot(): AuthSnapshot {
  if (typeof window === 'undefined') return SERVER_SNAPSHOT;
  const rawToken = localStorage.getItem('t_companion_token');
  const rawUser = localStorage.getItem('t_companion_user');

  if (rawToken === cachedRawToken && rawUser === cachedRawUser) {
    return cachedSnapshot;
  }

  cachedRawToken = rawToken;
  cachedRawUser = rawUser;

  if (!rawToken || !rawUser) {
    cachedSnapshot = { user: null, token: null, isHydrated: true };
    return cachedSnapshot;
  }

  try {
    cachedSnapshot = {
      user: JSON.parse(rawUser) as AuthUser,
      token: rawToken,
      isHydrated: true,
    };
  } catch {
    cachedSnapshot = { user: null, token: null, isHydrated: true };
  }

  return cachedSnapshot;
}

function getServerSnapshot(): AuthSnapshot {
  return SERVER_SNAPSHOT;
}

function subscribeAuth(onStoreChange: () => void) {
  if (typeof window === 'undefined') return () => {};
  const handleStorage = (event: StorageEvent) => {
    if (
      event.key === 't_companion_token' ||
      event.key === 't_companion_user' ||
      event.key === null
    ) {
      onStoreChange();
    }
  };
  const handleCustom = () => onStoreChange();

  window.addEventListener('storage', handleStorage);
  window.addEventListener('t_companion_auth_change', handleCustom);
  return () => {
    window.removeEventListener('storage', handleStorage);
    window.removeEventListener('t_companion_auth_change', handleCustom);
  };
}

function isJwtExpired(token: string): boolean {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return true;
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const payload = JSON.parse(atob(base64)) as { exp?: number };
    if (typeof payload.exp !== 'number') return false;
    return payload.exp * 1000 <= Date.now();
  } catch {
    return true;
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const snapshot = useSyncExternalStore(subscribeAuth, getClientSnapshot, getServerSnapshot);
  const router = useRouter();

  useEffect(() => {
    if (snapshot.token && isJwtExpired(snapshot.token)) {
      localStorage.removeItem('t_companion_token');
      localStorage.removeItem('t_companion_user');
      window.dispatchEvent(new Event('t_companion_auth_change'));
    }
  }, [snapshot.token]);

  const saveAuth = (data: AuthUser & { token: string }) => {
    const userInfo: AuthUser = {
      userId: data.userId,
      fullName: data.fullName,
      email: data.email,
      role: data.role,
    };
    localStorage.setItem('t_companion_token', data.token);
    localStorage.setItem('t_companion_user', JSON.stringify(userInfo));
    window.dispatchEvent(new Event('t_companion_auth_change'));
  };

  const logout = () => {
    localStorage.removeItem('t_companion_token');
    localStorage.removeItem('t_companion_user');
    window.dispatchEvent(new Event('t_companion_auth_change'));
    router.push('/login');
  };

  return (
    <AuthContext.Provider
      value={{
        user: snapshot.user,
        token: snapshot.token,
        isLoading: !snapshot.isHydrated,
        saveAuth,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth phải được dùng bên trong AuthProvider');
  return ctx;
}

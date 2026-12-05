import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  api,
  clearStoredTokens,
  getStoredTokens,
  setStoredTokens,
} from '../services/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [language, setLanguage] = useState(
    () => localStorage.getItem('rozgar_lang') || 'en'
  );

  const toggleLanguage = useCallback(() => {
    setLanguage((prev) => {
      const next = prev === 'en' ? 'hi' : 'en';
      localStorage.setItem('rozgar_lang', next);
      return next;
    });
  }, []);

  const fetchMe = useCallback(async () => {
    const { accessToken } = getStoredTokens();
    if (!accessToken) {
      setUser(null);
      setLoading(false);
      return;
    }

    try {
      const res = await api.get('/auth/me');
      setUser(res.data.user);
      if (res.data.user?.profile?.language) {
        setLanguage(res.data.user.profile.language);
      }
    } catch {
      clearStoredTokens();
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchMe();
    const handleExpired = () => {
      clearStoredTokens();
      setUser(null);
    };
    window.addEventListener('rozgar:session-expired', handleExpired);
    return () => window.removeEventListener('rozgar:session-expired', handleExpired);
  }, [fetchMe]);

  const loginWithSession = useCallback(({ accessToken, refreshToken, user: userData }) => {
    setStoredTokens({ accessToken, refreshToken });
    setUser(userData);
    if (userData?.profile?.language) {
      setLanguage(userData.profile.language);
    }
  }, []);

  const logout = useCallback(async () => {
    try {
      const { refreshToken } = getStoredTokens();
      await api.post('/auth/logout', { refreshToken });
    } catch {
      // Ignore logout network error
    } finally {
      clearStoredTokens();
      setUser(null);
    }
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        setUser,
        loading,
        language,
        setLanguage,
        toggleLanguage,
        loginWithSession,
        refreshUser: fetchMe,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}

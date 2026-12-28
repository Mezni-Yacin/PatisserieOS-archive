import { createContext, useContext, useEffect, useState } from 'react';
import * as authApi from '../api/auth';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(
    () => Boolean(localStorage.getItem('access_token'))
  );

  useEffect(() => {
    const token = localStorage.getItem('access_token');
    if (!token) return undefined;

    let active = true;
    authApi.getMe()
      .then((me) => {
        if (active) setUser(me);
      })
      .catch((error) => {
        console.warn('Auth restore failed:', error);
        if (!active) return;
        const cachedUser = localStorage.getItem('user');
        if (!localStorage.getItem('access_token')) {
          setUser(null);
          return;
        }
        if (!cachedUser) {
          setUser(null);
          return;
        }
        try {
          setUser(JSON.parse(cachedUser));
        } catch (parseError) {
          console.error('Cached user data is invalid:', parseError);
          authApi.logout();
          setUser(null);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const signIn = async (email, password) => {
    const data = await authApi.login(email, password);
    setUser(data.user);
    return data;
  };

  const signOut = () => {
    authApi.logout();
    setUser(null);
  };

  const syncUserProfile = (profile) => {
    setUser((current) => (current ? { ...current, ...profile } : profile));
  };

  return (
    <AuthContext.Provider
      value={{ user, loading, signIn, signOut, syncUserProfile }}
    >
      {children}
    </AuthContext.Provider>
  );
}

// Le hook partage le contexte du provider; ce module n’est pas une frontière HMR.
// eslint-disable-next-line react-refresh/only-export-components
export const useAuth = () => useContext(AuthContext);
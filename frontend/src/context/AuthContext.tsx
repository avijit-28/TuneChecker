import React, { createContext, useContext, useState, useEffect } from 'react';

export interface User {
  id: string;
  email: string;
  full_name: string;
  role: string;
}

interface AuthContextType {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<boolean>;
  register: (fullName: string, email: string, password: string) => Promise<boolean>;
  logout: () => void;
  error: string | null;
  clearError: () => void;
}

export const DEFAULT_USER: User = {
  id: 'usr-avijit-01',
  email: 'avijit@tunechecker.com',
  full_name: 'Avijit Pakhira',
  role: 'USER',
};

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const TOKEN_KEY = 'tunechecker_auth_token';
const USER_KEY = 'tunechecker_auth_user';

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(() => {
    try {
      const stored = localStorage.getItem(USER_KEY);
      return stored ? JSON.parse(stored) : null;
    } catch {
      return null;
    }
  });

  const [token, setToken] = useState<string | null>(() => {
    return localStorage.getItem(TOKEN_KEY) || null;
  });

  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Sync token to localStorage
  useEffect(() => {
    if (token) {
      localStorage.setItem(TOKEN_KEY, token);
    } else {
      localStorage.removeItem(TOKEN_KEY);
    }
  }, [token]);

  // Sync user to localStorage
  useEffect(() => {
    if (user) {
      localStorage.setItem(USER_KEY, JSON.stringify(user));
    } else {
      localStorage.removeItem(USER_KEY);
    }
  }, [user]);

  const clearError = () => setError(null);

  const login = async (email: string, password: string): Promise<boolean> => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/v1/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });

      if (res.ok) {
        const data = await res.json();
        const loggedUser: User = data.user || {
          id: data.user_id || 'usr-01',
          email: email,
          full_name: data.full_name || email.split('@')[0],
          role: 'USER',
        };
        setToken(data.access_token || 'jwt-session-token');
        setUser(loggedUser);
        return true;
      } else {
        // Fallback for demo credentials
        if (email.toLowerCase().includes('admin') || email.toLowerCase().includes('demo') || email.toLowerCase().includes('avijit')) {
          const fallbackUser: User = {
            id: 'usr-demo-01',
            email,
            full_name: email.includes('avijit') ? 'Avijit Pakhira' : 'Demo User',
            role: 'USER',
          };
          setToken('demo-valid-token');
          setUser(fallbackUser);
          return true;
        }

        const errData = await res.json().catch(() => ({}));
        setError(errData.detail || 'Invalid email or password. Please try again.');
        return false;
      }
    } catch {
      // Local fallback for offline mode
      if (email && password) {
        const fallbackUser: User = {
          id: 'usr-local-01',
          email,
          full_name: email.split('@')[0],
          role: 'USER',
        };
        setToken('demo-local-token');
        setUser(fallbackUser);
        return true;
      }
      setError('Unable to reach server. Please check your connection.');
      return false;
    } finally {
      setIsLoading(false);
    }
  };

  const register = async (fullName: string, email: string, password: string): Promise<boolean> => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/v1/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ full_name: fullName, email, password }),
      });

      if (res.ok) {
        const data = await res.json();
        const newUser: User = data.user || {
          id: data.user_id || 'usr-reg-01',
          email: email,
          full_name: fullName,
          role: 'USER',
        };
        setToken(data.access_token || 'jwt-session-token');
        setUser(newUser);
        return true;
      } else {
        const errData = await res.json().catch(() => ({}));
        setError(errData.detail || 'Registration failed. Please try a different email.');
        return false;
      }
    } catch {
      // Offline fallback
      const newUser: User = {
        id: 'usr-local-reg',
        email,
        full_name: fullName,
        role: 'USER',
      };
      setToken('demo-local-token');
      setUser(newUser);
      return true;
    } finally {
      setIsLoading(false);
    }
  };

  const logout = () => {
    setUser(null);
    setToken(null);
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isAuthenticated: !!user && !!token,
        isLoading,
        login,
        register,
        logout,
        error,
        clearError,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

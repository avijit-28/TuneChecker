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
const REGISTERED_USERS_KEY = 'tunechecker_registered_users';

interface StoredAccount {
  id: string;
  email: string;
  full_name: string;
  password: string;
  role: string;
}

const getStoredAccounts = (): Record<string, StoredAccount> => {
  try {
    const raw = localStorage.getItem(REGISTERED_USERS_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
};

const saveStoredAccount = (account: StoredAccount) => {
  try {
    const accounts = getStoredAccounts();
    accounts[account.email.toLowerCase()] = account;
    localStorage.setItem(REGISTERED_USERS_KEY, JSON.stringify(accounts));
  } catch {
    // Ignore storage errors
  }
};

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
    const normalizedEmail = email.trim().toLowerCase();
    setIsLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/v1/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: normalizedEmail, password }),
      });

      if (res.ok) {
        const data = await res.json();
        const loggedUser: User = data.user || {
          id: data.user_id || 'usr-01',
          email: normalizedEmail,
          full_name: data.full_name || normalizedEmail.split('@')[0],
          role: 'USER',
        };
        setToken(data.access_token || 'jwt-session-token');
        setUser(loggedUser);
        return true;
      }

      const errData = await res.json().catch(() => ({}));
      setError(errData.detail || 'Invalid email or password. Please sign up if you do not have an account.');
      return false;
    } catch {
      // Offline mode: strictly allow ONLY accounts registered via Sign Up
      const accounts = getStoredAccounts();
      const match = accounts[normalizedEmail];
      if (match && match.password === password) {
        setToken('local-registered-token');
        setUser({
          id: match.id,
          email: match.email,
          full_name: match.full_name,
          role: match.role,
        });
        return true;
      }
      setError('Invalid credentials or unregistered account. Please create an account first.');
      return false;
    } finally {
      setIsLoading(false);
    }
  };

  const register = async (fullName: string, email: string, password: string): Promise<boolean> => {
    const normalizedEmail = email.trim().toLowerCase();
    setIsLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/v1/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ full_name: fullName.trim(), email: normalizedEmail, password }),
      });

      if (res.ok) {
        const data = await res.json();
        const newUser: User = data.user || {
          id: data.user_id || 'usr-reg-01',
          email: normalizedEmail,
          full_name: fullName.trim(),
          role: 'USER',
        };
        saveStoredAccount({
          id: newUser.id,
          email: normalizedEmail,
          full_name: newUser.full_name,
          password,
          role: 'USER',
        });
        setToken(data.access_token || 'jwt-session-token');
        setUser(newUser);
        return true;
      }

      const errData = await res.json().catch(() => ({}));
      setError(errData.detail || 'Registration failed. Please try a different email.');
      return false;
    } catch {
      // Offline mode: register new account in local store (reject duplicates)
      const accounts = getStoredAccounts();
      if (accounts[normalizedEmail]) {
        setError('An account with this email already exists. Please sign in.');
        return false;
      }
      const newUser: User = {
        id: `usr-${Date.now()}`,
        email: normalizedEmail,
        full_name: fullName.trim(),
        role: 'USER',
      };
      saveStoredAccount({
        id: newUser.id,
        email: normalizedEmail,
        full_name: newUser.full_name,
        password,
        role: 'USER',
      });
      setToken('local-registered-token');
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

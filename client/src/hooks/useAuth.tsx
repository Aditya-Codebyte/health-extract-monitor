import React, { useState, useEffect, createContext, useContext, ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, setAuth, clearAuth, getStoredUser, isAuthenticated, ApiUser } from '@/lib/api';

interface User {
  id: string;
  email: string;
  name: string;
  onboardingComplete: boolean;
}

interface AuthContextType {
  user: User | null;
  login: (data: { email: string; password: string }) => Promise<void>;
  signup: (data: { email: string; password: string; firstName?: string; lastName?: string }) => Promise<void>;
  logout: () => void;
  isLoading: boolean;
  deleteAccount: () => Promise<void>;
}

interface AuthResponse {
  token: string;
  user: ApiUser;
}

const AuthContext = createContext<AuthContextType | null>(null);

function apiUserToUser(apiUser: ApiUser): User {
  return {
    id: apiUser.id,
    email: apiUser.email,
    name: [apiUser.firstName, apiUser.lastName].filter(Boolean).join(' ') || apiUser.email,
    onboardingComplete: apiUser.onboardingComplete,
  };
}

export const AuthProvider = ({ children }: { children: ReactNode }): JSX.Element => {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    const storedUser = getStoredUser();
    if (storedUser && isAuthenticated()) {
      setUser(apiUserToUser(storedUser));
    }
    setIsLoading(false);
  }, []);

  const login = async (data: { email: string; password: string }) => {
    const response = await api.post<AuthResponse>('/auth/login', {
      email: data.email,
      password: data.password,
    });

    setAuth(response.token, response.user);
    const newUser = apiUserToUser(response.user);
    setUser(newUser);
    navigate('/');
  };

  const signup = async (data: { email: string; password: string; firstName?: string; lastName?: string }) => {
    const response = await api.post<AuthResponse>('/auth/signup', {
      email: data.email,
      password: data.password,
      firstName: data.firstName,
      lastName: data.lastName,
    });

    setAuth(response.token, response.user);
    const newUser = apiUserToUser(response.user);
    setUser(newUser);
    navigate('/');
  };

  const logout = () => {
    setUser(null);
    clearAuth();
    navigate('/login');
  };

  const deleteAccount = async () => {
    await api.delete('/auth/account');
    setUser(null);
    clearAuth();
    navigate('/login');
  };

  return (
    <AuthContext.Provider value={{ user, login, signup, logout, isLoading, deleteAccount }}>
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

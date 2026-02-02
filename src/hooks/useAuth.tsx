
import React, { useState, useEffect, createContext, useContext, ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';

interface User {
    id: string;
    email: string;
    name: string;
}

interface AuthContextType {
    user: User | null;
    login: (data: any) => Promise<void>;
    signup: (data: any) => Promise<void>;
    logout: () => void;
    isLoading: boolean;
}

const AuthContext = createContext<AuthContextType | null>(null);

export const AuthProvider = ({ children }: { children: ReactNode }): JSX.Element => {
    const [user, setUser] = useState<User | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const navigate = useNavigate();

    useEffect(() => {
        const storedUser = sessionStorage.getItem('user');
        if (storedUser) {
            setUser(JSON.parse(storedUser));
        }
        setIsLoading(false);
    }, []);

    const login = async (data: any) => {
        try {
            const formData = new FormData();
            formData.append('action', 'login');
            formData.append('email', data.email);
            formData.append('password', data.password);

            const url = import.meta.env.VITE_AUTH_WEBHOOK_URL;
            if (!url) {
                throw new Error("VITE_AUTH_WEBHOOK_URL is not set");
            }

            const response = await fetch(url, {
                method: 'POST',
                body: formData,
            });

            const result = await response.json();

            // Handle potential array response (n8n plain output)
            const authData = Array.isArray(result) ? result[0] : result;

            if (authData && authData.id) {
                const user = {
                    id: authData.id,
                    email: authData.email,
                    name: `${authData.firstName || ''} ${authData.lastName || ''}`.trim(),
                };
                setUser(user);
                sessionStorage.setItem('user', JSON.stringify(user));
                navigate('/');
            } else {
                // Try to find an error message in various common fields
                const errorMessage = authData?.error || authData?.message || 'Login failed';
                console.error("Login failed with:", errorMessage);
                throw new Error(errorMessage);
            }
        } catch (error) {
            console.error("Login error exception:", error);
            throw error;
        }
    };

    const signup = async (data: any) => {
        try {
            const formData = new FormData();
            formData.append('action', 'signup');
            formData.append('name', data.name);
            formData.append('dob', data.dob);
            formData.append('mobile', data.mobile);
            formData.append('email', data.email);
            formData.append('password', data.password);

            const url = import.meta.env.VITE_AUTH_WEBHOOK_URL;
            if (!url) {
                throw new Error("VITE_AUTH_WEBHOOK_URL is not set");
            }

            const response = await fetch(url, {
                method: 'POST',
                body: formData,
            });

            const result = await response.json();

            if (result.success && result.userId) {
                const newUser = {
                    id: result.userId,
                    email: data.email,
                    name: data.name,
                };
                setUser(newUser);
                sessionStorage.setItem('user', JSON.stringify(newUser));
                navigate('/');
            } else if (!result.success && result.userExists) {
                // Handle user already exists
                throw new Error("User already exists. Please login.");
            } else {
                throw new Error(result.error || 'Signup failed');
            }
        } catch (error: any) {
            if (error.message === "User already exists. Please login.") {
                navigate('/login');
            }
            throw error;
        }
    };

    const logout = () => {
        setUser(null);
        sessionStorage.removeItem('user');
        navigate('/login');
    };

    return (
        <AuthContext.Provider value={{ user, login, signup, logout, isLoading }}>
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

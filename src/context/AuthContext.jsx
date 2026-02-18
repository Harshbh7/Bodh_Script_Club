import { createContext, useContext, useState, useEffect } from 'react';
import {
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  signInWithCustomToken
} from 'firebase/auth';
import { auth } from '../../lib/firebase';
import { authAPI } from '../utils/api';

const AuthContext = createContext();

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return context;
};

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (firebaseUser) {
        try {
          // Get user profile from backend (Realtime Database)
          const { data } = await authAPI.getMe();
          setUser({ ...firebaseUser, ...data });
        } catch (error) {
          console.error('Error fetching user profile:', error);
          // If backend fetch fails but firebase auth is valid, 
          // we might want to sign out or just show firebase user
          // For now, let's keep firebase user but warn
          setUser(firebaseUser);
        }
      } else {
        setUser(null);
      }
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const login = async (credentials) => {
    try {
      const { email, password } = credentials;
      const userCredential = await signInWithEmailAndPassword(auth, email, password);
      const firebaseUser = userCredential.user;

      try {
        // Fetch fresh user data from backend to get role immediately
        const { data } = await authAPI.getMe();
        const fullUser = { ...firebaseUser, ...data };

        // Update local state immediately so UI reflects it
        setUser(fullUser);
        return { user: fullUser };
      } catch (backendError) {
        console.error('Backend user fetch failed, using basic Firebase auth:', backendError);
        // Fallback: Use what we have from Firebase Auth
        const fallbackUser = {
          uid: firebaseUser.uid,
          email: firebaseUser.email,
          role: 'user', // Default role if backend fails, logic in Admin.jsx handles email check
          isAdmin: false,
          ...firebaseUser
        };
        setUser(fallbackUser);
        return { user: fallbackUser };
      }
    } catch (error) {
      console.error('Login failed:', error);
      throw error;
    }
  };

  const signup = async (userData) => {
    try {
      // 1. Create user in backend + RTDB
      const { data } = await authAPI.signup(userData);

      // 2. Sign in with the custom token returned by backend
      if (data.token) {
        await signInWithCustomToken(auth, data.token);
      }
      return data;
    } catch (error) {
      console.error('Signup failed:', error);
      throw error;
    }
  };

  const logout = async () => {
    try {
      await signOut(auth);
    } catch (error) {
      console.error('Logout failed:', error);
    }
  };

  const value = {
    user,
    loading,
    login,
    signup,
    logout,
    isAuthenticated: !!user,
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="w-16 h-16 border-4 border-neon-blue border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-xl font-body text-gray-400">Loading...</p>
        </div>
      </div>
    );
  }

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
};

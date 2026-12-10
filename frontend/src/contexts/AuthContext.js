import React, { createContext, useState, useEffect, useContext, useCallback } from 'react';
import { jwtDecode } from 'jwt-decode'; // Correct import for jwt-decode
import * as api from '../services/api'; // Import API functions
import {
  announceLogout,
  clearSession,
  onLogoutElsewhere,
  restoreSession,
  saveSession,
} from '../services/session';
import Swal from 'sweetalert2';
import { enqueueSnackbar } from 'notistack'; // Import MUI Snackbar

const AuthContext = createContext(null);

const MAX_TIMEOUT_MS = 2 ** 31 - 1;

export const AuthProvider = ({ children }) => {
  const [token, setToken] = useState(null);
  const [user, setUser] = useState(null);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isLoading, setIsLoading] = useState(true); // Start loading until checked
  const [error, setError] = useState(null);

  const startSession = useCallback((session) => {
    setToken(session.token);
    setUser(session.user);
    setIsAuthenticated(true);
  }, []);

  // Sign out this tab only
  const endSession = useCallback(() => {
    clearSession();
    setToken(null);
    setUser(null);
    setIsAuthenticated(false);
  }, []);

  useEffect(() => {
    try {
      const session = restoreSession();
      if (session.token) {
        const { exp, userId, username } = jwtDecode(session.token);
        if (exp * 1000 > Date.now()) {
          startSession({ token: session.token, user: session.user || { id: userId, username } });
        } else {
          clearSession();
        }
      }
    } catch (e) {
      console.error('AuthContext: Error restoring the session', e);
      clearSession();
    } finally {
      setIsLoading(false); // Finished initial check
    }
  }, [startSession]);

  // An expired token fails every request and stops the socket reconnecting, so sign out instead
  useEffect(() => {
    if (!token) return undefined;
    const expiresIn = jwtDecode(token).exp * 1000 - Date.now();
    const timer = setTimeout(() => {
      endSession();
      setError('Your session has expired. Please sign in again.');
    }, Math.min(expiresIn, MAX_TIMEOUT_MS));
    return () => clearTimeout(timer);
  }, [token, endSession]);

  // Follow a logout from another tab of the same account
  const userId = user?.id;
  useEffect(
    () => onLogoutElsewhere((loggedOutId) => loggedOutId === userId && endSession()),
    [userId, endSession]
  );

  const loginUser = async (email, password) => {
    setError(null); // Clear previous errors
    setIsLoading(true); // Added for consistency
    try {
      const data = await api.login(email, password);
      if (data.token && data.user) {
        saveSession(data);
        startSession(data);
        setIsLoading(false);
        return true;
      }
      // Should not reach here if API is well-behaved
      throw new Error("Login response missing token or user data.");
    } catch (err) {
      const errorMessage = err.response?.data?.message || 'Login failed. Please check credentials.';
      console.error("AuthContext: Login error -", errorMessage);
      // ENSURE THIS MESSAGE IS APPROPRIATE for "Invalid email or password"
      if (errorMessage.toLowerCase().includes('invalid credentials')) {
        setError('Invalid email or password.');
      } else {
        setError(errorMessage);
      }
      endSession();
      setIsLoading(false);
      return false;
    }
  };

  const signupUser = async (userData) => {
    setError(null);
    try {
      console.log('Starting signup process for:', userData.email);
      
      const data = await api.signup(userData);
      
      if (data.token && data.user) {
        saveSession(data);
        
        // Store workspace details if available
        if (data.workspace) {
          localStorage.setItem('currentWorkspace', JSON.stringify(data.workspace));
        }
        
        startSession(data);
        
        // Navigate to the workspace if created
        if (data.workspace) {
          return { success: true, workspaceId: data.workspace.id };
        }
        return { success: true };
      }
      
      setError('Invalid response from server');
      return { success: false };
    } catch (err) {
      console.error('Detailed signup error:', err);
      const errorMessage = err.response?.data?.message || 'Signup failed. Please try again.';
      setError(errorMessage);
      return { success: false, error: errorMessage };
    }
  };

  const logoutUser = () => {
    if (userId) announceLogout(userId);
    endSession();
    setError(null);
  };

  const value = {
    token,
    user, // contains { id, username, firstName, lastName, email }
    isAuthenticated,
    isLoading,
    error,
    loginUser,
    signupUser,
    logoutUser,
    clearError: () => setError(null), // Helper to clear errors manually if needed
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

// Custom hook to easily consume the context
export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

export const signup = async (userData) => {
  console.log('Mock Signup API Called:', userData);
  return {
    token: 'mockToken123',
    user: {
      userId: 'mockUserId',
      username: userData.username,
      firstName: userData.firstName,
      lastName: userData.lastName,
      email: userData.email,
    },
  };
};
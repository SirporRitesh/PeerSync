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

const AuthContext = createContext(null);

const MAX_TIMEOUT_MS = 2 ** 31 - 1;

export const AuthProvider = ({ children }) => {
  const [token, setToken] = useState(null);
  const [user, setUser] = useState(null);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isLoading, setIsLoading] = useState(true); // Start loading until checked
  const [onboarding, setOnboarding] = useState(false);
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
    setError(null);
    // isLoading is only for the first session check: toggling it here would unmount the login form
    try {
      const data = await api.login(email, password);
      if (data.token && data.user) {
        saveSession(data);
        startSession(data);
        setOnboarding(false); // logging in mid-signup switches to that account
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
      // A failed attempt mid-signup must not sign out the account just created
      if (!onboarding) endSession();
      return false;
    }
  };

  // Creates the account and signs in. `onboarding` keeps the landing page up for the
  // workspace step that follows; finishOnboarding() hands over to the app.
  const signupUser = async ({ fullName, username, email, password }) => {
    setError(null);
    try {
      const data = await api.signup({ fullName, username, email, password });
      if (!data.token || !data.user) throw new Error('Invalid response from server');
      setOnboarding(true);
      saveSession(data);
      startSession(data);
      return { success: true };
    } catch (err) {
      const errorMessage = err.response?.data?.message || 'Signup failed. Please try again.';
      return { success: false, error: errorMessage };
    }
  };

  const finishOnboarding = useCallback(() => setOnboarding(false), []);

  const logoutUser = () => {
    if (userId) announceLogout(userId);
    endSession();
    setOnboarding(false);
    setError(null);
  };

  const value = {
    token,
    user, // contains { id, username, fullName, email }
    isAuthenticated,
    isLoading,
    error,
    loginUser,
    signupUser,
    onboarding,
    finishOnboarding,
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

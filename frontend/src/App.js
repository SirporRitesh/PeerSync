import React, { Suspense, lazy } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import Sidebar from './components/Sidebar';
import TopBar from './components/TopBar';
import ChatWindow from './components/ChatWindow';
import WorkspaceDialog from './components/WorkspaceDialog';
import AppShell from './components/layout/AppShell';
import PeerSyncLogo from './components/brand/PeerSyncLogo';
import { ColorModeProvider } from './contexts/ColorModeContext';
import ToastProvider from './components/feedback/ToastProvider';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { ChatProvider } from './contexts/ChatContext';
import { ProfileProvider } from './contexts/ProfileContext';
import { UserPreferencesProvider } from './contexts/UserPreferencesContext';
import ErrorBoundary from './components/ErrorBoundary';
import { NotificationProvider } from './contexts/NotificationContext';

// The landing page (and its animation library) loads only for signed-out visitors
const LandingPage = lazy(() => import('./pages/landing/LandingPage'));

// Shown while the session is checked or the landing page loads. Signed-out visitors are
// heading for the always-light landing page, so it stays light for them in either mode.
const hasSavedSession = () => Boolean(sessionStorage.getItem('token') || localStorage.getItem('token'));

function Splash({ light = !hasSavedSession() }) {
  return (
    <div
      role="status"
      aria-label="Loading PeerSync"
      style={{ display: 'grid', placeItems: 'center', height: '100dvh', ...(light && { background: '#FFFFFF' }) }}
    >
      <PeerSyncLogo size={40} />
    </div>
  );
}

// A layout component for the main application
function MainAppLayout() {
  return (
    <AppShell sidebar={<Sidebar />}>
      <TopBar />
      <ChatWindow />
      <WorkspaceDialog />
    </AppShell>
  );
}

// Component to handle routing logic based on auth state
function AppRoutes() {
  const { isAuthenticated, isLoading, onboarding } = useAuth();

  if (isLoading) return <Splash />;

  // Right after signing up, the landing page stays up for the workspace step
  const showLanding = !isAuthenticated || onboarding;

  const landing = (scrollTo) => (
    <Suspense fallback={<Splash light />}>
      <LandingPage scrollTo={scrollTo} />
    </Suspense>
  );

  return (
    <Routes>
      {/* Public: the landing page holds both login and signup */}
      <Route path="/login" element={showLanding ? landing('login') : <Navigate to="/workspace" replace />} />
      <Route path="/signup" element={showLanding ? landing('signup') : <Navigate to="/workspace" replace />} />

      {/* The app for signed-in users, the landing page for everyone else */}
      <Route path="/workspace" element={isAuthenticated ? <MainAppLayout /> : <Navigate to="/" replace />} />
      <Route path="/" element={showLanding ? landing('login') : <MainAppLayout />} />

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

function App() {
  return (
    <ColorModeProvider>
      <ToastProvider>
        <BrowserRouter>
          <AuthProvider>
            <NotificationProvider>
              <ChatProvider>
                <ProfileProvider>
                  <UserPreferencesProvider>
                    <AppRoutes />
                  </UserPreferencesProvider>
                </ProfileProvider>
              </ChatProvider>
            </NotificationProvider>
          </AuthProvider>
        </BrowserRouter>
      </ToastProvider>
    </ColorModeProvider>
  );
}

export default App;
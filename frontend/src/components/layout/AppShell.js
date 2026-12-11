// components/layout/AppShell.js — sidebar + main column. Desktop: a sidebar you can collapse.
// Below the md breakpoint: a slide-in drawer opened from the top bar.
import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { Box, Drawer, useMediaQuery } from '@mui/material';
import { ease } from '../../theme/tokens';

export const SIDEBAR_WIDTH = 272;
const STORAGE_KEY = 'sidebarCollapsed';

const LayoutContext = createContext({
  isMobile: false,
  collapsed: false,
  toggleSidebar: () => {},
  closeMobileNav: () => {},
});
export const useLayout = () => useContext(LayoutContext);

export default function AppShell({ sidebar, children }) {
  const isMobile = useMediaQuery((theme) => theme.breakpoints.down('md'), { noSsr: true });
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem(STORAGE_KEY) === 'true');
  const [mobileOpen, setMobileOpen] = useState(false);
  const toggleSidebar = useCallback(() => {
    if (isMobile) {
      setMobileOpen((open) => !open);
      return;
    }
    setCollapsed((current) => {
      localStorage.setItem(STORAGE_KEY, String(!current));
      return !current;
    });
  }, [isMobile]);

  const closeMobileNav = useCallback(() => setMobileOpen(false), []);
  const value = useMemo(
    () => ({ isMobile, collapsed, toggleSidebar, closeMobileNav }),
    [isMobile, collapsed, toggleSidebar, closeMobileNav]
  );
  const desktopWidth = collapsed ? 0 : SIDEBAR_WIDTH;

  return (
    <LayoutContext.Provider value={value}>
      <Box sx={{ display: 'flex', height: '100dvh', overflow: 'hidden', bgcolor: 'background.default' }}>
        {isMobile ? (
          <Drawer
            open={mobileOpen}
            onClose={() => setMobileOpen(false)}
            PaperProps={{ sx: { width: SIDEBAR_WIDTH, maxWidth: '85vw', border: 0, bgcolor: 'sidebar.bg' } }}
          >
            {sidebar}
          </Drawer>
        ) : (
          <Box
            component="nav"
            aria-label="Workspace navigation"
            aria-hidden={collapsed || undefined}
            inert={collapsed ? '' : undefined}
            sx={{
              width: desktopWidth,
              flexShrink: 0,
              overflow: 'hidden',
              transition: `width 200ms ${ease}`,
              visibility: collapsed ? 'hidden' : 'visible',
              transitionProperty: 'width, visibility',
              '@media (prefers-reduced-motion: reduce)': { transition: 'none' },
            }}
          >
            <Box sx={{ width: SIDEBAR_WIDTH, height: '100%' }}>{sidebar}</Box>
          </Box>
        )}
        <Box component="main" sx={{ flex: '1 1 0', minWidth: 0, display: 'flex', flexDirection: 'column', position: 'relative' }}>
          {children}
        </Box>
      </Box>
    </LayoutContext.Provider>
  );
}

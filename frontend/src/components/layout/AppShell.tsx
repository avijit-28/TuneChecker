import React, { useState } from 'react';
import { Outlet } from 'react-router-dom';
import { Sidebar } from './Sidebar';
import { TopBar } from './TopBar';

export const AppShell: React.FC<{ children?: React.ReactNode }> = ({ children }) => {
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  return (
    <div 
      style={{
        display: 'flex',
        minHeight: '100vh',
        backgroundColor: '#0E0C22',
        color: '#ffffff',
        fontFamily: 'Inter, system-ui, -apple-system, sans-serif'
      }}
    >
      {mobileNavOpen && (
        <div 
          className="sidebar-backdrop"
          onClick={() => setMobileNavOpen(false)}
        />
      )}

      <Sidebar 
        mobileOpen={mobileNavOpen} 
        onClose={() => setMobileNavOpen(false)} 
      />

      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0 }}>
        <TopBar onToggleMobileNav={() => setMobileNavOpen(!mobileNavOpen)} />
        <main 
          className="app-shell-main"
          style={{
            flex: 1,
            padding: '24px 28px',
            maxWidth: '1440px',
            width: '100%',
            margin: '0 auto',
            boxSizing: 'border-box'
          }}
        >
          {children || <Outlet />}
        </main>
      </div>
    </div>
  );
};

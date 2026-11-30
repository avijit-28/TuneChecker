import React from 'react';
import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  UploadCloud,
  History,
  Settings as SettingsIcon,
  AudioWaveform,
  X,
  Sparkles,
} from 'lucide-react';

interface SidebarProps {
  collapsed?: boolean;
  mobileOpen?: boolean;
  onClose?: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ mobileOpen, onClose }) => {
  const navItems = [
    { to: '/', label: 'Dashboard', icon: LayoutDashboard },
    { to: '/upload', label: 'Upload Call', icon: UploadCloud },
    { to: '/history', label: 'Call History', icon: History },
    { to: '/settings', label: 'Settings', icon: SettingsIcon },
  ];

  return (
    <aside
      className={`sidebar-desktop ${mobileOpen ? 'mobile-open' : ''}`}
      style={{
        width: '256px',
        background: 'linear-gradient(180deg, #13112B 0%, #171438 50%, #0F0D24 100%)',
        borderRight: '1px solid rgba(255, 255, 255, 0.08)',
        display: 'flex',
        flexDirection: 'column',
        height: '100vh',
        position: 'sticky',
        top: 0,
        overflowY: 'auto',
        flexShrink: 0,
        zIndex: 110,
      }}
      aria-label="Main Navigation"
    >
      {/* Brand Header */}
      <div
        style={{
          padding: '20px 20px',
          borderBottom: '1px solid rgba(255, 255, 255, 0.07)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '12px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div
            style={{
              background: 'linear-gradient(135deg, #6366F1 0%, #8B5CF6 100%)',
              color: '#ffffff',
              borderRadius: '10px',
              width: '38px',
              height: '38px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              boxShadow: '0 4px 14px rgba(99, 102, 241, 0.45)',
              flexShrink: 0,
            }}
          >
            <AudioWaveform size={20} />
          </div>
          <div>
            <div style={{ fontWeight: 800, fontSize: '16px', color: '#ffffff', lineHeight: 1.2, letterSpacing: '-0.01em' }}>
              TuneChecker
            </div>
            <div style={{ fontSize: '10.5px', color: '#A5B4FC', letterSpacing: '0.04em', marginTop: '2px', fontWeight: 600 }}>
              SALES CALL AUDITOR
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => onClose?.()}
          className="mobile-nav-close"
          aria-label="Close navigation menu"
          style={{
            background: 'transparent',
            border: 'none',
            color: '#94A3B8',
            cursor: 'pointer',
            padding: '6px',
            borderRadius: '6px',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <X size={18} />
        </button>
      </div>

      {/* Main Navigation Links */}
      <nav
        style={{
          padding: '20px 14px',
          display: 'flex',
          flexDirection: 'column',
          gap: '6px',
          flex: 1,
        }}
      >
        <div style={{ fontSize: '11px', fontWeight: 700, color: '#64748B', letterSpacing: '0.08em', padding: '0 12px 6px 12px' }}>
          CORE PLATFORM
        </div>

        {navItems.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.to === '/'}
            onClick={() => onClose?.()}
            style={({ isActive }) => ({
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '11px 14px',
              borderRadius: '10px',
              fontSize: '14px',
              fontWeight: isActive ? 600 : 500,
              textDecoration: 'none',
              transition: 'all 0.15s ease',
              color: isActive ? '#ffffff' : '#94A3B8',
              background: isActive
                ? 'linear-gradient(135deg, rgba(99, 102, 241, 0.28) 0%, rgba(139, 92, 246, 0.22) 100%)'
                : 'transparent',
              border: isActive ? '1px solid rgba(139, 92, 246, 0.35)' : '1px solid transparent',
              boxShadow: isActive ? '0 4px 14px rgba(99, 102, 241, 0.15)' : 'none',
            })}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              <item.icon size={18} />
              <span>{item.label}</span>
            </div>
          </NavLink>
        ))}
      </nav>

      {/* Bottom Promo Card */}
      <div style={{ padding: '16px' }}>
        <div
          style={{
            background: 'linear-gradient(135deg, rgba(99, 102, 241, 0.15) 0%, rgba(139, 92, 246, 0.10) 100%)',
            border: '1px solid rgba(139, 92, 246, 0.25)',
            borderRadius: '14px',
            padding: '16px',
            textAlign: 'center',
            position: 'relative',
            overflow: 'hidden',
          }}
        >
          <div
            style={{
              width: '36px',
              height: '36px',
              borderRadius: '10px',
              background: 'rgba(99, 102, 241, 0.2)',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              marginBottom: '10px',
            }}
          >
            <Sparkles size={18} color="#A5B4FC" />
          </div>
          <div style={{ fontWeight: 700, fontSize: '13px', color: '#ffffff', marginBottom: '4px' }}>
            AI Call Audit
          </div>
          <div style={{ fontSize: '11px', color: '#94A3B8', lineHeight: 1.4 }}>
            2-Layer Voice Tone & Action Tracking powered by PostgreSQL
          </div>
        </div>
      </div>
    </aside>
  );
};

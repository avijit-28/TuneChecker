import React, { useState } from 'react';
import { NavLink, useNavigate, useLocation } from 'react-router-dom';
import { HugeiconsIcon } from '@hugeicons/react';
import { AudioWaveformIcon } from '@hugeicons/core-free-icons';
import {
  LayoutDashboard,
  UploadCloud,
  History,
  Settings as SettingsIcon,
  Search,
  PanelLeftClose,
  PanelLeftOpen,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import './Sidebar.css';

interface SidebarProps {
  collapsed?: boolean;
  onToggleCollapse?: () => void;
  mobileOpen?: boolean;
  onClose?: () => void;
}

const WORKSPACE_ITEMS = [
  { id: 'dashboard', label: 'Dashboard', to: '/app', icon: LayoutDashboard, end: true },
  { id: 'upload', label: 'Upload Call', to: '/app/upload', icon: UploadCloud, end: false },
  { id: 'history', label: 'Call History', to: '/app/history', icon: History, end: false },
  { id: 'settings', label: 'Settings', to: '/app/settings', icon: SettingsIcon, end: false },
];

export const Sidebar: React.FC<SidebarProps> = ({
  collapsed = false,
  onToggleCollapse,
  mobileOpen,
  onClose,
}) => {
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useAuth();
  const [filterText, setFilterText] = useState('');

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (filterText.trim()) {
      navigate(`/app/history?q=${encodeURIComponent(filterText.trim())}`);
      onClose?.();
    }
  };

  const getInitials = (name?: string) => {
    if (!name) return 'TC';
    const parts = name.trim().split(' ');
    if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
    return name.slice(0, 2).toUpperCase();
  };

  const queryLower = filterText.trim().toLowerCase();
  const visibleItems = WORKSPACE_ITEMS.filter(
    (item) => !queryLower || item.label.toLowerCase().includes(queryLower)
  );

  return (
    <aside
      className={`app-sidebar-4 ${mobileOpen ? 'mobile-open' : ''}`}
      aria-label="App Sidebar Navigation"
    >
      {/* Left Icon Rail */}
      <div className="app-sidebar-rail">
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '14px' }}>
          {/* Brand Square Tile */}
          <NavLink
            to="/app"
            title="TuneChecker Workspace"
            onClick={() => onClose?.()}
            style={{
              width: '32px',
              height: '32px',
              borderRadius: '8px',
              backgroundColor: '#FFFFFF',
              color: '#09090B',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              boxShadow: '0 2px 10px rgba(255, 255, 255, 0.16)',
            }}
          >
            <HugeiconsIcon icon={AudioWaveformIcon} size={18} color="#09090B" />
          </NavLink>

          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '6px', marginTop: '4px' }}>
            {WORKSPACE_ITEMS.slice(0, 3).map((item) => {
              const Icon = item.icon;
              const isActive = item.end
                ? location.pathname === item.to
                : location.pathname.startsWith(item.to);
              return (
                <NavLink
                  key={item.id}
                  to={item.to}
                  title={item.label}
                  onClick={() => onClose?.()}
                  className={`app-sidebar-rail-btn ${isActive ? 'active' : ''}`}
                >
                  <Icon size={17} />
                </NavLink>
              );
            })}
          </div>
        </div>

        {/* Bottom Rail Controls: Expand Toggle (when collapsed) + Settings */}
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '6px' }}>
          {collapsed && onToggleCollapse && (
            <button
              type="button"
              title="Expand sidebar"
              aria-label="Expand sidebar"
              onClick={onToggleCollapse}
              className="app-sidebar-rail-btn"
            >
              <PanelLeftOpen size={17} />
            </button>
          )}
          <NavLink
            to="/app/settings"
            title="Settings"
            onClick={() => onClose?.()}
            className={`app-sidebar-rail-btn ${location.pathname.startsWith('/app/settings') ? 'active' : ''}`}
          >
            <SettingsIcon size={17} />
          </NavLink>
        </div>
      </div>

      {/* Right Secondary Panel (Toggleable) */}
      <div className={`app-sidebar-panel ${collapsed && !mobileOpen ? 'collapsed' : ''}`}>
        {/* Panel Header */}
        <div
          style={{
            padding: '15px 14px 10px 14px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <span style={{ fontSize: '14px', fontWeight: 600, color: '#F4F4F5', letterSpacing: '-0.01em', whiteSpace: 'nowrap' }}>
            TuneChecker
          </span>
          <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
            {onToggleCollapse && !mobileOpen && (
              <button
                type="button"
                title="Collapse sidebar"
                aria-label="Collapse sidebar"
                onClick={onToggleCollapse}
                style={{
                  width: '26px',
                  height: '26px',
                  borderRadius: '6px',
                  border: 'none',
                  background: 'transparent',
                  color: '#A1A1AA',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                }}
              >
                <PanelLeftClose size={15} />
              </button>
            )}
            <button
              type="button"
              className="mobile-only-close"
              onClick={onClose}
              aria-label="Close Sidebar"
              style={{
                background: 'transparent',
                border: 'none',
                color: '#A1A1AA',
                cursor: 'pointer',
                padding: '4px',
                display: mobileOpen ? 'flex' : 'none',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <X size={16} />
            </button>
          </div>
        </div>

        {/* Search Input */}
        <form onSubmit={handleSearchSubmit} style={{ padding: '0 12px 12px 12px' }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              padding: '7px 10px',
              borderRadius: '8px',
              backgroundColor: '#13131A',
              border: '1px solid rgba(255, 255, 255, 0.08)',
            }}
          >
            <Search size={13} color="#71717A" />
            <input
              type="text"
              value={filterText}
              onChange={(e) => setFilterText(e.target.value)}
              placeholder="Search calls..."
              style={{
                width: '100%',
                background: 'transparent',
                border: 'none',
                color: '#F4F4F5',
                fontSize: '12.5px',
                outline: 'none',
              }}
            />
          </div>
        </form>

        {/* Single Clean Workspace Navigation List */}
        <nav style={{ flex: 1, padding: '4px 10px 16px 10px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
          <div
            style={{
              fontSize: '11px',
              fontWeight: 500,
              color: '#71717A',
              padding: '0 10px 6px 10px',
            }}
          >
            Workspace
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
            {visibleItems.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.id}
                  to={item.to}
                  end={item.end}
                  onClick={() => onClose?.()}
                  className={({ isActive }) => `app-sidebar-link ${isActive ? 'active' : ''}`}
                >
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '9px' }}>
                    <Icon size={14} />
                    <span>{item.label}</span>
                  </span>
                </NavLink>
              );
            })}
          </div>
        </nav>

        {/* User Profile Footer */}
        <div
          style={{
            padding: '12px 14px',
            borderTop: '1px solid rgba(255, 255, 255, 0.08)',
            display: 'flex',
            alignItems: 'center',
            gap: '10px',
          }}
        >
          <div
            style={{
              width: '30px',
              height: '30px',
              borderRadius: '9999px',
              border: '1px solid rgba(255, 255, 255, 0.14)',
              background: '#181820',
              color: '#E4E4E7',
              fontSize: '11px',
              fontWeight: 700,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            {getInitials(user?.full_name)}
          </div>
          <div style={{ minWidth: 0 }}>
            <div
              style={{
                fontSize: '12.5px',
                fontWeight: 600,
                color: '#F4F4F5',
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
              }}
            >
              {user?.full_name || 'Workspace User'}
            </div>
            <div style={{ fontSize: '11px', color: '#71717A' }}>Acoustic Quality</div>
          </div>
        </div>
      </div>
    </aside>
  );
};

import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Search,
  X,
  Compass,
  Network,
  Activity,
  LayoutDashboard,
  UploadCloud,
  History,
  ArrowRight,
  ShieldAlert,
  CheckCircle2,
  Clock,
  Sparkles,
} from 'lucide-react';
import { useEnterprise } from '../../context/EnterpriseContext';

interface QuickAction {
  id: string;
  title: string;
  description: string;
  category: 'Section' | 'Call' | 'Tool';
  icon: React.ElementType;
  path: string;
  badge?: string;
  badgeColor?: string;
}

const STATIC_ACTIONS: QuickAction[] = [
  {
    id: 'sec-search',
    title: 'Elasticsearch Search Center',
    description: 'Sub-15ms full-text keyword search across all audio transcripts',
    category: 'Section',
    icon: Sparkles,
    path: '/search',
    badge: '<15ms ES',
    badgeColor: '#10B981',
  },
  {
    id: 'sec-graph',
    title: 'Relationship Graph Explorer',
    description: 'Interactive Neo4j graph of Sales Reps, Managers, and Customer Accounts',
    category: 'Section',
    icon: Network,
    path: '/graph',
    badge: 'Neo4j',
    badgeColor: '#6366F1',
  },
  {
    id: 'sec-telemetry',
    title: 'Acoustic Telemetry Viewer',
    description: 'Cassandra high-throughput time-series pitch & waveform analysis',
    category: 'Section',
    icon: Activity,
    path: '/telemetry',
    badge: 'Cassandra',
    badgeColor: '#0EA5E9',
  },
  {
    id: 'sec-dash',
    title: 'Executive Dashboard',
    description: 'Real-time call audit KPIs and sentiment metrics',
    category: 'Section',
    icon: LayoutDashboard,
    path: '/',
  },
  {
    id: 'sec-upload',
    title: 'Upload Audio Call',
    description: 'Ingest WAV / MP3 call recordings for automated audit pipeline',
    category: 'Section',
    icon: UploadCloud,
    path: '/upload',
  },
  {
    id: 'sec-history',
    title: 'Call History Audit Archive',
    description: 'Browse all historical audited sales conversations',
    category: 'Section',
    icon: History,
    path: '/history',
  },
  {
    id: 'call-9024',
    title: 'Call #CL-9024 - Acme Cloud Churn Escalation',
    description: 'Customer threatening cancellation • Alex Rivera (Sales Rep)',
    category: 'Call',
    icon: ShieldAlert,
    path: '/calls/CL-9024',
    badge: 'Red Flag',
    badgeColor: '#EF4444',
  },
  {
    id: 'call-8841',
    title: 'Call #CL-8841 - Initech Annual Enterprise Renewal',
    description: 'High sentiment contract extension • Elena Rostova (Sales Rep)',
    category: 'Call',
    icon: CheckCircle2,
    path: '/calls/CL-8841',
    badge: 'Approved',
    badgeColor: '#10B981',
  },
  {
    id: 'call-7712',
    title: 'Call #CL-7712 - Starlight Health Pilot Onboarding',
    description: 'Security & HIPAA compliance inquiries • Marcus Vance (Sales Rep)',
    category: 'Call',
    icon: Clock,
    path: '/calls/CL-7712',
    badge: 'Reviewed',
    badgeColor: '#3B82F6',
  },
];

export const CommandSearchModal: React.FC = () => {
  const { searchModalOpen, setSearchModalOpen } = useEnterprise();
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();

  useEffect(() => {
    if (searchModalOpen) {
      setQuery('');
      setSelectedIndex(0);
      setTimeout(() => inputRef.current?.focus(), 60);
    }
  }, [searchModalOpen]);

  if (!searchModalOpen) return null;

  const filtered = STATIC_ACTIONS.filter((item) => {
    const q = query.toLowerCase().trim();
    if (!q) return true;
    return (
      item.title.toLowerCase().includes(q) ||
      item.description.toLowerCase().includes(q) ||
      item.category.toLowerCase().includes(q)
    );
  });

  const handleSelect = (action: QuickAction) => {
    setSearchModalOpen(false);
    navigate(action.path);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex((prev) => (prev + 1) % (filtered.length || 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex((prev) => (prev - 1 + (filtered.length || 1)) % (filtered.length || 1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (filtered[selectedIndex]) {
        handleSelect(filtered[selectedIndex]);
      } else if (query.trim()) {
        setSearchModalOpen(false);
        navigate(`/search?q=${encodeURIComponent(query.trim())}`);
      }
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Global Search Modal"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 9999,
        backgroundColor: 'rgba(5, 7, 15, 0.78)',
        backdropFilter: 'blur(8px)',
        display: 'flex',
        alignItems: 'flex-start',
        justifyContent: 'center',
        padding: '80px 16px 24px',
        animation: 'fadeIn 0.15s ease-out',
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) setSearchModalOpen(false);
      }}
    >
      <div
        style={{
          width: '100%',
          maxWidth: '640px',
          background: 'linear-gradient(145deg, #181534 0%, #100E26 100%)',
          borderRadius: '16px',
          border: '1px solid rgba(139, 92, 246, 0.35)',
          boxShadow: '0 24px 60px rgba(0, 0, 0, 0.65), 0 0 40px rgba(99, 102, 241, 0.2)',
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column',
          maxHeight: '80vh',
        }}
      >
        {/* Header Search Box */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '12px',
            padding: '16px 18px',
            borderBottom: '1px solid rgba(255, 255, 255, 0.08)',
            backgroundColor: 'rgba(255, 255, 255, 0.02)',
          }}
        >
          <Search size={20} color="#818CF8" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSelectedIndex(0);
            }}
            onKeyDown={handleKeyDown}
            placeholder="Type a command, search transcripts, reps, or calls..."
            style={{
              flex: 1,
              background: 'transparent',
              border: 'none',
              outline: 'none',
              fontSize: '15px',
              color: '#FFFFFF',
              fontFamily: 'inherit',
            }}
          />
          <button
            type="button"
            onClick={() => setSearchModalOpen(false)}
            aria-label="Close search"
            style={{
              background: 'rgba(255, 255, 255, 0.06)',
              border: 'none',
              borderRadius: '6px',
              padding: '6px',
              cursor: 'pointer',
              color: '#9CA3AF',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <X size={16} />
          </button>
        </div>

        {/* Results List */}
        <div
          style={{
            flex: 1,
            overflowY: 'auto',
            padding: '10px 10px',
            display: 'flex',
            flexDirection: 'column',
            gap: '4px',
          }}
        >
          {query.trim() && (
            <div
              onClick={() => {
                setSearchModalOpen(false);
                navigate(`/search?q=${encodeURIComponent(query.trim())}`);
              }}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '10px 14px',
                borderRadius: '10px',
                background: 'linear-gradient(90deg, rgba(99, 102, 241, 0.25) 0%, rgba(139, 92, 246, 0.15) 100%)',
                border: '1px solid rgba(99, 102, 241, 0.4)',
                cursor: 'pointer',
                marginBottom: '6px',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <Sparkles size={16} color="#A78BFA" />
                <span style={{ fontSize: '13px', color: '#E0E7FF' }}>
                  Search Elasticsearch for <strong style={{ color: '#FCD34D' }}>"{query}"</strong>
                </span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '11px', color: '#818CF8' }}>
                <span>Run full query</span>
                <ArrowRight size={13} />
              </div>
            </div>
          )}

          {filtered.length === 0 ? (
            <div style={{ padding: '36px 16px', textAlign: 'center', color: '#9CA3AF' }}>
              <Compass size={32} style={{ margin: '0 auto 12px auto', opacity: 0.5 }} />
              <div style={{ fontSize: '14px', fontWeight: 500 }}>No results found for "{query}"</div>
              <div style={{ fontSize: '12px', marginTop: '4px', color: '#6B7280' }}>
                Press Enter to run an Elasticsearch full-text scan
              </div>
            </div>
          ) : (
            filtered.map((item, idx) => {
              const Icon = item.icon;
              const isSelected = idx === selectedIndex;
              return (
                <div
                  key={item.id}
                  onClick={() => handleSelect(item)}
                  onMouseEnter={() => setSelectedIndex(idx)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '10px 12px',
                    borderRadius: '10px',
                    backgroundColor: isSelected ? 'rgba(99, 102, 241, 0.22)' : 'transparent',
                    border: isSelected ? '1px solid rgba(139, 92, 246, 0.4)' : '1px solid transparent',
                    cursor: 'pointer',
                    transition: 'all 0.1s ease',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px', minWidth: 0 }}>
                    <div
                      style={{
                        width: '34px',
                        height: '34px',
                        borderRadius: '8px',
                        background: isSelected ? '#6366F1' : 'rgba(255, 255, 255, 0.06)',
                        color: isSelected ? '#FFFFFF' : '#A5B4FC',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0,
                      }}
                    >
                      <Icon size={17} />
                    </div>
                    <div style={{ minWidth: 0 }}>
                      <div
                        style={{
                          fontSize: '13px',
                          fontWeight: 600,
                          color: isSelected ? '#FFFFFF' : '#E2E8F0',
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                        }}
                      >
                        {item.title}
                      </div>
                      <div
                        style={{
                          fontSize: '11px',
                          color: '#94A3B8',
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          marginTop: '2px',
                        }}
                      >
                        {item.description}
                      </div>
                    </div>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
                    {item.badge && (
                      <span
                        style={{
                          fontSize: '10px',
                          fontWeight: 700,
                          padding: '3px 8px',
                          borderRadius: '999px',
                          backgroundColor: `${item.badgeColor || '#6366F1'}22`,
                          color: item.badgeColor || '#818CF8',
                          border: `1px solid ${item.badgeColor || '#6366F1'}44`,
                        }}
                      >
                        {item.badge}
                      </span>
                    )}
                    <ArrowRight
                      size={14}
                      color={isSelected ? '#A5B4FC' : '#475569'}
                      style={{ transform: isSelected ? 'translateX(2px)' : 'none', transition: 'transform 0.1s' }}
                    />
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Footer shortcuts */}
        <div
          style={{
            padding: '10px 18px',
            backgroundColor: 'rgba(10, 8, 25, 0.65)',
            borderTop: '1px solid rgba(255, 255, 255, 0.06)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            fontSize: '11px',
            color: '#94A3B8',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
            <span>
              <kbd style={{ background: 'rgba(255,255,255,0.08)', padding: '2px 5px', borderRadius: '4px' }}>↑↓</kbd> to navigate
            </span>
            <span>
              <kbd style={{ background: 'rgba(255,255,255,0.08)', padding: '2px 5px', borderRadius: '4px' }}>↵</kbd> to select
            </span>
            <span>
              <kbd style={{ background: 'rgba(255,255,255,0.08)', padding: '2px 5px', borderRadius: '4px' }}>esc</kbd> to close
            </span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: '#10B981', fontWeight: 600 }}>
            <span style={{ width: '6px', height: '6px', borderRadius: '50%', backgroundColor: '#10B981' }} />
            <span>TuneChecker Enterprise v2.4</span>
          </div>
        </div>
      </div>
    </div>
  );
};

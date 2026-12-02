import React, { useState } from 'react';
import { Bell, CheckCheck } from 'lucide-react';

export type UpdateType = 'alert' | 'audit' | 'safeguard' | 'system';
export type UpdatePriority = 'urgent' | 'normal' | 'low';
export type UpdateTab = 'all' | 'unread' | 'alerts';

export interface NotificationItem {
  id: string;
  type: UpdateType;
  priority: UpdatePriority;
  authorInitials: string;
  authorName: string;
  category: string;
  message: string;
  detail?: string;
  timestamp: string;
  isUnread: boolean;
}

export const INITIAL_UPDATES: NotificationItem[] = [
  {
    id: 'n1',
    type: 'audit',
    priority: 'normal',
    authorInitials: 'TC',
    authorName: 'Prosody Engine',
    category: 'Call Audit',
    message: 'Completed 16kHz PCM evaluation for Enterprise Discovery Call.',
    detail: 'Verdict: GREEN • 0 false penalties • 2 verified action commitments',
    timestamp: '4m ago',
    isUnread: true,
  },
  {
    id: 'n2',
    type: 'alert',
    priority: 'urgent',
    authorInitials: 'SG',
    authorName: 'Tone Safeguard',
    category: 'Alert',
    message: 'Vocal sharpness spike (+0.18 ZCR) flagged for review.',
    detail: 'Verbatim span [842 - 928] grounded against transcript.',
    timestamp: '28m ago',
    isUnread: true,
  },
  {
    id: 'n3',
    type: 'system',
    priority: 'low',
    authorInitials: 'DB',
    authorName: 'PostgreSQL Auth',
    category: 'Security',
    message: 'Session JWT rotated and verified cleanly.',
    timestamp: '2h ago',
    isUnread: false,
  },
];

const PRIORITY_STYLES: Record<UpdatePriority, { bg: string; color: string; label: string }> = {
  urgent: { bg: 'rgba(248, 113, 113, 0.16)', color: '#F87171', label: 'Urgent' },
  normal: { bg: 'rgba(56, 189, 248, 0.16)', color: '#38BDF8', label: 'Normal' },
  low: { bg: 'rgba(148, 163, 184, 0.16)', color: '#94A3B8', label: 'Low' },
};

export interface NotificationCenterProps {
  items: NotificationItem[];
  onMarkAllRead: () => void;
  onClearAll: () => void;
  onMarkRead: (id: string) => void;
}

export const NotificationCenter: React.FC<NotificationCenterProps> = ({
  items,
  onMarkAllRead,
  onClearAll,
  onMarkRead,
}) => {
  const [activeTab, setActiveTab] = useState<UpdateTab>('all');

  const unreadCount = items.filter((i) => i.isUnread).length;

  const filtered = items.filter((item) => {
    if (activeTab === 'unread') return item.isUnread;
    if (activeTab === 'alerts') return item.type === 'alert' || item.priority === 'urgent';
    return true;
  });

  return (
    <div
      style={{
        position: 'absolute',
        right: 0,
        top: 'calc(100% + 8px)',
        width: '360px',
        maxWidth: 'calc(100vw - 24px)',
        background: 'rgba(12, 12, 20, 0.94)',
        backdropFilter: 'blur(18px)',
        WebkitBackdropFilter: 'blur(18px)',
        border: '1px solid rgba(255, 255, 255, 0.12)',
        borderRadius: '16px',
        boxShadow: '0 24px 60px rgba(0, 0, 0, 0.72)',
        overflow: 'hidden',
        zIndex: 120,
      }}
    >
      {/* Header */}
      <div
        style={{
          padding: '14px 16px 10px 16px',
          borderBottom: '1px solid rgba(255, 255, 255, 0.08)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '10px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Bell size={15} color="#38BDF8" />
            <span style={{ fontSize: '14px', fontWeight: 700, color: '#F8FAFC' }}>Notifications</span>
            {unreadCount > 0 && (
              <span
                style={{
                  fontSize: '11px',
                  fontWeight: 700,
                  padding: '2px 7px',
                  borderRadius: '9999px',
                  background: 'rgba(56, 189, 248, 0.16)',
                  color: '#38BDF8',
                }}
              >
                {unreadCount} new
              </span>
            )}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <button
              type="button"
              onClick={onMarkAllRead}
              disabled={unreadCount === 0}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
                background: 'transparent',
                border: 'none',
                color: unreadCount > 0 ? '#38BDF8' : '#64748B',
                fontSize: '12px',
                fontWeight: 600,
                cursor: unreadCount > 0 ? 'pointer' : 'default',
                padding: 0,
              }}
            >
              <CheckCheck size={14} />
              <span>Mark all read</span>
            </button>
            {items.length > 0 && (
              <button
                type="button"
                onClick={onClearAll}
                style={{
                  background: 'transparent',
                  border: 'none',
                  color: '#94A3B8',
                  fontSize: '12px',
                  fontWeight: 500,
                  cursor: 'pointer',
                  padding: 0,
                }}
              >
                Clear all
              </button>
            )}
          </div>
        </div>

        {/* Tabs */}
        <div style={{ display: 'flex', gap: '6px' }}>
          {(
            [
              { id: 'all', label: 'All' },
              { id: 'unread', label: `Unread (${unreadCount})` },
              { id: 'alerts', label: 'Alerts' },
            ] as { id: UpdateTab; label: string }[]
          ).map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                style={{
                  padding: '5px 10px',
                  borderRadius: '8px',
                  border: active ? '1px solid rgba(56, 189, 248, 0.35)' : '1px solid transparent',
                  background: active ? 'rgba(56, 189, 248, 0.14)' : 'transparent',
                  color: active ? '#F8FAFC' : '#94A3B8',
                  fontSize: '12px',
                  fontWeight: active ? 600 : 500,
                  cursor: 'pointer',
                }}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Scrollable Items */}
      <div style={{ maxHeight: '320px', overflowY: 'auto' }}>
        {filtered.length === 0 ? (
          <div style={{ padding: '28px 16px', textAlign: 'center', fontSize: '13px', color: '#64748B' }}>
            All caught up — no notifications in this view.
          </div>
        ) : (
          filtered.map((item) => {
            const badge = PRIORITY_STYLES[item.priority];
            return (
              <div
                key={item.id}
                onClick={() => onMarkRead(item.id)}
                style={{
                  padding: '12px 16px',
                  borderBottom: '1px solid rgba(255, 255, 255, 0.05)',
                  background: item.isUnread ? 'rgba(56, 189, 248, 0.04)' : 'transparent',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: '11px',
                }}
              >
                <div
                  style={{
                    width: '32px',
                    height: '32px',
                    borderRadius: '9999px',
                    background: 'rgba(255, 255, 255, 0.08)',
                    border: '1px solid rgba(255, 255, 255, 0.12)',
                    color: '#E2E8F0',
                    fontSize: '11px',
                    fontWeight: 700,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                    marginTop: '2px',
                  }}
                >
                  {item.authorInitials}
                </div>

                <div style={{ minWidth: 0, flex: 1 }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', marginBottom: '3px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', minWidth: 0 }}>
                      <span style={{ fontSize: '12.5px', fontWeight: 600, color: '#F8FAFC' }}>{item.authorName}</span>
                      <span
                        style={{
                          fontSize: '10px',
                          fontWeight: 700,
                          padding: '1px 6px',
                          borderRadius: '4px',
                          background: badge.bg,
                          color: badge.color,
                        }}
                      >
                        {badge.label}
                      </span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexShrink: 0 }}>
                      <span style={{ fontSize: '11px', color: '#64748B' }}>{item.timestamp}</span>
                      {item.isUnread && (
                        <span style={{ width: '7px', height: '7px', borderRadius: '50%', backgroundColor: '#38BDF8' }} />
                      )}
                    </div>
                  </div>

                  <div style={{ fontSize: '12.5px', color: '#CBD5E1', lineHeight: 1.45 }}>{item.message}</div>

                  {item.detail && (
                    <div
                      style={{
                        marginTop: '6px',
                        padding: '6px 9px',
                        borderRadius: '7px',
                        background: 'rgba(255, 255, 255, 0.04)',
                        border: '1px solid rgba(255, 255, 255, 0.07)',
                        fontSize: '11.5px',
                        color: '#94A3B8',
                      }}
                    >
                      {item.detail}
                    </div>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};

export default NotificationCenter;

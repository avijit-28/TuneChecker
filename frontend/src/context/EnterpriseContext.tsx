import React, { createContext, useContext, useState, useEffect } from 'react';
import type { Organization, UserRole, EnterpriseNotification } from '../types/enterprise';

export interface EnterpriseUser {
  name: string;
  email: string;
  role: UserRole;
  avatarText: string;
}

export const SAMPLE_ORGS: Organization[] = [
  {
    id: 'org-acme-global',
    name: 'Acme Corp (Global)',
    tier: 'Enterprise',
    region: 'us-east-1',
    avatarColor: '#6366F1',
  },
  {
    id: 'org-apex-emea',
    name: 'Apex Dynamics EMEA',
    tier: 'Enterprise',
    region: 'eu-central-1',
    avatarColor: '#0EA5E9',
  },
  {
    id: 'org-starlight-na',
    name: 'Starlight Media NA',
    tier: 'Scale',
    region: 'us-west-2',
    avatarColor: '#10B981',
  },
  {
    id: 'org-nexus-retail',
    name: 'Nexus Retail Group',
    tier: 'Growth',
    region: 'ap-southeast-1',
    avatarColor: '#F59E0B',
  },
];

export const INITIAL_NOTIFICATIONS: EnterpriseNotification[] = [
  {
    id: 'notif-1',
    title: 'High Churn Risk Flagged',
    description: 'Call #CL-9024 (Acme Enterprise) detected customer agitation and cancellation cues.',
    timestamp: '2m ago',
    type: 'alert',
    read: false,
    link: '/calls/CL-9024',
  },
  {
    id: 'notif-2',
    title: 'Elasticsearch Index Synced',
    description: 'Full-text cluster indexed 1,840 transcripts with latency under 12ms.',
    timestamp: '18m ago',
    type: 'success',
    read: false,
    link: '/search',
  },
  {
    id: 'notif-3',
    title: 'Cassandra Telemetry Stream Active',
    description: 'Cassandra high-throughput acoustic partition `tunechecker_telemetry` synced.',
    timestamp: '45m ago',
    type: 'info',
    read: false,
    link: '/telemetry',
  },
  {
    id: 'notif-4',
    title: 'SLA Warning Threshold',
    description: 'Audit escalation for team Sales Rep Alex Rivera reached 48-hour SLA boundary.',
    timestamp: '2h ago',
    type: 'warning',
    read: true,
    link: '/graph',
  },
];

interface EnterpriseContextType {
  organizations: Organization[];
  currentOrg: Organization;
  setCurrentOrg: (org: Organization) => void;
  user: EnterpriseUser;
  setUserRole: (role: UserRole) => void;
  notifications: EnterpriseNotification[];
  unreadCount: number;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
  searchModalOpen: boolean;
  setSearchModalOpen: (open: boolean) => void;
}

const EnterpriseContext = createContext<EnterpriseContextType | undefined>(undefined);

export const EnterpriseProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [organizations] = useState<Organization[]>(SAMPLE_ORGS);
  const [currentOrg, setCurrentOrg] = useState<Organization>(() => {
    const saved = localStorage.getItem('tunechecker_org_id');
    const found = SAMPLE_ORGS.find((o) => o.id === saved);
    return found || SAMPLE_ORGS[0];
  });

  const [user, setUser] = useState<EnterpriseUser>(() => {
    const savedRole = localStorage.getItem('tunechecker_user_role') as UserRole;
    return {
      name: 'Avijit Pakhira',
      email: 'avijit.pakhira@tunechecker.io',
      role: savedRole || 'Admin',
      avatarText: 'AP',
    };
  });

  const [notifications, setNotifications] = useState<EnterpriseNotification[]>(INITIAL_NOTIFICATIONS);
  const [searchModalOpen, setSearchModalOpen] = useState(false);

  useEffect(() => {
    localStorage.setItem('tunechecker_org_id', currentOrg.id);
  }, [currentOrg]);

  const setUserRole = (role: UserRole) => {
    setUser((prev) => ({ ...prev, role }));
    localStorage.setItem('tunechecker_user_role', role);
  };

  const markNotificationRead = (id: string) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, read: true } : n))
    );
  };

  const markAllNotificationsRead = () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  };

  const unreadCount = notifications.filter((n) => !n.read).length;

  // Global Ctrl+K / Cmd+K listener
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && (e.key === 'k' || e.key === 'K')) {
        e.preventDefault();
        setSearchModalOpen((prev) => !prev);
      } else if (e.key === 'Escape' && searchModalOpen) {
        setSearchModalOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [searchModalOpen]);

  return (
    <EnterpriseContext.Provider
      value={{
        organizations,
        currentOrg,
        setCurrentOrg,
        user,
        setUserRole,
        notifications,
        unreadCount,
        markNotificationRead,
        markAllNotificationsRead,
        searchModalOpen,
        setSearchModalOpen,
      }}
    >
      {children}
    </EnterpriseContext.Provider>
  );
};

export const useEnterprise = (): EnterpriseContextType => {
  const context = useContext(EnterpriseContext);
  if (!context) {
    throw new Error('useEnterprise must be used within an EnterpriseProvider');
  }
  return context;
};

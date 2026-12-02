import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiRequest } from '../api/client';
import { useAuth } from '../context/AuthContext';
import AnimatedList, { type AnimatedListItem } from '../components/AnimatedList/AnimatedList';
import {
  RotateCcw,
  Save,
  Plus,
  Trash2,
  Check,
  AlertCircle,
  AlertTriangle,
  ShieldAlert,
  X,
} from 'lucide-react';

interface Criterion {
  id?: string;
  label: string;
  description?: string;
  enabled: boolean;
  custom: boolean;
}

interface SettingsPayload {
  tone: {
    criteria: Criterion[];
    sensitivity: 'low' | 'medium' | 'high';
    guidance: string;
  };
  actions: {
    types: {
      commitments: boolean;
      follow_ups: boolean;
      information_promised: boolean;
      customer_tasks: boolean;
    };
    include_tentative: boolean;
    owner_rule: 'explicit_or_committing_speaker' | 'explicit_only';
    capture_relative_deadlines: boolean;
    guidance: string;
  };
}

type DangerAction = null | 'reset_profile' | 'clear_cache' | 'delete_account';

const CARD_STYLE: React.CSSProperties = {
  background: 'rgba(12, 12, 20, 0.50)',
  backdropFilter: 'blur(2px)',
  WebkitBackdropFilter: 'blur(2px)',
  border: '1px solid rgba(255, 255, 255, 0.09)',
  borderRadius: '14px',
  padding: '22px',
  marginBottom: '18px',
};

export const SettingsPage: React.FC = () => {
  const navigate = useNavigate();
  const { logout, user } = useAuth();

  const [config, setConfig] = useState<SettingsPayload | null>(null);
  const [version, setVersion] = useState<number>(1);
  const [source, setSource] = useState<string>('default');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ text: string; type: 'success' | 'error' } | null>(null);

  const [newLabel, setNewLabel] = useState('');
  const [showAddModal, setShowAddModal] = useState(false);

  // Settings Form 6: Danger Zone confirmation state
  const [dangerModal, setDangerModal] = useState<DangerAction>(null);
  const [confirmText, setConfirmText] = useState('');

  const fetchSettings = async () => {
    setLoading(true);
    try {
      const res = await apiRequest<{ version: number; source: string; config: SettingsPayload }>('/settings');
      setConfig(res.config);
      setVersion(res.version);
      setSource(res.source);
    } catch (err: any) {
      setMessage({ text: err.message || 'Failed to load settings', type: 'error' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSettings();
  }, []);

  const handleSave = async () => {
    if (!config) return;
    setSaving(true);
    setMessage(null);
    try {
      const res = await apiRequest<{ version: number; source: string; config: SettingsPayload }>('/settings', {
        method: 'PUT',
        body: JSON.stringify(config),
      });
      setConfig(res.config);
      setVersion(res.version);
      setSource(res.source);
      setMessage({ text: `Settings saved successfully as Profile v${res.version}.`, type: 'success' });
    } catch (err: any) {
      setMessage({ text: err.message || 'Failed to save settings', type: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const handleResetConfirmed = async () => {
    setSaving(true);
    setMessage(null);
    try {
      const res = await apiRequest<{ version: number; source: string; config: SettingsPayload }>('/settings/reset', {
        method: 'POST',
      });
      setConfig(res.config);
      setVersion(res.version);
      setSource(res.source);
      setMessage({ text: `Evaluation profile reset to defaults (v${res.version}).`, type: 'success' });
    } catch (err: any) {
      setMessage({ text: err.message || 'Failed to reset settings', type: 'error' });
    } finally {
      setSaving(false);
      setDangerModal(null);
      setConfirmText('');
    }
  };

  const handleClearCacheConfirmed = () => {
    localStorage.removeItem('tunechecker_auth_token');
    localStorage.removeItem('tunechecker_auth_user');
    setDangerModal(null);
    setConfirmText('');
    logout();
    navigate('/login');
  };

  const handleDeleteAccountConfirmed = () => {
    try {
      const raw = localStorage.getItem('tunechecker_registered_users');
      if (raw && user?.email) {
        const parsed = JSON.parse(raw);
        delete parsed[user.email.toLowerCase()];
        localStorage.setItem('tunechecker_registered_users', JSON.stringify(parsed));
      }
    } catch {
      // Ignore storage error
    }
    setDangerModal(null);
    setConfirmText('');
    logout();
    navigate('/');
  };

  const toggleCriterion = (idx: number) => {
    if (!config) return;
    const updated = [...config.tone.criteria];
    updated[idx] = { ...updated[idx], enabled: !updated[idx].enabled };
    setConfig({ ...config, tone: { ...config.tone, criteria: updated } });
  };

  const removeCriterion = (idx: number) => {
    if (!config) return;
    const updated = config.tone.criteria.filter((_, i) => i !== idx);
    setConfig({ ...config, tone: { ...config.tone, criteria: updated } });
  };

  const addCustomCriterion = () => {
    if (!config || !newLabel.trim()) return;
    const updated = [
      ...config.tone.criteria,
      {
        id: `custom_${Date.now()}`,
        label: newLabel.trim(),
        description: 'Custom behavioral evaluation rule',
        enabled: true,
        custom: true,
      },
    ];
    setConfig({ ...config, tone: { ...config.tone, criteria: updated } });
    setNewLabel('');
    setShowAddModal(false);
  };

  if (loading || !config) {
    return (
      <div style={{ padding: '72px 20px', textAlign: 'center', color: '#94A3B8', fontSize: '14px' }}>
        Loading evaluation settings...
      </div>
    );
  }

  const criteriaItems: AnimatedListItem[] = config.tone.criteria.map((c, idx) => ({
    id: c.id || `${c.label}-${idx}`,
    title: c.label,
    description: c.description || (c.custom ? 'Custom criterion' : 'Core tone rule'),
    meta: c.enabled ? 'Enabled' : 'Disabled',
  }));

  const requiredKeyword =
    dangerModal === 'reset_profile' ? 'RESET' : dangerModal === 'delete_account' ? 'DELETE' : '';
  const confirmReady = !requiredKeyword || confirmText.trim().toUpperCase() === requiredKeyword;

  return (
    <div style={{ maxWidth: '920px', margin: '0 auto' }}>
      {/* Header */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '12px',
          marginBottom: '20px',
        }}
      >
        <div>
          <h1 style={{ fontSize: '22px', fontWeight: 700, margin: '0 0 4px 0', color: '#F8FAFC', letterSpacing: '-0.02em' }}>
            Evaluation &amp; Workspace Settings
          </h1>
          <p style={{ margin: 0, fontSize: '13px', color: '#94A3B8' }}>
            Active Profile <strong style={{ color: '#E2E8F0' }}>v{version}</strong> ({source}) • Configure tone sensitivity and danger zone controls.
          </p>
        </div>

        <button
          type="button"
          onClick={handleSave}
          disabled={saving}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '7px',
            padding: '9px 18px',
            borderRadius: '10px',
            border: 'none',
            backgroundColor: '#FFFFFF',
            color: '#09090B',
            fontSize: '13px',
            fontWeight: 700,
            cursor: saving ? 'not-allowed' : 'pointer',
            opacity: saving ? 0.7 : 1,
          }}
        >
          <Save size={15} />
          <span>{saving ? 'Saving...' : 'Save Changes'}</span>
        </button>
      </div>

      {/* Status Alert */}
      {message && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '10px',
            padding: '12px 16px',
            borderRadius: '10px',
            backgroundColor: message.type === 'success' ? 'rgba(52, 211, 153, 0.12)' : 'rgba(248, 113, 113, 0.12)',
            border: `1px solid ${message.type === 'success' ? 'rgba(52, 211, 153, 0.35)' : 'rgba(248, 113, 113, 0.35)'}`,
            color: message.type === 'success' ? '#6EE7B7' : '#FCA5A5',
            fontSize: '13px',
            fontWeight: 500,
            marginBottom: '18px',
          }}
        >
          {message.type === 'success' ? <Check size={16} /> : <AlertCircle size={16} />}
          <span>{message.text}</span>
        </div>
      )}

      {/* Section 1: Tone Criteria via React Bits AnimatedList */}
      <div style={CARD_STYLE}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px', flexWrap: 'wrap', gap: '10px' }}>
          <div>
            <h2 style={{ fontSize: '16px', fontWeight: 600, margin: '0 0 3px 0', color: '#F8FAFC' }}>
              Tone Evaluation Criteria
            </h2>
            <p style={{ fontSize: '12.5px', color: '#94A3B8', margin: 0 }}>
              Click any criterion in the animated list to toggle whether it flags RED verdicts.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowAddModal(true)}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              padding: '7px 12px',
              borderRadius: '8px',
              border: '1px solid rgba(56, 189, 248, 0.35)',
              background: 'rgba(56, 189, 248, 0.12)',
              color: '#38BDF8',
              fontSize: '12.5px',
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            <Plus size={14} />
            <span>Add Criterion</span>
          </button>
        </div>

        <AnimatedList
          items={criteriaItems}
          theme="dark"
          accentColor="#38BDF8"
          frame={false}
          width="100%"
          maxHeight={320}
          showGradients={true}
          animation="pop"
          gap={8}
          onItemSelect={(_, index) => toggleCriterion(index)}
          renderItem={(item, idx, isSelected) => {
            const crit = config.tone.criteria[idx];
            const entry = typeof item === 'string' ? { title: item } : item;
            return (
              <div
                style={{
                  width: '100%',
                  boxSizing: 'border-box',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '12px',
                  padding: '12px 14px',
                  borderRadius: '10px',
                  background: crit?.enabled
                    ? 'rgba(56, 189, 248, 0.08)'
                    : 'rgba(255, 255, 255, 0.025)',
                  border: `1px solid ${
                    isSelected
                      ? 'rgba(56, 189, 248, 0.45)'
                      : crit?.enabled
                      ? 'rgba(56, 189, 248, 0.22)'
                      : 'rgba(255, 255, 255, 0.07)'
                  }`,
                }}
              >
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: '13.5px', fontWeight: 600, color: '#F8FAFC' }}>{entry.title}</div>
                  {entry.description && (
                    <div style={{ fontSize: '12px', color: '#94A3B8', marginTop: '2px' }}>{entry.description}</div>
                  )}
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexShrink: 0 }}>
                  <span
                    style={{
                      fontSize: '11px',
                      fontWeight: 700,
                      padding: '3px 8px',
                      borderRadius: '9999px',
                      background: crit?.enabled ? 'rgba(52, 211, 153, 0.16)' : 'rgba(148, 163, 184, 0.14)',
                      color: crit?.enabled ? '#34D399' : '#94A3B8',
                    }}
                  >
                    {crit?.enabled ? 'Active' : 'Muted'}
                  </span>
                  {crit?.custom && (
                    <button
                      type="button"
                      title="Delete criterion"
                      onClick={(e) => {
                        e.stopPropagation();
                        removeCriterion(idx);
                      }}
                      style={{
                        background: 'transparent',
                        border: 'none',
                        color: '#F87171',
                        cursor: 'pointer',
                        padding: '4px',
                        display: 'flex',
                        alignItems: 'center',
                      }}
                    >
                      <Trash2 size={14} />
                    </button>
                  )}
                </div>
              </div>
            );
          }}
        />
      </div>

      {/* Section 2: Sensitivity & Action Tracking */}
      <div style={CARD_STYLE}>
        <h2 style={{ fontSize: '16px', fontWeight: 600, margin: '0 0 12px 0', color: '#F8FAFC' }}>
          Sensitivity &amp; Action Attribution
        </h2>

        <div style={{ marginBottom: '18px' }}>
          <div style={{ fontSize: '12.5px', fontWeight: 600, color: '#CBD5E1', marginBottom: '8px' }}>
            Acoustic &amp; Tone Sensitivity
          </div>
          <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
            {(['low', 'medium', 'high'] as const).map((level) => {
              const active = config.tone.sensitivity === level;
              return (
                <button
                  key={level}
                  type="button"
                  onClick={() => setConfig({ ...config, tone: { ...config.tone, sensitivity: level } })}
                  style={{
                    padding: '8px 16px',
                    borderRadius: '8px',
                    border: `1px solid ${active ? 'rgba(56, 189, 248, 0.5)' : 'rgba(255, 255, 255, 0.1)'}`,
                    background: active ? 'rgba(56, 189, 248, 0.16)' : 'rgba(255, 255, 255, 0.03)',
                    color: active ? '#38BDF8' : '#CBD5E1',
                    fontSize: '13px',
                    fontWeight: active ? 700 : 500,
                    textTransform: 'capitalize',
                    cursor: 'pointer',
                  }}
                >
                  {level}
                </button>
              );
            })}
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '10px' }}>
          {(
            [
              { key: 'commitments', label: 'Explicit Commitments' },
              { key: 'follow_ups', label: 'Scheduled Follow-ups' },
              { key: 'information_promised', label: 'Information Promised' },
              { key: 'customer_tasks', label: 'Customer Action Requests' },
            ] as const
          ).map((item) => (
            <label
              key={item.key}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '9px',
                padding: '10px 12px',
                borderRadius: '9px',
                background: 'rgba(255, 255, 255, 0.03)',
                border: '1px solid rgba(255, 255, 255, 0.07)',
                fontSize: '13px',
                color: '#E2E8F0',
                cursor: 'pointer',
              }}
            >
              <input
                type="checkbox"
                checked={config.actions.types[item.key]}
                onChange={(e) =>
                  setConfig({
                    ...config,
                    actions: {
                      ...config.actions,
                      types: { ...config.actions.types, [item.key]: e.target.checked },
                    },
                  })
                }
                style={{ accentColor: '#38BDF8', width: '15px', height: '15px' }}
              />
              <span>{item.label}</span>
            </label>
          ))}
        </div>
      </div>

      {/* Section 3: Settings Form 6 — Danger Zone with Confirmations */}
      <div
        style={{
          ...CARD_STYLE,
          border: '1px solid rgba(239, 68, 68, 0.35)',
          marginBottom: 0,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '9px', marginBottom: '6px' }}>
          <ShieldAlert size={18} color="#F87171" />
          <h2 style={{ fontSize: '16px', fontWeight: 700, margin: 0, color: '#FCA5A5' }}>
            Danger Zone
          </h2>
        </div>
        <p style={{ fontSize: '12.5px', color: '#94A3B8', margin: '0 0 16px 0' }}>
          Irreversible workspace actions require explicit confirmation before execution.
        </p>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {/* Danger Row 1: Reset Profile */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '12px',
              padding: '14px',
              borderRadius: '10px',
              background: 'rgba(239, 68, 68, 0.05)',
              border: '1px solid rgba(239, 68, 68, 0.18)',
            }}
          >
            <div>
              <div style={{ fontSize: '13.5px', fontWeight: 600, color: '#F8FAFC' }}>
                Reset Evaluation Profile
              </div>
              <div style={{ fontSize: '12px', color: '#94A3B8', marginTop: '2px' }}>
                Revert all custom tone rules and sensitivity thresholds back to factory defaults.
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setConfirmText('');
                setDangerModal('reset_profile');
              }}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '8px 14px',
                borderRadius: '8px',
                border: '1px solid rgba(248, 113, 113, 0.4)',
                background: 'rgba(239, 68, 68, 0.14)',
                color: '#FCA5A5',
                fontSize: '12.5px',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              <RotateCcw size={14} />
              <span>Reset Defaults</span>
            </button>
          </div>

          {/* Danger Row 2: Clear Session */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '12px',
              padding: '14px',
              borderRadius: '10px',
              background: 'rgba(239, 68, 68, 0.05)',
              border: '1px solid rgba(239, 68, 68, 0.18)',
            }}
          >
            <div>
              <div style={{ fontSize: '13.5px', fontWeight: 600, color: '#F8FAFC' }}>
                Revoke Local Session
              </div>
              <div style={{ fontSize: '12px', color: '#94A3B8', marginTop: '2px' }}>
                Clear active JWT session tokens from this browser and require re-authentication.
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setConfirmText('');
                setDangerModal('clear_cache');
              }}
              style={{
                padding: '8px 14px',
                borderRadius: '8px',
                border: '1px solid rgba(248, 113, 113, 0.4)',
                background: 'rgba(239, 68, 68, 0.14)',
                color: '#FCA5A5',
                fontSize: '12.5px',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              Revoke Session
            </button>
          </div>

          {/* Danger Row 3: Delete Account */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '12px',
              padding: '14px',
              borderRadius: '10px',
              background: 'rgba(239, 68, 68, 0.08)',
              border: '1px solid rgba(239, 68, 68, 0.28)',
            }}
          >
            <div>
              <div style={{ fontSize: '13.5px', fontWeight: 600, color: '#FCA5A5' }}>
                Delete Account
              </div>
              <div style={{ fontSize: '12px', color: '#94A3B8', marginTop: '2px' }}>
                Permanently remove your local account credentials and terminate workspace access.
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setConfirmText('');
                setDangerModal('delete_account');
              }}
              style={{
                padding: '8px 14px',
                borderRadius: '8px',
                border: 'none',
                background: '#EF4444',
                color: '#FFFFFF',
                fontSize: '12.5px',
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              Delete Account
            </button>
          </div>
        </div>
      </div>

      {/* Add Custom Criterion Modal */}
      {showAddModal && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(0, 0, 0, 0.78)',
            backdropFilter: 'blur(8px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 1000,
            padding: '16px',
          }}
          onClick={() => setShowAddModal(false)}
        >
          <div
            style={{
              background: '#0F0F1A',
              border: '1px solid rgba(255, 255, 255, 0.14)',
              borderRadius: '16px',
              width: '100%',
              maxWidth: '420px',
              padding: '24px',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <h3 style={{ margin: '0 0 8px 0', fontSize: '16px', fontWeight: 700, color: '#F8FAFC' }}>
              Add Custom Criterion
            </h3>
            <p style={{ margin: '0 0 16px 0', fontSize: '13px', color: '#94A3B8' }}>
              Specify a behavioral criterion to evaluate (e.g. "Condescending", "Impatient").
            </p>
            <input
              type="text"
              placeholder="Criterion label..."
              value={newLabel}
              onChange={(e) => setNewLabel(e.target.value)}
              style={{
                width: '100%',
                padding: '10px 14px',
                borderRadius: '8px',
                background: 'rgba(255, 255, 255, 0.05)',
                border: '1px solid rgba(255, 255, 255, 0.14)',
                color: '#FFFFFF',
                fontSize: '14px',
                marginBottom: '18px',
                boxSizing: 'border-box',
                outline: 'none',
              }}
              autoFocus
            />
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                style={{
                  padding: '8px 14px',
                  borderRadius: '8px',
                  border: '1px solid rgba(255, 255, 255, 0.14)',
                  background: 'transparent',
                  color: '#CBD5E1',
                  fontSize: '13px',
                  cursor: 'pointer',
                }}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={addCustomCriterion}
                disabled={!newLabel.trim()}
                style={{
                  padding: '8px 16px',
                  borderRadius: '8px',
                  border: 'none',
                  background: '#38BDF8',
                  color: '#030712',
                  fontSize: '13px',
                  fontWeight: 700,
                  cursor: !newLabel.trim() ? 'not-allowed' : 'pointer',
                }}
              >
                Add Criterion
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Danger Zone Confirmation Modal */}
      {dangerModal && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(0, 0, 0, 0.82)',
            backdropFilter: 'blur(10px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 1000,
            padding: '16px',
          }}
          onClick={() => setDangerModal(null)}
        >
          <div
            style={{
              background: '#110D16',
              border: '1px solid rgba(239, 68, 68, 0.4)',
              borderRadius: '18px',
              width: '100%',
              maxWidth: '440px',
              padding: '24px',
              boxShadow: '0 24px 64px rgba(0, 0, 0, 0.85)',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#FCA5A5', fontWeight: 700, fontSize: '16px' }}>
                <AlertTriangle size={18} color="#EF4444" />
                <span>
                  {dangerModal === 'reset_profile'
                    ? 'Confirm Profile Reset'
                    : dangerModal === 'clear_cache'
                    ? 'Confirm Session Revocation'
                    : 'Confirm Account Deletion'}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setDangerModal(null)}
                style={{ background: 'transparent', border: 'none', color: '#94A3B8', cursor: 'pointer' }}
              >
                <X size={18} />
              </button>
            </div>

            <p style={{ fontSize: '13px', color: '#CBD5E1', lineHeight: 1.55, margin: '0 0 16px 0' }}>
              {dangerModal === 'reset_profile'
                ? 'This will remove all custom tone evaluation criteria and reset sensitivity to Medium.'
                : dangerModal === 'clear_cache'
                ? 'You will be signed out immediately and redirected to the sign-in screen.'
                : 'This will permanently delete your local account profile and sign you out.'}
            </p>

            {requiredKeyword && (
              <div style={{ marginBottom: '18px' }}>
                <label style={{ display: 'block', fontSize: '12px', color: '#94A3B8', marginBottom: '6px' }}>
                  Type <strong style={{ color: '#FCA5A5' }}>{requiredKeyword}</strong> to confirm:
                </label>
                <input
                  type="text"
                  value={confirmText}
                  onChange={(e) => setConfirmText(e.target.value)}
                  placeholder={requiredKeyword}
                  autoFocus
                  style={{
                    width: '100%',
                    padding: '9px 12px',
                    borderRadius: '8px',
                    background: 'rgba(0, 0, 0, 0.45)',
                    border: '1px solid rgba(239, 68, 68, 0.4)',
                    color: '#FFFFFF',
                    fontSize: '13.5px',
                    outline: 'none',
                    boxSizing: 'border-box',
                  }}
                />
              </div>
            )}

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
              <button
                type="button"
                onClick={() => setDangerModal(null)}
                style={{
                  padding: '8px 14px',
                  borderRadius: '8px',
                  border: '1px solid rgba(255, 255, 255, 0.14)',
                  background: 'transparent',
                  color: '#CBD5E1',
                  fontSize: '13px',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!confirmReady || saving}
                onClick={() => {
                  if (dangerModal === 'reset_profile') handleResetConfirmed();
                  else if (dangerModal === 'clear_cache') handleClearCacheConfirmed();
                  else handleDeleteAccountConfirmed();
                }}
                style={{
                  padding: '8px 16px',
                  borderRadius: '8px',
                  border: 'none',
                  background: confirmReady ? '#EF4444' : 'rgba(239, 68, 68, 0.35)',
                  color: '#FFFFFF',
                  fontSize: '13px',
                  fontWeight: 700,
                  cursor: confirmReady ? 'pointer' : 'not-allowed',
                }}
              >
                Confirm Action
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

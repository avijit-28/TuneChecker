import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { DropZone } from '../components/upload/DropZone';
import { FileCard } from '../components/upload/FileCard';
import { apiRequest } from '../api/client';
import { Sliders, ShieldCheck, Trash2, Sparkles, Headphones, Settings2, Database } from 'lucide-react';
import './ResultsPage.css';

export const UploadPage: React.FC = () => {
  const [file, setFile] = useState<File | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [languageMode, setLanguageMode] = useState<'hinglish' | 'english' | 'hindi' | 'auto'>('hinglish');
  const [forceReanalyze, setForceReanalyze] = useState(false);
  const [isClearingCache, setIsClearingCache] = useState(false);
  const [cacheMessage, setCacheMessage] = useState<string | null>(null);
  const [settingsInfo, setSettingsInfo] = useState<{ version: number; sensitivity: string; criteriaCount: number } | null>(null);

  const navigate = useNavigate();

  useEffect(() => {
    apiRequest<{ version: number; sensitivity: string; config: any }>('/settings')
      .then((data) => {
        const enabled = data.config?.tone?.criteria?.filter((c: any) => c.enabled)?.length || 3;
        setSettingsInfo({
          version: data.version,
          sensitivity: data.sensitivity,
          criteriaCount: enabled,
        });
      })
      .catch(() => {});
  }, []);

  const handleUpload = async () => {
    if (!file) return;
    setIsUploading(true);
    setUploadError(null);

    const formData = new FormData();
    formData.append('file', file);
    formData.append('language_mode', languageMode);
    if (forceReanalyze) {
      formData.append('force_reanalyze', 'true');
    }

    try {
      const response = await fetch('/api/v1/calls', {
        method: 'POST',
        headers: {
          Accept: 'application/json',
        },
        body: formData,
      });

      if (!response.ok) {
        let errData;
        try {
          errData = await response.json();
        } catch {
          errData = { error: { message: response.statusText } };
        }
        throw new Error(errData?.error?.message || 'Upload failed');
      }

      const data = await response.json();
      navigate(`/app/calls/${data.id}/processing`);
    } catch (err: any) {
      setUploadError(err.message || 'An error occurred during upload.');
      setIsUploading(false);
    }
  };

  const handleClearCache = async () => {
    setIsClearingCache(true);
    setCacheMessage(null);
    try {
      const res = await apiRequest<{ cleared_entries: number }>('/calls/cache/clear', {
        method: 'POST',
      });
      setCacheMessage(
        res.cleared_entries > 0
          ? `Cleared ${res.cleared_entries} cached fingerprint(s). Next upload will run fresh.`
          : 'Fingerprint cache is already empty.'
      );
    } catch (err: any) {
      setCacheMessage(err?.message || 'Failed to clear cache.');
    } finally {
      setIsClearingCache(false);
    }
  };

  return (
    <div className="results-dark-scope" style={{ maxWidth: '1080px', margin: '0 auto', paddingBottom: '28px' }}>
      {/* Studio Header */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '14px',
          marginBottom: '22px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
          <div
            style={{
              width: '44px',
              height: '44px',
              borderRadius: '12px',
              background: 'linear-gradient(135deg, rgba(99, 102, 241, 0.22), rgba(56, 189, 248, 0.16))',
              border: '1px solid rgba(129, 140, 248, 0.32)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#A5B4FC',
              flexShrink: 0,
            }}
          >
            <Headphones size={21} />
          </div>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
              <h1 style={{ fontSize: '23px', fontWeight: 800, margin: 0, color: '#F8FAFC', letterSpacing: '-0.02em' }}>
                Audit New Sales Call
              </h1>
              <span
                style={{
                  fontSize: '10.5px',
                  fontWeight: 700,
                  textTransform: 'uppercase',
                  letterSpacing: '0.06em',
                  padding: '3px 9px',
                  borderRadius: '999px',
                  background: 'rgba(56, 189, 248, 0.14)',
                  border: '1px solid rgba(56, 189, 248, 0.3)',
                  color: '#38BDF8',
                }}
              >
                2-Layer Prosody + STT
              </span>
            </div>
            <p style={{ margin: '4px 0 0 0', fontSize: '13px', color: 'var(--color-text-tertiary)' }}>
              Upload a call recording or capture live microphone audio for speaker diarization, tone verdicts, and verbatim evidence.
            </p>
          </div>
        </div>
      </div>

      {/* 2-Column Studio Grid */}
      <div className="upload-studio-grid">
        {/* LEFT COLUMN: DropZone + File Card + Error */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', minWidth: 0 }}>
          <div
            style={{
              padding: '18px',
              borderRadius: '16px',
              background: 'var(--color-surface)',
              backdropFilter: 'blur(4px)',
              border: '1px solid var(--color-border)',
            }}
          >
            <DropZone onFileSelect={setFile} disabled={isUploading} />
          </div>

          {file && (
            <div
              style={{
                padding: '16px',
                borderRadius: '16px',
                background: 'var(--color-surface)',
                backdropFilter: 'blur(4px)',
                border: '1px solid rgba(129, 140, 248, 0.25)',
              }}
            >
              <FileCard
                file={file}
                onRemove={() => setFile(null)}
                onUpload={handleUpload}
                isUploading={isUploading}
              />
              <div style={{ marginTop: '12px', paddingTop: '10px', borderTop: '1px solid var(--color-divider)' }}>
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '12.5px', color: 'var(--color-text-secondary)' }}>
                  <input
                    type="checkbox"
                    checked={forceReanalyze}
                    onChange={(e) => setForceReanalyze(e.target.checked)}
                    style={{ cursor: 'pointer', accentColor: 'var(--color-primary)' }}
                  />
                  <span>Force fresh re-analysis (bypass instant audio fingerprint cache)</span>
                </label>
              </div>
            </div>
          )}

          {uploadError && (
            <div
              style={{
                padding: '12px 16px',
                borderRadius: '12px',
                backgroundColor: 'var(--error-bg)',
                color: 'var(--error-fg)',
                border: '1px solid var(--error-border)',
                fontSize: '13px',
              }}
            >
              {uploadError}
            </div>
          )}
        </div>

        {/* RIGHT COLUMN: Profile, Dialect Mode, Cache & Privacy */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', minWidth: 0 }}>
          {/* Active Profile Card */}
          <div
            style={{
              padding: '16px 18px',
              backgroundColor: 'var(--color-surface)',
              backdropFilter: 'blur(4px)',
              borderRadius: '16px',
              border: '1px solid var(--color-border)',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '10px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Sliders size={15} color="#A5B4FC" />
                <span style={{ fontSize: '13.5px', fontWeight: 700, color: '#F8FAFC' }}>Audit Profile</span>
              </div>
              <button
                type="button"
                onClick={() => navigate('/app/settings')}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '4px',
                  fontSize: '11.5px',
                  fontWeight: 600,
                  color: '#38BDF8',
                  background: 'transparent',
                  border: 'none',
                  cursor: 'pointer',
                  padding: 0,
                }}
              >
                <Settings2 size={12} />
                Configure
              </button>
            </div>
            {settingsInfo ? (
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px', flexWrap: 'wrap' }}>
                <span style={{ fontSize: '12.5px', color: 'var(--color-text-secondary)' }}>
                  Profile <strong style={{ color: '#F8FAFC' }}>v{settingsInfo.version}</strong> · {settingsInfo.criteriaCount} criteria
                </span>
                <span
                  style={{
                    padding: '3px 9px',
                    borderRadius: '999px',
                    backgroundColor: 'var(--color-primary-subtle)',
                    border: '1px solid var(--color-primary-border)',
                    color: '#C7D2FE',
                    fontWeight: 700,
                    fontSize: '11px',
                    textTransform: 'capitalize',
                  }}
                >
                  {settingsInfo.sensitivity} Sensitivity
                </span>
              </div>
            ) : (
              <span style={{ fontSize: '12px', color: 'var(--color-text-tertiary)' }}>Loading active profile...</span>
            )}
          </div>

          {/* Transcription Language / Dialect Selector */}
          <div
            style={{
              padding: '16px 18px',
              backgroundColor: 'var(--color-surface)',
              backdropFilter: 'blur(4px)',
              borderRadius: '16px',
              border: '1px solid var(--color-border)',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Sparkles size={15} color="#38BDF8" />
                <span style={{ fontSize: '13.5px', fontWeight: 700, color: '#F8FAFC' }}>
                  Transcription Mode
                </span>
              </div>
              <span style={{ fontSize: '11px', color: 'var(--color-text-tertiary)' }}>Output dialect</span>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '8px' }}>
              {[
                { id: 'hinglish', label: '🌟 Hinglish', desc: 'Roman Hindi' },
                { id: 'english', label: '🇬🇧 English', desc: 'Translated' },
                { id: 'hindi', label: '🇮🇳 हिंदी', desc: 'Devanagari' },
                { id: 'auto', label: '🌐 Auto', desc: 'Auto Detect' },
              ].map((item) => {
                const active = languageMode === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setLanguageMode(item.id as any)}
                    style={{
                      padding: '10px 12px',
                      borderRadius: '10px',
                      border: active ? '1.5px solid #818CF8' : '1px solid var(--color-border)',
                      backgroundColor: active ? 'rgba(99, 102, 241, 0.16)' : 'rgba(255, 255, 255, 0.03)',
                      color: active ? '#E0E7FF' : 'var(--color-text-secondary)',
                      cursor: 'pointer',
                      textAlign: 'left',
                      transition: 'all 0.15s ease',
                    }}
                  >
                    <div style={{ fontWeight: 700, fontSize: '12.5px' }}>{item.label}</div>
                    <div style={{ fontSize: '11px', color: active ? '#A5B4FC' : '#64748B', marginTop: '2px' }}>
                      {item.desc}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Cache & Privacy Card */}
          <div
            style={{
              padding: '16px 18px',
              backgroundColor: 'var(--color-surface)',
              backdropFilter: 'blur(4px)',
              borderRadius: '16px',
              border: '1px solid var(--color-border)',
              display: 'flex',
              flexDirection: 'column',
              gap: '12px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Database size={15} color="#94A3B8" />
                <span style={{ fontSize: '13px', fontWeight: 700, color: '#F8FAFC' }}>Fingerprint Cache</span>
              </div>
              <button
                type="button"
                onClick={handleClearCache}
                disabled={isClearingCache || isUploading}
                className="results-action-btn"
                style={{ padding: '5px 10px', fontSize: '11.5px', opacity: isClearingCache || isUploading ? 0.6 : 1 }}
              >
                <Trash2 size={13} />
                {isClearingCache ? 'Clearing...' : 'Clear Cache'}
              </button>
            </div>
            <div style={{ fontSize: '12px', color: 'var(--color-text-tertiary)', lineHeight: 1.45 }}>
              {cacheMessage ? (
                <span style={{ color: '#A5B4FC', fontWeight: 500 }}>{cacheMessage}</span>
              ) : (
                <span>Duplicate audio files reuse cached verdicts unless cleared or forced.</span>
              )}
            </div>

            <div
              style={{
                paddingTop: '10px',
                borderTop: '1px solid var(--color-divider)',
                display: 'flex',
                gap: '10px',
                alignItems: 'flex-start',
              }}
            >
              <ShieldCheck size={17} color="#34D399" style={{ flexShrink: 0, marginTop: '2px' }} />
              <div style={{ fontSize: '11.5px', color: 'var(--color-text-tertiary)', lineHeight: 1.45 }}>
                <strong style={{ color: '#CBD5E1' }}>Private Processing:</strong> Audio &amp; transcripts remain isolated inside your workspace.
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

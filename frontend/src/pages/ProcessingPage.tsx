import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import type { StageInfo } from '../components/processing/Stepper';
import { Pipeline, type PipelineStep, type PipelineEdge, type PipelineNodeStatus } from '../components/Pipeline/Pipeline';
import AnimatedList, { type AnimatedListItem } from '../components/AnimatedList/AnimatedList';
import { apiRequest } from '../api/client';
import {
  AlertOctagon,
  ArrowLeft,
  ArrowRight,
  FileAudio,
  Clock,
  HardDrive,
  Sparkles,
  CheckCircle2,
  Play,
  Pause,
  Volume2,
  Info,
  Terminal,
  Headphones,
  MessageSquareText,
  RotateCcw,
  Workflow,
  AudioWaveform,
  Mic,
  Users,
  ShieldCheck,
} from 'lucide-react';

interface CallStatusData {
  call_id: string;
  filename?: string | null;
  size_bytes?: number | null;
  duration_ms?: number | null;
  current_activity?: string | null;
  started_at?: string | null;
  status: string;
  status_group: string;
  current_stage: string | null;
  completed_stages: number;
  total_stages: number;
  stages: StageInfo[];
  failure?: {
    stage: string;
    code: string;
    message: string;
    retryable: boolean;
  } | null;
}

interface TranscriptUtterance {
  id?: string | number;
  speaker?: string;
  speaker_label?: string;
  text: string;
  start_ms?: number;
  end_ms?: number;
}

interface TranscriptSpeaker {
  label: string;
  role: string;
}

const WAVEFORM_BARS = [
  24, 42, 65, 38, 82, 54, 70, 92, 48, 60, 88, 35, 76, 62, 95, 50, 40, 74, 86, 44,
  58, 78, 34, 68, 90, 52, 62, 46, 80, 56, 42, 70, 36, 64, 48, 30,
];

const FROSTED_CARD: React.CSSProperties = {
  background: 'rgba(12, 12, 20, 0.50)',
  backdropFilter: 'blur(2px)',
  WebkitBackdropFilter: 'blur(2px)',
  border: '1px solid rgba(255, 255, 255, 0.08)',
  borderRadius: '16px',
};

const STAGE_META: Record<string, { label: string; description: string; icon: React.ReactNode; column?: number }> = {
  validation: {
    label: 'Validation',
    description: 'Audio format & limits check',
    icon: <AudioWaveform size={14} />,
    column: 0,
  },
  audio_prep: {
    label: 'Audio Prep',
    description: '16kHz mono WAV & VAD',
    icon: <AudioWaveform size={14} />,
    column: 0,
  },
  transcription: {
    label: 'Transcription',
    description: 'Whisper Hinglish / EN',
    icon: <Mic size={14} />,
    column: 1,
  },
  speaker_identification: {
    label: 'Speaker ID',
    description: 'Rep & customer diarization',
    icon: <Users size={14} />,
    column: 2,
  },
  diarization: {
    label: 'Diarization',
    description: 'Speaker separation',
    icon: <Users size={14} />,
    column: 2,
  },
  acoustics: {
    label: 'Voice Acoustics',
    description: 'Pitch, jitter & energy',
    icon: <Headphones size={14} />,
    column: 2,
  },
  tone_analysis: {
    label: 'Tone Audit',
    description: 'LLM + Verbatim spans',
    icon: <ShieldCheck size={14} />,
    column: 2,
  },
  evidence_extraction: {
    label: 'Evidence Extraction',
    description: 'Exact quote span matching',
    icon: <MessageSquareText size={14} />,
    column: 3,
  },
  action_items: {
    label: 'Action Items',
    description: 'Follow-ups & commitments',
    icon: <Sparkles size={14} />,
    column: 3,
  },
  completion: {
    label: 'Completion',
    description: 'Final verdict & audit report',
    icon: <CheckCircle2 size={14} />,
    column: 4,
  },
};

const DAG_EDGES: PipelineEdge[] = [
  ['validation', 'transcription'],
  ['audio_prep', 'transcription'],
  ['transcription', 'speaker_identification'],
  ['transcription', 'diarization'],
  ['transcription', 'tone_analysis'],
  ['transcription', 'acoustics'],
  ['speaker_identification', 'action_items'],
  ['diarization', 'action_items'],
  ['tone_analysis', 'evidence_extraction'],
  ['tone_analysis', 'action_items'],
  ['acoustics', 'evidence_extraction'],
  ['evidence_extraction', 'completion'],
  ['action_items', 'completion'],
];

function formatTimeSec(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

function formatHMS(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const rem = s % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

function parseUtcMs(iso?: string | null): number | null {
  if (!iso) return null;
  const d = new Date(iso.endsWith('Z') || iso.includes('+') ? iso : `${iso}Z`);
  const t = d.getTime();
  return Number.isNaN(t) ? null : t;
}

function formatLogTime(iso?: string | null): string {
  if (!iso) return '--:--:--';
  const d = new Date(iso.endsWith('Z') ? iso : `${iso}Z`);
  if (Number.isNaN(d.getTime())) return '--:--:--';
  return d.toTimeString().slice(0, 8);
}

function mapStageStatus(status: string): PipelineNodeStatus {
  if (status === 'succeeded') return 'completed';
  if (status === 'running') return 'in_progress';
  if (status === 'failed') return 'failed';
  return 'pending';
}

export const ProcessingPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [statusData, setStatusData] = useState<CallStatusData | null>(null);
  const [utterances, setUtterances] = useState<TranscriptUtterance[]>([]);
  const [speakers, setSpeakers] = useState<TranscriptSpeaker[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [isRetrying, setIsRetrying] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);

  // Track whether this session actually observed in-progress execution
  const wasInProgressRef = useRef(false);

  // Audio playback state
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [audioDuration, setAudioDuration] = useState(0);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [volume, setVolume] = useState(0.85);

  useEffect(() => {
    if (!id) return;

    let isMounted = true;
    let timerId: ReturnType<typeof setTimeout> | null = null;

    const pollStatus = async () => {
      try {
        const data = await apiRequest<CallStatusData>(`/calls/${id}/status`);
        if (!isMounted) return;
        setStatusData(data);
        setError(null);

        if (data.status_group === 'in_progress') {
          wasInProgressRef.current = true;
          timerId = setTimeout(pollStatus, 2000);
        } else if ((data.status === 'complete' || data.status === 'partial') && wasInProgressRef.current) {
          timerId = setTimeout(() => {
            if (isMounted) navigate(`/app/calls/${id}`, { replace: true });
          }, 1500);
        }
      } catch (err: any) {
        if (!isMounted) return;
        setError(err?.message || 'Failed to check call status');
        timerId = setTimeout(pollStatus, 4000);
      }
    };

    pollStatus();

    return () => {
      isMounted = false;
      if (timerId) clearTimeout(timerId);
    };
  }, [id, navigate]);

  // Fetch transcript utterances when transcription is running or done
  useEffect(() => {
    if (!id || !statusData) return;
    const txStage = statusData.stages.find((s) => s.stage === 'transcription');
    if (!txStage || (txStage.status !== 'succeeded' && txStage.status !== 'running' && statusData.status !== 'complete')) {
      return;
    }

    let cancelled = false;
    apiRequest<{ utterances?: TranscriptUtterance[]; speakers?: TranscriptSpeaker[] }>(`/calls/${id}/transcript`)
      .then((res) => {
        if (!cancelled) {
          if (Array.isArray(res?.utterances)) setUtterances(res.utterances);
          if (Array.isArray(res?.speakers)) setSpeakers(res.speakers);
        }
      })
      .catch(() => {
        // Transcript may not be committed yet while stage is running
      });

    return () => {
      cancelled = true;
    };
  }, [id, statusData]);

  // Compute & live-tick elapsed seconds from real stage/call timestamps
  useEffect(() => {
    if (!statusData) return;

    const startTimes = [
      parseUtcMs(statusData.started_at),
      ...statusData.stages.map((s) => parseUtcMs(s.started_at)),
    ].filter((t): t is number => t !== null);

    const endTimes = statusData.stages
      .map((s) => parseUtcMs(s.finished_at) ?? parseUtcMs(s.started_at))
      .filter((t): t is number => t !== null);

    const earliest = startTimes.length > 0 ? Math.min(...startTimes) : null;

    if (statusData.status_group === 'in_progress') {
      const updateLive = () => {
        if (earliest !== null) {
          setElapsedSec(Math.max(0, Math.floor((Date.now() - earliest) / 1000)));
        } else {
          setElapsedSec((prev) => prev + 1);
        }
      };
      updateLive();
      const tick = setInterval(updateLive, 1000);
      return () => clearInterval(tick);
    }

    // Completed or failed: sum stage durations or span between earliest start and latest finish
    let totalMs = 0;
    for (const s of statusData.stages) {
      const sStart = parseUtcMs(s.started_at);
      const sEnd = parseUtcMs(s.finished_at);
      if (sStart !== null && sEnd !== null && sEnd >= sStart) {
        totalMs += sEnd - sStart;
      }
    }
    if (totalMs <= 0 && earliest !== null && endTimes.length > 0) {
      totalMs = Math.max(0, Math.max(...endTimes) - earliest);
    }
    if (totalMs > 0) {
      setElapsedSec(Math.max(1, Math.round(totalMs / 1000)));
    }
  }, [statusData]);

  const handleRetry = async (stageName: string) => {
    if (!id) return;
    setIsRetrying(true);
    try {
      await apiRequest(`/calls/${id}/retry`, {
        method: 'POST',
        body: JSON.stringify({ stage: stageName }),
      });
      const data = await apiRequest<CallStatusData>(`/calls/${id}/status`);
      setStatusData(data);
    } catch (err: any) {
      setError(err?.message || 'Retry failed');
    } finally {
      setIsRetrying(false);
    }
  };

  const togglePlay = () => {
    const el = audioRef.current;
    if (!el) return;
    if (isPlaying) {
      el.pause();
    } else {
      el.play().catch(() => {});
    }
  };

  const cycleSpeed = () => {
    const speeds = [1, 1.25, 1.5, 2];
    const next = speeds[(speeds.indexOf(playbackRate) + 1) % speeds.length];
    setPlaybackRate(next);
    if (audioRef.current) audioRef.current.playbackRate = next;
  };

  const progressPct =
    statusData && statusData.total_stages > 0
      ? Math.round((statusData.completed_stages / statusData.total_stages) * 100)
      : 0;
  const isComplete = statusData?.status === 'complete' || statusData?.status === 'partial';

  const totalDurSec =
    audioDuration > 0
      ? audioDuration
      : statusData?.duration_ms
      ? statusData.duration_ms / 1000
      : 0;
  const playProgressRatio = totalDurSec > 0 ? Math.min(1, currentTime / totalDurSec) : 0;

  const fileExt = useMemo(() => {
    const name = statusData?.filename || '';
    const dot = name.lastIndexOf('.');
    return dot >= 0 ? name.slice(dot + 1).toUpperCase() : 'AUDIO';
  }, [statusData?.filename]);

  const pipelineSteps: PipelineStep[] = useMemo(() => {
    if (!statusData) return [];
    return statusData.stages.map((st, idx) => {
      const meta = STAGE_META[st.stage] || {
        label: st.stage.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()),
        description: st.message || 'Pipeline stage',
        icon: <Workflow size={14} />,
        column: idx,
      };
      const metric =
        st.status === 'succeeded'
          ? '100%'
          : st.status === 'running'
          ? 'Active'
          : st.status === 'failed'
          ? 'Error'
          : 'Waiting';
      return {
        id: st.stage,
        label: meta.label,
        description: st.message || meta.description,
        status: mapStageStatus(st.status),
        metric,
        icon: meta.icon,
        column: meta.column,
      };
    });
  }, [statusData]);

  const pipelineEdges: PipelineEdge[] = useMemo(() => {
    const ids = new Set(pipelineSteps.map((s) => s.id));
    return DAG_EDGES.filter(([from, to]) => ids.has(from) && ids.has(to));
  }, [pipelineSteps]);

  const liveLogs = useMemo(() => {
    if (!statusData) return [];
    const entries: { time: string; text: string; tone: 'success' | 'active' | 'error' }[] = [
      {
        time: formatLogTime(statusData.started_at),
        text: 'File uploaded & queued for 2-layer audit.',
        tone: 'success',
      },
    ];
    for (const st of statusData.stages) {
      if (st.status === 'succeeded') {
        entries.push({
          time: formatLogTime(st.finished_at || st.started_at),
          text: st.message || `${st.stage.replace(/_/g, ' ')} completed.`,
          tone: 'success',
        });
      } else if (st.status === 'running') {
        entries.push({
          time: formatLogTime(st.started_at),
          text: statusData.current_activity || `Running ${st.stage.replace(/_/g, ' ')}...`,
          tone: 'active',
        });
      } else if (st.status === 'failed') {
        entries.push({
          time: formatLogTime(st.finished_at || st.started_at),
          text: st.message || `${st.stage.replace(/_/g, ' ')} failed.`,
          tone: 'error',
        });
      }
    }
    return entries.slice(-6);
  }, [statusData]);

  const transcriptFeedItems: AnimatedListItem[] = useMemo(() => {
    if (utterances.length > 0) {
      const roleMap: Record<string, string> = {};
      speakers.forEach((s) => {
        roleMap[s.label] = s.role;
      });

      return utterances.map((u, idx) => {
        const rawSpeaker = u.speaker_label || u.speaker || `Speaker ${(idx % 2) + 1}`;
        const assignedRole = (roleMap[rawSpeaker] || '').toLowerCase();
        const speakerLabel = rawSpeaker.toUpperCase();
        const isRep =
          assignedRole.includes('rep') ||
          speakerLabel.includes('REP') ||
          speakerLabel.includes('AGENT') ||
          speakerLabel === 'SPEAKER_00' ||
          speakerLabel === 'SPEAKER A' ||
          speakerLabel === 'SPEAKER_A';
        const displaySpeakerName = isRep
          ? `Sales Rep (Speaker ${rawSpeaker})`
          : `Customer (Speaker ${rawSpeaker})`;
        return {
          id: u.id ?? `utt-${idx}`,
          icon: (
            <span
              style={{
                fontSize: '10px',
                fontWeight: 700,
                padding: '2px 6px',
                borderRadius: '6px',
                backgroundColor: isRep ? 'rgba(99, 102, 241, 0.22)' : 'rgba(16, 185, 129, 0.2)',
                color: isRep ? '#A5B4FC' : '#6EE7B7',
                border: `1px solid ${isRep ? 'rgba(129, 140, 248, 0.3)' : 'rgba(52, 211, 153, 0.3)'}`,
              }}
            >
              {isRep ? 'REP' : 'CUST'}
            </span>
          ),
          title: displaySpeakerName,
          description: u.text,
          meta: u.start_ms != null ? formatTimeSec(u.start_ms / 1000) : `#${idx + 1}`,
        };
      });
    }

    if (!statusData) return [];

    // While transcription is still running, stream live stage telemetry cards into AnimatedList
    return statusData.stages.map((st) => {
      const meta = STAGE_META[st.stage];
      const statusText =
        st.status === 'succeeded'
          ? 'Completed & verified'
          : st.status === 'running'
          ? statusData.current_activity || 'Processing audio stream...'
          : st.status === 'failed'
          ? st.message || 'Stage encountered an error'
          : 'Queued in pipeline';

      return {
        id: `stage-feed-${st.stage}`,
        icon: meta?.icon || <MessageSquareText className="w-4 h-4 text-indigo-300" />,
        title: meta?.label || st.stage.replace(/_/g, ' '),
        description: st.message || statusText,
        meta: st.status === 'running' ? 'LIVE' : st.status.toUpperCase(),
      };
    });
  }, [utterances, speakers, statusData]);

  const failedStage = statusData?.stages.find((s) => s.status === 'failed');

  return (
    <div style={{ maxWidth: '100%', margin: '0 auto', paddingBottom: '28px' }}>
      {/* Top Header */}
      <div
        style={{
          marginBottom: '20px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '12px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '14px', minWidth: 0 }}>
          <div
            style={{
              width: '44px',
              height: '44px',
              borderRadius: '12px',
              background: 'linear-gradient(135deg, rgba(99, 102, 241, 0.2), rgba(139, 92, 246, 0.2))',
              border: '1px solid rgba(99, 102, 241, 0.35)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#A5B4FC',
              flexShrink: 0,
            }}
          >
            <Headphones size={22} />
          </div>
          <div style={{ minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
              <h1
                style={{
                  fontSize: '24px',
                  fontWeight: 800,
                  margin: 0,
                  color: '#F8FAFC',
                  letterSpacing: '-0.02em',
                }}
              >
                Auditing Sales Call
              </h1>
              {statusData && (
                <span
                  style={{
                    fontSize: '11px',
                    fontWeight: 700,
                    textTransform: 'uppercase',
                    letterSpacing: '0.05em',
                    padding: '3px 10px',
                    borderRadius: '999px',
                    backgroundColor: isComplete
                      ? 'rgba(16, 185, 129, 0.16)'
                      : statusData.status === 'failed'
                      ? 'rgba(244, 63, 94, 0.16)'
                      : 'rgba(99, 102, 241, 0.18)',
                    color: isComplete
                      ? '#34D399'
                      : statusData.status === 'failed'
                      ? '#FB7185'
                      : '#A5B4FC',
                    border: `1px solid ${
                      isComplete
                        ? 'rgba(52, 211, 153, 0.35)'
                        : statusData.status === 'failed'
                        ? 'rgba(251, 113, 133, 0.35)'
                        : 'rgba(129, 140, 248, 0.35)'
                    }`,
                  }}
                >
                  {statusData.status}
                </span>
              )}
            </div>
            <p
              style={{
                margin: '3px 0 0 0',
                fontSize: '12.5px',
                color: '#94A3B8',
                wordBreak: 'break-all',
              }}
            >
              Call ID:{' '}
              <code
                style={{
                  backgroundColor: 'rgba(255, 255, 255, 0.06)',
                  color: '#E2E8F0',
                  padding: '2px 6px',
                  borderRadius: '4px',
                }}
              >
                {id}
              </code>
            </p>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={() => navigate('/app/history')}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              background: 'rgba(12, 12, 20, 0.55)',
              backdropFilter: 'blur(2px)',
              border: '1px solid rgba(255, 255, 255, 0.12)',
              padding: '8px 14px',
              borderRadius: '10px',
              fontSize: '13px',
              fontWeight: 600,
              color: '#E2E8F0',
              cursor: 'pointer',
            }}
          >
            <ArrowLeft size={15} />
            Back to History
          </button>

          {isComplete && (
            <button
              type="button"
              onClick={() => navigate(`/app/calls/${id}`)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                background: 'linear-gradient(135deg, #6366F1 0%, #8B5CF6 100%)',
                border: 'none',
                padding: '8px 16px',
                borderRadius: '10px',
                fontSize: '13px',
                fontWeight: 600,
                color: '#fff',
                cursor: 'pointer',
              }}
            >
              View Report
              <ArrowRight size={15} />
            </button>
          )}
        </div>
      </div>

      {error && (
        <div
          style={{
            marginBottom: '20px',
            padding: '14px 16px',
            borderRadius: '12px',
            backgroundColor: 'rgba(244, 63, 94, 0.14)',
            color: '#FDA4AF',
            border: '1px solid rgba(244, 63, 94, 0.35)',
            display: 'flex',
            alignItems: 'center',
            gap: '10px',
            fontSize: '13px',
          }}
        >
          <AlertOctagon size={18} />
          <span>{error}</span>
        </div>
      )}

      {!statusData && !error && (
        <div style={{ ...FROSTED_CARD, padding: '32px', textAlign: 'center', color: '#94A3B8', fontSize: '14px' }}>
          Connecting to live audit pipeline...
        </div>
      )}

      {statusData && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
          {/* Full-Width Pipeline Workflow Graph Card */}
          <div style={{ ...FROSTED_CARD, padding: '18px 20px' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px', gap: '10px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Workflow size={16} color="#38BDF8" />
                <span style={{ fontSize: '14px', fontWeight: 700, color: '#F8FAFC' }}>
                  Audit Pipeline Flow
                </span>
              </div>
              <span style={{ fontSize: '11.5px', color: '#94A3B8' }}>
                {statusData.completed_stages}/{statusData.total_stages} stages synced
              </span>
            </div>

            <Pipeline steps={pipelineSteps} edges={pipelineEdges} />

            {failedStage && (
              <div
                style={{
                  marginTop: '12px',
                  padding: '10px 14px',
                  borderRadius: '10px',
                  backgroundColor: 'rgba(244, 63, 94, 0.12)',
                  border: '1px solid rgba(244, 63, 94, 0.3)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '10px',
                  flexWrap: 'wrap',
                }}
              >
                <span style={{ fontSize: '12.5px', color: '#FDA4AF' }}>
                  Stage <strong>{failedStage.stage.replace(/_/g, ' ')}</strong> failed: {failedStage.message || statusData.failure?.message || 'Unexpected error'}
                </span>
                <button
                  type="button"
                  disabled={isRetrying}
                  onClick={() => handleRetry(failedStage.stage)}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    padding: '6px 12px',
                    borderRadius: '8px',
                    border: '1px solid rgba(251, 113, 133, 0.4)',
                    backgroundColor: 'rgba(244, 63, 94, 0.2)',
                    color: '#FFE4E6',
                    fontSize: '12px',
                    fontWeight: 600,
                    cursor: isRetrying ? 'not-allowed' : 'pointer',
                  }}
                >
                  <RotateCcw size={13} />
                  {isRetrying ? 'Retrying...' : 'Retry Stage'}
                </button>
              </div>
            )}
          </div>

          <div
            className="processing-grid"
            style={{
              display: 'grid',
              gridTemplateColumns: 'minmax(0, 1.55fr) minmax(280px, 0.95fr)',
              gap: '18px',
              alignItems: 'stretch',
            }}
          >
            {/* LEFT COLUMN: Hero Progress + Live Transcribed Text */}
            <div style={{ minWidth: 0, height: '100%', display: 'flex', flexDirection: 'column', gap: '16px' }}>
            {/* Hero File & Progress Card */}
            <div style={{ ...FROSTED_CARD, padding: '20px 22px' }}>
              <div
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: '14px',
                  marginBottom: '16px',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '14px', minWidth: 0 }}>
                  <div
                    style={{
                      width: '46px',
                      height: '46px',
                      borderRadius: '12px',
                      backgroundColor: 'rgba(99, 102, 241, 0.16)',
                      border: '1px solid rgba(99, 102, 241, 0.3)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0,
                    }}
                  >
                    <FileAudio size={22} color="#A5B4FC" />
                  </div>
                  <div style={{ minWidth: 0 }}>
                    <div
                      style={{
                        fontSize: '15.5px',
                        fontWeight: 700,
                        color: '#F8FAFC',
                        wordBreak: 'break-word',
                      }}
                    >
                      {statusData.filename || 'Audio Recording'}
                    </div>
                    <div
                      style={{
                        display: 'flex',
                        flexWrap: 'wrap',
                        gap: '12px',
                        fontSize: '12px',
                        color: '#94A3B8',
                        marginTop: '4px',
                      }}
                    >
                      {statusData.duration_ms != null && (
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                          <Clock size={12} /> {(statusData.duration_ms / 1000).toFixed(1)}s
                        </span>
                      )}
                      {statusData.size_bytes != null && (
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                          <HardDrive size={12} /> {(statusData.size_bytes / (1024 * 1024)).toFixed(2)} MB
                        </span>
                      )}
                      <span
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '4px',
                          color: '#A5B4FC',
                          fontWeight: 600,
                        }}
                      >
                        <Sparkles size={12} /> 2-Layer Text + Voice Acoustics
                      </span>
                    </div>
                  </div>
                </div>

                <div style={{ textAlign: 'right' }}>
                  <div
                    style={{
                      fontSize: '26px',
                      fontWeight: 800,
                      color: isComplete ? '#34D399' : '#A5B4FC',
                      lineHeight: 1,
                    }}
                  >
                    {progressPct}%
                  </div>
                  <div style={{ fontSize: '11px', color: '#94A3B8', marginTop: '4px' }}>
                    {statusData.completed_stages} of {statusData.total_stages} stages
                  </div>
                  <div
                    style={{
                      marginTop: '6px',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '4px',
                      fontSize: '11.5px',
                      fontWeight: 700,
                      color: '#C7D2FE',
                      backgroundColor: 'rgba(99, 102, 241, 0.16)',
                      border: '1px solid rgba(99, 102, 241, 0.25)',
                      padding: '2px 8px',
                      borderRadius: '999px',
                      fontVariantNumeric: 'tabular-nums',
                    }}
                  >
                    <Clock size={11} />
                    {elapsedSec}s elapsed
                  </div>
                </div>
              </div>

              <div
                style={{
                  height: '8px',
                  borderRadius: '999px',
                  backgroundColor: 'rgba(255, 255, 255, 0.08)',
                  overflow: 'hidden',
                }}
              >
                <div
                  style={{
                    width: `${progressPct}%`,
                    height: '100%',
                    borderRadius: '999px',
                    background: isComplete
                      ? 'linear-gradient(90deg, #10B981 0%, #34D399 100%)'
                      : statusData.status === 'failed'
                      ? '#F43F5E'
                      : 'linear-gradient(90deg, #6366F1 0%, #A855F7 100%)',
                    transition: 'width 0.4s ease',
                  }}
                />
              </div>

              {statusData.status_group === 'in_progress' && statusData.current_activity && (
                <div
                  style={{
                    marginTop: '14px',
                    padding: '10px 14px',
                    borderRadius: '10px',
                    backgroundColor: 'rgba(99, 102, 241, 0.10)',
                    border: '1px solid rgba(99, 102, 241, 0.25)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '12px',
                    flexWrap: 'wrap',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '12.5px', color: '#E2E8F0' }}>
                    <Sparkles size={15} color="#A5B4FC" className="animate-pulse" />
                    <span>
                      <strong style={{ color: '#F8FAFC' }}>Live Activity:</strong> {statusData.current_activity}
                    </span>
                  </div>
                  <span
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '5px',
                      fontSize: '12px',
                      fontWeight: 600,
                      color: '#A5B4FC',
                      fontVariantNumeric: 'tabular-nums',
                    }}
                  >
                    <Clock size={12} />
                    {formatHMS(elapsedSec)}
                  </span>
                </div>
              )}

              {isComplete && (
                <div
                  style={{
                    marginTop: '14px',
                    padding: '10px 14px',
                    borderRadius: '10px',
                    backgroundColor: 'rgba(16, 185, 129, 0.12)',
                    border: '1px solid rgba(52, 211, 153, 0.3)',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '10px',
                    fontSize: '12.5px',
                    color: '#34D399',
                    fontWeight: 600,
                  }}
                >
                  <CheckCircle2 size={17} />
                  <span>
                    {wasInProgressRef.current
                      ? 'Audit complete! Redirecting to full transcript & tone evidence report...'
                      : 'Audit complete! All pipeline stages succeeded.'}
                  </span>
                </div>
              )}
            </div>

            {/* Live Transcribed Text Feed (AnimatedList) */}
            <div style={{ ...FROSTED_CARD, padding: '18px 20px', flex: 1, display: 'flex', flexDirection: 'column', minHeight: 0 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px', gap: '10px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <MessageSquareText size={16} color="#A855F7" />
                  <span style={{ fontSize: '14px', fontWeight: 700, color: '#F8FAFC' }}>
                    {utterances.length > 0 ? 'Live Transcribed Text' : 'Live Processing Stream'}
                  </span>
                </div>
                <span style={{ fontSize: '11.5px', color: '#94A3B8' }}>
                  {utterances.length > 0 ? `${utterances.length} utterances` : 'Waiting for Whisper output'}
                </span>
              </div>

              <div style={{ flex: 1, minHeight: 0 }}>
                <AnimatedList
                  items={transcriptFeedItems}
                  theme="dark"
                  animation="pop"
                  accentColor="#8B5CF6"
                  width="100%"
                  maxHeight={460}
                  gap={8}
                  frame={false}
                  showGradients={true}
                />
              </div>
            </div>
          </div>

          {/* RIGHT COLUMN: Call Playback + Call Details + Live Logs */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', minWidth: 0, height: '100%' }}>
            {/* Call Playback Card */}
            <div style={{ ...FROSTED_CARD, padding: '18px' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '14px', gap: '8px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '9px' }}>
                  <div
                    style={{
                      width: '28px',
                      height: '28px',
                      borderRadius: '8px',
                      background: 'rgba(99, 102, 241, 0.16)',
                      border: '1px solid rgba(129, 140, 248, 0.3)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      color: '#A5B4FC',
                    }}
                  >
                    <AudioWaveform size={15} />
                  </div>
                  <span style={{ fontSize: '14px', fontWeight: 700, color: '#F8FAFC' }}>
                    Call Playback
                  </span>
                </div>
                <span
                  style={{
                    fontSize: '10px',
                    fontWeight: 700,
                    letterSpacing: '0.06em',
                    textTransform: 'uppercase',
                    padding: '3px 9px',
                    borderRadius: '999px',
                    backgroundColor: isPlaying ? 'rgba(56, 189, 248, 0.14)' : 'rgba(255, 255, 255, 0.05)',
                    border: `1px solid ${isPlaying ? 'rgba(56, 189, 248, 0.35)' : 'rgba(255, 255, 255, 0.1)'}`,
                    color: isPlaying ? '#38BDF8' : '#94A3B8',
                  }}
                >
                  {isPlaying ? 'Playing' : 'Ready'}
                </span>
              </div>

              <audio
                ref={audioRef}
                src={`/api/v1/calls/${id}/audio`}
                preload="metadata"
                onPlay={() => setIsPlaying(true)}
                onPause={() => setIsPlaying(false)}
                onEnded={() => setIsPlaying(false)}
                onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
                onLoadedMetadata={(e) => setAudioDuration(e.currentTarget.duration)}
              />

              {/* Interactive Click-to-Seek Waveform Visualizer */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '3px',
                  height: '58px',
                  padding: '8px 10px',
                  marginBottom: '12px',
                  borderRadius: '12px',
                  background: 'rgba(8, 8, 16, 0.55)',
                  border: '1px solid rgba(255, 255, 255, 0.06)',
                }}
              >
                {WAVEFORM_BARS.map((h, i) => {
                  const barPct = i / WAVEFORM_BARS.length;
                  const active = barPct <= playProgressRatio;
                  return (
                    <button
                      key={i}
                      type="button"
                      aria-label={`Seek to ${Math.round(barPct * 100)}%`}
                      onClick={() => {
                        if (!audioRef.current || totalDurSec <= 0) return;
                        audioRef.current.currentTime = barPct * totalDurSec;
                        setCurrentTime(barPct * totalDurSec);
                      }}
                      style={{
                        flex: 1,
                        height: `${h}%`,
                        padding: 0,
                        border: 'none',
                        borderRadius: '999px',
                        cursor: totalDurSec > 0 ? 'pointer' : 'default',
                        background: active
                          ? 'linear-gradient(180deg, #38BDF8 0%, #818CF8 100%)'
                          : 'rgba(148, 163, 184, 0.22)',
                        boxShadow: active ? '0 0 8px rgba(99, 102, 241, 0.45)' : 'none',
                        transition: 'background 0.15s ease, transform 0.15s ease',
                      }}
                    />
                  );
                })}
              </div>

              {/* Sleek Player Control Dock */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '10px',
                  flexWrap: 'wrap',
                  padding: '8px 10px',
                  borderRadius: '12px',
                  background: 'rgba(255, 255, 255, 0.03)',
                  border: '1px solid rgba(255, 255, 255, 0.07)',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <button
                    type="button"
                    onClick={togglePlay}
                    aria-label={isPlaying ? 'Pause audio' : 'Play audio'}
                    style={{
                      width: '34px',
                      height: '34px',
                      borderRadius: '999px',
                      border: 'none',
                      background: 'linear-gradient(135deg, #6366F1 0%, #A855F7 100%)',
                      boxShadow: '0 0 16px rgba(99, 102, 241, 0.45)',
                      color: '#fff',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      cursor: 'pointer',
                      flexShrink: 0,
                    }}
                  >
                    {isPlaying ? <Pause size={14} /> : <Play size={14} style={{ marginLeft: '2px' }} />}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (!audioRef.current) return;
                      const next = Math.max(0, audioRef.current.currentTime - 10);
                      audioRef.current.currentTime = next;
                      setCurrentTime(next);
                    }}
                    style={{
                      fontSize: '10.5px',
                      fontWeight: 700,
                      padding: '4px 6px',
                      borderRadius: '6px',
                      border: '1px solid rgba(255, 255, 255, 0.08)',
                      backgroundColor: 'rgba(255, 255, 255, 0.04)',
                      color: '#94A3B8',
                      cursor: 'pointer',
                    }}
                    title="Rewind 10 seconds"
                  >
                    -10s
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (!audioRef.current || totalDurSec <= 0) return;
                      const next = Math.min(totalDurSec, audioRef.current.currentTime + 10);
                      audioRef.current.currentTime = next;
                      setCurrentTime(next);
                    }}
                    style={{
                      fontSize: '10.5px',
                      fontWeight: 700,
                      padding: '4px 6px',
                      borderRadius: '6px',
                      border: '1px solid rgba(255, 255, 255, 0.08)',
                      backgroundColor: 'rgba(255, 255, 255, 0.04)',
                      color: '#94A3B8',
                      cursor: 'pointer',
                    }}
                    title="Forward 10 seconds"
                  >
                    +10s
                  </button>
                  <span style={{ fontSize: '11.5px', fontWeight: 600, fontFamily: 'monospace', color: '#E2E8F0', fontVariantNumeric: 'tabular-nums' }}>
                    {formatTimeSec(currentTime)} / {formatTimeSec(totalDurSec)}
                  </span>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <button
                    type="button"
                    onClick={cycleSpeed}
                    style={{
                      fontSize: '11px',
                      fontWeight: 700,
                      padding: '4px 8px',
                      borderRadius: '6px',
                      border: '1px solid rgba(129, 140, 248, 0.25)',
                      backgroundColor: 'rgba(99, 102, 241, 0.12)',
                      color: '#C7D2FE',
                      cursor: 'pointer',
                    }}
                  >
                    {playbackRate}x
                  </button>
                  <Volume2 size={14} color="#94A3B8" />
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={volume}
                    aria-label="Playback volume"
                    onChange={(e) => {
                      const v = parseFloat(e.target.value);
                      setVolume(v);
                      if (audioRef.current) audioRef.current.volume = v;
                    }}
                    style={{ width: '54px', accentColor: '#818CF8', cursor: 'pointer' }}
                  />
                </div>
              </div>
            </div>

            {/* Call Details Card */}
            <div style={{ ...FROSTED_CARD, padding: '18px' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px', gap: '8px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '9px' }}>
                  <div
                    style={{
                      width: '28px',
                      height: '28px',
                      borderRadius: '8px',
                      background: 'rgba(56, 189, 248, 0.14)',
                      border: '1px solid rgba(56, 189, 248, 0.28)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      color: '#38BDF8',
                    }}
                  >
                    <Info size={15} />
                  </div>
                  <span style={{ fontSize: '14px', fontWeight: 700, color: '#F8FAFC' }}>
                    Call Details
                  </span>
                </div>
                <span
                  style={{
                    fontSize: '10px',
                    fontWeight: 700,
                    letterSpacing: '0.06em',
                    padding: '3px 8px',
                    borderRadius: '999px',
                    background: 'rgba(255, 255, 255, 0.05)',
                    border: '1px solid rgba(255, 255, 255, 0.1)',
                    color: '#CBD5E1',
                  }}
                >
                  {fileExt}
                </span>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '8px' }}>
                <div
                  style={{
                    gridColumn: '1 / -1',
                    padding: '10px 12px',
                    borderRadius: '10px',
                    background: 'rgba(255, 255, 255, 0.03)',
                    border: '1px solid rgba(255, 255, 255, 0.06)',
                  }}
                >
                  <div style={{ fontSize: '10px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', color: '#64748B', marginBottom: '3px' }}>
                    Recording File
                  </div>
                  <div style={{ fontSize: '12.5px', fontWeight: 600, color: '#F8FAFC', wordBreak: 'break-all' }}>
                    {statusData.filename || 'Recording'}
                  </div>
                </div>

                <div
                  style={{
                    padding: '10px 12px',
                    borderRadius: '10px',
                    background: 'rgba(255, 255, 255, 0.03)',
                    border: '1px solid rgba(255, 255, 255, 0.06)',
                  }}
                >
                  <div style={{ fontSize: '10px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', color: '#64748B', marginBottom: '3px' }}>
                    Duration
                  </div>
                  <div style={{ fontSize: '13px', fontWeight: 700, color: '#F8FAFC', fontVariantNumeric: 'tabular-nums' }}>
                    {statusData.duration_ms != null
                      ? `${formatTimeSec(statusData.duration_ms / 1000)}`
                      : 'Detecting...'}
                  </div>
                  {statusData.duration_ms != null && (
                    <div style={{ fontSize: '10.5px', color: '#94A3B8', marginTop: '1px' }}>
                      {(statusData.duration_ms / 1000).toFixed(1)}s total
                    </div>
                  )}
                </div>

                <div
                  style={{
                    padding: '10px 12px',
                    borderRadius: '10px',
                    background: 'rgba(255, 255, 255, 0.03)',
                    border: '1px solid rgba(255, 255, 255, 0.06)',
                  }}
                >
                  <div style={{ fontSize: '10px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', color: '#64748B', marginBottom: '3px' }}>
                    File Size
                  </div>
                  <div style={{ fontSize: '13px', fontWeight: 700, color: '#F8FAFC', fontVariantNumeric: 'tabular-nums' }}>
                    {statusData.size_bytes != null ? `${(statusData.size_bytes / (1024 * 1024)).toFixed(2)} MB` : '--'}
                  </div>
                  <div style={{ fontSize: '10.5px', color: '#94A3B8', marginTop: '1px' }}>
                    {fileExt} audio stream
                  </div>
                </div>

                <div
                  style={{
                    gridColumn: '1 / -1',
                    padding: '10px 12px',
                    borderRadius: '10px',
                    background: 'linear-gradient(135deg, rgba(99, 102, 241, 0.09) 0%, rgba(168, 85, 247, 0.07) 100%)',
                    border: '1px solid rgba(129, 140, 248, 0.22)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '8px',
                  }}
                >
                  <div>
                    <div style={{ fontSize: '10px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', color: '#94A3B8' }}>
                      Analysis Engine
                    </div>
                    <div style={{ fontSize: '12.5px', fontWeight: 700, color: '#C7D2FE', marginTop: '2px' }}>
                      2-Layer Text + Voice Acoustics
                    </div>
                  </div>
                  <Sparkles size={16} color="#A5B4FC" />
                </div>
              </div>
            </div>

            {/* Live Logs Card */}
            <div style={{ ...FROSTED_CARD, padding: '18px', flex: 1 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '12px' }}>
                <Terminal size={16} color="#A5B4FC" />
                <span style={{ fontSize: '14px', fontWeight: 700, color: '#F8FAFC' }}>
                  Live Logs
                </span>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '9px', fontSize: '12px' }}>
                {liveLogs.map((log, idx) => (
                  <div key={idx} style={{ display: 'flex', alignItems: 'flex-start', gap: '8px' }}>
                    <span
                      style={{
                        color: '#64748B',
                        fontFamily: 'monospace',
                        fontSize: '11px',
                        flexShrink: 0,
                        marginTop: '1px',
                      }}
                    >
                      {log.time}
                    </span>
                    <span
                      style={{
                        width: '7px',
                        height: '7px',
                        borderRadius: '999px',
                        marginTop: '5px',
                        flexShrink: 0,
                        backgroundColor:
                          log.tone === 'success'
                            ? '#34D399'
                            : log.tone === 'error'
                            ? '#FB7185'
                            : '#818CF8',
                      }}
                    />
                    <span
                      style={{
                        color: log.tone === 'active' ? '#F8FAFC' : '#CBD5E1',
                        fontWeight: log.tone === 'active' ? 600 : 400,
                        lineHeight: 1.35,
                        wordBreak: 'break-word',
                      }}
                    >
                      {log.text}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
        </div>
      )}
    </div>
  );
};

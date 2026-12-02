import React, { useState, useEffect, useMemo } from 'react';
import { Link, useSearchParams, useNavigate } from 'react-router-dom';
import { apiRequest } from '../api/client';
import AnimatedList, { type AnimatedListItem } from '../components/AnimatedList/AnimatedList';
import { HugeiconsIcon } from '@hugeicons/react';
import { AiAudioIcon, ArrowRight01Icon } from '@hugeicons/core-free-icons';
import {
  Search,
  AlertOctagon,
  CheckCircle2,
  AlertTriangle,
  Clock,
  UploadCloud,
  Trash2,
  Download,
  CheckSquare,
  Square,
  Calendar,
  X,
} from 'lucide-react';

interface CallListItemData {
  id: string;
  name: string;
  status: string;
  status_group: string;
  tone: 'RED' | 'GREEN' | 'NEEDS_REVIEW' | null;
  duration_ms: number | null;
  size_bytes: number;
  is_synthetic: boolean;
  created_at: string;
}

type TimeframeFilter = 'all' | 'day' | 'week' | 'month';

const TIMEFRAME_OPTIONS: { value: TimeframeFilter; label: string }[] = [
  { value: 'all', label: 'All Time' },
  { value: 'day', label: 'Last Day (24h)' },
  { value: 'week', label: 'This Week' },
  { value: 'month', label: 'This Month' },
];

const CARD_STYLE: React.CSSProperties = {
  background: 'rgba(12, 12, 20, 0.50)',
  backdropFilter: 'blur(2px)',
  WebkitBackdropFilter: 'blur(2px)',
  border: '1px solid rgba(255, 255, 255, 0.08)',
  borderRadius: '14px',
};

const formatDuration = (ms: number | null) => {
  if (!ms || ms <= 0) return '—';
  const totalSec = Math.round(ms / 1000);
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
};

const formatSize = (bytes: number) => {
  if (!bytes) return '—';
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

const formatDate = (iso: string) => {
  try {
    return new Date(iso).toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
};

const getTimeframeBucket = (iso: string): 'day' | 'week' | 'month' | 'older' => {
  const ts = new Date(iso).getTime();
  if (Number.isNaN(ts)) return 'older';
  const diffHours = (Date.now() - ts) / (1000 * 60 * 60);
  if (diffHours <= 24) return 'day';
  if (diffHours <= 24 * 7) return 'week';
  if (diffHours <= 24 * 30) return 'month';
  return 'older';
};

export const HistoryPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const [calls, setCalls] = useState<CallListItemData[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [toneFilter, setToneFilter] = useState<'all' | 'red' | 'green' | 'needs_review' | 'none'>(() => {
    const v = searchParams.get('verdict')?.toLowerCase();
    if (v === 'red' || v === 'green' || v === 'needs_review') return v;
    return 'all';
  });
  const [timeframeFilter, setTimeframeFilter] = useState<TimeframeFilter>('all');
  const [search, setSearch] = useState(() => searchParams.get('q') || '');
  const [loading, setLoading] = useState(true);

  // List 5: Bulk Selection State
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkBusy, setBulkBusy] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);

  useEffect(() => {
    const qParam = searchParams.get('q');
    if (qParam !== null && qParam !== search) {
      setSearch(qParam);
      setPage(1);
    }
  }, [searchParams]);

  const fetchCalls = async () => {
    try {
      let url = `/calls?page=${page}&page_size=10`;
      if (search.trim()) url += `&q=${encodeURIComponent(search.trim())}`;
      if (toneFilter !== 'all') url += `&tone=${toneFilter}`;

      const res = await apiRequest<{ items: CallListItemData[]; total: number }>(url);
      setCalls(res.items);
      setTotal(res.total);
    } catch {
      // Keep existing calls on transient poll error
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCalls();
    const timer = setInterval(() => {
      fetchCalls();
    }, 6000);
    return () => clearInterval(timer);
  }, [page, toneFilter, search]);

  const filteredCalls = useMemo(() => {
    if (timeframeFilter === 'all') return calls;
    return calls.filter((c) => {
      const bucket = getTimeframeBucket(c.created_at);
      if (timeframeFilter === 'day') return bucket === 'day';
      if (timeframeFilter === 'week') return bucket === 'day' || bucket === 'week';
      if (timeframeFilter === 'month') return bucket === 'day' || bucket === 'week' || bucket === 'month';
      return true;
    });
  }, [calls, timeframeFilter]);

  const groupedSections = useMemo(() => {
    const buckets: Record<'day' | 'week' | 'month' | 'older', CallListItemData[]> = {
      day: [],
      week: [],
      month: [],
      older: [],
    };
    for (const c of filteredCalls) {
      buckets[getTimeframeBucket(c.created_at)].push(c);
    }
    const defs: { key: 'day' | 'week' | 'month' | 'older'; title: string }[] = [
      { key: 'day', title: 'LAST DAY (24H)' },
      { key: 'week', title: 'THIS WEEK' },
      { key: 'month', title: 'THIS MONTH' },
      { key: 'older', title: 'OLDER' },
    ];
    return defs
      .filter((d) => buckets[d.key].length > 0)
      .map((d) => ({ ...d, items: buckets[d.key] }));
  }, [filteredCalls]);

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]));
  };

  const allOnPageSelected =
    filteredCalls.length > 0 && filteredCalls.every((c) => selectedIds.includes(c.id));

  const toggleSelectAll = () => {
    if (allOnPageSelected) {
      setSelectedIds((prev) => prev.filter((id) => !filteredCalls.some((c) => c.id === id)));
    } else {
      const merged = new Set([...selectedIds, ...filteredCalls.map((c) => c.id)]);
      setSelectedIds(Array.from(merged));
    }
  };

  const handleBulkExportCsv = () => {
    const selectedCalls = calls.filter((c) => selectedIds.includes(c.id));
    if (selectedCalls.length === 0) return;

    const header = ['id', 'name', 'tone', 'status', 'duration_ms', 'size_bytes', 'created_at'];
    const rows = selectedCalls.map((c) => [
      c.id,
      `"${(c.name || '').replace(/"/g, '""')}"`,
      c.tone || 'PENDING',
      c.status,
      c.duration_ms ?? '',
      c.size_bytes,
      c.created_at,
    ]);
    const csv = [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `tunechecker-calls-${selectedCalls.length}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleBulkDelete = async () => {
    if (selectedIds.length === 0) return;
    setBulkBusy(true);
    try {
      await Promise.all(selectedIds.map((id) => apiRequest(`/calls/${id}`, { method: 'DELETE' })));
      setSelectedIds([]);
      setConfirmDeleteOpen(false);
      await fetchCalls();
    } catch {
      // Keep UI responsive
    } finally {
      setBulkBusy(false);
    }
  };

  const totalPages = Math.max(1, Math.ceil(total / 10));

  return (
    <div style={{ maxWidth: '1160px', margin: '0 auto' }}>
      {/* Header */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '10px',
          marginBottom: '10px',
        }}
      >
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <h1 style={{ fontSize: '20px', fontWeight: 700, margin: 0, color: '#F8FAFC', letterSpacing: '-0.02em' }}>
              Call Audit History
            </h1>
            <span
              style={{
                fontSize: '11.5px',
                fontWeight: 700,
                padding: '2px 8px',
                borderRadius: '9999px',
                background: 'rgba(56, 189, 248, 0.14)',
                color: '#38BDF8',
                border: '1px solid rgba(56, 189, 248, 0.28)',
              }}
            >
              {total} recordings
            </span>
          </div>
          <p style={{ margin: '2px 0 0 0', fontSize: '12.5px', color: '#94A3B8' }}>
            Slim timeframe-grouped feed for tone event verdicts, verbatim spans, and bulk actions.
          </p>
        </div>

        <Link
          to="/app/upload"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '7px',
            padding: '7px 14px',
            borderRadius: '9px',
            backgroundColor: '#FFFFFF',
            color: '#09090B',
            fontWeight: 700,
            fontSize: '12.5px',
            textDecoration: 'none',
            boxShadow: '0 4px 14px rgba(255, 255, 255, 0.14)',
          }}
        >
          <UploadCloud size={14} />
          <span>Upload New Call</span>
        </Link>
      </div>

      {/* List 3: Event Feed Filter Bar + Timeframe Dropdown */}
      <div
        style={{
          ...CARD_STYLE,
          padding: '9px 14px',
          display: 'flex',
          flexWrap: 'wrap',
          gap: '10px',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: '8px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '6px' }}>
          {(
            [
              { id: 'all', label: 'All Events', color: '#38BDF8' },
              { id: 'red', label: 'RED Verdicts', color: '#F87171' },
              { id: 'green', label: 'GREEN Protected', color: '#34D399' },
              { id: 'needs_review', label: 'Needs Review', color: '#FBBF24' },
              { id: 'none', label: 'Pending', color: '#94A3B8' },
            ] as const
          ).map((filter) => {
            const isSelected = toneFilter === filter.id;
            return (
              <button
                key={filter.id}
                type="button"
                onClick={() => {
                  setToneFilter(filter.id);
                  setPage(1);
                }}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '5px',
                  padding: '4px 10px',
                  borderRadius: '9999px',
                  fontSize: '11.5px',
                  fontWeight: isSelected ? 700 : 500,
                  border: isSelected ? `1px solid ${filter.color}66` : '1px solid rgba(255, 255, 255, 0.1)',
                  backgroundColor: isSelected ? `${filter.color}1F` : 'rgba(255, 255, 255, 0.03)',
                  color: isSelected ? '#F8FAFC' : '#94A3B8',
                  cursor: 'pointer',
                }}
              >
                <span style={{ width: '6px', height: '6px', borderRadius: '50%', backgroundColor: filter.color }} />
                <span>{filter.label}</span>
              </button>
            );
          })}
        </div>

        {/* Right Controls: Timeframe Dropdown + Search */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              background: 'rgba(255, 255, 255, 0.04)',
              border: '1px solid rgba(255, 255, 255, 0.1)',
              borderRadius: '8px',
              padding: '5px 9px',
            }}
          >
            <Calendar size={12} color="#94A3B8" />
            <select
              aria-label="Timeframe filter"
              value={timeframeFilter}
              onChange={(e) => {
                setTimeframeFilter(e.target.value as TimeframeFilter);
                setPage(1);
              }}
              style={{
                background: 'transparent',
                border: 'none',
                color: '#E2E8F0',
                fontSize: '12px',
                fontWeight: 500,
                outline: 'none',
                cursor: 'pointer',
              }}
            >
              {TIMEFRAME_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value} style={{ background: '#0F0F1A', color: '#F8FAFC' }}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div style={{ position: 'relative', width: '175px' }}>
            <Search
              size={13}
              color="#64748B"
              style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)' }}
            />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search recordings..."
              style={{
                width: '100%',
                padding: '6px 10px 6px 29px',
                borderRadius: '8px',
                background: 'rgba(255, 255, 255, 0.04)',
                border: '1px solid rgba(255, 255, 255, 0.1)',
                color: '#F8FAFC',
                fontSize: '12px',
                outline: 'none',
                boxSizing: 'border-box',
              }}
            />
          </div>
        </div>
      </div>

      {/* List 5: Asset Library Bulk Actions Bar */}
      <div
        style={{
          ...CARD_STYLE,
          padding: '7px 14px',
          marginBottom: '8px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '10px',
          borderColor: selectedIds.length > 0 ? 'rgba(56, 189, 248, 0.35)' : 'rgba(255, 255, 255, 0.08)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <button
            type="button"
            onClick={toggleSelectAll}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '7px',
              background: 'transparent',
              border: 'none',
              color: '#E2E8F0',
              fontSize: '12.5px',
              fontWeight: 600,
              cursor: 'pointer',
              padding: 0,
            }}
          >
            {allOnPageSelected ? <CheckSquare size={15} color="#38BDF8" /> : <Square size={15} color="#64748B" />}
            <span>{allOnPageSelected ? 'Deselect page' : 'Select all on page'}</span>
          </button>

          {selectedIds.length > 0 && (
            <span style={{ fontSize: '12px', color: '#38BDF8', fontWeight: 600 }}>
              {selectedIds.length} selected
            </span>
          )}
        </div>

        {selectedIds.length > 0 && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <button
              type="button"
              onClick={handleBulkExportCsv}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '5px 11px',
                borderRadius: '8px',
                border: '1px solid rgba(56, 189, 248, 0.35)',
                background: 'rgba(56, 189, 248, 0.14)',
                color: '#38BDF8',
                fontSize: '12px',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              <Download size={13} />
              <span>Export CSV</span>
            </button>

            <button
              type="button"
              onClick={() => setConfirmDeleteOpen(true)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '5px 11px',
                borderRadius: '8px',
                border: '1px solid rgba(248, 113, 113, 0.4)',
                background: 'rgba(239, 68, 68, 0.14)',
                color: '#FCA5A5',
                fontSize: '12px',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              <Trash2 size={13} />
              <span>Delete Selected</span>
            </button>

            <button
              type="button"
              onClick={() => setSelectedIds([])}
              title="Clear selection"
              style={{
                background: 'transparent',
                border: 'none',
                color: '#94A3B8',
                cursor: 'pointer',
                padding: '4px',
                display: 'flex',
                alignItems: 'center',
              }}
            >
              <X size={15} />
            </button>
          </div>
        )}
      </div>

      {/* Average-Sized Timeframe-Grouped AnimatedList Feed with Hidden-Scrollbar Scroll Overlay */}
      <div
        className="history-scroll-overlay"
        style={{
          ...CARD_STYLE,
          padding: '12px 14px',
          maxHeight: 'calc(100vh - 340px)',
          overflowY: 'auto',
          position: 'relative',
          maskImage: 'linear-gradient(to bottom, transparent 0%, black 14px, black calc(100% - 18px), transparent 100%)',
          WebkitMaskImage:
            'linear-gradient(to bottom, transparent 0%, black 14px, black calc(100% - 18px), transparent 100%)',
        }}
      >
        {loading && calls.length === 0 ? (
          <div style={{ padding: '44px 16px', textAlign: 'center', color: '#94A3B8', fontSize: '14px' }}>
            Loading call audit history...
          </div>
        ) : groupedSections.length === 0 ? (
          <div style={{ padding: '44px 16px', textAlign: 'center', color: '#94A3B8', fontSize: '14px' }}>
            No recordings match the current filter. Try clearing your search or timeframe.
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {groupedSections.map((section) => {
              const sectionItems: AnimatedListItem[] = section.items.map((call) => ({
                id: call.id,
                title: call.name || `Call #${call.id.slice(0, 8)}`,
              }));

              return (
                <div key={section.key}>
                  {/* Timeframe Section Header */}
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '0 6px 4px 6px',
                      borderBottom: '1px solid rgba(255, 255, 255, 0.06)',
                      marginBottom: '4px',
                    }}
                  >
                    <span
                      style={{
                        fontSize: '10.5px',
                        fontWeight: 700,
                        letterSpacing: '0.07em',
                        color: '#94A3B8',
                      }}
                    >
                      {section.title}
                    </span>
                    <span style={{ fontSize: '10.5px', color: '#64748B', fontWeight: 600 }}>
                      {section.items.length} {section.items.length === 1 ? 'call' : 'calls'}
                    </span>
                  </div>

                  <AnimatedList
                    items={sectionItems}
                    theme="dark"
                    accentColor="#38BDF8"
                    frame={false}
                    width="100%"
                    maxHeight="none"
                    showGradients={false}
                    animation="pop"
                    gap={6}
                    className="history-slim-list"
                    itemClassName="history-slim-item"
                    onItemSelect={(_, index) => {
                      const target = section.items[index];
                      if (!target) return;
                      if (target.status !== 'complete') {
                        navigate(`/app/calls/${target.id}/processing`);
                      } else {
                        navigate(`/app/calls/${target.id}`);
                      }
                    }}
                    renderItem={(_, idx, isSelected) => {
                      const call = section.items[idx];
                      if (!call) return null;
                      const isChecked = selectedIds.includes(call.id);
                      const tone = call.tone || 'PENDING';

                      const badge =
                        tone === 'RED'
                          ? { bg: 'rgba(248, 113, 113, 0.16)', color: '#F87171', icon: AlertOctagon }
                          : tone === 'GREEN'
                          ? { bg: 'rgba(52, 211, 153, 0.16)', color: '#34D399', icon: CheckCircle2 }
                          : tone === 'NEEDS_REVIEW'
                          ? { bg: 'rgba(251, 191, 36, 0.16)', color: '#FBBF24', icon: AlertTriangle }
                          : { bg: 'rgba(148, 163, 184, 0.16)', color: '#94A3B8', icon: Clock };

                      const BadgeIcon = badge.icon;

                      return (
                        <div
                          style={{
                            width: '100%',
                            boxSizing: 'border-box',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: '11px',
                            padding: '10px 14px',
                            borderRadius: '10px',
                            background: isChecked ? 'rgba(56, 189, 248, 0.08)' : 'rgba(255, 255, 255, 0.025)',
                            border: `1px solid ${
                              isChecked || isSelected ? 'rgba(56, 189, 248, 0.4)' : 'rgba(255, 255, 255, 0.07)'
                            }`,
                          }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0, flex: 1 }}>
                            <button
                              type="button"
                              aria-label={`Select ${call.name}`}
                              onClick={(e) => {
                                e.stopPropagation();
                                toggleSelect(call.id);
                              }}
                              style={{
                                background: 'transparent',
                                border: 'none',
                                padding: 0,
                                cursor: 'pointer',
                                display: 'flex',
                                alignItems: 'center',
                                flexShrink: 0,
                              }}
                            >
                              {isChecked ? <CheckSquare size={15} color="#38BDF8" /> : <Square size={15} color="#64748B" />}
                            </button>

                            <HugeiconsIcon icon={AiAudioIcon} size={14} color="#38BDF8" />

                            <span
                              style={{
                                fontSize: '13.5px',
                                fontWeight: 600,
                                color: '#F8FAFC',
                                whiteSpace: 'nowrap',
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                                minWidth: 0,
                                flex: 1,
                              }}
                            >
                              {call.name || `Call #${call.id.slice(0, 8)}`}
                            </span>
                          </div>

                          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexShrink: 0 }}>
                            <span
                              style={{
                                fontSize: '11.5px',
                                color: '#64748B',
                                whiteSpace: 'nowrap',
                              }}
                            >
                              {formatDuration(call.duration_ms)} · {formatSize(call.size_bytes)} · {formatDate(call.created_at)}
                            </span>

                            <span
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '4px',
                                fontSize: '10.5px',
                                fontWeight: 700,
                                padding: '2px 8px',
                                borderRadius: '9999px',
                                background: badge.bg,
                                color: badge.color,
                              }}
                            >
                              <BadgeIcon size={11} />
                              <span>{tone}</span>
                            </span>

                            <HugeiconsIcon icon={ArrowRight01Icon} size={13} color="#64748B" />
                          </div>
                        </div>
                      );
                    }}
                  />
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Fixed Pagination Bar Below Scroll Overlay */}
      {totalPages > 1 && (
        <div
          style={{
            ...CARD_STYLE,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginTop: '10px',
            padding: '8px 16px',
            fontSize: '12px',
            color: '#94A3B8',
          }}
        >
          <span>
            Page {page} of {totalPages}
          </span>
          <div style={{ display: 'flex', gap: '8px' }}>
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              style={{
                padding: '5px 12px',
                borderRadius: '8px',
                border: '1px solid rgba(255, 255, 255, 0.12)',
                background: 'transparent',
                color: page <= 1 ? '#475569' : '#E2E8F0',
                cursor: page <= 1 ? 'not-allowed' : 'pointer',
              }}
            >
              Previous
            </button>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              style={{
                padding: '5px 12px',
                borderRadius: '8px',
                border: '1px solid rgba(255, 255, 255, 0.12)',
                background: 'transparent',
                color: page >= totalPages ? '#475569' : '#E2E8F0',
                cursor: page >= totalPages ? 'not-allowed' : 'pointer',
              }}
            >
              Next
            </button>
          </div>
        </div>
      )}

      {/* Bulk Delete Confirmation Modal */}
      {confirmDeleteOpen && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(0, 0, 0, 0.8)',
            backdropFilter: 'blur(8px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 1000,
            padding: '16px',
          }}
          onClick={() => setConfirmDeleteOpen(false)}
        >
          <div
            style={{
              background: '#110D16',
              border: '1px solid rgba(239, 68, 68, 0.4)',
              borderRadius: '16px',
              width: '100%',
              maxWidth: '400px',
              padding: '22px',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <h3 style={{ margin: '0 0 8px 0', fontSize: '16px', fontWeight: 700, color: '#FCA5A5' }}>
              Delete {selectedIds.length} Selected Recording{selectedIds.length > 1 ? 's' : ''}?
            </h3>
            <p style={{ margin: '0 0 18px 0', fontSize: '13px', color: '#CBD5E1', lineHeight: 1.5 }}>
              This will permanently remove the selected audio recordings and their audit transcripts.
            </p>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
              <button
                type="button"
                onClick={() => setConfirmDeleteOpen(false)}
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
                disabled={bulkBusy}
                onClick={handleBulkDelete}
                style={{
                  padding: '8px 16px',
                  borderRadius: '8px',
                  border: 'none',
                  background: '#EF4444',
                  color: '#FFFFFF',
                  fontSize: '13px',
                  fontWeight: 700,
                  cursor: bulkBusy ? 'not-allowed' : 'pointer',
                }}
              >
                {bulkBusy ? 'Deleting...' : 'Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

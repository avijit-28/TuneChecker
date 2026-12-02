import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Check, Loader2, AlertTriangle, Circle } from 'lucide-react';
import './Pipeline.css';

export type PipelineNodeStatus = 'completed' | 'in_progress' | 'pending' | 'failed';

export interface PipelineStep {
  id: string;
  label: string;
  description?: string;
  status: PipelineNodeStatus;
  metric?: string;
  icon?: React.ReactNode;
  column?: number;
}

export type PipelineEdge = [string, string];

interface PipelineProps {
  steps: PipelineStep[];
  edges?: PipelineEdge[];
  className?: string;
}

interface MeasuredEdge {
  id: string;
  d: string;
  state: 'completed' | 'flowing' | 'idle';
}

const STATUS_LABEL: Record<PipelineNodeStatus, string> = {
  completed: 'Done',
  in_progress: 'Running',
  pending: 'Queued',
  failed: 'Failed',
};

export const Pipeline: React.FC<PipelineProps> = ({ steps, edges, className = '' }) => {
  const graphRef = useRef<HTMLDivElement | null>(null);
  const nodeRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const [measuredEdges, setMeasuredEdges] = useState<MeasuredEdge[]>([]);

  // Default linear edges if none provided
  const resolvedEdges: PipelineEdge[] = useMemo(() => {
    if (edges && edges.length > 0) return edges;
    const pairs: PipelineEdge[] = [];
    for (let i = 0; i < steps.length - 1; i++) {
      pairs.push([steps[i].id, steps[i + 1].id]);
    }
    return pairs;
  }, [steps, edges]);

  // Group steps into columns for DAG layout
  const columns = useMemo(() => {
    const hasExplicitCols = steps.some((s) => typeof s.column === 'number');
    if (!hasExplicitCols) {
      return steps.map((s) => [s]);
    }
    const map = new Map<number, PipelineStep[]>();
    steps.forEach((s, idx) => {
      const col = s.column ?? idx;
      const arr = map.get(col) || [];
      arr.push(s);
      map.set(col, arr);
    });
    return Array.from(map.entries())
      .sort((a, b) => a[0] - b[0])
      .map(([, group]) => group);
  }, [steps]);

  const stepById = useMemo(() => {
    const map = new Map<string, PipelineStep>();
    steps.forEach((s) => map.set(s.id, s));
    return map;
  }, [steps]);

  const incomingSet = useMemo(() => {
    const set = new Set<string>();
    resolvedEdges.forEach(([, to]) => set.add(to));
    return set;
  }, [resolvedEdges]);

  const outgoingSet = useMemo(() => {
    const set = new Set<string>();
    resolvedEdges.forEach(([from]) => set.add(from));
    return set;
  }, [resolvedEdges]);

  const computePaths = () => {
    const container = graphRef.current;
    if (!container) return;
    const containerRect = container.getBoundingClientRect();
    if (containerRect.width === 0) return;

    const nextEdges: MeasuredEdge[] = [];
    for (const [fromId, toId] of resolvedEdges) {
      const fromEl = nodeRefs.current[fromId];
      const toEl = nodeRefs.current[toId];
      if (!fromEl || !toEl) continue;

      const r1 = fromEl.getBoundingClientRect();
      const r2 = toEl.getBoundingClientRect();

      const x1 = r1.right - containerRect.left;
      const y1 = r1.top + r1.height / 2 - containerRect.top;
      const x2 = r2.left - containerRect.left;
      const y2 = r2.top + r2.height / 2 - containerRect.top;

      const dx = Math.max(24, Math.abs(x2 - x1) * 0.5);
      const d = `M ${x1} ${y1} C ${x1 + dx} ${y1}, ${x2 - dx} ${y2}, ${x2} ${y2}`;

      const fromStep = stepById.get(fromId);
      const toStep = stepById.get(toId);
      const state: 'completed' | 'flowing' | 'idle' =
        fromStep?.status === 'completed' && toStep?.status === 'completed'
          ? 'completed'
          : fromStep?.status === 'completed' && toStep?.status === 'in_progress'
            ? 'flowing'
            : fromStep?.status === 'in_progress'
              ? 'flowing'
              : 'idle';

      nextEdges.push({ id: `${fromId}->${toId}`, d, state });
    }
    setMeasuredEdges(nextEdges);
  };

  useLayoutEffect(() => {
    computePaths();
  }, [steps, resolvedEdges]);

  useEffect(() => {
    const container = graphRef.current;
    if (!container) return;
    const observer = new ResizeObserver(() => computePaths());
    observer.observe(container);
    window.addEventListener('resize', computePaths);
    const raf = requestAnimationFrame(computePaths);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', computePaths);
      cancelAnimationFrame(raf);
    };
  }, [steps, resolvedEdges]);

  return (
    <div className={`tc-pipeline-canvas ${className}`}>
      <div className="tc-pipeline-graph" ref={graphRef} role="list" aria-label="Processing pipeline workflow">
        <svg className="tc-pipeline-svg" aria-hidden="true">
          <defs>
            <linearGradient id="tc-grad-completed" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#34D399" stopOpacity="0.85" />
              <stop offset="100%" stopColor="#38BDF8" stopOpacity="0.85" />
            </linearGradient>
            <linearGradient id="tc-grad-flowing" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.95" />
              <stop offset="50%" stopColor="#A855F7" stopOpacity="1" />
              <stop offset="100%" stopColor="#38BDF8" stopOpacity="0.95" />
            </linearGradient>
          </defs>

          {measuredEdges.map((edge) => (
            <g key={edge.id}>
              <path
                d={edge.d}
                fill="none"
                stroke="rgba(255, 255, 255, 0.12)"
                strokeWidth={2}
              />
              {edge.state === 'completed' && (
                <path
                  d={edge.d}
                  fill="none"
                  stroke="url(#tc-grad-completed)"
                  strokeWidth={2}
                />
              )}
              {edge.state === 'flowing' && (
                <>
                  <path
                    d={edge.d}
                    fill="none"
                    stroke="url(#tc-grad-flowing)"
                    strokeWidth={2.2}
                    className="tc-pipeline-edge-flow"
                  />
                  <circle r="3.5" fill="#38BDF8">
                    <animateMotion dur="1.4s" repeatCount="indefinite" path={edge.d} />
                  </circle>
                </>
              )}
            </g>
          ))}
        </svg>

        {columns.map((colSteps, colIdx) => (
          <div key={colIdx} className="tc-pipeline-col">
            {colSteps.map((step) => {
              const stepIdx = steps.findIndex((s) => s.id === step.id);
              return (
                <div
                  key={step.id}
                  ref={(el) => {
                    nodeRefs.current[step.id] = el;
                  }}
                  className="tc-pipeline-node"
                  data-status={step.status}
                  role="listitem"
                >
                  {step.status === 'in_progress' && <div className="tc-pipeline-node-pulse" />}
                  {incomingSet.has(step.id) && <span className="tc-pipeline-port tc-pipeline-port--in" />}
                  {outgoingSet.has(step.id) && <span className="tc-pipeline-port tc-pipeline-port--out" />}

                  <div className="tc-pipeline-header">
                    <div className="tc-pipeline-icon">
                      {step.status === 'completed' ? (
                        <Check size={14} />
                      ) : step.status === 'in_progress' ? (
                        <Loader2 size={14} className="tc-pipeline-spin" />
                      ) : step.status === 'failed' ? (
                        <AlertTriangle size={14} />
                      ) : (
                        step.icon || <Circle size={12} />
                      )}
                    </div>
                    <span className="tc-pipeline-badge">{STATUS_LABEL[step.status]}</span>
                  </div>

                  <div>
                    <p className="tc-pipeline-title">{step.label}</p>
                    {step.description && <p className="tc-pipeline-desc">{step.description}</p>}
                  </div>

                  {step.metric && (
                    <div className="tc-pipeline-footer">
                      <span>Stage {stepIdx + 1}</span>
                      <span className="tc-pipeline-metric">{step.metric}</span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
};

export default Pipeline;

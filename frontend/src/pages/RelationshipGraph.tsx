import React, { useState, useMemo, useRef } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import {
  Network,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  Search,
  ShieldAlert,
  ArrowRight,
  ExternalLink,
  Code2,
  Database,
} from 'lucide-react';
import type { GraphNode, GraphEdge } from '../types/enterprise';

const INITIAL_NODES: GraphNode[] = [
  // Managers
  { id: 'mgr-1', label: 'Sarah Jenkins', type: 'manager', title: 'VP Enterprise Sales', department: 'Global Sales', x: 420, y: 70 },
  { id: 'mgr-2', label: 'David Zhang', type: 'manager', title: 'Director Sales EMEA', department: 'EMEA Division', x: 780, y: 70 },

  // Sales Reps
  { id: 'rep-1', label: 'Alex Rivera', type: 'rep', title: 'Senior Enterprise AE', department: 'High-Tech & SaaS', x: 260, y: 220 },
  { id: 'rep-2', label: 'Elena Rostova', type: 'rep', title: 'Strategic Account Exec', department: 'Strategic Accounts', x: 460, y: 220 },
  { id: 'rep-3', label: 'Marcus Vance', type: 'rep', title: 'Healthcare AE', department: 'Health & Life Sciences', x: 680, y: 220 },
  { id: 'rep-4', label: 'Priya Sharma', type: 'rep', title: 'Cloud & AI AE', department: 'Infrastructure', x: 880, y: 220 },

  // Customers / Accounts
  { id: 'cust-1', label: 'Acme Enterprise', type: 'customer', churn_risk: 'high', deal_value: '$480,000 ARR', status: 'Renewal in 30 Days', x: 180, y: 390 },
  { id: 'cust-2', label: 'Initech Core SaaS', type: 'customer', churn_risk: 'low', deal_value: '$310,000 ARR', status: 'Expanding Seats', x: 380, y: 390 },
  { id: 'cust-3', label: 'Starlight Health', type: 'customer', churn_risk: 'medium', deal_value: '$540,000 ARR', status: 'HIPAA Review', x: 580, y: 390 },
  { id: 'cust-4', label: 'Cyberdyne Systems', type: 'customer', churn_risk: 'high', deal_value: '$750,000 ARR', status: 'Escalation Open', x: 800, y: 390 },
  { id: 'cust-5', label: 'Globex Logistics', type: 'customer', churn_risk: 'low', deal_value: '$220,000 ARR', status: 'Multi-year Contract', x: 980, y: 390 },

  // Calls / Audits
  { id: 'call-1', label: 'Call #CL-9024', type: 'call', title: 'SLA Dispute Escalation', sentiment: 'Critical Negative', x: 140, y: 530 },
  { id: 'call-2', label: 'Call #CL-8841', type: 'call', title: 'Standard Renewal Demo', sentiment: 'Strong Positive', x: 360, y: 530 },
  { id: 'call-3', label: 'Call #CL-7712', type: 'call', title: 'BAA Security Verification', sentiment: 'Cautionary Neutral', x: 590, y: 530 },
  { id: 'call-4', label: 'Call #CL-6650', type: 'call', title: 'Inference Over-billing', sentiment: 'Critical Negative', x: 810, y: 530 },
];

const INITIAL_EDGES: GraphEdge[] = [
  // Manager to Rep
  { id: 'e1', source: 'mgr-1', target: 'rep-1', relationship: 'MANAGES' },
  { id: 'e2', source: 'mgr-1', target: 'rep-2', relationship: 'MANAGES' },
  { id: 'e3', source: 'mgr-2', target: 'rep-3', relationship: 'MANAGES' },
  { id: 'e4', source: 'mgr-2', target: 'rep-4', relationship: 'MANAGES' },

  // Rep to Customer
  { id: 'e5', source: 'rep-1', target: 'cust-1', relationship: 'HANDLES_ACCOUNT' },
  { id: 'e6', source: 'rep-1', target: 'cust-5', relationship: 'HANDLES_ACCOUNT' },
  { id: 'e7', source: 'rep-2', target: 'cust-2', relationship: 'HANDLES_ACCOUNT' },
  { id: 'e8', source: 'rep-3', target: 'cust-3', relationship: 'HANDLES_ACCOUNT' },
  { id: 'e9', source: 'rep-4', target: 'cust-4', relationship: 'HANDLES_ACCOUNT' },

  // Customer / Rep to Call
  { id: 'e10', source: 'cust-1', target: 'call-1', relationship: 'CHURN_RISK' },
  { id: 'e11', source: 'cust-2', target: 'call-2', relationship: 'AUDITED_CALL' },
  { id: 'e12', source: 'cust-3', target: 'call-3', relationship: 'AUDITED_CALL' },
  { id: 'e13', source: 'cust-4', target: 'call-4', relationship: 'CHURN_RISK' },
  { id: 'e14', source: 'rep-1', target: 'call-1', relationship: 'AUDITED_CALL' },
  { id: 'e15', source: 'rep-4', target: 'call-4', relationship: 'AUDITED_CALL' },
];

export const RelationshipGraph: React.FC = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const focusParam = searchParams.get('focus') || '';

  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(() => {
    if (focusParam) {
      const match = INITIAL_NODES.find((n) => n.label.toLowerCase().includes(focusParam.toLowerCase()));
      return match ? match.id : 'cust-1';
    }
    return 'cust-1';
  });

  const [managerFilter, setManagerFilter] = useState<string>('all');
  const [churnFilter, setChurnFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [zoomLevel, setZoomLevel] = useState<number>(1);
  const [panOffset, setPanOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const dragStartRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  // Filter nodes & edges
  const filteredNodes = useMemo(() => {
    return INITIAL_NODES.filter((node) => {
      // Search query
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matches = node.label.toLowerCase().includes(q) || (node.title && node.title.toLowerCase().includes(q));
        if (!matches) return false;
      }
      // Churn filter
      if (churnFilter === 'high' && node.type === 'customer' && node.churn_risk !== 'high') {
        return false;
      }
      // Manager filter
      if (managerFilter === 'mgr-1') {
        const repIds = ['rep-1', 'rep-2'];
        const custIds = ['cust-1', 'cust-2', 'cust-5'];
        const callIds = ['call-1', 'call-2'];
        if (node.id === 'mgr-2' || (node.type === 'rep' && !repIds.includes(node.id))) return false;
        if (node.type === 'customer' && !custIds.includes(node.id)) return false;
        if (node.type === 'call' && !callIds.includes(node.id)) return false;
      } else if (managerFilter === 'mgr-2') {
        const repIds = ['rep-3', 'rep-4'];
        const custIds = ['cust-3', 'cust-4'];
        const callIds = ['call-3', 'call-4'];
        if (node.id === 'mgr-1' || (node.type === 'rep' && !repIds.includes(node.id))) return false;
        if (node.type === 'customer' && !custIds.includes(node.id)) return false;
        if (node.type === 'call' && !callIds.includes(node.id)) return false;
      }
      return true;
    });
  }, [searchQuery, churnFilter, managerFilter]);

  const activeNodeIds = useMemo(() => new Set(filteredNodes.map((n) => n.id)), [filteredNodes]);

  const filteredEdges = useMemo(() => {
    return INITIAL_EDGES.filter((edge) => activeNodeIds.has(edge.source) && activeNodeIds.has(edge.target));
  }, [activeNodeIds]);

  const selectedNode = useMemo(() => {
    return INITIAL_NODES.find((n) => n.id === selectedNodeId) || null;
  }, [selectedNodeId]);

  // Connected edges for selected node
  const selectedNodeConnected = useMemo(() => {
    if (!selectedNodeId) return { nodeIds: new Set<string>(), edgeIds: new Set<string>() };
    const nodeIds = new Set<string>([selectedNodeId]);
    const edgeIds = new Set<string>();
    INITIAL_EDGES.forEach((e) => {
      if (e.source === selectedNodeId) {
        nodeIds.add(e.target);
        edgeIds.add(e.id);
      } else if (e.target === selectedNodeId) {
        nodeIds.add(e.source);
        edgeIds.add(e.id);
      }
    });
    return { nodeIds, edgeIds };
  }, [selectedNodeId]);

  const getNodeColor = (node: GraphNode) => {
    switch (node.type) {
      case 'manager':
        return '#8B5CF6'; // Violet
      case 'rep':
        return '#0EA5E9'; // Cyan
      case 'customer':
        if (node.churn_risk === 'high') return '#EF4444'; // Red
        if (node.churn_risk === 'medium') return '#F59E0B'; // Amber
        return '#10B981'; // Green
      case 'call':
        return '#F97316'; // Orange
    }
  };

  const handleMouseDown = (e: React.MouseEvent) => {
    if ((e.target as HTMLElement).tagName === 'svg' || (e.target as HTMLElement).tagName === 'rect') {
      setIsDragging(true);
      dragStartRef.current = { x: e.clientX - panOffset.x, y: e.clientY - panOffset.y };
    }
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (isDragging) {
      setPanOffset({
        x: e.clientX - dragStartRef.current.x,
        y: e.clientY - dragStartRef.current.y,
      });
    }
  };

  const handleMouseUp = () => {
    setIsDragging(false);
  };

  const resetView = () => {
    setZoomLevel(1);
    setPanOffset({ x: 0, y: 0 });
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* Header Banner */}
      <div
        style={{
          borderRadius: '16px',
          padding: '22px 26px',
          background: 'linear-gradient(135deg, rgba(30, 27, 75, 0.8) 0%, rgba(17, 24, 39, 0.9) 100%)',
          border: '1px solid rgba(139, 92, 246, 0.3)',
          boxShadow: '0 8px 32px rgba(0, 0, 0, 0.4)',
          display: 'flex',
          alignItems: 'flex-start',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '16px',
        }}
      >
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div
              style={{
                width: '36px',
                height: '36px',
                borderRadius: '10px',
                background: 'linear-gradient(135deg, #6366F1 0%, #8B5CF6 100%)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#FFFFFF',
                boxShadow: '0 4px 16px rgba(99, 102, 241, 0.5)',
              }}
            >
              <Network size={20} />
            </div>
            <h1 style={{ fontSize: '24px', fontWeight: 800, color: '#FFFFFF', margin: 0, letterSpacing: '-0.02em' }}>
              Neo4j Relationship Graph Explorer
            </h1>
          </div>
          <p style={{ color: '#94A3B8', fontSize: '13px', marginTop: '6px', maxWidth: '720px', lineHeight: 1.4 }}>
            Visualizes multi-hop hierarchy between Sales Managers, Reps, Customer Accounts, and Audited Calls with churn risk propagation.
          </p>
        </div>

        {/* Neo4j status badge */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '8px',
              padding: '6px 14px',
              borderRadius: '999px',
              background: 'rgba(99, 102, 241, 0.15)',
              border: '1px solid rgba(99, 102, 241, 0.35)',
              color: '#A5B4FC',
              fontSize: '12px',
              fontWeight: 700,
            }}
          >
            <Database size={14} color="#818CF8" />
            <span>Neo4j 5 • Bolt 7687</span>
            <span
              style={{
                width: '6px',
                height: '6px',
                borderRadius: '50%',
                backgroundColor: '#10B981',
                boxShadow: '0 0 6px #10B981',
              }}
            />
          </div>
          <div
            style={{
              padding: '6px 12px',
              borderRadius: '999px',
              backgroundColor: 'rgba(255, 255, 255, 0.05)',
              border: '1px solid rgba(255, 255, 255, 0.1)',
              fontSize: '11px',
              color: '#CBD5E1',
            }}
          >
            Latency: <strong>2.8 ms</strong> Cypher
          </div>
        </div>
      </div>

      {/* Filter & Toolbar */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '12px',
          padding: '12px 18px',
          borderRadius: '12px',
          backgroundColor: 'rgba(255, 255, 255, 0.03)',
          border: '1px solid rgba(255, 255, 255, 0.06)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '14px', flexWrap: 'wrap' }}>
          {/* Search Node */}
          <div style={{ position: 'relative' }}>
            <Search
              size={14}
              color="#818CF8"
              style={{
                position: 'absolute',
                left: '10px',
                top: '50%',
                transform: 'translateY(-50%)',
                pointerEvents: 'none',
              }}
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Find node or account..."
              style={{
                padding: '6px 10px 6px 30px',
                borderRadius: '8px',
                backgroundColor: 'rgba(15, 13, 36, 0.7)',
                border: '1px solid rgba(255, 255, 255, 0.12)',
                color: '#FFFFFF',
                fontSize: '12px',
                outline: 'none',
                width: '180px',
              }}
            />
          </div>

          {/* Manager Filter */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', color: '#94A3B8' }}>
            <span>Manager:</span>
            <select
              value={managerFilter}
              onChange={(e) => setManagerFilter(e.target.value)}
              style={{
                backgroundColor: 'rgba(15, 13, 36, 0.8)',
                border: '1px solid rgba(255, 255, 255, 0.15)',
                color: '#FFFFFF',
                borderRadius: '6px',
                padding: '4px 8px',
                fontSize: '12px',
                outline: 'none',
                cursor: 'pointer',
              }}
            >
              <option value="all">All Divisions</option>
              <option value="mgr-1">Sarah Jenkins (VP Global)</option>
              <option value="mgr-2">David Zhang (Director EMEA)</option>
            </select>
          </div>

          {/* Churn Filter */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <button
              type="button"
              onClick={() => setChurnFilter(churnFilter === 'high' ? 'all' : 'high')}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '5px',
                padding: '5px 10px',
                borderRadius: '6px',
                background: churnFilter === 'high' ? 'rgba(239, 68, 68, 0.25)' : 'rgba(255, 255, 255, 0.04)',
                border: churnFilter === 'high' ? '1px solid #EF4444' : '1px solid rgba(255, 255, 255, 0.1)',
                color: churnFilter === 'high' ? '#F87171' : '#CBD5E1',
                fontSize: '11px',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              <ShieldAlert size={13} />
              <span>High Churn Risk Only</span>
            </button>
          </div>
        </div>

        {/* Zoom Controls */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <button
            type="button"
            onClick={() => setZoomLevel((prev) => Math.min(2, prev + 0.15))}
            aria-label="Zoom In"
            style={{
              background: 'rgba(255, 255, 255, 0.05)',
              border: '1px solid rgba(255, 255, 255, 0.1)',
              borderRadius: '6px',
              padding: '6px',
              color: '#CBD5E1',
              cursor: 'pointer',
            }}
          >
            <ZoomIn size={15} />
          </button>
          <button
            type="button"
            onClick={() => setZoomLevel((prev) => Math.max(0.6, prev - 0.15))}
            aria-label="Zoom Out"
            style={{
              background: 'rgba(255, 255, 255, 0.05)',
              border: '1px solid rgba(255, 255, 255, 0.1)',
              borderRadius: '6px',
              padding: '6px',
              color: '#CBD5E1',
              cursor: 'pointer',
            }}
          >
            <ZoomOut size={15} />
          </button>
          <button
            type="button"
            onClick={resetView}
            aria-label="Reset View"
            style={{
              background: 'rgba(255, 255, 255, 0.05)',
              border: '1px solid rgba(255, 255, 255, 0.1)',
              borderRadius: '6px',
              padding: '6px 10px',
              color: '#CBD5E1',
              cursor: 'pointer',
              fontSize: '11px',
              display: 'flex',
              alignItems: 'center',
              gap: '4px',
            }}
          >
            <RotateCcw size={13} />
            <span>Reset</span>
          </button>
        </div>
      </div>

      {/* Main Graph View & Detail Drawer Layout */}
      <div style={{ display: 'grid', gridTemplateColumns: selectedNode ? '1fr 340px' : '1fr', gap: '20px', minHeight: '620px' }}>
        {/* Interactive SVG Canvas */}
        <div
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUp}
          style={{
            borderRadius: '16px',
            backgroundColor: '#0F0D24',
            border: '1px solid rgba(139, 92, 246, 0.25)',
            boxShadow: 'inset 0 0 40px rgba(0, 0, 0, 0.7)',
            position: 'relative',
            overflow: 'hidden',
            cursor: isDragging ? 'grabbing' : 'grab',
            minHeight: '620px',
          }}
        >
          {/* Subtle Grid background */}
          <div
            style={{
              position: 'absolute',
              inset: 0,
              backgroundImage: 'radial-gradient(rgba(255, 255, 255, 0.07) 1px, transparent 1px)',
              backgroundSize: '24px 24px',
              pointerEvents: 'none',
            }}
          />

          <svg
            width="100%"
            height="100%"
            viewBox="0 0 1100 660"
            style={{
              transform: `translate(${panOffset.x}px, ${panOffset.y}px) scale(${zoomLevel})`,
              transformOrigin: '50% 50%',
              transition: isDragging ? 'none' : 'transform 0.15s ease-out',
            }}
          >
            <defs>
              <linearGradient id="edgeGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#6366F1" stopOpacity="0.6" />
                <stop offset="100%" stopColor="#A855F7" stopOpacity="0.4" />
              </linearGradient>
              <linearGradient id="churnEdgeGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#EF4444" stopOpacity="0.8" />
                <stop offset="100%" stopColor="#F97316" stopOpacity="0.6" />
              </linearGradient>
              <filter id="glow" x="-20%" y="-20%" width="140%" height="140%">
                <feGaussianBlur stdDeviation="6" result="blur" />
                <feComposite in="SourceGraphic" in2="blur" operator="over" />
              </filter>
            </defs>

            {/* Render Edges */}
            {filteredEdges.map((edge) => {
              const srcNode = INITIAL_NODES.find((n) => n.id === edge.source);
              const tgtNode = INITIAL_NODES.find((n) => n.id === edge.target);
              if (!srcNode || !tgtNode) return null;

              const isHighlighted = selectedNodeConnected.edgeIds.has(edge.id);
              const isChurn = edge.relationship === 'CHURN_RISK';

              const sx = srcNode.x ?? 0;
              const sy = srcNode.y ?? 0;
              const tx = tgtNode.x ?? 0;
              const ty = tgtNode.y ?? 0;

              // Curved control point
              const cx = (sx + tx) / 2;
              const cy = (sy + ty) / 2 - 20;

              return (
                <g key={edge.id}>
                  <path
                    d={`M ${sx} ${sy} Q ${cx} ${cy} ${tx} ${ty}`}
                    fill="none"
                    stroke={isChurn ? 'url(#churnEdgeGrad)' : isHighlighted ? '#818CF8' : 'rgba(255, 255, 255, 0.15)'}
                    strokeWidth={isHighlighted ? 2.8 : isChurn ? 2.2 : 1.4}
                    strokeDasharray={isChurn ? '4 3' : 'none'}
                    filter={isHighlighted ? 'url(#glow)' : undefined}
                  />
                  {/* Relationship label */}
                  <text
                    x={cx}
                    y={cy - 4}
                    fill={isChurn ? '#F87171' : isHighlighted ? '#A5B4FC' : '#64748B'}
                    fontSize="9"
                    fontWeight="700"
                    textAnchor="middle"
                    fontFamily="monospace"
                  >
                    {edge.relationship}
                  </text>
                </g>
              );
            })}

            {/* Render Nodes */}
            {filteredNodes.map((node) => {
              const color = getNodeColor(node);
              const isSelected = selectedNodeId === node.id;
              const isRelated = selectedNodeConnected.nodeIds.has(node.id);
              const nx = node.x ?? 0;
              const ny = node.y ?? 0;

              const radius = node.type === 'manager' ? 26 : node.type === 'rep' ? 22 : node.type === 'customer' ? 24 : 18;

              return (
                <g
                  key={node.id}
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedNodeId(node.id);
                  }}
                  style={{ cursor: 'pointer' }}
                >
                  {/* Selection Ring */}
                  {isSelected && (
                    <circle
                      cx={nx}
                      cy={ny}
                      r={radius + 8}
                      fill="none"
                      stroke={color}
                      strokeWidth="2.5"
                      strokeDasharray="4 2"
                      filter="url(#glow)"
                    />
                  )}

                  {/* Pulsing Alert for Churn Risk */}
                  {node.type === 'customer' && node.churn_risk === 'high' && (
                    <circle
                      cx={nx}
                      cy={ny}
                      r={radius + 5}
                      fill="none"
                      stroke="#EF4444"
                      strokeWidth="1.5"
                      opacity="0.8"
                    />
                  )}

                  {/* Node Circle */}
                  <circle
                    cx={nx}
                    cy={ny}
                    r={radius}
                    fill="#151233"
                    stroke={color}
                    strokeWidth={isSelected ? 3.5 : isRelated ? 2.5 : 1.8}
                    filter={isSelected ? 'url(#glow)' : undefined}
                  />

                  {/* Node Icon / Initial */}
                  <text
                    x={nx}
                    y={ny + 4}
                    fill="#FFFFFF"
                    fontSize={node.type === 'manager' ? '12' : '11'}
                    fontWeight="700"
                    textAnchor="middle"
                    pointerEvents="none"
                  >
                    {node.type === 'manager' ? '👑' : node.type === 'rep' ? '👤' : node.type === 'customer' ? '🏢' : '📞'}
                  </text>

                  {/* Node Label Below */}
                  <text
                    x={nx}
                    y={ny + radius + 14}
                    fill={isSelected ? '#FFFFFF' : '#CBD5E1'}
                    fontSize="11"
                    fontWeight={isSelected ? '700' : '600'}
                    textAnchor="middle"
                    pointerEvents="none"
                  >
                    {node.label}
                  </text>

                  {/* Subtitle / Department / Deal value */}
                  <text
                    x={nx}
                    y={ny + radius + 26}
                    fill={node.churn_risk === 'high' ? '#F87171' : '#94A3B8'}
                    fontSize="9"
                    fontWeight={node.churn_risk === 'high' ? '700' : '500'}
                    textAnchor="middle"
                    pointerEvents="none"
                  >
                    {node.deal_value || node.title || node.department || node.sentiment}
                  </text>
                </g>
              );
            })}
          </svg>

          {/* Canvas Legend */}
          <div
            style={{
              position: 'absolute',
              bottom: '14px',
              left: '16px',
              backgroundColor: 'rgba(19, 16, 43, 0.85)',
              backdropFilter: 'blur(8px)',
              padding: '8px 12px',
              borderRadius: '8px',
              border: '1px solid rgba(255, 255, 255, 0.08)',
              display: 'flex',
              alignItems: 'center',
              gap: '12px',
              fontSize: '11px',
              color: '#94A3B8',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
              <span style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: '#8B5CF6' }} />
              <span>Manager</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
              <span style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: '#0EA5E9' }} />
              <span>Sales Rep</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
              <span style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: '#10B981' }} />
              <span>Customer</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
              <span style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: '#EF4444' }} />
              <span>High Churn Risk</span>
            </div>
          </div>
        </div>

        {/* Selected Node Details Drawer */}
        {selectedNode && (
          <div
            style={{
              borderRadius: '16px',
              backgroundColor: 'rgba(23, 20, 48, 0.8)',
              border: '1px solid rgba(139, 92, 246, 0.3)',
              padding: '20px',
              display: 'flex',
              flexDirection: 'column',
              gap: '16px',
              boxShadow: '0 8px 30px rgba(0, 0, 0, 0.4)',
              animation: 'fadeIn 0.15s ease-out',
            }}
          >
            {/* Drawer Header */}
            <div>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <span
                  style={{
                    fontSize: '10px',
                    fontWeight: 700,
                    textTransform: 'uppercase',
                    padding: '2px 8px',
                    borderRadius: '999px',
                    backgroundColor: `${getNodeColor(selectedNode)}22`,
                    color: getNodeColor(selectedNode),
                    border: `1px solid ${getNodeColor(selectedNode)}44`,
                  }}
                >
                  {selectedNode.type} Node
                </span>
                <button
                  type="button"
                  onClick={() => setSelectedNodeId(null)}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: '#94A3B8',
                    cursor: 'pointer',
                    fontSize: '12px',
                  }}
                >
                  Close
                </button>
              </div>

              <h2 style={{ fontSize: '18px', fontWeight: 800, color: '#FFFFFF', marginTop: '8px', marginBottom: '2px' }}>
                {selectedNode.label}
              </h2>
              <div style={{ fontSize: '12px', color: '#94A3B8' }}>
                {selectedNode.title || selectedNode.department || selectedNode.deal_value}
              </div>
            </div>

            {/* Properties List */}
            <div
              style={{
                borderRadius: '10px',
                backgroundColor: 'rgba(11, 9, 26, 0.55)',
                padding: '12px',
                display: 'flex',
                flexDirection: 'column',
                gap: '8px',
                fontSize: '12px',
              }}
            >
              {selectedNode.churn_risk && (
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ color: '#94A3B8' }}>Churn Risk:</span>
                  <span
                    style={{
                      fontWeight: 700,
                      color: selectedNode.churn_risk === 'high' ? '#EF4444' : selectedNode.churn_risk === 'medium' ? '#F59E0B' : '#10B981',
                    }}
                  >
                    {selectedNode.churn_risk.toUpperCase()}
                  </span>
                </div>
              )}

              {selectedNode.deal_value && (
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: '#94A3B8' }}>Contract ARR:</span>
                  <strong style={{ color: '#FFFFFF' }}>{selectedNode.deal_value}</strong>
                </div>
              )}

              {selectedNode.status && (
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: '#94A3B8' }}>Pipeline Status:</span>
                  <span style={{ color: '#CBD5E1' }}>{selectedNode.status}</span>
                </div>
              )}

              {selectedNode.sentiment && (
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: '#94A3B8' }}>Audit Sentiment:</span>
                  <span style={{ color: '#F87171', fontWeight: 700 }}>{selectedNode.sentiment}</span>
                </div>
              )}

              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: '#94A3B8' }}>Graph Degree:</span>
                <span style={{ color: '#A5B4FC' }}>{selectedNodeConnected.nodeIds.size - 1} Direct Connections</span>
              </div>
            </div>

            {/* Generated Cypher Query */}
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '11px', color: '#94A3B8', marginBottom: '6px' }}>
                <Code2 size={13} color="#818CF8" />
                <span>Generated Cypher Query:</span>
              </div>
              <div
                style={{
                  backgroundColor: 'rgba(10, 8, 25, 0.85)',
                  borderRadius: '8px',
                  padding: '10px',
                  fontFamily: 'monospace',
                  fontSize: '11px',
                  color: '#A7F3D0',
                  lineHeight: 1.4,
                  border: '1px solid rgba(255, 255, 255, 0.08)',
                  overflowX: 'auto',
                }}
              >
                {selectedNode.type === 'customer'
                  ? `MATCH (c:Customer {id: '${selectedNode.id}'})<-[:HANDLES_ACCOUNT]-(r:SalesRep)<-[:MANAGES]-(m:Manager)\nRETURN c, r, m;`
                  : selectedNode.type === 'rep'
                  ? `MATCH (r:SalesRep {id: '${selectedNode.id}'})-[:HANDLES_ACCOUNT]->(c:Customer)\nOPTIONAL MATCH (c)-[:CHURN_RISK]->(alert)\nRETURN r, c, alert;`
                  : `MATCH (n {id: '${selectedNode.id}'})-[r]-(neighbor)\nRETURN n, r, neighbor;`}
              </div>
            </div>

            {/* Quick Actions */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginTop: 'auto' }}>
              <button
                type="button"
                onClick={() => navigate(`/search?q=${encodeURIComponent(selectedNode.label)}`)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '6px',
                  padding: '8px 14px',
                  borderRadius: '8px',
                  background: 'rgba(99, 102, 241, 0.2)',
                  border: '1px solid rgba(99, 102, 241, 0.4)',
                  color: '#C7D2FE',
                  fontSize: '12px',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                <span>Search Transcripts for "{selectedNode.label}"</span>
                <ExternalLink size={13} />
              </button>

              <button
                type="button"
                onClick={() => navigate('/telemetry')}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '6px',
                  padding: '8px 14px',
                  borderRadius: '8px',
                  background: 'linear-gradient(135deg, #6366F1 0%, #8B5CF6 100%)',
                  border: 'none',
                  color: '#FFFFFF',
                  fontSize: '12px',
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                <span>Open Acoustic Telemetry</span>
                <ArrowRight size={13} />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

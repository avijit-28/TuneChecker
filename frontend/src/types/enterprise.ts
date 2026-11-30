export type UserRole = 'Admin' | 'Manager' | 'Sales Rep';

export interface Organization {
  id: string;
  name: string;
  tier: 'Enterprise' | 'Scale' | 'Growth';
  region: string;
  avatarColor: string;
}

export interface EnterpriseNotification {
  id: string;
  title: string;
  description: string;
  timestamp: string;
  type: 'alert' | 'warning' | 'success' | 'info';
  read: boolean;
  link?: string;
}

export interface SearchHit {
  id: string;
  call_id: string;
  deal_name: string;
  sales_rep: string;
  customer_name: string;
  timestamp: string;
  tone: 'red' | 'green' | 'amber';
  score: number; // 0 - 100
  matched_field: string;
  snippet_html: string;
  audio_start_sec: number;
  duration_sec: number;
  highlighted_terms: string[];
}

export interface SearchResponse {
  query: string;
  total_hits: number;
  query_latency_ms: number;
  cluster_status: string;
  hits: SearchHit[];
}

export interface GraphNode {
  id: string;
  label: string;
  type: 'manager' | 'rep' | 'customer' | 'call';
  title?: string;
  department?: string;
  churn_risk?: 'high' | 'medium' | 'low';
  deal_value?: string;
  status?: string;
  sentiment?: string;
  avatar?: string;
  x?: number;
  y?: number;
}

export interface GraphEdge {
  id: string;
  source: string;
  target: string;
  relationship: 'MANAGES' | 'HANDLES_ACCOUNT' | 'AUDITED_CALL' | 'CHURN_RISK';
  weight?: number;
}

export interface GraphData {
  nodes: GraphNode[];
  edges: GraphEdge[];
  generated_at: string;
  neo4j_latency_ms: number;
}

export interface TelemetryPoint {
  time_sec: number;
  pitch_hz: number;       // Fundamental frequency F0 (80 - 400 Hz)
  rms_db: number;         // Loudness in dBFS (-60 to 0 dB)
  zcr: number;            // Zero Crossing Rate (0.0 - 0.5)
  speaker: 'rep' | 'customer' | 'silence';
  stress_score: number;   // 0.0 - 1.0 (Voice tremor / tension)
  is_anomaly?: boolean;
  anomaly_label?: string;
}

export interface TelemetrySummary {
  call_id: string;
  cassandra_keyspace: string;
  partition_key: string;
  sample_rate_hz: number;
  read_latency_ms: number;
  total_samples: number;
  duration_sec: number;
  mean_pitch_hz: number;
  pitch_drift_hz: number;
  dynamic_range_db: number;
  jitter_percent: number;
  shimmer_percent: number;
  stress_level: 'Low' | 'Moderate' | 'Critical';
  points: TelemetryPoint[];
}

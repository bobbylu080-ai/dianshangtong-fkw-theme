export type PlatformId =
  | 'douyin'
  | 'shipinhao'
  | 'gongzhonghao'
  | 'xiaohongshu'
  | 'baijiahao'
  | 'sohu';

export interface PlatformSpec {
  id: PlatformId;
  name: string;
  short_name: string;
  creator_url: string;
  dm_url: string;
  supported_types: string[];
  title_max_len: number;
  body_max_len: number;
  max_tags: number;
  risk_level: 'high' | 'medium' | 'low';
  supports_dm: boolean;
  recommended_daily_publish: number;
  recommended_daily_dm: number;
  safe_cta_tip: string;
  reference_repos: string[];
}

export interface ContentTemplate {
  id: string;
  name: string;
  content_type: 'article' | 'video' | 'image_text';
  target_audience: string;
  title: string;
  body: string;
  tags: string[];
}

export interface ComplianceHit {
  rule_id: string;
  category: string;
  category_label: string;
  matched: string;
  start: number;
  end: number;
  severity: 'critical' | 'warn' | 'info';
  reason: string;
  suggestion: string;
}

export interface ComplianceReport {
  platform: string;
  scene: string;
  score: number;
  risk_level: 'safe' | 'caution' | 'high_risk' | 'blocked';
  passed: boolean;
  hit_count: number;
  critical_count: number;
  warn_count: number;
  hits: ComplianceHit[];
  sanitized_text: string;
  safe_cta_tip?: string;
}

export interface Account {
  id: string;
  platform: PlatformId;
  name: string;
  handle: string;
  matrix_role: string;
  status: 'active' | 'cookie_expired' | 'cooldown' | 'circuit_broken' | 'pending_login';
  proxy_url: string;
  proxy_ip: string;
  browser_mode: 'playwright_isolated' | 'cdp_fingerprint' | 'extension_bridge';
  cdp_endpoint: string;
  profile_dir: string;
  fingerprint: Record<string, any>;
  cookie_status: string;
  cookie_updated_at: string;
  daily_publish_limit: number;
  daily_publish_used: number;
  daily_dm_limit: number;
  daily_dm_used: number;
  health_score: number;
  risk_events_count: number;
  last_active_at: string;
  notes: string;
  platform_info?: PlatformSpec;
  dm_rate_stats?: {
    rate_per_min: number;
    burst: number;
    available_tokens: number;
    sent: number;
    throttled: number;
  };
}

export interface ProxyConflict {
  type: 'ip_conflict' | 'missing_proxy';
  severity: 'critical' | 'warn';
  platform: PlatformId;
  platform_name: string;
  proxy_ip: string;
  account_ids: string[];
  account_names: string[];
  message: string;
  recommendation: string;
}

export interface AdaptedVariant {
  account_id: string;
  account_name: string;
  platform: PlatformId;
  platform_name: string;
  matrix_role: string;
  angle: string;
  content_type: string;
  adapted_title: string;
  adapted_body: string;
  adapted_tags: string[];
  title_len: number;
  title_max_len: number;
  compliance: ComplianceReport;
  scheduled_at: string;
  has_ip_conflict: boolean;
  quota_remaining: number;
  account_status: string;
  proxy_ip: string;
  browser_mode: string;
  max_similarity: number;
}

export interface SimilarityReport {
  max_similarity: number;
  threshold: number;
  passed: boolean;
  pairs: Array<{
    a_account: string;
    b_account: string;
    a_platform: string;
    b_platform: string;
    similarity: number;
    warning: boolean;
  }>;
}

export interface PublishTask {
  id: string;
  batch_id: string;
  account_id: string;
  account_name: string;
  matrix_role: string;
  platform: PlatformId;
  platform_name: string;
  content_type: string;
  adapted_title: string;
  adapted_body: string;
  adapted_tags: string[];
  media_paths: string[];
  media_perturbed: number;
  similarity_score: number;
  compliance_passed: number;
  scheduled_at: string;
  started_at: string;
  finished_at: string;
  status: 'scheduled' | 'queued' | 'running' | 'published' | 'blocked_risk' | 'failed' | 'cancelled';
  execution_mode: string;
  remote_post_url: string;
  error_message: string;
  trace_logs: Array<{ step: string; status: string; msg: string }>;
  created_at: string;
}

export interface DmConversation {
  id: string;
  platform: PlatformId;
  platform_name: string;
  account_id: string;
  account_name: string;
  contact_id: string;
  contact_name: string;
  contact_avatar: string;
  company_hint: string;
  ecom_platforms: string[];
  monthly_invoice_est: string;
  intent_score: number;
  crm_stage: 'new' | 'high_intent' | 'demo_booked' | 'wechat_added' | 'won' | 'invalid';
  tags: string[];
  unread_count: number;
  auto_reply_enabled: boolean;
  last_message_preview: string;
  last_message_at: string;
  notes: string;
  platform_safe_cta_tip?: string;
  account_dm_quota?: {
    used: number;
    limit: number;
    rate_stats: {
      rate_per_min: number;
      burst: number;
      available_tokens: number;
      sent: number;
      throttled: number;
    };
  };
}

export interface DmMessage {
  id: string;
  conversation_id: string;
  direction: 'inbound' | 'outbound';
  sender_name: string;
  content: string;
  is_auto_reply: boolean;
  compliance_warnings: ComplianceHit[];
  delivery_status: string;
  created_at: string;
}

export interface AutoReplyRule {
  id: string;
  name: string;
  platforms: PlatformId[];
  trigger_keywords: string[];
  intent_category: string;
  reply_template: string;
  safe_cta_hint: string;
  delay_min_sec: number;
  delay_max_sec: number;
  priority: number;
  enabled: boolean;
}

export interface AuditLog {
  id: string;
  category: string;
  severity: 'info' | 'warn' | 'critical';
  account_id: string;
  platform: string;
  title: string;
  detail: string;
  created_at: string;
}

export interface SystemSettings {
  execution_mode: 'dry_run' | 'live_browser';
  stagger_min_minutes: number;
  stagger_max_minutes: number;
  avoid_night_hours: boolean;
  similarity_warning_threshold: number;
  dm_token_rate_per_min: number;
  dm_token_burst: number;
  dm_reply_delay_min_sec: number;
  dm_reply_delay_max_sec: number;
  circuit_breaker_risk_limit: number;
  auto_perturb_media: boolean;
  block_high_risk_publish: boolean;
  block_high_risk_dm: boolean;
  custom_banned_words: string[];
  llm_api_base: string;
  llm_model: string;
  llm_api_key: string;
}

export interface OverviewData {
  kpis: {
    total_accounts: number;
    active_accounts: number;
    published_tasks: number;
    scheduled_tasks: number;
    blocked_risk_tasks: number;
    unread_dms: number;
    total_conversations: number;
    high_intent_leads: number;
    avg_health_score: number;
    risk_alerts_count: number;
  };
  platform_matrix: Array<{
    platform: PlatformId;
    name: string;
    short_name: string;
    supported_types: string[];
    risk_level: string;
    account_count: number;
    active_accounts: number;
    published_count: number;
    scheduled_count: number;
    unread_dms: number;
    high_intent_leads: number;
    avg_health: number;
  }>;
  proxy_conflicts: ProxyConflict[];
  recent_tasks: PublishTask[];
  recent_leads: DmConversation[];
  recent_logs: AuditLog[];
  settings: SystemSettings;
}

import type {
  Account,
  AdaptedVariant,
  AutoReplyRule,
  ComplianceReport,
  ContentTemplate,
  DmConversation,
  DmMessage,
  OverviewData,
  PlatformSpec,
  ProxyConflict,
  PublishTask,
  SimilarityReport,
  SystemSettings,
} from './types';

async function request<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    headers: {
      'Content-Type': 'application/json',
      ...(options?.headers || {}),
    },
    ...options,
  });
  if (!res.ok) {
    let msg = `请求失败 (${res.status})`;
    try {
      const data = await res.json();
      if (data?.detail) msg = data.detail;
    } catch {
      // ignore
    }
    throw new Error(msg);
  }
  return res.json();
}

export const api = {
  getOverview: () => request<OverviewData>('/api/overview'),
  getPlatforms: () => request<{ platforms: PlatformSpec[]; templates: ContentTemplate[] }>('/api/platforms'),

  // Accounts
  getAccounts: (platform = 'all') =>
    request<{ accounts: Account[]; proxy_conflicts: ProxyConflict[] }>(
      `/api/accounts?platform=${encodeURIComponent(platform)}`
    ),
  createAccount: (body: Record<string, unknown>) =>
    request<{ account: Account }>('/api/accounts', { method: 'POST', body: JSON.stringify(body) }),
  updateAccount: (id: string, body: Record<string, unknown>) =>
    request<{ account: Account }>(`/api/accounts/${id}`, { method: 'PATCH', body: JSON.stringify(body) }),
  deleteAccount: (id: string) =>
    request<{ deleted: boolean }>(`/api/accounts/${id}`, { method: 'DELETE' }),
  refreshFingerprint: (id: string) =>
    request<{ account: Account }>(`/api/accounts/${id}/refresh-fingerprint`, { method: 'POST' }),
  importCookies: (id: string, cookies_json: string) =>
    request<{ account: Account; storage_state_path: string }>(`/api/accounts/${id}/import-cookies`, {
      method: 'POST',
      body: JSON.stringify({ cookies_json, source: 'workbench_manual' }),
    }),
  resetHealth: (id: string) =>
    request<{ account: Account }>(`/api/accounts/${id}/reset-health`, { method: 'POST' }),

  // Compliance, Adaptation & Publishing
  checkCompliance: (text: string, platform: string, scene: 'publish' | 'dm' = 'publish') =>
    request<ComplianceReport>('/api/compliance/check', {
      method: 'POST',
      body: JSON.stringify({ text, platform, scene }),
    }),
  adaptContent: (body: {
    title: string;
    body: string;
    tags: string[];
    content_type: string;
    account_ids: string[];
  }) =>
    request<{ variants: AdaptedVariant[]; similarity: SimilarityReport; proxy_conflicts: ProxyConflict[] }>(
      '/api/content/adapt',
      { method: 'POST', body: JSON.stringify(body) }
    ),
  uploadMedia: async (file: File) => {
    const fd = new FormData();
    fd.append('file', file);
    const res = await fetch('/api/media/upload', { method: 'POST', body: fd });
    if (!res.ok) throw new Error('媒体上传失败');
    return res.json() as Promise<{ filename: string; saved_path: string; size_bytes: number }>;
  },
  publishBatch: (body: Record<string, unknown>) =>
    request<{ batch_id: string; tasks: PublishTask[]; similarity: SimilarityReport }>('/api/publish/batch', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  // Tasks
  getTasks: (status = 'all', platform = 'all') =>
    request<{ tasks: PublishTask[] }>(
      `/api/tasks?status=${encodeURIComponent(status)}&platform=${encodeURIComponent(platform)}`
    ),
  executeTask: (taskId: string) =>
    request<{ task: PublishTask }>(`/api/tasks/${taskId}/execute`, { method: 'POST' }),
  cancelTask: (taskId: string) =>
    request<{ task: PublishTask }>(`/api/tasks/${taskId}/cancel`, { method: 'POST' }),

  // Aggregated DM Hub
  getConversations: (params: { platform?: string; stage?: string; unread_only?: boolean; q?: string } = {}) => {
    const qs = new URLSearchParams();
    if (params.platform) qs.set('platform', params.platform);
    if (params.stage) qs.set('stage', params.stage);
    if (params.unread_only) qs.set('unread_only', 'true');
    if (params.q) qs.set('q', params.q);
    return request<{ conversations: DmConversation[] }>(`/api/dm/conversations?${qs.toString()}`);
  },
  getConversationDetail: (convId: string) =>
    request<{ conversation: DmConversation; messages: DmMessage[] }>(`/api/dm/conversations/${convId}`),
  updateConversation: (convId: string, body: Record<string, unknown>) =>
    request<{ conversation: DmConversation }>(`/api/dm/conversations/${convId}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),
  replyDm: (convId: string, body: { content: string; is_auto_reply?: boolean; force_sanitize?: boolean }) =>
    request<any>(`/api/dm/conversations/${convId}/reply`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  suggestDmReply: (convId: string) =>
    request<{ source: string; draft: string; compliance: ComplianceReport; safe_cta_tip: string }>(
      `/api/dm/conversations/${convId}/suggest`,
      { method: 'POST' }
    ),
  syncDms: () => request<{ synced: number; message: string }>('/api/dm/sync', { method: 'POST' }),

  // Rules & Settings
  getRules: () => request<{ rules: AutoReplyRule[] }>('/api/rules/auto-reply'),
  createRule: (body: Record<string, unknown>) =>
    request<{ rule_id: string; ok: boolean }>('/api/rules/auto-reply', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  deleteRule: (ruleId: string) =>
    request<{ deleted: boolean }>(`/api/rules/auto-reply/${ruleId}`, { method: 'DELETE' }),
  getSettings: () => request<{ settings: SystemSettings }>('/api/settings'),
  updateSettings: (body: Partial<SystemSettings>) =>
    request<{ settings: SystemSettings }>('/api/settings', {
      method: 'PUT',
      body: JSON.stringify(body),
    }),
};

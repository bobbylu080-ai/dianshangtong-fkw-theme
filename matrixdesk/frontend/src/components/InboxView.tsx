import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Bot,
  CheckCircle2,
  RefreshCw,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  Wand2,
} from 'lucide-react';
import { api } from '../api';
import type { ComplianceReport, DmConversation, DmMessage } from '../types';

interface Props {
  onNotify: (msg: string, type?: 'default' | 'success' | 'error') => void;
  onDataChange: () => void;
}

const PLAT_FILTERS = [
  ['all', '全部'],
  ['douyin', '抖音'],
  ['shipinhao', '视频号'],
  ['gongzhonghao', '公众号'],
  ['xiaohongshu', '小红书'],
  ['baijiahao', '百家号'],
  ['sohu', '搜狐号'],
];

const CRM_STAGES: Array<[DmConversation['crm_stage'], string]> = [
  ['new', '新咨询'],
  ['high_intent', '高意向-电商卖家'],
  ['demo_booked', '已预约演示'],
  ['wechat_added', '已加企微'],
  ['won', '已付费成交'],
  ['invalid', '无效/非目标'],
];

export const InboxView: React.FC<Props> = ({ onNotify, onDataChange }) => {
  const [conversations, setConversations] = useState<DmConversation[]>([]);
  const [platformFilter, setPlatformFilter] = useState('all');
  const [searchText, setSearchText] = useState('');
  const [unreadOnly, setUnreadOnly] = useState(false);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [activeConv, setActiveConv] = useState<DmConversation | null>(null);
  const [messages, setMessages] = useState<DmMessage[]>([]);

  const [draft, setDraft] = useState('');
  const [draftCompliance, setDraftCompliance] = useState<ComplianceReport | null>(null);
  const [sending, setSending] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [suggesting, setSuggesting] = useState(false);

  // Right CRM editable fields
  const [crmCompany, setCrmCompany] = useState('');
  const [crmVolume, setCrmVolume] = useState('');
  const [crmNotes, setCrmNotes] = useState('');

  const loadConversations = async (keepSelection = true) => {
    try {
      const res = await api.getConversations({
        platform: platformFilter,
        unread_only: unreadOnly,
        q: searchText,
      });
      setConversations(res.conversations);
      if (res.conversations.length > 0 && (!keepSelection || !selectedId)) {
        setSelectedId(res.conversations[0].id);
      }
    } catch (e: any) {
      onNotify(e.message, 'error');
    }
  };

  const loadDetail = async (convId: string) => {
    try {
      const res = await api.getConversationDetail(convId);
      setActiveConv(res.conversation);
      setMessages(res.messages);
      setCrmCompany(res.conversation.company_hint || '');
      setCrmVolume(res.conversation.monthly_invoice_est || '');
      setCrmNotes(res.conversation.notes || '');
      setConversations((prev) =>
        prev.map((c) => (c.id === convId ? { ...c, unread_count: 0 } : c))
      );
      onDataChange();
    } catch (e: any) {
      onNotify(e.message, 'error');
    }
  };

  useEffect(() => {
    loadConversations(true);
  }, [platformFilter, unreadOnly, searchText]);

  useEffect(() => {
    if (selectedId) {
      loadDetail(selectedId);
      setDraft('');
      setDraftCompliance(null);
    }
  }, [selectedId]);

  // Debounced live DM compliance check whenever user types a reply
  useEffect(() => {
    if (!activeConv || !draft.trim()) {
      setDraftCompliance(null);
      return;
    }
    const timer = setTimeout(async () => {
      try {
        const rep = await api.checkCompliance(draft, activeConv.platform, 'dm');
        setDraftCompliance(rep);
      } catch {
        // ignore
      }
    }, 280);
    return () => clearTimeout(timer);
  }, [draft, activeConv?.id, activeConv?.platform]);

  const handleSync = async () => {
    setSyncing(true);
    try {
      const res = await api.syncDms();
      onNotify(res.message, 'success');
      await loadConversations(false);
      onDataChange();
    } catch (e: any) {
      onNotify(e.message, 'error');
    } finally {
      setSyncing(false);
    }
  };

  const handleSuggest = async () => {
    if (!activeConv) return;
    setSuggesting(true);
    try {
      const res = await api.suggestDmReply(activeConv.id);
      setDraft(res.draft);
      setDraftCompliance(res.compliance);
      onNotify(`已生成合规 B2B 话术（来源：${res.source}）`, 'success');
    } catch (e: any) {
      onNotify(e.message, 'error');
    } finally {
      setSuggesting(false);
    }
  };

  const handleSend = async (forceSanitize = false) => {
    if (!activeConv || !draft.trim()) return;
    setSending(true);
    try {
      const res = await api.replyDm(activeConv.id, {
        content: draft.trim(),
        force_sanitize: forceSanitize,
      });
      if (!res.ok) {
        if (res.compliance) setDraftCompliance(res.compliance);
        onNotify(res.message || '私信发送被防封策略拦截', 'error');
      } else {
        setDraft('');
        setDraftCompliance(null);
        onNotify(
          `发送成功（拟人随机延迟 ${res.humanized_delay_plan_sec}s · 剩余令牌 ${res.rate_stats?.available_tokens}）`,
          'success'
        );
        await loadDetail(activeConv.id);
        await loadConversations(true);
      }
    } catch (e: any) {
      onNotify(e.message, 'error');
    } finally {
      setSending(false);
    }
  };

  const handleSaveCrm = async (stageOverride?: DmConversation['crm_stage']) => {
    if (!activeConv) return;
    try {
      const res = await api.updateConversation(activeConv.id, {
        crm_stage: stageOverride || activeConv.crm_stage,
        company_hint: crmCompany,
        monthly_invoice_est: crmVolume,
        notes: crmNotes,
      });
      setActiveConv((prev) => (prev ? { ...prev, ...res.conversation } : res.conversation));
      setConversations((prev) =>
        prev.map((c) => (c.id === activeConv.id ? { ...c, ...res.conversation } : c))
      );
      onNotify('B2B 企业线索档案已更新', 'success');
      onDataChange();
    } catch (e: any) {
      onNotify(e.message, 'error');
    }
  };

  const toggleAutoReply = async () => {
    if (!activeConv) return;
    try {
      const nextVal = !activeConv.auto_reply_enabled;
      await api.updateConversation(activeConv.id, { auto_reply_enabled: nextVal });
      setActiveConv({ ...activeConv, auto_reply_enabled: nextVal });
      onNotify(nextVal ? '已开启该会话智能防封自动回复' : '已切换为纯人工跟进模式', 'default');
    } catch (e: any) {
      onNotify(e.message, 'error');
    }
  };

  return (
    <div className="inbox-layout">
      {/* Left Column: Unified 6-Platform Conversation List */}
      <div className="inbox-list-col">
        <div className="inbox-list-head">
          <div style={{ display: 'flex', gap: 6, marginBottom: 8 }}>
            <div style={{ position: 'relative', flex: 1 }}>
              <Search size={14} style={{ position: 'absolute', left: 9, top: 10, color: 'var(--ink-faint)' }} />
              <input
                id="inbox-search"
                className="input"
                style={{ paddingLeft: 28, fontSize: 12.5 }}
                placeholder="搜客户名 / 公司 / 私信..."
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
              />
            </div>
            <button
              id="sync-dm-btn"
              className="btn btn-sm"
              title="同步全平台最新私信"
              onClick={handleSync}
              disabled={syncing}
            >
              <RefreshCw size={13} />
            </button>
          </div>
          <div className="filter-bar" style={{ gap: 4 }}>
            {PLAT_FILTERS.map(([val, label]) => (
              <button
                key={val}
                className={`pill-btn ${platformFilter === val ? 'active' : ''}`}
                style={{ padding: '3px 7px', fontSize: 11.5 }}
                onClick={() => setPlatformFilter(val)}
              >
                {label}
              </button>
            ))}
          </div>
          <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: 'var(--ink-secondary)', marginTop: 8, cursor: 'pointer' }}>
            <input type="checkbox" checked={unreadOnly} onChange={(e) => setUnreadOnly(e.target.checked)} />
            仅看未读私信
          </label>
        </div>

        <div className="inbox-list-scroll">
          {conversations.map((c) => {
            const active = c.id === selectedId;
            return (
              <button
                key={c.id}
                className={`conv-item ${active ? 'active' : ''}`}
                onClick={() => setSelectedId(c.id)}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
                    <span className={`platform-chip platform-${c.platform}`} style={{ padding: '1px 6px', fontSize: 11 }}>
                      {c.platform_name}
                    </span>
                    <strong style={{ fontSize: 13, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {c.contact_name}
                    </strong>
                  </div>
                  {c.unread_count > 0 && <span className="nav-badge accent">{c.unread_count}</span>}
                </div>
                <div
                  style={{
                    fontSize: 12,
                    color: 'var(--ink-secondary)',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                    marginBottom: 5,
                  }}
                >
                  {c.last_message_preview}
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 11, color: 'var(--ink-faint)' }}>
                  <span style={{ color: c.intent_score >= 80 ? 'var(--success)' : 'var(--ink-muted)', fontWeight: 600 }}>
                    意向 {c.intent_score}分
                  </span>
                  <span className="mono">{c.last_message_at.slice(11, 16)}</span>
                </div>
              </button>
            );
          })}
          {conversations.length === 0 && (
            <div style={{ padding: 24, textAlign: 'center', fontSize: 12.5, color: 'var(--ink-muted)' }}>
              暂无匹配私信，点击右上角刷新同步
            </div>
          )}
        </div>
      </div>

      {/* Center Column: Thread + Live Anti-Ban DM Composer */}
      <div className="inbox-thread-col">
        {!activeConv ? (
          <div style={{ padding: 48, textAlign: 'center', color: 'var(--ink-muted)' }}>请选择左侧会话开始处理客户私信</div>
        ) : (
          <>
            <div className="thread-header">
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span className={`platform-chip platform-${activeConv.platform}`}>{activeConv.platform_name}</span>
                  <strong style={{ fontSize: 14.5 }}>{activeConv.contact_name}</strong>
                  {activeConv.company_hint && (
                    <span style={{ fontSize: 12, color: 'var(--ink-muted)' }}>· {activeConv.company_hint}</span>
                  )}
                </div>
                <div style={{ fontSize: 11.5, color: 'var(--ink-muted)', marginTop: 3 }}>
                  承接矩阵号：<strong>{activeConv.account_name}</strong>
                  {activeConv.account_dm_quota && (
                    <span className="mono" style={{ marginLeft: 10 }}>
                      今日额度 {activeConv.account_dm_quota.used}/{activeConv.account_dm_quota.limit} · 令牌桶 {activeConv.account_dm_quota.rate_stats.available_tokens}
                    </span>
                  )}
                </div>
              </div>
              <button className={`btn btn-sm ${activeConv.auto_reply_enabled ? 'btn-primary' : ''}`} onClick={toggleAutoReply}>
                <Bot size={13} />
                {activeConv.auto_reply_enabled ? '自动辅助: 开启' : '人工接管中'}
              </button>
            </div>

            <div className="thread-messages">
              {messages.map((m) => (
                <div key={m.id} className={`msg-row ${m.direction}`}>
                  <div className="msg-bubble">{m.content}</div>
                  <div className="msg-meta">
                    <span>{m.sender_name}</span>
                    {m.is_auto_reply && <span className="badge badge-accent">智能回复</span>}
                    <span className="mono">{m.created_at.slice(5, 16)}</span>
                  </div>
                </div>
              ))}
            </div>

            <div className="thread-composer">
              {/* Live Pre-Send DM Anti-Ban Guard */}
              {draftCompliance && !draftCompliance.passed && (
                <div className="alert-banner" style={{ marginBottom: 10, padding: '9px 12px' }} id="dm-risk-warning">
                  <div style={{ display: 'flex', gap: 8, alignItems: 'flex-start', fontSize: 12 }}>
                    <AlertTriangle size={15} style={{ flexShrink: 0, marginTop: 1 }} />
                    <div>
                      <strong>私信防封拦截警告（{draftCompliance.score}分）：</strong>
                      {draftCompliance.hits.map((h, idx) => (
                        <span key={idx} style={{ marginRight: 8 }}>
                          命中「{h.matched}」({h.category_label})
                        </span>
                      ))}
                    </div>
                  </div>
                  <button
                    className="btn btn-sm btn-dark"
                    onClick={() => setDraft(draftCompliance.sanitized_text)}
                  >
                    <Wand2 size={12} />
                    一键改写安全话术
                  </button>
                </div>
              )}

              {draftCompliance && draftCompliance.passed && draft.trim() && (
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11.5, color: 'var(--success)', marginBottom: 6 }}>
                  <ShieldCheck size={14} />
                  <span>私信合规风控检测通过（{draftCompliance.score}/100），无站外导流/涉税敏感词</span>
                </div>
              )}

              <textarea
                id="dm-reply-input"
                className="textarea"
                rows={3}
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder="输入回复内容（系统将实时校验微信号/手机号/涉税红线，并启用令牌桶限流与拟人延迟发送）..."
              />

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 8, gap: 8 }}>
                <div style={{ display: 'flex', gap: 6 }}>
                  <button
                    id="dm-suggest-btn"
                    className="btn btn-sm"
                    onClick={handleSuggest}
                    disabled={suggesting}
                  >
                    <Sparkles size={13} color="#1D4ED8" />
                    {suggesting ? '生成中...' : 'AI / 规则生成 B2B 合规回复'}
                  </button>
                </div>
                <div style={{ display: 'flex', gap: 8 }}>
                  {draftCompliance && !draftCompliance.passed && (
                    <button
                      className="btn btn-sm btn-dark"
                      disabled={sending}
                      onClick={() => handleSend(true)}
                    >
                      自动净化并安全发送
                    </button>
                  )}
                  <button
                    id="dm-send-btn"
                    className="btn btn-sm btn-primary"
                    disabled={sending || !draft.trim()}
                    onClick={() => handleSend(false)}
                  >
                    <Send size={13} />
                    {sending ? '发送中...' : '安全发送'}
                  </button>
                </div>
              </div>
            </div>
          </>
        )}
      </div>

      {/* Right Column: B2B E-Commerce Invoicing Lead CRM */}
      <div className="inbox-crm-col">
        {!activeConv ? null : (
          <div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
              <h3 className="surface-title">B2B 企业线索 CRM</h3>
              <span className={`badge ${activeConv.intent_score >= 80 ? 'badge-success' : 'badge-accent'} mono`}>
                意向 {activeConv.intent_score}分
              </span>
            </div>

            <div className="progress-track" style={{ marginBottom: 14 }}>
              <div
                className={`progress-fill ${activeConv.intent_score >= 80 ? 'success' : ''}`}
                style={{ width: `${activeConv.intent_score}%` }}
              />
            </div>

            <div className="field">
              <label className="field-label" htmlFor="crm-stage">商机跟进阶段</label>
              <select
                id="crm-stage"
                className="select"
                value={activeConv.crm_stage}
                onChange={(e) => handleSaveCrm(e.target.value as DmConversation['crm_stage'])}
              >
                {CRM_STAGES.map(([val, label]) => (
                  <option key={val} value={val}>{label}</option>
                ))}
              </select>
            </div>

            <div className="field">
              <div className="field-label">自动识别店铺平台 & 标签</div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
                {activeConv.ecom_platforms.length > 0 ? (
                  activeConv.ecom_platforms.map((ep) => (
                    <span key={ep} className="badge badge-accent">{ep}</span>
                  ))
                ) : (
                  <span style={{ fontSize: 12, color: 'var(--ink-faint)' }}>待沟通确认店铺平台</span>
                )}
                {activeConv.tags.map((t) => (
                  <span key={t} className="badge">{t}</span>
                ))}
              </div>
            </div>

            <div className="field">
              <label className="field-label" htmlFor="crm-company">企业 / 店铺主体</label>
              <input
                id="crm-company"
                className="input"
                value={crmCompany}
                onChange={(e) => setCrmCompany(e.target.value)}
                placeholder="例如：杭州XX服饰电商有限公司"
              />
            </div>

            <div className="field">
              <label className="field-label" htmlFor="crm-volume">预估月开票量</label>
              <input
                id="crm-volume"
                className="input"
                value={crmVolume}
                onChange={(e) => setCrmVolume(e.target.value)}
                placeholder="例如：约 3,000 张/月"
              />
            </div>

            <div className="field">
              <label className="field-label" htmlFor="crm-notes">销售跟进备注</label>
              <textarea
                id="crm-notes"
                className="textarea"
                rows={4}
                value={crmNotes}
                onChange={(e) => setCrmNotes(e.target.value)}
                placeholder="记录ERP型号（聚水潭/旺店通）、开票主体数、决策人联系方式..."
              />
            </div>

            <button className="btn btn-dark" style={{ width: '100%', marginBottom: 14 }} onClick={() => handleSaveCrm()}>
              <CheckCircle2 size={14} />
              保存企业线索档案
            </button>

            {activeConv.platform_safe_cta_tip && (
              <div style={{ padding: 11, borderRadius: 'var(--radius-sm)', background: 'var(--bg-subtle)', border: '1px solid var(--border-subtle)', fontSize: 12, color: 'var(--ink-secondary)' }}>
                <strong style={{ display: 'block', color: 'var(--ink-primary)', marginBottom: 4 }}>
                  {activeConv.platform_name} 合规留资防封指南
                </strong>
                {activeConv.platform_safe_cta_tip}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

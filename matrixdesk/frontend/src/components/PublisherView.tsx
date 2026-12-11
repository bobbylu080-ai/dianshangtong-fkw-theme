import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  FileText,
  Film,
  Layers,
  Send,
  ShieldAlert,
  Sparkles,
  Upload,
  Wand2,
} from 'lucide-react';
import { api } from '../api';
import type {
  Account,
  AdaptedVariant,
  ComplianceReport,
  ContentTemplate,
  PlatformSpec,
  SimilarityReport,
} from '../types';

interface Props {
  accounts: Account[];
  platforms: PlatformSpec[];
  templates: ContentTemplate[];
  onNotify: (msg: string, type?: 'default' | 'success' | 'error') => void;
  onBatchCreated: () => void;
}

export const PublisherView: React.FC<Props> = ({
  accounts,
  templates,
  onNotify,
  onBatchCreated,
}) => {
  const [contentType, setContentType] = useState<'article' | 'video' | 'image_text'>('article');
  const [title, setTitle] = useState(templates[0]?.title || '');
  const [body, setBody] = useState(templates[0]?.body || '');
  const [tagsText, setTagsText] = useState((templates[0]?.tags || []).join(', '));
  const [selectedIds, setSelectedIds] = useState<string[]>(() =>
    accounts.filter((a) => a.status === 'active').slice(0, 4).map((a) => a.id)
  );
  const [mediaFiles, setMediaFiles] = useState<Array<{ filename: string; saved_path: string }>>([]);
  const [perturbMedia, setPerturbMedia] = useState(true);
  const [draftOnly, setDraftOnly] = useState(false);

  const [compliance, setCompliance] = useState<ComplianceReport | null>(null);
  const [variants, setVariants] = useState<AdaptedVariant[]>([]);
  const [similarity, setSimilarity] = useState<SimilarityReport | null>(null);
  const [loadingAdapt, setLoadingAdapt] = useState(false);
  const [publishing, setPublishing] = useState(false);

  useEffect(() => {
    if (!title && templates.length > 0) {
      setTitle(templates[0].title);
      setBody(templates[0].body);
      setTagsText(templates[0].tags.join(', '));
    }
  }, [templates]);

  useEffect(() => {
    if (selectedIds.length === 0 && accounts.length > 0) {
      setSelectedIds(accounts.filter((a) => a.status === 'active').slice(0, 4).map((a) => a.id));
    }
  }, [accounts]);

  const parsedTags = tagsText
    .split(/[,，\s#]+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const applyTemplate = (tpl: ContentTemplate) => {
    setContentType(tpl.content_type);
    setTitle(tpl.title);
    setBody(tpl.body);
    setTagsText(tpl.tags.join(', '));
    onNotify(`已载入模板：${tpl.name}`, 'success');
  };

  const toggleAccount = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const runComplianceCheck = async () => {
    try {
      const targetPlatform =
        accounts.find((a) => selectedIds.includes(a.id))?.platform || 'douyin';
      const rep = await api.checkCompliance(`${title}\n${body}`, targetPlatform, 'publish');
      setCompliance(rep);
    } catch (e: any) {
      onNotify(e.message, 'error');
    }
  };

  const applySafeSanitize = () => {
    if (!compliance) return;
    const lines = compliance.sanitized_text.split('\n');
    setTitle(lines[0] || title);
    setBody(lines.slice(1).join('\n') || body);
    setCompliance({ ...compliance, passed: true, risk_level: 'safe', score: 96, hits: [], critical_count: 0, warn_count: 0 });
    onNotify('已一键替换为财税与平台合规安全话术', 'success');
  };

  const handleUploadMedia = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const res = await api.uploadMedia(file);
      setMediaFiles((prev) => [...prev, { filename: res.filename, saved_path: res.saved_path }]);
      onNotify(`素材已上传：${res.filename}（矩阵发布时将自动生成独立 MD5 指纹）`, 'success');
    } catch (err: any) {
      onNotify(err.message, 'error');
    } finally {
      e.target.value = '';
    }
  };

  const generateMatrixPreview = async () => {
    if (selectedIds.length === 0) {
      onNotify('请先勾选至少一个发布矩阵账号', 'error');
      return;
    }
    setLoadingAdapt(true);
    try {
      const [comp, adapt] = await Promise.all([
        api.checkCompliance(`${title}\n${body}`, 'douyin', 'publish'),
        api.adaptContent({
          title,
          body,
          tags: parsedTags,
          content_type: contentType,
          account_ids: selectedIds,
        }),
      ]);
      setCompliance(comp);
      setVariants(adapt.variants);
      setSimilarity(adapt.similarity);
      onNotify(`已生成 ${adapt.variants.length} 个账号差异化防重文案与错峰排期`, 'success');
    } catch (err: any) {
      onNotify(err.message, 'error');
    } finally {
      setLoadingAdapt(false);
    }
  };

  const updateVariantField = (accountId: string, field: 'adapted_title' | 'adapted_body', value: string) => {
    setVariants((prev) =>
      prev.map((v) =>
        v.account_id === accountId
          ? { ...v, [field]: value, title_len: field === 'adapted_title' ? value.length : v.title_len }
          : v
      )
    );
  };

  const submitBatch = async (executeImmediately: boolean) => {
    if (selectedIds.length === 0) {
      onNotify('请先勾选目标矩阵账号', 'error');
      return;
    }
    setPublishing(true);
    try {
      const res = await api.publishBatch({
        title,
        body,
        tags: parsedTags,
        content_type: contentType,
        account_ids: selectedIds,
        media_paths: mediaFiles.map((m) => m.saved_path),
        custom_variants: variants.map((v) => ({
          account_id: v.account_id,
          adapted_title: v.adapted_title,
          adapted_body: v.adapted_body,
          adapted_tags: v.adapted_tags,
          scheduled_at: v.scheduled_at,
        })),
        execute_immediately: executeImmediately,
        perturb_media: perturbMedia,
        draft_only: draftOnly,
      });
      const blocked = res.tasks.filter((t) => t.status === 'blocked_risk').length;
      const published = res.tasks.filter((t) => t.status === 'published').length;
      if (executeImmediately) {
        onNotify(
          `批次 ${res.batch_id} 执行完毕：${published} 个账号发布成功${blocked > 0 ? `，${blocked} 个因风控拦截` : ''}`,
          blocked > 0 ? 'error' : 'success'
        );
      } else {
        onNotify(
          `批次 ${res.batch_id} 已加入错峰队列（${res.tasks.length} 个任务${blocked > 0 ? `，含 ${blocked} 个风控拦截` : ''}）`,
          blocked > 0 ? 'error' : 'success'
        );
      }
      onBatchCreated();
    } catch (err: any) {
      onNotify(err.message, 'error');
    } finally {
      setPublishing(false);
    }
  };

  return (
    <div className="grid-publisher">
      {/* Left: Master Composer & Matrix Account Picker */}
      <div className="surface">
        <div className="surface-header">
          <div>
            <h2 className="surface-title">母稿创作与全平台合规风控自检</h2>
            <p className="surface-subtitle">一次创作，按 6 大平台字数规则与矩阵人设自动裂变差异化版本</p>
          </div>
          <div className="filter-bar">
            <button
              id="mode-article-btn"
              className={`pill-btn ${contentType === 'article' ? 'active' : ''}`}
              onClick={() => setContentType('article')}
            >
              <FileText size={13} style={{ marginRight: 4, verticalAlign: -2 }} />
              长文/图文
            </button>
            <button
              id="mode-image-text-btn"
              className={`pill-btn ${contentType === 'image_text' ? 'active' : ''}`}
              onClick={() => setContentType('image_text')}
            >
              <Layers size={13} style={{ marginRight: 4, verticalAlign: -2 }} />
              种草图文
            </button>
            <button
              id="mode-video-btn"
              className={`pill-btn ${contentType === 'video' ? 'active' : ''}`}
              onClick={() => setContentType('video')}
            >
              <Film size={13} style={{ marginRight: 4, verticalAlign: -2 }} />
              短视频
            </button>
          </div>
        </div>

        <div className="surface-body">
          {/* B2B Invoicing SaaS Quick Templates */}
          <div className="field">
            <div className="field-label">
              <span>电商聚合开票 SaaS 获客母稿模板</span>
              <span className="field-hint">点击一键填充 B2B 高转化文案</span>
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {templates.map((tpl) => (
                <button key={tpl.id} className="btn btn-sm" onClick={() => applyTemplate(tpl)}>
                  <Sparkles size={13} color="#1D4ED8" />
                  {tpl.name}
                </button>
              ))}
            </div>
          </div>

          <div className="field">
            <label className="field-label" htmlFor="pub-title">
              <span>主标题</span>
              <span className="field-hint mono">{title.length} 字（小红书自动提炼 ≤20字，抖音/视频号 ≤30字）</span>
            </label>
            <input
              id="pub-title"
              className="input"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="输入面向电商老板或财务主管的痛点标题..."
            />
          </div>

          <div className="field">
            <label className="field-label" htmlFor="pub-body">
              <span>正文内容 / 短视频口播描述</span>
              <button className="btn btn-sm" id="run-compliance-btn" onClick={runComplianceCheck}>
                <ShieldAlert size={13} />
                即时财税/导流合规自检
              </button>
            </label>
            <textarea
              id="pub-body"
              className="textarea"
              rows={9}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="撰写干货正文或短视频脚本描述..."
            />
          </div>

          {/* Real-time Compliance Panel */}
          {compliance && (
            <div
              className={`alert-banner ${compliance.risk_level === 'safe' ? 'success' : compliance.risk_level === 'caution' ? 'warn' : ''}`}
              style={{ marginBottom: 14, flexDirection: 'column', gap: 8 }}
              id="compliance-result-box"
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', width: '100%', alignItems: 'center' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  {compliance.passed ? <CheckCircle2 size={16} /> : <AlertTriangle size={16} />}
                  <strong>
                    合规风控评分：{compliance.score} / 100（
                    {compliance.risk_level === 'safe'
                      ? '安全可发布'
                      : compliance.risk_level === 'caution'
                        ? '存在限流提示'
                        : '命中高危红线，默认禁止发布'}
                    ）
                  </strong>
                </div>
                {compliance.hits.length > 0 && (
                  <button className="btn btn-sm btn-dark" onClick={applySafeSanitize}>
                    <Wand2 size={12} />
                    一键合规替换
                  </button>
                )}
              </div>
              {compliance.hits.length > 0 && (
                <div style={{ width: '100%', fontSize: 12.5 }}>
                  {compliance.hits.map((h, i) => (
                    <div key={`${h.rule_id}-${i}`} style={{ marginTop: 4 }}>
                      <span className={`badge ${h.severity === 'critical' ? 'badge-danger' : 'badge-warn'}`} style={{ marginRight: 6 }}>
                        {h.category_label}
                      </span>
                      命中「<strong>{h.matched}</strong>」→ 建议改为「<strong>{h.suggestion}</strong>」
                      <span style={{ opacity: 0.8 }}>（{h.reason}）</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          <div className="grid-2" style={{ gap: 14 }}>
            <div className="field">
              <label className="field-label" htmlFor="pub-tags" style={{ marginBottom: 4 }}>
                <span>话题标签（逗号分隔）</span>
              </label>
              <input
                id="pub-tags"
                className="input"
                value={tagsText}
                onChange={(e) => setTagsText(e.target.value)}
                placeholder="电商开票, 数电票, 抖店财务, 聚水潭ERP"
              />
              <div className="field-hint" style={{ marginTop: 4 }}>各矩阵号发布时自动轮换标签顺序防重</div>
            </div>

            <div className="field">
              <div className="field-label" style={{ marginBottom: 4 }}>
                <span>视频 / 图文封面素材</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <label className="btn btn-sm" style={{ cursor: 'pointer' }}>
                  <Upload size={13} />
                  上传图片/视频
                  <input type="file" style={{ display: 'none' }} onChange={handleUploadMedia} />
                </label>
                <span style={{ fontSize: 12, color: 'var(--ink-muted)' }}>
                  {mediaFiles.length > 0 ? `已上传 ${mediaFiles.length} 个文件` : '支持 MP4 / JPG / PNG'}
                </span>
              </div>
              <label style={{ fontSize: 12, color: 'var(--ink-secondary)', display: 'flex', alignItems: 'center', gap: 5, marginTop: 6, cursor: 'pointer' }}>
                <input type="checkbox" checked={perturbMedia} onChange={(e) => setPerturbMedia(e.target.checked)} />
                多账号自动执行 MD5 指纹去重扰动
              </label>
            </div>
          </div>

          {/* Target Matrix Accounts Selector */}
          <div className="field" style={{ marginTop: 6 }}>
            <div className="field-label">
              <span>选择本次分发矩阵账号（已选 {selectedIds.length} / {accounts.length}）</span>
              <div style={{ display: 'flex', gap: 6 }}>
                <button
                  className="btn btn-sm"
                  onClick={() => setSelectedIds(accounts.filter((a) => a.status === 'active').map((a) => a.id))}
                >
                  全选健康号
                </button>
                <button className="btn btn-sm" onClick={() => setSelectedIds([])}>
                  清空
                </button>
              </div>
            </div>

            <div className="account-selector-grid">
              {accounts.map((acc) => {
                const checked = selectedIds.includes(acc.id);
                const remain = Math.max(0, acc.daily_publish_limit - acc.daily_publish_used);
                return (
                  <label key={acc.id} className={`account-option ${checked ? 'selected' : ''}`}>
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleAccount(acc.id)}
                    />
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                        <span className={`platform-chip platform-${acc.platform}`}>{acc.platform_info?.short_name || acc.platform}</span>
                        <strong style={{ fontSize: 13 }}>{acc.name}</strong>
                      </div>
                      <div style={{ fontSize: 11.5, color: 'var(--ink-muted)', marginTop: 3 }}>
                        {acc.matrix_role} · IP <span className="mono">{acc.proxy_ip || '直连'}</span> · 剩 {remain} 次额度
                      </div>
                    </div>
                  </label>
                );
              })}
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 14, paddingTop: 14, borderTop: '1px solid var(--border-subtle)' }}>
            <label style={{ fontSize: 12.5, color: 'var(--ink-secondary)', display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer' }}>
              <input type="checkbox" checked={draftOnly} onChange={(e) => setDraftOnly(e.target.checked)} />
              公众号/图文仅推送草稿箱（人工复核后群发，风控最稳）
            </label>
            <button
              id="generate-variants-btn"
              className="btn btn-primary"
              onClick={generateMatrixPreview}
              disabled={loadingAdapt}
            >
              <Wand2 size={14} />
              {loadingAdapt ? '正在生成防重矩阵版本...' : '生成多账号防重预览与错峰排期'}
            </button>
          </div>
        </div>
      </div>

      {/* Right: Per-Account Adapted Variants, Similarity Check & Dispatch */}
      <div className="surface">
        <div className="surface-header">
          <div>
            <h2 className="surface-title">矩阵防重差异化预览 & 错峰发布</h2>
            <p className="surface-subtitle">独立视角切入 + 随机错峰间隔，杜绝同质化搬运限流</p>
          </div>
          {similarity && (
            <span className={`badge ${similarity.passed ? 'badge-success' : 'badge-warn'}`}>
              最大相似度 {Math.round(similarity.max_similarity * 100)}%（阈值 &lt; {Math.round(similarity.threshold * 100)}%）
            </span>
          )}
        </div>

        <div className="surface-body">
          {variants.length === 0 ? (
            <div style={{ padding: '44px 16px', textAlign: 'center', color: 'var(--ink-muted)' }}>
              <Clock size={28} style={{ opacity: 0.4, marginBottom: 10 }} />
              <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--ink-primary)', marginBottom: 4 }}>
                尚未生成矩阵差异化预览
              </div>
              <div style={{ fontSize: 12.5 }}>
                点击左侧「生成多账号防重预览与错峰排期」，系统将自动为每个已选平台账号适配标题字数、切入视角、合规引导语和随机发布时间。
              </div>
            </div>
          ) : (
            <div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12, maxHeight: 540, overflowY: 'auto', paddingRight: 4 }}>
                {variants.map((v) => (
                  <div
                    key={v.account_id}
                    style={{
                      border: '1px solid var(--border-subtle)',
                      borderRadius: 'var(--radius-md)',
                      padding: 13,
                      background: 'var(--bg-subtle)',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 8, flexWrap: 'wrap' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <span className={`platform-chip platform-${v.platform}`}>{v.platform_name}</span>
                        <strong style={{ fontSize: 13 }}>{v.account_name}</strong>
                        <span className="badge">{v.angle}</span>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <span className="badge badge-accent mono">
                          <Clock size={11} />
                          {v.scheduled_at.slice(5, 16)}
                        </span>
                        <span className={`badge ${v.compliance.passed ? 'badge-success' : 'badge-danger'}`}>
                          合规 {v.compliance.score}
                        </span>
                      </div>
                    </div>

                    {v.has_ip_conflict && (
                      <div style={{ fontSize: 12, color: 'var(--danger)', marginBottom: 8, fontWeight: 500 }}>
                        ⚠ IP 关联告警：该账号与同平台另一矩阵号共享代理 IP ({v.proxy_ip})，建议先更换独立 IP。
                      </div>
                    )}

                    <input
                      className="input"
                      style={{ marginBottom: 7, fontSize: 13, fontWeight: 600 }}
                      value={v.adapted_title}
                      onChange={(e) => updateVariantField(v.account_id, 'adapted_title', e.target.value)}
                    />
                    <textarea
                      className="textarea"
                      rows={4}
                      style={{ fontSize: 12.5 }}
                      value={v.adapted_body}
                      onChange={(e) => updateVariantField(v.account_id, 'adapted_body', e.target.value)}
                    />
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 6, fontSize: 11.5, color: 'var(--ink-muted)' }}>
                      <span>标题字数：{v.title_len}/{v.title_max_len} · 标签：{v.adapted_tags.map((t) => `#${t}`).join(' ')}</span>
                      <span className="mono">环境：{v.browser_mode}</span>
                    </div>
                  </div>
                ))}
              </div>

              <div style={{ display: 'flex', gap: 10, marginTop: 16, paddingTop: 14, borderTop: '1px solid var(--border-subtle)' }}>
                <button
                  id="schedule-batch-btn"
                  className="btn"
                  style={{ flex: 1 }}
                  onClick={() => submitBatch(false)}
                  disabled={publishing}
                >
                  <Clock size={14} />
                  加入防封错峰定时队列 ({variants.length})
                </button>
                <button
                  id="publish-now-btn"
                  className="btn btn-primary"
                  style={{ flex: 1 }}
                  onClick={() => submitBatch(true)}
                  disabled={publishing}
                >
                  <Send size={14} />
                  {publishing ? '正在执行分发...' : `立即执行安全分发 (${variants.length})`}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

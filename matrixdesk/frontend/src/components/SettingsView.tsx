import React, { useEffect, useState } from 'react';
import { Globe, Plus, Save, Shield, Trash2 } from 'lucide-react';
import { api } from '../api';
import type { AutoReplyRule, SystemSettings } from '../types';

interface Props {
  onNotify: (msg: string, type?: 'default' | 'success' | 'error') => void;
  onSettingsUpdated: () => void;
}

export const SettingsView: React.FC<Props> = ({ onNotify, onSettingsUpdated }) => {
  const [settings, setSettings] = useState<SystemSettings | null>(null);
  const [bannedText, setBannedText] = useState('');
  const [rules, setRules] = useState<AutoReplyRule[]>([]);
  const [saving, setSaving] = useState(false);

  // New auto-reply rule inputs
  const [ruleName, setRuleName] = useState('');
  const [ruleKeywords, setRuleKeywords] = useState('');
  const [ruleTemplate, setRuleTemplate] = useState('');

  const load = async () => {
    try {
      const [sRes, rRes] = await Promise.all([api.getSettings(), api.getRules()]);
      setSettings(sRes.settings);
      setBannedText((sRes.settings.custom_banned_words || []).join(', '));
      setRules(rRes.rules);
    } catch (e: any) {
      onNotify(e.message, 'error');
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleSaveSettings = async () => {
    if (!settings) return;
    setSaving(true);
    try {
      const custom_banned_words = bannedText
        .split(/[,，\n]+/)
        .map((s) => s.trim())
        .filter(Boolean);
      const res = await api.updateSettings({ ...settings, custom_banned_words });
      setSettings(res.settings);
      onNotify('防封策略与自动化运行配置已保存', 'success');
      onSettingsUpdated();
    } catch (e: any) {
      onNotify(e.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleAddRule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ruleName.trim() || !ruleKeywords.trim() || !ruleTemplate.trim()) {
      onNotify('请完整填写规则名称、触发关键词与合规回复模板', 'error');
      return;
    }
    try {
      await api.createRule({
        name: ruleName,
        trigger_keywords: ruleKeywords.split(/[,，\s]+/).filter(Boolean),
        reply_template: ruleTemplate,
        intent_category: '自定义咨询',
      });
      setRuleName('');
      setRuleKeywords('');
      setRuleTemplate('');
      onNotify('已新增私信智能回复规则', 'success');
      load();
    } catch (err: any) {
      onNotify(err.message, 'error');
    }
  };

  const handleDeleteRule = async (id: string) => {
    try {
      await api.deleteRule(id);
      onNotify('已删除回复规则', 'default');
      load();
    } catch (err: any) {
      onNotify(err.message, 'error');
    }
  };

  if (!settings) {
    return <div className="surface"><div className="surface-body">加载防封策略配置中...</div></div>;
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <div className="grid-2">
        {/* Core Anti-Ban Engine Settings */}
        <div className="surface">
          <div className="surface-header">
            <div>
              <h2 className="surface-title">七层防封调度与限流策略</h2>
              <p className="surface-subtitle">融合 Prism 互斥隔离 + DMShoot 令牌桶 + CheckGate 合规拦截</p>
            </div>
            <Shield size={16} color="#1D4ED8" />
          </div>
          <div className="surface-body">
            <div className="field">
              <label className="field-label">浏览器自动化执行模式</label>
              <select
                className="select"
                value={settings.execution_mode}
                onChange={(e) => setSettings({ ...settings, execution_mode: e.target.value as any })}
              >
                <option value="dry_run">Dry-Run 安全演练校验模式（本地全链路风控演练，不触碰真实线上账号）</option>
                <option value="live_browser">Live Browser 真实浏览器模式（驱动 Playwright 隔离环境或比特/AdsPower CDP 真实发文与发私信）</option>
              </select>
            </div>

            <div className="grid-2" style={{ gap: 12 }}>
              <div className="field">
                <label className="field-label">错峰最小间隔（分钟）</label>
                <input
                  type="number"
                  className="input mono"
                  value={settings.stagger_min_minutes}
                  onChange={(e) => setSettings({ ...settings, stagger_min_minutes: Number(e.target.value) })}
                />
              </div>
              <div className="field">
                <label className="field-label">错峰最大间隔（分钟）</label>
                <input
                  type="number"
                  className="input mono"
                  value={settings.stagger_max_minutes}
                  onChange={(e) => setSettings({ ...settings, stagger_max_minutes: Number(e.target.value) })}
                />
              </div>
            </div>

            <div className="grid-2" style={{ gap: 12 }}>
              <div className="field">
                <label className="field-label">单账号私信令牌桶速率（条/分）</label>
                <input
                  type="number"
                  step="0.5"
                  className="input mono"
                  value={settings.dm_token_rate_per_min}
                  onChange={(e) => setSettings({ ...settings, dm_token_rate_per_min: Number(e.target.value) })}
                />
              </div>
              <div className="field">
                <label className="field-label">连续风控异常熔断阈值（次）</label>
                <input
                  type="number"
                  className="input mono"
                  value={settings.circuit_breaker_risk_limit}
                  onChange={(e) => setSettings({ ...settings, circuit_breaker_risk_limit: Number(e.target.value) })}
                />
              </div>
            </div>

            <div className="field">
              <label className="field-label">企业自定义违禁词库（逗号分隔）</label>
              <input className="input" value={bannedText} onChange={(e) => setBannedText(e.target.value)} />
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 14, fontSize: 13 }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={settings.block_high_risk_publish}
                  onChange={(e) => setSettings({ ...settings, block_high_risk_publish: e.target.checked })}
                />
                强拦截命中财税/站外导流红线的发文任务
              </label>
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={settings.block_high_risk_dm}
                  onChange={(e) => setSettings({ ...settings, block_high_risk_dm: e.target.checked })}
                />
                强拦截私信中裸发微信号、手机号、违法涉税词
              </label>
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={settings.auto_perturb_media}
                  onChange={(e) => setSettings({ ...settings, auto_perturb_media: e.target.checked })}
                />
                多账号矩阵发布自动执行图片/视频 MD5 指纹去重扰动
              </label>
            </div>

            <div style={{ borderTop: '1px solid var(--border-subtle)', paddingTop: 12, marginBottom: 12 }}>
              <div className="field-label" style={{ marginBottom: 8 }}>可选：接入 DeepSeek / OpenAI 兼容模型辅助生成私信话术</div>
              <div className="grid-2" style={{ gap: 10 }}>
                <input
                  className="input mono"
                  placeholder="https://api.deepseek.com/v1"
                  value={settings.llm_api_base}
                  onChange={(e) => setSettings({ ...settings, llm_api_base: e.target.value })}
                />
                <input
                  className="input mono"
                  placeholder="deepseek-chat"
                  value={settings.llm_model}
                  onChange={(e) => setSettings({ ...settings, llm_model: e.target.value })}
                />
              </div>
              <input
                type="password"
                className="input mono"
                style={{ marginTop: 8 }}
                placeholder="API Key（留空则自动使用内置 B2B 电商开票规则库，无需费用）"
                value={settings.llm_api_key}
                onChange={(e) => setSettings({ ...settings, llm_api_key: e.target.value })}
              />
            </div>

            <button className="btn btn-primary" onClick={handleSaveSettings} disabled={saving}>
              <Save size={14} />
              {saving ? '保存中...' : '保存防封策略配置'}
            </button>
          </div>
        </div>

        {/* Chrome Extension Bridge Guide & Auto-Reply Rules */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          <div className="surface">
            <div className="surface-header">
              <div>
                <h2 className="surface-title">Chrome / Edge 真实浏览器会话桥接扩展</h2>
                <p className="surface-subtitle">借鉴 Wechatsync / MultiPost 方案，彻底规避无头浏览器登录风控</p>
              </div>
              <Globe size={16} color="#047857" />
            </div>
            <div className="surface-body" style={{ fontSize: 13, color: 'var(--ink-secondary)' }}>
              <ol style={{ margin: '0 0 10px', paddingLeft: 18, lineHeight: 1.75 }}>
                <li>打开 Chrome / Edge 扩展管理页 <code className="mono">chrome://extensions</code>，开启右上角「开发者模式」。</li>
                <li>点击「加载已解压的扩展程序」，选择本项目目录下的 <code className="mono">matrixdesk/extension/</code> 文件夹。</li>
                <li>在常用浏览器或指纹浏览器中正常扫码登录抖音、视频号、公众号、小红书、百家号、搜狐号创作者后台。</li>
                <li>点击扩展图标填入目标账号 ID，即可将真实会话安全同步至工作台，支持零封号风险的草稿推送与私信聚合。</li>
              </ol>
            </div>
          </div>

          <div className="surface">
            <div className="surface-header">
              <div>
                <h2 className="surface-title">私信智能回复话术规则库</h2>
                <p className="surface-subtitle">命中关键词自动生成合规 B2B 电商开票解答草稿</p>
              </div>
            </div>
            <div className="surface-body">
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 14 }}>
                {rules.map((r) => (
                  <div
                    key={r.id}
                    style={{
                      padding: 10,
                      borderRadius: 'var(--radius-sm)',
                      border: '1px solid var(--border-subtle)',
                      background: 'var(--bg-subtle)',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                      <strong style={{ fontSize: 13 }}>{r.name}</strong>
                      <button className="btn btn-sm" onClick={() => handleDeleteRule(r.id)}>
                        <Trash2 size={12} color="#B91C1C" />
                      </button>
                    </div>
                    <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', marginBottom: 5 }}>
                      {r.trigger_keywords.map((kw) => (
                        <span key={kw} className="badge badge-accent">{kw}</span>
                      ))}
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--ink-secondary)' }}>{r.reply_template}</div>
                  </div>
                ))}
              </div>

              <form onSubmit={handleAddRule} style={{ borderTop: '1px solid var(--border-subtle)', paddingTop: 12 }}>
                <div className="field-label">新增 B2B 关键词回复规则</div>
                <div className="grid-2" style={{ gap: 8, marginBottom: 8 }}>
                  <input className="input" placeholder="规则名称（如：多主体集团咨询）" value={ruleName} onChange={(e) => setRuleName(e.target.value)} />
                  <input className="input" placeholder="触发词（逗号分隔，如：分公司,多主体）" value={ruleKeywords} onChange={(e) => setRuleKeywords(e.target.value)} />
                </div>
                <textarea
                  className="textarea"
                  rows={2}
                  placeholder="合规回复话术模板（勿含微信号与手机号）..."
                  value={ruleTemplate}
                  onChange={(e) => setRuleTemplate(e.target.value)}
                />
                <button type="submit" className="btn btn-sm btn-dark" style={{ marginTop: 8 }}>
                  <Plus size={13} />
                  添加自动回复规则
                </button>
              </form>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

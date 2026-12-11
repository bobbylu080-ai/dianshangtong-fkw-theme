import React from 'react';
import { AlertTriangle, ArrowRight, CheckCircle2, MessageSquare, Send, ShieldCheck, Users } from 'lucide-react';
import type { OverviewData } from '../types';

interface Props {
  data: OverviewData | null;
  onNavigate: (tab: string) => void;
}

const STAGE_LABEL: Record<string, string> = {
  new: '新咨询',
  high_intent: '高意向线索',
  demo_booked: '已约演示',
  wechat_added: '已加企微',
  won: '已付费成交',
  invalid: '无效线索',
};

const TYPE_LABEL: Record<string, string> = {
  video: '视频',
  article: '长文',
  image_text: '图文',
};

export const OverviewView: React.FC<Props> = ({ data, onNavigate }) => {
  if (!data) {
    return (
      <div className="surface">
        <div className="surface-body" style={{ color: 'var(--ink-muted)' }}>
          正在加载矩阵工作台运行数据...
        </div>
      </div>
    );
  }

  const { kpis, platform_matrix, proxy_conflicts, recent_leads, recent_logs } = data;

  return (
    <div>
      {proxy_conflicts.length > 0 && (
        <div className="alert-banner" id="overview-ip-conflict-banner">
          <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
            <AlertTriangle size={18} style={{ flexShrink: 0, marginTop: 2 }} />
            <div>
              <div style={{ fontWeight: 700, fontSize: 13.5, marginBottom: 2 }}>
                防封关联预警：检测到 {proxy_conflicts.length} 项同平台 IP 代理冲突
              </div>
              <div style={{ fontSize: 12.5 }}>
                {proxy_conflicts[0].message} — {proxy_conflicts[0].recommendation}
              </div>
            </div>
          </div>
          <button className="btn btn-sm btn-danger-ghost" onClick={() => onNavigate('accounts')}>
            前往隔离修复
            <ArrowRight size={13} />
          </button>
        </div>
      )}

      {/* Top 4 KPI Cards */}
      <div className="kpi-grid">
        <div className="kpi-card">
          <div className="kpi-label">
            <span>在线矩阵账号</span>
            <Users size={15} color="#64748B" />
          </div>
          <div className="kpi-value">
            {kpis.active_accounts}
            <span style={{ fontSize: 14, color: 'var(--ink-muted)', fontWeight: 500 }}> / {kpis.total_accounts}</span>
          </div>
          <div className="kpi-foot">覆盖抖音、视频号、公众号、小红书、百家号、搜狐号</div>
        </div>

        <div className="kpi-card">
          <div className="kpi-label">
            <span>发布任务与错峰排期</span>
            <Send size={15} color="#64748B" />
          </div>
          <div className="kpi-value">
            {kpis.published_tasks}
            <span style={{ fontSize: 14, color: 'var(--ink-muted)', fontWeight: 500 }}> 已发 · {kpis.scheduled_tasks} 排期</span>
          </div>
          <div className="kpi-foot">
            风控前置拦截 {kpis.blocked_risk_tasks} 次，保障零违规发文
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-label">
            <span>聚合私信 & B端高意向线索</span>
            <MessageSquare size={15} color="#64748B" />
          </div>
          <div className="kpi-value">
            {kpis.high_intent_leads}
            <span style={{ fontSize: 14, color: 'var(--ink-muted)', fontWeight: 500 }}> 高意向 · {kpis.unread_dms} 未读</span>
          </div>
          <div className="kpi-foot">自动识别抖店/淘系/拼多多/ERP多店铺开票客资</div>
        </div>

        <div className="kpi-card">
          <div className="kpi-label">
            <span>矩阵防封健康度</span>
            <ShieldCheck size={15} color={kpis.risk_alerts_count > 0 ? '#B45309' : '#047857'} />
          </div>
          <div className="kpi-value">
            {kpis.avg_health_score}
            <span style={{ fontSize: 14, color: 'var(--ink-muted)', fontWeight: 500 }}> / 100</span>
          </div>
          <div className="kpi-foot">
            {kpis.risk_alerts_count > 0 ? (
              <span style={{ color: 'var(--danger)', fontWeight: 600 }}>待处理 {kpis.risk_alerts_count} 项 IP 冲突</span>
            ) : (
              <span style={{ color: 'var(--success)', fontWeight: 600 }}>一账号一独立IP，防封状态良好</span>
            )}
          </div>
        </div>
      </div>

      {/* 6-Platform Matrix Status Table */}
      <div className="surface" style={{ marginBottom: 18 }}>
        <div className="surface-header">
          <div>
            <h2 className="surface-title">六大引流渠道矩阵态势</h2>
            <p className="surface-subtitle">
              电商聚合开票 SaaS 图文 + 短视频多平台协同分布与私信转化承接情况
            </p>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button className="btn btn-sm" onClick={() => onNavigate('inbox')}>
              处理未读私信 ({kpis.unread_dms})
            </button>
            <button className="btn btn-sm btn-primary" onClick={() => onNavigate('publisher')}>
              新建矩阵聚合发布
            </button>
          </div>
        </div>
        <div style={{ overflowX: 'auto' }}>
          <table className="data-table">
            <thead>
              <tr>
                <th>引流平台</th>
                <th>支持形态</th>
                <th>风控敏感度</th>
                <th>矩阵账号</th>
                <th>已发 / 错峰排期</th>
                <th>未读私信 / 高意向B端线索</th>
                <th>平均健康分</th>
              </tr>
            </thead>
            <tbody>
              {platform_matrix.map((row) => (
                <tr key={row.platform}>
                  <td>
                    <span className={`platform-chip platform-${row.platform}`}>{row.name}</span>
                  </td>
                  <td>
                    <div style={{ display: 'flex', gap: 5 }}>
                      {row.supported_types.map((t) => (
                        <span key={t} className="badge">{TYPE_LABEL[t] || t}</span>
                      ))}
                    </div>
                  </td>
                  <td>
                    {row.risk_level === 'high' ? (
                      <span className="badge badge-danger">高风控（强防关联）</span>
                    ) : row.risk_level === 'medium' ? (
                      <span className="badge badge-warn">中风控</span>
                    ) : (
                      <span className="badge badge-success">低风控（SEO友好）</span>
                    )}
                  </td>
                  <td className="mono">
                    {row.active_accounts} / {row.account_count}
                  </td>
                  <td className="mono">
                    {row.published_count} 已发 · {row.scheduled_count} 排期
                  </td>
                  <td>
                    <span className="mono" style={{ fontWeight: 600, color: row.unread_dms > 0 ? 'var(--accent)' : 'var(--ink-secondary)' }}>
                      {row.unread_dms} 未读
                    </span>
                    <span style={{ color: 'var(--ink-faint)', margin: '0 6px' }}>|</span>
                    <span style={{ fontSize: 12.5, color: 'var(--success)', fontWeight: 600 }}>
                      {row.high_intent_leads} 高意向
                    </span>
                  </td>
                  <td style={{ width: 150 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <div className="progress-track">
                        <div
                          className={`progress-fill ${row.avg_health >= 90 ? 'success' : row.avg_health >= 80 ? 'warn' : 'danger'}`}
                          style={{ width: `${row.avg_health}%` }}
                        />
                      </div>
                      <span className="mono" style={{ width: 32, textAlign: 'right' }}>{row.avg_health}</span>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Bottom 2-column: Recent High-Intent Leads + Anti-Ban Audit Log */}
      <div className="grid-2">
        <div className="surface">
          <div className="surface-header">
            <div>
              <h2 className="surface-title">最新 B2B 电商开票意向线索</h2>
              <p className="surface-subtitle">基于私信内容自动提取店铺平台、ERP与月开票量</p>
            </div>
            <button className="btn btn-sm" onClick={() => onNavigate('inbox')}>
              进入私信工作台
            </button>
          </div>
          <div className="surface-body" style={{ padding: '10px 14px' }}>
            {recent_leads.map((lead) => (
              <div
                key={lead.id}
                onClick={() => onNavigate('inbox')}
                style={{
                  padding: '11px 8px',
                  borderBottom: '1px solid var(--border-subtle)',
                  cursor: 'pointer',
                  display: 'flex',
                  justifyContent: 'space-between',
                  gap: 12,
                }}
              >
                <div style={{ minWidth: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 7, marginBottom: 4 }}>
                    <span className={`platform-chip platform-${lead.platform}`}>{lead.platform_name}</span>
                    <strong style={{ fontSize: 13.5 }}>{lead.contact_name}</strong>
                    <span className="badge badge-accent">{STAGE_LABEL[lead.crm_stage] || lead.crm_stage}</span>
                  </div>
                  <div
                    style={{
                      fontSize: 12.5,
                      color: 'var(--ink-secondary)',
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                    }}
                  >
                    {lead.last_message_preview}
                  </div>
                  <div style={{ display: 'flex', gap: 5, marginTop: 6, flexWrap: 'wrap' }}>
                    {lead.ecom_platforms.map((ep) => (
                      <span key={ep} className="badge">{ep}</span>
                    ))}
                    {lead.monthly_invoice_est && <span className="badge badge-success">{lead.monthly_invoice_est}</span>}
                  </div>
                </div>
                <div style={{ textAlign: 'right', flexShrink: 0 }}>
                  <div className="mono" style={{ fontWeight: 700, fontSize: 15, color: lead.intent_score >= 80 ? 'var(--success)' : 'var(--ink-primary)' }}>
                    {lead.intent_score}分
                  </div>
                  <div style={{ fontSize: 11, color: 'var(--ink-faint)' }}>意向度</div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="surface">
          <div className="surface-header">
            <div>
              <h2 className="surface-title">防封风控与自动化审计日志</h2>
              <p className="surface-subtitle">实时记录代理隔离、合规拦截、令牌桶限流与矩阵排期</p>
            </div>
            <CheckCircle2 size={16} color="#047857" />
          </div>
          <div className="surface-body">
            <div className="trace-list">
              {recent_logs.map((log) => (
                <div key={log.id} className="trace-item">
                  <div className={`trace-dot ${log.severity === 'critical' ? 'error' : log.severity === 'warn' ? 'warn' : ''}`} />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                      <strong style={{ fontSize: 13 }}>{log.title}</strong>
                      <span className="mono" style={{ fontSize: 11, color: 'var(--ink-faint)' }}>
                        {log.created_at.slice(5, 16)}
                      </span>
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--ink-secondary)', marginTop: 3 }}>{log.detail}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

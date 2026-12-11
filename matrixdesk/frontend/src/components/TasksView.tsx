import React, { useState } from 'react';
import { Play, RefreshCw, ShieldAlert, XCircle } from 'lucide-react';
import { api } from '../api';
import type { PublishTask } from '../types';

interface Props {
  tasks: PublishTask[];
  onRefresh: () => void;
  onNotify: (msg: string, type?: 'default' | 'success' | 'error') => void;
}

const STATUS_META: Record<string, { label: string; cls: string }> = {
  scheduled: { label: '错峰排期中', cls: 'badge-accent' },
  queued: { label: '队列中', cls: 'badge-accent' },
  running: { label: '发布中', cls: 'badge-warn' },
  published: { label: '已发布', cls: 'badge-success' },
  blocked_risk: { label: '风控已拦截', cls: 'badge-danger' },
  failed: { label: '执行失败', cls: 'badge-danger' },
  cancelled: { label: '已取消', cls: '' },
};

export const TasksView: React.FC<Props> = ({ tasks, onRefresh, onNotify }) => {
  const [statusFilter, setStatusFilter] = useState('all');
  const [selectedTask, setSelectedTask] = useState<PublishTask | null>(tasks[0] || null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const filtered = tasks.filter((t) => statusFilter === 'all' || t.status === statusFilter);

  const handleExecute = async (taskId: string) => {
    setBusyId(taskId);
    try {
      const res = await api.executeTask(taskId);
      setSelectedTask(res.task);
      onNotify(
        res.task.status === 'published'
          ? `任务 ${taskId} 已通过单账号互斥锁完成发布`
          : `任务状态：${res.task.status} ${res.task.error_message}`,
        res.task.status === 'published' ? 'success' : 'error'
      );
      onRefresh();
    } catch (e: any) {
      onNotify(e.message, 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleCancel = async (taskId: string) => {
    setBusyId(taskId);
    try {
      const res = await api.cancelTask(taskId);
      setSelectedTask(res.task);
      onNotify(`已取消排期任务 ${taskId}`, 'default');
      onRefresh();
    } catch (e: any) {
      onNotify(e.message, 'error');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="grid-publisher">
      <div className="surface">
        <div className="surface-header">
          <div>
            <h2 className="surface-title">发布队列与错峰任务监控</h2>
            <p className="surface-subtitle">单账号互斥执行、多账号错峰调度，点击任意任务查看防封追踪链路</p>
          </div>
          <button className="btn btn-sm" onClick={onRefresh}>
            <RefreshCw size={13} />
            刷新队列
          </button>
        </div>
        <div style={{ padding: '10px 16px', borderBottom: '1px solid var(--border-subtle)' }}>
          <div className="filter-bar">
            {[
              ['all', '全部任务'],
              ['scheduled', '错峰排期'],
              ['published', '已发布'],
              ['blocked_risk', '风控拦截'],
              ['failed', '失败'],
            ].map(([val, label]) => (
              <button
                key={val}
                className={`pill-btn ${statusFilter === val ? 'active' : ''}`}
                onClick={() => setStatusFilter(val)}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
        <div style={{ overflowX: 'auto' }}>
          <table className="data-table">
            <thead>
              <tr>
                <th>平台 / 矩阵账号</th>
                <th>适配标题</th>
                <th>计划时间</th>
                <th>状态</th>
                <th>操作</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((task) => {
                const st = STATUS_META[task.status] || { label: task.status, cls: '' };
                const active = selectedTask?.id === task.id;
                return (
                  <tr
                    key={task.id}
                    onClick={() => setSelectedTask(task)}
                    style={{
                      cursor: 'pointer',
                      background: active ? 'var(--accent-tint)' : undefined,
                    }}
                  >
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <span className={`platform-chip platform-${task.platform}`}>{task.platform_name}</span>
                      </div>
                      <div style={{ fontSize: 12, color: 'var(--ink-secondary)', marginTop: 3 }}>{task.account_name}</div>
                    </td>
                    <td style={{ maxWidth: 260 }}>
                      <div style={{ fontWeight: 600, fontSize: 13, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {task.adapted_title}
                      </div>
                      <div style={{ fontSize: 11.5, color: 'var(--ink-muted)', marginTop: 2 }}>
                        相似度 {Math.round(task.similarity_score * 100)}%
                        {task.media_perturbed ? ' · 媒体MD5已扰动' : ''}
                      </div>
                    </td>
                    <td className="mono">{task.scheduled_at.slice(5, 16)}</td>
                    <td>
                      <span className={`badge ${st.cls}`}>{st.label}</span>
                    </td>
                    <td onClick={(e) => e.stopPropagation()}>
                      <div style={{ display: 'flex', gap: 6 }}>
                        {task.status === 'scheduled' && (
                          <>
                            <button
                              className="btn btn-sm btn-primary"
                              disabled={busyId === task.id}
                              onClick={() => handleExecute(task.id)}
                            >
                              <Play size={11} />
                              立即执行
                            </button>
                            <button
                              className="btn btn-sm"
                              disabled={busyId === task.id}
                              onClick={() => handleCancel(task.id)}
                            >
                              <XCircle size={11} />
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={5} style={{ textAlign: 'center', color: 'var(--ink-muted)', padding: 32 }}>
                    当前筛选条件下暂无发布任务
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Right: Execution Trace Detail */}
      <div className="surface">
        <div className="surface-header">
          <div>
            <h2 className="surface-title">单任务防封与执行链路追踪</h2>
            <p className="surface-subtitle">
              {selectedTask ? `任务 ${selectedTask.id} · 模式 ${selectedTask.execution_mode}` : '选择左侧任务查看详情'}
            </p>
          </div>
        </div>
        <div className="surface-body">
          {!selectedTask ? (
            <div style={{ color: 'var(--ink-muted)', fontSize: 13 }}>点击左侧表格任意一行查看详细防封校验步骤与适配正文。</div>
          ) : (
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12, flexWrap: 'wrap' }}>
                <span className={`platform-chip platform-${selectedTask.platform}`}>{selectedTask.platform_name}</span>
                <strong>{selectedTask.account_name}</strong>
                <span className={`badge ${(STATUS_META[selectedTask.status] || {}).cls}`}>
                  {(STATUS_META[selectedTask.status] || {}).label || selectedTask.status}
                </span>
              </div>

              {selectedTask.error_message && (
                <div className="alert-banner" style={{ marginBottom: 12 }}>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <ShieldAlert size={16} style={{ flexShrink: 0, marginTop: 2 }} />
                    <span style={{ fontSize: 12.5 }}>{selectedTask.error_message}</span>
                  </div>
                </div>
              )}

              <div style={{ marginBottom: 14, padding: 12, borderRadius: 'var(--radius-sm)', background: 'var(--bg-subtle)', border: '1px solid var(--border-subtle)' }}>
                <div style={{ fontWeight: 600, fontSize: 13.5, marginBottom: 6 }}>{selectedTask.adapted_title}</div>
                <div style={{ fontSize: 12.5, color: 'var(--ink-secondary)', whiteSpace: 'pre-wrap', maxHeight: 160, overflowY: 'auto' }}>
                  {selectedTask.adapted_body}
                </div>
              </div>

              <div style={{ fontSize: 12.5, fontWeight: 600, marginBottom: 8 }}>自动化防封校验步骤</div>
              <div className="trace-list">
                {selectedTask.trace_logs.map((tr, idx) => (
                  <div key={idx} className="trace-item">
                    <div className={`trace-dot ${tr.status === 'error' ? 'error' : tr.status === 'warn' ? 'warn' : ''}`} />
                    <div>
                      <span className="mono" style={{ fontWeight: 600, marginRight: 6 }}>[{tr.step}]</span>
                      <span>{tr.msg}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

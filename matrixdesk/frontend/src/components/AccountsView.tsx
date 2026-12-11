import React, { useState } from 'react';
import { AlertTriangle, Fingerprint, KeyRound, Plus, RefreshCw, ShieldCheck, Trash2, Wrench } from 'lucide-react';
import { api } from '../api';
import type { Account, PlatformId, PlatformSpec, ProxyConflict } from '../types';

interface Props {
  accounts: Account[];
  conflicts: ProxyConflict[];
  platforms: PlatformSpec[];
  onRefresh: () => void;
  onNotify: (msg: string, type?: 'default' | 'success' | 'error') => void;
}

const MODE_LABELS: Record<string, string> = {
  playwright_isolated: 'Playwright 独立目录隔离',
  cdp_fingerprint: '指纹浏览器 CDP (比特/AdsPower)',
  extension_bridge: 'Chrome 真实会话桥接扩展',
};

export const AccountsView: React.FC<Props> = ({
  accounts,
  conflicts,
  platforms,
  onRefresh,
  onNotify,
}) => {
  const [platformFilter, setPlatformFilter] = useState('all');
  const [showAddModal, setShowAddModal] = useState(false);
  const [editProxyAcc, setEditProxyAcc] = useState<Account | null>(null);
  const [cookieAcc, setCookieAcc] = useState<Account | null>(null);

  // Add account form
  const [newPlatform, setNewPlatform] = useState<PlatformId>('douyin');
  const [newName, setNewName] = useState('');
  const [newHandle, setNewHandle] = useState('');
  const [newRole, setNewRole] = useState('财税IP号');
  const [newProxy, setNewProxy] = useState('');
  const [newMode, setNewMode] = useState<'playwright_isolated' | 'cdp_fingerprint' | 'extension_bridge'>('playwright_isolated');
  const [newCdp, setNewCdp] = useState('');

  // Edit proxy form
  const [proxyInput, setProxyInput] = useState('');
  const [cdpInput, setCdpInput] = useState('');
  const [cookieJson, setCookieJson] = useState('{"cookies": [{"name": "sessionid", "value": "demo_token", "domain": ".douyin.com", "path": "/"}]}');

  const conflictIds = new Set(conflicts.flatMap((c) => c.account_ids));
  const filtered = accounts.filter((a) => platformFilter === 'all' || a.platform === platformFilter);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) {
      onNotify('请填写账号名称', 'error');
      return;
    }
    try {
      await api.createAccount({
        platform: newPlatform,
        name: newName,
        handle: newHandle,
        matrix_role: newRole,
        proxy_url: newProxy,
        browser_mode: newMode,
        cdp_endpoint: newCdp,
      });
      setShowAddModal(false);
      setNewName('');
      setNewHandle('');
      setNewProxy('');
      setNewCdp('');
      onNotify('矩阵账号创建成功，已生成独立浏览器隔离目录与指纹', 'success');
      onRefresh();
    } catch (err: any) {
      onNotify(err.message, 'error');
    }
  };

  const handleSaveProxy = async () => {
    if (!editProxyAcc) return;
    try {
      await api.updateAccount(editProxyAcc.id, {
        proxy_url: proxyInput,
        cdp_endpoint: cdpInput,
      });
      setEditProxyAcc(null);
      onNotify('独立代理与浏览器隔离参数已更新，已重新检测 IP 冲突', 'success');
      onRefresh();
    } catch (err: any) {
      onNotify(err.message, 'error');
    }
  };

  const handleImportCookie = async () => {
    if (!cookieAcc) return;
    try {
      await api.importCookies(cookieAcc.id, cookieJson);
      setCookieAcc(null);
      onNotify(`已为「${cookieAcc.name}」写入隔离登录态 Cookie`, 'success');
      onRefresh();
    } catch (err: any) {
      onNotify(err.message, 'error');
    }
  };

  const handleRefreshFp = async (acc: Account) => {
    try {
      await api.refreshFingerprint(acc.id);
      onNotify(`已为「${acc.name}」重建独立浏览器指纹`, 'success');
      onRefresh();
    } catch (err: any) {
      onNotify(err.message, 'error');
    }
  };

  const handleResetHealth = async (acc: Account) => {
    try {
      await api.resetHealth(acc.id);
      onNotify(`已重置「${acc.name}」健康分并解除熔断`, 'success');
      onRefresh();
    } catch (err: any) {
      onNotify(err.message, 'error');
    }
  };

  const handleDelete = async (acc: Account) => {
    try {
      await api.deleteAccount(acc.id);
      onNotify(`已移除矩阵账号「${acc.name}」`, 'default');
      onRefresh();
    } catch (err: any) {
      onNotify(err.message, 'error');
    }
  };

  return (
    <div>
      {/* IP Conflict Warnings */}
      {conflicts.length > 0 ? (
        conflicts.map((c, idx) => (
          <div key={idx} className={`alert-banner ${c.severity === 'warn' ? 'warn' : ''}`}>
            <div style={{ display: 'flex', gap: 10 }}>
              <AlertTriangle size={18} style={{ flexShrink: 0, marginTop: 2 }} />
              <div>
                <div style={{ fontWeight: 700, fontSize: 13.5 }}>{c.message}</div>
                <div style={{ fontSize: 12.5, marginTop: 2 }}>
                  涉及账号：{c.account_names.join('、')} · 处置建议：{c.recommendation}
                </div>
              </div>
            </div>
          </div>
        ))
      ) : (
        <div className="alert-banner success">
          <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
            <ShieldCheck size={18} />
            <span style={{ fontSize: 13, fontWeight: 600 }}>
              全矩阵 IP 防关联检测通过：当前同平台账号均已实现独立静态出口 IP 隔离！
            </span>
          </div>
        </div>
      )}

      <div className="surface">
        <div className="surface-header">
          <div>
            <h2 className="surface-title">矩阵账号池与防封隔离环境</h2>
            <p className="surface-subtitle">
              一号一隔离环境（独立 UserDataDir / 比特·AdsPower CDP / 真实扩展态）+ 一号一静态代理 + 日配额限流
            </p>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button className="btn btn-sm" onClick={onRefresh}>
              <RefreshCw size={13} />
              刷新检测
            </button>
            <button id="add-account-btn" className="btn btn-sm btn-primary" onClick={() => setShowAddModal(true)}>
              <Plus size={14} />
              接入矩阵账号
            </button>
          </div>
        </div>

        <div style={{ padding: '10px 16px', borderBottom: '1px solid var(--border-subtle)' }}>
          <div className="filter-bar">
            <button className={`pill-btn ${platformFilter === 'all' ? 'active' : ''}`} onClick={() => setPlatformFilter('all')}>
              全部 ({accounts.length})
            </button>
            {platforms.map((p) => (
              <button
                key={p.id}
                className={`pill-btn ${platformFilter === p.id ? 'active' : ''}`}
                onClick={() => setPlatformFilter(p.id)}
              >
                {p.short_name} ({accounts.filter((a) => a.platform === p.id).length})
              </button>
            ))}
          </div>
        </div>

        <div style={{ overflowX: 'auto' }}>
          <table className="data-table">
            <thead>
              <tr>
                <th>平台 / 账号名称</th>
                <th>环境隔离方式 & 指纹</th>
                <th>独立静态代理 IP</th>
                <th>日发文 / 日私信额度</th>
                <th>健康分 & 状态</th>
                <th>防封运维操作</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((acc) => {
                const hasConflict = conflictIds.has(acc.id);
                return (
                  <tr key={acc.id}>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <span className={`platform-chip platform-${acc.platform}`}>{acc.platform_info?.short_name || acc.platform}</span>
                        <strong>{acc.name}</strong>
                      </div>
                      <div style={{ fontSize: 11.5, color: 'var(--ink-muted)', marginTop: 3 }}>
                        {acc.matrix_role} · <span className="mono">{acc.id}</span>
                      </div>
                    </td>
                    <td>
                      <div style={{ fontSize: 12.5, fontWeight: 500 }}>{MODE_LABELS[acc.browser_mode] || acc.browser_mode}</div>
                      <div className="mono" style={{ fontSize: 11.5, color: 'var(--ink-muted)', marginTop: 2 }}>
                        指纹 {acc.fingerprint?.webgl_seed || 'FP-DEFAULT'} · {acc.fingerprint?.viewport || '1440x900'}
                      </div>
                    </td>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <span className="mono" style={{ fontWeight: 600, color: hasConflict ? 'var(--danger)' : 'var(--ink-primary)' }}>
                          {acc.proxy_ip || '未绑定代理'}
                        </span>
                        {hasConflict && <span className="badge badge-danger">IP 冲突</span>}
                      </div>
                      {acc.cdp_endpoint && (
                        <div className="mono" style={{ fontSize: 11, color: 'var(--ink-faint)' }}>
                          CDP: {acc.cdp_endpoint}
                        </div>
                      )}
                    </td>
                    <td className="mono">
                      <div>发文 {acc.daily_publish_used} / {acc.daily_publish_limit}</div>
                      <div style={{ color: 'var(--ink-muted)', fontSize: 11.5 }}>私信 {acc.daily_dm_used} / {acc.daily_dm_limit}</div>
                    </td>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <span className={`badge ${acc.status === 'active' ? 'badge-success' : 'badge-danger'}`}>
                          {acc.status === 'active' ? '正常在线' : acc.status === 'circuit_broken' ? '熔断暂停' : acc.status}
                        </span>
                        <span className="mono" style={{ fontWeight: 600 }}>{acc.health_score}分</span>
                      </div>
                      <div style={{ fontSize: 11, color: 'var(--ink-faint)', marginTop: 3 }}>
                        Cookie: {acc.cookie_status}
                      </div>
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
                        <button
                          className="btn btn-sm"
                          title="配置独立静态代理与CDP"
                          onClick={() => {
                            setEditProxyAcc(acc);
                            setProxyInput(acc.proxy_url || '');
                            setCdpInput(acc.cdp_endpoint || '');
                          }}
                        >
                          <Wrench size={12} />
                          改代理
                        </button>
                        <button
                          className="btn btn-sm"
                          title="导入真实 Cookie / storage_state"
                          onClick={() => setCookieAcc(acc)}
                        >
                          <KeyRound size={12} />
                          Cookie
                        </button>
                        <button className="btn btn-sm" title="重建独立指纹" onClick={() => handleRefreshFp(acc)}>
                          <Fingerprint size={12} />
                        </button>
                        {acc.status === 'circuit_broken' && (
                          <button className="btn btn-sm btn-primary" onClick={() => handleResetHealth(acc)}>
                            恢复
                          </button>
                        )}
                        <button className="btn btn-sm" title="删除账号" onClick={() => handleDelete(acc)}>
                          <Trash2 size={12} color="#B91C1C" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add Account Modal */}
      {showAddModal && (
        <div className="modal-backdrop" onClick={() => setShowAddModal(false)}>
          <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
            <div className="surface-header">
              <h3 className="surface-title">接入新的矩阵自媒体账号</h3>
              <button className="btn btn-sm" onClick={() => setShowAddModal(false)}>关闭</button>
            </div>
            <form className="surface-body" onSubmit={handleCreate}>
              <div className="grid-2" style={{ gap: 12 }}>
                <div className="field">
                  <label className="field-label">目标平台</label>
                  <select className="select" value={newPlatform} onChange={(e) => setNewPlatform(e.target.value as PlatformId)}>
                    {platforms.map((p) => (
                      <option key={p.id} value={p.id}>{p.name}</option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label className="field-label">矩阵人设角色</label>
                  <select className="select" value={newRole} onChange={(e) => setNewRole(e.target.value)}>
                    <option value="官方主号">官方主号</option>
                    <option value="财税IP号">财税IP号</option>
                    <option value="电商老板号">电商老板号</option>
                    <option value="行业测评号">行业测评号</option>
                    <option value="SEO获客号">SEO获客号</option>
                  </select>
                </div>
              </div>
              <div className="field">
                <label className="field-label">账号昵称 *</label>
                <input className="input" value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="例如：票云通·抖店财务实操号" required />
              </div>
              <div className="field">
                <label className="field-label">账号 Handle / ID</label>
                <input className="input" value={newHandle} onChange={(e) => setNewHandle(e.target.value)} placeholder="@handle 或微信号" />
              </div>
              <div className="field">
                <label className="field-label">浏览器防封隔离方式</label>
                <select className="select" value={newMode} onChange={(e) => setNewMode(e.target.value as any)}>
                  <option value="playwright_isolated">Playwright 独立持久化隔离目录（内置 Stealth）</option>
                  <option value="cdp_fingerprint">对接第三方指纹浏览器 CDP（比特浏览器 / AdsPower / 紫鸟）</option>
                  <option value="extension_bridge">Chrome 真实会话桥接扩展（免无头特征）</option>
                </select>
              </div>
              <div className="field">
                <label className="field-label">独立静态代理 IP URL（推荐一号一IP）</label>
                <input className="input mono" value={newProxy} onChange={(e) => setNewProxy(e.target.value)} placeholder="http://user:pass@121.40.88.19:8800 或 socks5://..." />
              </div>
              {newMode === 'cdp_fingerprint' && (
                <div className="field">
                  <label className="field-label">指纹浏览器 CDP 调试地址</label>
                  <input className="input mono" value={newCdp} onChange={(e) => setNewCdp(e.target.value)} placeholder="http://127.0.0.1:54345" />
                </div>
              )}
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 14 }}>
                <button type="button" className="btn" onClick={() => setShowAddModal(false)}>取消</button>
                <button type="submit" className="btn btn-primary">创建隔离环境并接入</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Proxy Modal */}
      {editProxyAcc && (
        <div className="modal-backdrop" onClick={() => setEditProxyAcc(null)}>
          <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
            <div className="surface-header">
              <h3 className="surface-title">配置独立代理与 CDP — {editProxyAcc.name}</h3>
              <button className="btn btn-sm" onClick={() => setEditProxyAcc(null)}>关闭</button>
            </div>
            <div className="surface-body">
              <div className="field">
                <label className="field-label">独立静态代理地址（HTTP / SOCKS5）</label>
                <input
                  id="edit-proxy-input"
                  className="input mono"
                  value={proxyInput}
                  onChange={(e) => setProxyInput(e.target.value)}
                  placeholder="http://121.40.77.99:8812"
                />
              </div>
              <div className="field">
                <label className="field-label">指纹浏览器 CDP 地址（可选）</label>
                <input
                  className="input mono"
                  value={cdpInput}
                  onChange={(e) => setCdpInput(e.target.value)}
                  placeholder="http://127.0.0.1:54345"
                />
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                <button className="btn" onClick={() => setEditProxyAcc(null)}>取消</button>
                <button id="save-proxy-btn" className="btn btn-primary" onClick={handleSaveProxy}>保存并重检 IP 冲突</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Cookie Import Modal */}
      {cookieAcc && (
        <div className="modal-backdrop" onClick={() => setCookieAcc(null)}>
          <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
            <div className="surface-header">
              <h3 className="surface-title">导入隔离登录态 Cookie — {cookieAcc.name}</h3>
              <button className="btn btn-sm" onClick={() => setCookieAcc(null)}>关闭</button>
            </div>
            <div className="surface-body">
              <p style={{ fontSize: 12.5, color: 'var(--ink-secondary)', marginTop: 0 }}>
                粘贴 Playwright `storage_state.json` 或浏览器导出的 Cookie JSON 数组（也可在 Chrome 中安装本项目的 `extension/` 桥接扩展一键同步，无需手动复制）。
              </p>
              <textarea
                className="textarea mono"
                rows={7}
                value={cookieJson}
                onChange={(e) => setCookieJson(e.target.value)}
              />
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 12 }}>
                <button className="btn" onClick={() => setCookieAcc(null)}>取消</button>
                <button className="btn btn-primary" onClick={handleImportCookie}>写入隔离目录</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

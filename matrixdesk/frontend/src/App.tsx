import { useCallback, useEffect, useState } from 'react';
import {
  LayoutDashboard,
  ListChecks,
  MessageSquareText,
  Send,
  Settings,
  ShieldCheck,
} from 'lucide-react';
import { api } from './api';
import { AccountsView } from './components/AccountsView';
import { InboxView } from './components/InboxView';
import { OverviewView } from './components/OverviewView';
import { PublisherView } from './components/PublisherView';
import { SettingsView } from './components/SettingsView';
import { TasksView } from './components/TasksView';
import type { Account, ContentTemplate, OverviewData, PlatformSpec, ProxyConflict, PublishTask } from './types';

type TabKey = 'overview' | 'publisher' | 'tasks' | 'inbox' | 'accounts' | 'settings';

const TAB_META: Record<TabKey, { title: string; desc: string }> = {
  overview: {
    title: '矩阵运营总览',
    desc: '抖音 · 视频号 · 公众号 · 小红书 · 百家号 · 搜狐号六端聚合态势',
  },
  publisher: {
    title: '多平台聚合发布',
    desc: '一次创作，智能防重合规改写并错峰分发图文与短视频',
  },
  tasks: {
    title: '发布队列与追踪',
    desc: '单账号互斥锁保护、随机错峰排期与每步风控执行链路',
  },
  inbox: {
    title: '聚合私信工作台',
    desc: '六平台后台私信统一收发、站外导流防封拦截与 B2B 开票线索 CRM',
  },
  accounts: {
    title: '矩阵账号与防封中心',
    desc: '一账号一独立浏览器指纹/代理IP隔离，实时检测同平台 IP 关联冲突',
  },
  settings: {
    title: '防封策略与扩展配置',
    desc: 'Dry-Run / Live Browser 切换、令牌桶限流、自定义词库与 Chrome 桥接扩展',
  },
};

export function App() {
  const [activeTab, setActiveTab] = useState<TabKey>('overview');
  const [overview, setOverview] = useState<OverviewData | null>(null);
  const [platforms, setPlatforms] = useState<PlatformSpec[]>([]);
  const [templates, setTemplates] = useState<ContentTemplate[]>([]);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [conflicts, setConflicts] = useState<ProxyConflict[]>([]);
  const [tasks, setTasks] = useState<PublishTask[]>([]);
  const [toasts, setToasts] = useState<Array<{ id: number; msg: string; type: string }>>([]);

  const notify = useCallback((msg: string, type: 'default' | 'success' | 'error' = 'default') => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev, { id, msg, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3800);
  }, []);

  const refreshAll = useCallback(async () => {
    try {
      const [ov, pf, acc, tk] = await Promise.all([
        api.getOverview(),
        api.getPlatforms(),
        api.getAccounts(),
        api.getTasks(),
      ]);
      setOverview(ov);
      setPlatforms(pf.platforms);
      setTemplates(pf.templates);
      setAccounts(acc.accounts);
      setConflicts(acc.proxy_conflicts);
      setTasks(tk.tasks);
    } catch (e: any) {
      notify(e.message || '数据加载失败', 'error');
    }
  }, [notify]);

  useEffect(() => {
    refreshAll();
  }, [refreshAll]);

  const unreadDms = overview?.kpis.unread_dms || 0;
  const riskCount = conflicts.length;
  const scheduledCount = overview?.kpis.scheduled_tasks || 0;
  const execMode = overview?.settings?.execution_mode || 'dry_run';

  return (
    <div className="app-shell">
      {/* Left Navigation Rail */}
      <aside className="sidebar">
        <div className="brand-header">
          <div className="brand-mark">矩</div>
          <div className="brand-text">
            <span className="brand-title">MatrixDesk 矩翼通</span>
            <span className="brand-subtitle">电商开票 SaaS 矩阵工作台</span>
          </div>
        </div>

        <nav className="nav-section" aria-label="主导航">
          <div className="nav-group-label">获客工作台</div>
          <button
            id="nav-overview"
            className={`nav-item ${activeTab === 'overview' ? 'active' : ''}`}
            onClick={() => setActiveTab('overview')}
          >
            <span className="nav-item-left">
              <LayoutDashboard size={16} />
              <span className="nav-label">矩阵总览</span>
            </span>
          </button>

          <button
            id="nav-publisher"
            className={`nav-item ${activeTab === 'publisher' ? 'active' : ''}`}
            onClick={() => setActiveTab('publisher')}
          >
            <span className="nav-item-left">
              <Send size={16} />
              <span className="nav-label">聚合内容发布</span>
            </span>
          </button>

          <button
            id="nav-tasks"
            className={`nav-item ${activeTab === 'tasks' ? 'active' : ''}`}
            onClick={() => setActiveTab('tasks')}
          >
            <span className="nav-item-left">
              <ListChecks size={16} />
              <span className="nav-label">发布队列</span>
            </span>
            {scheduledCount > 0 && <span className="nav-badge">{scheduledCount}</span>}
          </button>

          <button
            id="nav-inbox"
            className={`nav-item ${activeTab === 'inbox' ? 'active' : ''}`}
            onClick={() => setActiveTab('inbox')}
          >
            <span className="nav-item-left">
              <MessageSquareText size={16} />
              <span className="nav-label">聚合私信 & CRM</span>
            </span>
            {unreadDms > 0 && <span className="nav-badge accent">{unreadDms}</span>}
          </button>

          <div className="nav-group-label" style={{ marginTop: 12 }}>防封与系统</div>
          <button
            id="nav-accounts"
            className={`nav-item ${activeTab === 'accounts' ? 'active' : ''}`}
            onClick={() => setActiveTab('accounts')}
          >
            <span className="nav-item-left">
              <ShieldCheck size={16} />
              <span className="nav-label">矩阵账号与防封</span>
            </span>
            {riskCount > 0 && <span className="nav-badge danger">{riskCount}</span>}
          </button>

          <button
            id="nav-settings"
            className={`nav-item ${activeTab === 'settings' ? 'active' : ''}`}
            onClick={() => setActiveTab('settings')}
          >
            <span className="nav-item-left">
              <Settings size={16} />
              <span className="nav-label">策略与桥接扩展</span>
            </span>
          </button>
        </nav>

        <div className="sidebar-footer">
          <div className="mode-indicator">
            <span className="mode-label">执行引擎</span>
            <span className="mode-value">{execMode === 'live_browser' ? 'LIVE CDP' : 'DRY-RUN'}</span>
          </div>
          <p className="sidebar-hint">
            {execMode === 'live_browser'
              ? '已启用真实 Playwright / 指纹浏览器自动发布与私信。'
              : '安全校验演练模式，可在「策略配置」一键切换真实浏览器。'}
          </p>
        </div>
      </aside>

      {/* Main Content */}
      <div className="main-area">
        <header className="topbar">
          <div className="topbar-left">
            <h1 className="page-title">{TAB_META[activeTab].title}</h1>
            <span className="page-desc">{TAB_META[activeTab].desc}</span>
          </div>
          <div className="topbar-actions">
            <span className={`badge ${riskCount > 0 ? 'badge-danger' : 'badge-success'}`}>
              {riskCount > 0 ? `IP 关联告警 (${riskCount})` : 'IP 隔离正常'}
            </span>
            <button className="btn btn-sm btn-primary" onClick={() => setActiveTab('publisher')}>
              新建发布
            </button>
          </div>
        </header>

        <main className={`content-container ${activeTab === 'inbox' ? 'full-bleed' : ''}`}>
          {activeTab === 'overview' && (
            <OverviewView data={overview} onNavigate={(t) => setActiveTab(t as TabKey)} />
          )}
          {activeTab === 'publisher' && (
            <PublisherView
              accounts={accounts}
              platforms={platforms}
              templates={templates}
              onNotify={notify}
              onBatchCreated={() => {
                refreshAll();
                setActiveTab('tasks');
              }}
            />
          )}
          {activeTab === 'tasks' && (
            <TasksView tasks={tasks} onRefresh={refreshAll} onNotify={notify} />
          )}
          {activeTab === 'inbox' && (
            <InboxView onNotify={notify} onDataChange={refreshAll} />
          )}
          {activeTab === 'accounts' && (
            <AccountsView
              accounts={accounts}
              conflicts={conflicts}
              platforms={platforms}
              onRefresh={refreshAll}
              onNotify={notify}
            />
          )}
          {activeTab === 'settings' && (
            <SettingsView onNotify={notify} onSettingsUpdated={refreshAll} />
          )}
        </main>
      </div>

      {/* Toast Feedback */}
      <div className="toast-container" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={`toast ${t.type}`}>
            {t.msg}
          </div>
        ))}
      </div>
    </div>
  );
}

export default App;

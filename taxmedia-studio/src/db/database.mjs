import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { PROJECT_ROOT } from '../utils/env.mjs';
import { DEFAULT_RSS_SOURCES } from '../data/seeds.mjs';

/**
 * 基于 Node.js 22 内置 node:sqlite 的零依赖数据访问层
 */
export class TaxMediaDB {
  constructor(dbPath) {
    const resolved =
      dbPath ||
      process.env.TAXMEDIA_DB_PATH ||
      path.join(PROJECT_ROOT, 'data', 'taxmedia.db');

    this.dbPath = resolved;
    if (resolved !== ':memory:') {
      fs.mkdirSync(path.dirname(resolved), { recursive: true });
    }
    this.db = new DatabaseSync(resolved);
    this._initSchema();
    this._seedDefaults();
  }

  _initSchema() {
    this.db.exec(`
      PRAGMA journal_mode = WAL;
      PRAGMA foreign_keys = ON;

      CREATE TABLE IF NOT EXISTS rss_sources (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        url TEXT NOT NULL UNIQUE,
        category TEXT NOT NULL DEFAULT '财税动态',
        enabled INTEGER NOT NULL DEFAULT 1,
        last_fetched_at TEXT,
        last_status TEXT,
        created_at TEXT NOT NULL DEFAULT (datetime('now'))
      );

      CREATE TABLE IF NOT EXISTS radar_items (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        guid TEXT NOT NULL UNIQUE,
        title TEXT NOT NULL,
        url TEXT NOT NULL,
        source TEXT NOT NULL,
        published_at TEXT NOT NULL,
        fetched_at TEXT NOT NULL,
        summary TEXT NOT NULL DEFAULT '',
        score INTEGER NOT NULL DEFAULT 0,
        matched_keywords_json TEXT NOT NULL DEFAULT '[]',
        saas_angle TEXT NOT NULL DEFAULT '',
        suggested_title TEXT NOT NULL DEFAULT '',
        topic_category TEXT NOT NULL DEFAULT '一般动态',
        is_fallback INTEGER NOT NULL DEFAULT 0,
        is_pushed INTEGER NOT NULL DEFAULT 0,
        pushed_at TEXT
      );

      CREATE INDEX IF NOT EXISTS idx_radar_score_pub
        ON radar_items(score DESC, published_at DESC);

      CREATE TABLE IF NOT EXISTS push_logs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        channel TEXT NOT NULL,
        title TEXT NOT NULL,
        item_count INTEGER NOT NULL DEFAULT 0,
        chunk_count INTEGER NOT NULL DEFAULT 1,
        total_bytes INTEGER NOT NULL DEFAULT 0,
        dry_run INTEGER NOT NULL DEFAULT 0,
        status TEXT NOT NULL,
        response_json TEXT NOT NULL DEFAULT '{}',
        created_at TEXT NOT NULL DEFAULT (datetime('now'))
      );

      CREATE TABLE IF NOT EXISTS studio_projects (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        title TEXT NOT NULL,
        outline TEXT NOT NULL DEFAULT '',
        audience TEXT NOT NULL DEFAULT '电商老板与财务主管',
        tone TEXT NOT NULL DEFAULT '专业实战',
        brand_name TEXT NOT NULL DEFAULT '电商通开票SaaS',
        provider TEXT NOT NULL DEFAULT 'local',
        model TEXT NOT NULL DEFAULT 'taxmedia-local-v1',
        payload_json TEXT NOT NULL,
        audit_json TEXT NOT NULL DEFAULT '{}',
        created_at TEXT NOT NULL DEFAULT (datetime('now')),
        updated_at TEXT NOT NULL DEFAULT (datetime('now'))
      );

      CREATE TABLE IF NOT EXISTS rewrite_history (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        source_url TEXT NOT NULL DEFAULT '',
        source_title TEXT NOT NULL DEFAULT '',
        original_text TEXT NOT NULL,
        mode TEXT NOT NULL,
        rewritten_text TEXT NOT NULL,
        originality_rate REAL NOT NULL DEFAULT 0,
        overlap_rate REAL NOT NULL DEFAULT 0,
        ngram_stats_json TEXT NOT NULL DEFAULT '{}',
        provider TEXT NOT NULL DEFAULT 'local',
        created_at TEXT NOT NULL DEFAULT (datetime('now'))
      );

      CREATE TABLE IF NOT EXISTS app_settings (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL DEFAULT '',
        updated_at TEXT NOT NULL DEFAULT (datetime('now'))
      );
    `);
  }

  _seedDefaults() {
    const countRow = this.db.prepare('SELECT COUNT(*) AS cnt FROM rss_sources').get();
    const insert = this.db.prepare(
      'INSERT OR IGNORE INTO rss_sources (name, url, category, enabled) VALUES (?, ?, ?, ?)'
    );
    if (countRow.cnt === 0) {
      for (const src of DEFAULT_RSS_SOURCES) {
        insert.run(src.name, src.url, src.category, src.enabled);
      }
    } else {
      // 若老库仍残留已失效的 rsshub.app / bing.com 默认源，平滑升级补入新实时源并停用失效源
      const hasLegacy = this.db
        .prepare(
          "SELECT COUNT(*) AS cnt FROM rss_sources WHERE url LIKE '%rsshub.app%' OR url LIKE '%bing.com/news/search%'"
        )
        .get().cnt;
      if (hasLegacy > 0) {
        this.db
          .prepare(
            "UPDATE rss_sources SET enabled = 0 WHERE url LIKE '%rsshub.app%' OR url LIKE '%bing.com/news/search%'"
          )
          .run();
        for (const src of DEFAULT_RSS_SOURCES) {
          insert.run(src.name, src.url, src.category, src.enabled);
        }
      }
    }

    const defaultSettings = {
      brand_name: process.env.BRAND_NAME || '电商通开票SaaS',
      llm_provider: process.env.LLM_PROVIDER || 'local',
      llm_api_key: process.env.LLM_API_KEY || '',
      llm_base_url: process.env.LLM_BASE_URL || '',
      llm_model: process.env.LLM_MODEL || '',
      wecom_webhook: process.env.WECOM_WEBHOOK || '',
      dingtalk_webhook: process.env.DINGTALK_WEBHOOK || '',
      dingtalk_secret: process.env.DINGTALK_SECRET || '',
      feishu_webhook: process.env.FEISHU_WEBHOOK || '',
      feishu_secret: process.env.FEISHU_SECRET || '',
      serverchan_key: process.env.SERVERCHAN_KEY || '',
      daily_top_n: process.env.DAILY_TOP_N || '8',
      min_score: process.env.MIN_SCORE || '20',
    };

    const insertSetting = this.db.prepare(
      'INSERT OR IGNORE INTO app_settings (key, value) VALUES (?, ?)'
    );
    for (const [k, v] of Object.entries(defaultSettings)) {
      insertSetting.run(k, String(v ?? ''));
    }
  }

  // -------------------- Settings --------------------

  getAllSettings() {
    const rows = this.db.prepare('SELECT key, value FROM app_settings').all();
    const out = {};
    for (const r of rows) {
      out[r.key] = r.value;
    }
    return out;
  }

  getSetting(key, fallback = '') {
    const row = this.db.prepare('SELECT value FROM app_settings WHERE key = ?').get(key);
    return row ? row.value : fallback;
  }

  setSettings(map) {
    const stmt = this.db.prepare(
      `INSERT INTO app_settings (key, value, updated_at)
       VALUES (?, ?, datetime('now'))
       ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = datetime('now')`
    );
    for (const [key, val] of Object.entries(map)) {
      if (val === undefined) continue;
      stmt.run(key, String(val));
    }
    return this.getAllSettings();
  }

  // -------------------- RSS Sources --------------------

  listRssSources() {
    return this.db.prepare('SELECT * FROM rss_sources ORDER BY id ASC').all();
  }

  addRssSource({ name, url, category = '财税动态', enabled = 1 }) {
    const stmt = this.db.prepare(
      `INSERT INTO rss_sources (name, url, category, enabled)
       VALUES (?, ?, ?, ?)`
    );
    const info = stmt.run(name.trim(), url.trim(), category.trim(), enabled ? 1 : 0);
    return this.db.prepare('SELECT * FROM rss_sources WHERE id = ?').get(info.lastInsertRowid);
  }

  updateRssSource(id, patch) {
    const current = this.db.prepare('SELECT * FROM rss_sources WHERE id = ?').get(id);
    if (!current) return null;
    const next = {
      name: patch.name ?? current.name,
      url: patch.url ?? current.url,
      category: patch.category ?? current.category,
      enabled: patch.enabled !== undefined ? (patch.enabled ? 1 : 0) : current.enabled,
      last_fetched_at: patch.last_fetched_at ?? current.last_fetched_at,
      last_status: patch.last_status ?? current.last_status,
    };
    this.db
      .prepare(
        `UPDATE rss_sources
         SET name = ?, url = ?, category = ?, enabled = ?, last_fetched_at = ?, last_status = ?
         WHERE id = ?`
      )
      .run(
        next.name,
        next.url,
        next.category,
        next.enabled,
        next.last_fetched_at,
        next.last_status,
        id
      );
    return this.db.prepare('SELECT * FROM rss_sources WHERE id = ?').get(id);
  }

  deleteRssSource(id) {
    const res = this.db.prepare('DELETE FROM rss_sources WHERE id = ?').run(id);
    return res.changes > 0;
  }

  // -------------------- Radar Items --------------------

  upsertRadarItem(item) {
    const stmt = this.db.prepare(`
      INSERT INTO radar_items (
        guid, title, url, source, published_at, fetched_at, summary,
        score, matched_keywords_json, saas_angle, suggested_title, topic_category, is_fallback
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(guid) DO UPDATE SET
        title = excluded.title,
        url = excluded.url,
        source = excluded.source,
        published_at = excluded.published_at,
        fetched_at = excluded.fetched_at,
        summary = excluded.summary,
        score = excluded.score,
        matched_keywords_json = excluded.matched_keywords_json,
        saas_angle = excluded.saas_angle,
        suggested_title = excluded.suggested_title,
        topic_category = excluded.topic_category,
        is_fallback = excluded.is_fallback
    `);

    stmt.run(
      item.guid,
      item.title,
      item.url,
      item.source,
      item.published_at,
      item.fetched_at || new Date().toISOString(),
      item.summary || '',
      item.score ?? 0,
      JSON.stringify(item.matched_keywords || []),
      item.saas_angle || '',
      item.suggested_title || '',
      item.topic_category || '一般动态',
      item.is_fallback ? 1 : 0
    );

    return this.getRadarItemByGuid(item.guid);
  }

  getRadarItemByGuid(guid) {
    const row = this.db.prepare('SELECT * FROM radar_items WHERE guid = ?').get(guid);
    return row ? this._hydrateRadarRow(row) : null;
  }

  getRadarItemById(id) {
    const row = this.db.prepare('SELECT * FROM radar_items WHERE id = ?').get(id);
    return row ? this._hydrateRadarRow(row) : null;
  }

  listRadarItems({ limit = 50, minScore = 0, category = '', search = '' } = {}) {
    const where = ['score >= ?'];
    const params = [Number(minScore) || 0];

    if (category && category !== '全部') {
      where.push('topic_category = ?');
      params.push(category);
    }
    if (search && search.trim()) {
      where.push('(title LIKE ? OR summary LIKE ? OR saas_angle LIKE ?)');
      const pat = `%${search.trim()}%`;
      params.push(pat, pat, pat);
    }

    params.push(Math.min(Math.max(Number(limit) || 50, 1), 200));

    const rows = this.db
      .prepare(
        `SELECT * FROM radar_items
         WHERE ${where.join(' AND ')}
         ORDER BY is_fallback ASC, score DESC, published_at DESC
         LIMIT ?`
      )
      .all(...params);

    return rows.map((r) => this._hydrateRadarRow(r));
  }

  markRadarItemsPushed(ids) {
    if (!ids || ids.length === 0) return;
    const now = new Date().toISOString();
    const stmt = this.db.prepare(
      'UPDATE radar_items SET is_pushed = 1, pushed_at = ? WHERE id = ?'
    );
    for (const id of ids) {
      stmt.run(now, id);
    }
  }

  _hydrateRadarRow(row) {
    let matched = [];
    try {
      matched = JSON.parse(row.matched_keywords_json || '[]');
    } catch {
      matched = [];
    }
    return {
      ...row,
      matched_keywords: matched,
      is_fallback: Boolean(row.is_fallback),
      is_pushed: Boolean(row.is_pushed),
    };
  }

  // -------------------- Push Logs --------------------

  addPushLog({
    channel,
    title,
    itemCount = 0,
    chunkCount = 1,
    totalBytes = 0,
    dryRun = false,
    status = 'ok',
    response = {},
  }) {
    const info = this.db
      .prepare(
        `INSERT INTO push_logs (channel, title, item_count, chunk_count, total_bytes, dry_run, status, response_json)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        channel,
        title,
        itemCount,
        chunkCount,
        totalBytes,
        dryRun ? 1 : 0,
        status,
        JSON.stringify(response)
      );
    return this.db.prepare('SELECT * FROM push_logs WHERE id = ?').get(info.lastInsertRowid);
  }

  listPushLogs(limit = 30) {
    const rows = this.db
      .prepare('SELECT * FROM push_logs ORDER BY id DESC LIMIT ?')
      .all(Math.min(Math.max(Number(limit) || 30, 1), 100));
    return rows.map((r) => ({
      ...r,
      dry_run: Boolean(r.dry_run),
      response: safeJsonParse(r.response_json, {}),
    }));
  }

  // -------------------- Studio Projects --------------------

  saveStudioProject({
    title,
    outline = '',
    audience = '电商老板与财务主管',
    tone = '专业实战',
    brandName = '电商通开票SaaS',
    provider = 'local',
    model = 'taxmedia-local-v1',
    payload,
    audit = {},
  }) {
    const info = this.db
      .prepare(
        `INSERT INTO studio_projects (title, outline, audience, tone, brand_name, provider, model, payload_json, audit_json)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        title,
        outline,
        audience,
        tone,
        brandName,
        provider,
        model,
        JSON.stringify(payload),
        JSON.stringify(audit)
      );
    return this.getStudioProjectById(info.lastInsertRowid);
  }

  getStudioProjectById(id) {
    const row = this.db.prepare('SELECT * FROM studio_projects WHERE id = ?').get(id);
    if (!row) return null;
    return {
      ...row,
      payload: safeJsonParse(row.payload_json, {}),
      audit: safeJsonParse(row.audit_json, {}),
    };
  }

  listStudioProjects(limit = 20) {
    const rows = this.db
      .prepare(
        `SELECT id, title, outline, audience, tone, brand_name, provider, model, created_at, updated_at
         FROM studio_projects ORDER BY id DESC LIMIT ?`
      )
      .all(Math.min(Math.max(Number(limit) || 20, 1), 100));
    return rows;
  }

  deleteStudioProject(id) {
    const res = this.db.prepare('DELETE FROM studio_projects WHERE id = ?').run(id);
    return res.changes > 0;
  }

  // -------------------- Rewrite History --------------------

  saveRewriteRecord({
    sourceUrl = '',
    sourceTitle = '',
    originalText,
    mode,
    rewrittenText,
    originalityRate,
    overlapRate,
    ngramStats = {},
    provider = 'local',
  }) {
    const info = this.db
      .prepare(
        `INSERT INTO rewrite_history (
          source_url, source_title, original_text, mode, rewritten_text,
          originality_rate, overlap_rate, ngram_stats_json, provider
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        sourceUrl,
        sourceTitle,
        originalText,
        mode,
        rewrittenText,
        originalityRate,
        overlapRate,
        JSON.stringify(ngramStats),
        provider
      );
    return this.getRewriteById(info.lastInsertRowid);
  }

  getRewriteById(id) {
    const row = this.db.prepare('SELECT * FROM rewrite_history WHERE id = ?').get(id);
    if (!row) return null;
    return {
      ...row,
      ngram_stats: safeJsonParse(row.ngram_stats_json, {}),
    };
  }

  listRewriteHistory(limit = 20) {
    const rows = this.db
      .prepare(
        `SELECT id, source_url, source_title, mode, originality_rate, overlap_rate, provider, created_at
         FROM rewrite_history ORDER BY id DESC LIMIT ?`
      )
      .all(Math.min(Math.max(Number(limit) || 20, 1), 100));
    return rows;
  }

  getDashboardStats() {
    const radarTotal = this.db.prepare('SELECT COUNT(*) AS cnt FROM radar_items').get().cnt;
    const highScoreRadar = this.db
      .prepare('SELECT COUNT(*) AS cnt FROM radar_items WHERE score >= 45')
      .get().cnt;
    const studioTotal = this.db.prepare('SELECT COUNT(*) AS cnt FROM studio_projects').get().cnt;
    const rewriteTotal = this.db.prepare('SELECT COUNT(*) AS cnt FROM rewrite_history').get().cnt;
    const pushTotal = this.db.prepare('SELECT COUNT(*) AS cnt FROM push_logs').get().cnt;
    return {
      radarTotal,
      highScoreRadar,
      studioTotal,
      rewriteTotal,
      pushTotal,
    };
  }

  close() {
    this.db.close();
  }
}

function safeJsonParse(str, fallback) {
  try {
    return JSON.parse(str);
  } catch {
    return fallback;
  }
}

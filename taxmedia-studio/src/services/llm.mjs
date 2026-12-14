import { LLM_PROVIDERS } from '../data/seeds.mjs';

/**
 * 统一国产大模型调用客户端（零外部依赖，基于 Node 22 原生 fetch）
 * 覆盖 13 家主流中国大陆大模型（智谱GLM/DeepSeek/通义千问/Kimi/豆包/文心一言/腾讯混元/讯飞星火/MiniMax/阶跃星辰/百川/硅基流动/零一万物）+ 自定义/Ollama + 本地引擎
 *
 * 重点加固：
 * 1. 自动兼容 response_format 不被部分模型接受时的无感降级重试；
 * 2. 自动剥离推理模型 <think>...</think> 标签；
 * 3. 状态机级 JSON 清洗修复（自动转义中文长文字符串内未转义换行/制表符、去除尾逗号、容错闭合截断）；
 * 4. 内置连接测试方法 testLlmConnection。
 */

export function resolveLlmConfig(settings = {}, override = {}) {
  const providerId =
    override.provider || settings.llm_provider || process.env.LLM_PROVIDER || 'local';
  const preset = LLM_PROVIDERS[providerId] || LLM_PROVIDERS.local;
  const apiKey =
    override.apiKey !== undefined
      ? override.apiKey
      : settings.llm_api_key || process.env.LLM_API_KEY || '';
  const baseUrl = (
    override.baseUrl ||
    settings.llm_base_url ||
    process.env.LLM_BASE_URL ||
    preset.baseUrl ||
    ''
  )
    .trim()
    .replace(/\/+$/, '');
  const model = (
    override.model ||
    settings.llm_model ||
    process.env.LLM_MODEL ||
    preset.defaultModel ||
    ''
  ).trim();

  // 允许本地 Ollama / 自建接口无需真实 key（custom 且指向 localhost/127.0.0.1 时）
  const isLocalCustomEndpoint =
    providerId === 'custom' && /^https?:\/\/(127\.0\.0\.1|localhost)(:\d+)?/i.test(baseUrl);
  const canUseRemote = Boolean(
    providerId !== 'local' && (apiKey || isLocalCustomEndpoint) && baseUrl && model
  );

  return {
    provider: canUseRemote ? providerId : 'local',
    requestedProvider: providerId,
    providerName: canUseRemote ? preset.name : LLM_PROVIDERS.local.name,
    supportsJsonMode: Boolean(preset.supportsJsonMode),
    apiKey: apiKey || (isLocalCustomEndpoint ? 'ollama' : ''),
    baseUrl,
    model: canUseRemote ? model : LLM_PROVIDERS.local.defaultModel,
    isRemote: canUseRemote,
  };
}

/**
 * 剥离推理模型（DeepSeek-R1 / GLM-Z1 / QwQ / Hunyuan-T1 等）的思考标签
 */
export function stripReasoningTags(text = '') {
  return String(text || '')
    .replace(/<think>[\s\S]*?<\/think>/gi, '')
    .replace(/<reasoning>[\s\S]*?<\/reasoning>/gi, '')
    .trim();
}

/**
 * 调用 OpenAI 兼容 /chat/completions 接口（含 response_format 自动降级重试）
 */
export async function callChatCompletion({
  config,
  systemPrompt,
  userPrompt,
  temperature = 0.65,
  maxTokens = 3600,
  expectJson = false,
  timeoutMs = 90000,
  fetchImpl = fetch,
}) {
  if (!config?.isRemote) {
    return { ok: false, reason: 'local_mode', content: '' };
  }

  const endpoint = config.baseUrl.endsWith('/chat/completions')
    ? config.baseUrl
    : `${config.baseUrl}/chat/completions`;

  const doRequest = async (useJsonFormat) => {
    const body = {
      model: config.model,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
      temperature,
      max_tokens: maxTokens,
    };

    // DeepSeek-R1 等推理模型或部分非 JSON-mode 模型不支持 response_format
    const isReasonerModel = /reasoner|r1|qwq|x1|m1/i.test(config.model);
    if (useJsonFormat && config.supportsJsonMode && !isReasonerModel) {
      body.response_format = { type: 'json_object' };
    }

    const res = await fetchImpl(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${config.apiKey}`,
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(timeoutMs),
    });

    const rawText = await res.text();
    return { res, rawText };
  };

  try {
    let { res, rawText } = await doRequest(expectJson);

    // 若因部分厂商/模型不支持 response_format 返回 400/422，自动无感降级重试一次
    if (!res.ok && expectJson && (res.status === 400 || res.status === 422)) {
      const retry = await doRequest(false);
      res = retry.res;
      rawText = retry.rawText;
    }

    if (!res.ok) {
      let friendly = rawText.slice(0, 300);
      if (res.status === 401) friendly = `API Key 无效或未授权 (HTTP 401): ${friendly}`;
      else if (res.status === 429) friendly = `请求触发限流或余额不足 (HTTP 429): ${friendly}`;
      return {
        ok: false,
        reason: `http_${res.status}`,
        error: friendly,
        content: '',
      };
    }

    const parsed = JSON.parse(rawText);
    const rawContent = parsed?.choices?.[0]?.message?.content || '';
    const content = stripReasoningTags(rawContent);
    if (!content) {
      return { ok: false, reason: 'empty_response', error: '模型返回空内容', content: '' };
    }

    return {
      ok: true,
      content,
      finishReason: parsed?.choices?.[0]?.finish_reason || 'stop',
      usage: parsed.usage || null,
      model: parsed.model || config.model,
    };
  } catch (err) {
    const isTimeout = err?.name === 'TimeoutError' || /abort|timeout/i.test(err?.message || '');
    return {
      ok: false,
      reason: isTimeout ? 'timeout' : 'network_error',
      error: isTimeout
        ? `模型响应超时（>${Math.round(timeoutMs / 1000)}秒），请稍后重试或切换更快的模型`
        : err?.message || String(err),
      content: '',
    };
  }
}

/**
 * 字符级状态机修复大模型输出的非标准 JSON：
 * - 修复中文长文 JSON 字符串内部未转义的裸换行 \n / \r / \t（智谱 GLM、豆包、文心高频坑点）
 * - 移除 } 或 ] 前多余尾逗号
 * - 若因 max_tokens 轻微截断，自动补齐末尾未闭合的引号与括号
 */
export function repairJsonText(input = '') {
  const src = String(input || '').trim();
  let out = '';
  let inString = false;
  let escaped = false;
  const stack = [];

  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (inString) {
      if (escaped) {
        // 合法 JSON 转义符保留，非法转义（如 \a）去掉反斜杠防止 SyntaxError
        if (/["\\/bfnrtu]/.test(ch)) {
          out += '\\' + ch;
        } else {
          out += ch;
        }
        escaped = false;
        continue;
      }
      if (ch === '\\') {
        escaped = true;
        continue;
      }
      if (ch === '"') {
        inString = false;
        out += ch;
        continue;
      }
      if (ch === '\n') {
        out += '\\n';
        continue;
      }
      if (ch === '\r') {
        continue;
      }
      if (ch === '\t') {
        out += '\\t';
        continue;
      }
      const code = ch.charCodeAt(0);
      if (code < 0x20) {
        out += ' ';
        continue;
      }
      out += ch;
    } else {
      if (ch === '"') {
        inString = true;
        out += ch;
      } else if (ch === '{' || ch === '[') {
        stack.push(ch);
        out += ch;
      } else if (ch === '}' || ch === ']') {
        if (stack.length > 0) stack.pop();
        out += ch;
      } else {
        out += ch;
      }
    }
  }

  if (escaped) out += '\\';
  if (inString) out += '"';

  // 清除对象/数组闭合前的多余尾逗号
  out = out.replace(/,\s*([}\]])/g, '$1');

  // 若因输出截断导致括号未闭合，逆序补齐
  out = out.replace(/,\s*$/, '');
  while (stack.length > 0) {
    const open = stack.pop();
    out += open === '{' ? '}' : ']';
  }

  return out;
}

/**
 * 强容错提取大模型返回的 JSON 对象（兼容智谱 GLM / DeepSeek-R1 / 豆包 / 文心等所有国产模型）
 */
export function extractJsonObject(text) {
  if (!text || typeof text !== 'string') return null;
  const cleaned = stripReasoningTags(text).replace(/^\uFEFF/, '').trim();

  const tryParse = (candidate) => {
    if (!candidate) return null;
    try {
      const obj = JSON.parse(candidate);
      return obj && typeof obj === 'object' ? obj : null;
    } catch {
      try {
        const repaired = repairJsonText(candidate);
        const obj = JSON.parse(repaired);
        return obj && typeof obj === 'object' ? obj : null;
      } catch {
        return null;
      }
    }
  };

  // 1. 直接解析
  let res = tryParse(cleaned);
  if (res) return res;

  // 2. 提取 ```json ... ``` 或 ``` ... ``` 代码块
  const fencedMatches = [...cleaned.matchAll(/```(?:json)?\s*([\s\S]*?)```/gi)];
  for (const m of fencedMatches) {
    res = tryParse(m[1].trim());
    if (res) return res;
  }

  // 3. 提取从第一个 { 到最后一个 } 的片段
  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');
  if (start !== -1 && end > start) {
    res = tryParse(cleaned.slice(start, end + 1));
    if (res) return res;
  }

  // 4. 严重截断兜底：从第一个 { 到文末直接修复闭合
  if (start !== -1) {
    res = tryParse(cleaned.slice(start));
    if (res) return res;
  }

  return null;
}

/**
 * 测试远程大模型连通性（设置页一键验活）
 */
export async function testLlmConnection(config, { fetchImpl = fetch } = {}) {
  if (!config?.isRemote) {
    return {
      ok: true,
      provider: 'local',
      model: config?.model || 'dst-local-v2',
      latencyMs: 1,
      message: '当前使用内置本地智能引擎（无需 Key，已就绪）',
    };
  }
  const t0 = Date.now();
  const res = await callChatCompletion({
    config,
    systemPrompt: '你是连通性测试助手。',
    userPrompt: '请仅回复两个字母：OK',
    temperature: 0,
    maxTokens: 20,
    expectJson: false,
    timeoutMs: 20000,
    fetchImpl,
  });
  const latencyMs = Date.now() - t0;
  if (!res.ok) {
    return {
      ok: false,
      provider: config.provider,
      model: config.model,
      latencyMs,
      error: res.error || res.reason,
    };
  }
  return {
    ok: true,
    provider: config.provider,
    model: res.model || config.model,
    latencyMs,
    reply: res.content.slice(0, 40),
    message: `连接成功！模型 ${res.model || config.model} 响应正常（耗时 ${latencyMs}ms）`,
  };
}

export function getPublicProviderList() {
  return Object.values(LLM_PROVIDERS);
}

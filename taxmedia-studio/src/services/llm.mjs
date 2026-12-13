import { LLM_PROVIDERS } from '../data/seeds.mjs';

/**
 * 统一大模型调用客户端（零外部依赖，直接基于 Node 22 原生 fetch）
 * 预置 DeepSeek / 通义千问 / Kimi / 豆包 / 智谱 GLM / 自定义 OpenAI 兼容接口 + 无 Key 可用本地引擎
 */

export function resolveLlmConfig(settings = {}, override = {}) {
  const providerId = override.provider || settings.llm_provider || process.env.LLM_PROVIDER || 'local';
  const preset = LLM_PROVIDERS[providerId] || LLM_PROVIDERS.local;
  const apiKey =
    override.apiKey !== undefined
      ? override.apiKey
      : settings.llm_api_key || process.env.LLM_API_KEY || '';
  const baseUrl =
    (override.baseUrl || settings.llm_base_url || process.env.LLM_BASE_URL || preset.baseUrl || '')
      .trim()
      .replace(/\/+$/, '');
  const model = (
    override.model ||
    settings.llm_model ||
    process.env.LLM_MODEL ||
    preset.defaultModel ||
    ''
  ).trim();

  const canUseRemote = Boolean(providerId !== 'local' && apiKey && baseUrl && model);

  return {
    provider: canUseRemote ? providerId : 'local',
    requestedProvider: providerId,
    providerName: canUseRemote ? preset.name : LLM_PROVIDERS.local.name,
    apiKey,
    baseUrl,
    model: canUseRemote ? model : LLM_PROVIDERS.local.defaultModel,
    isRemote: canUseRemote,
  };
}

/**
 * 调用 OpenAI 兼容 /chat/completions 接口
 */
export async function callChatCompletion({
  config,
  systemPrompt,
  userPrompt,
  temperature = 0.6,
  maxTokens = 3500,
  expectJson = false,
  timeoutMs = 45000,
}) {
  if (!config?.isRemote) {
    return { ok: false, reason: 'local_mode', content: '' };
  }

  const endpoint = config.baseUrl.endsWith('/chat/completions')
    ? config.baseUrl
    : `${config.baseUrl}/chat/completions`;

  const body = {
    model: config.model,
    messages: [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userPrompt },
    ],
    temperature,
    max_tokens: maxTokens,
  };

  if (expectJson && ['deepseek', 'qwen', 'kimi', 'custom'].includes(config.provider)) {
    body.response_format = { type: 'json_object' };
  }

  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${config.apiKey}`,
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(timeoutMs),
    });

    const rawText = await res.text();
    if (!res.ok) {
      return {
        ok: false,
        reason: `http_${res.status}`,
        error: rawText.slice(0, 400),
        content: '',
      };
    }

    const parsed = JSON.parse(rawText);
    const content = parsed?.choices?.[0]?.message?.content?.trim() || '';
    if (!content) {
      return { ok: false, reason: 'empty_response', content: '' };
    }

    return {
      ok: true,
      content,
      usage: parsed.usage || null,
      model: parsed.model || config.model,
    };
  } catch (err) {
    return {
      ok: false,
      reason: 'network_error',
      error: err?.message || String(err),
      content: '',
    };
  }
}

/**
 * 容错提取模型返回的 JSON 对象
 */
export function extractJsonObject(text) {
  if (!text || typeof text !== 'string') return null;
  const trimmed = text.trim();

  // 1. 直接解析
  try {
    return JSON.parse(trimmed);
  } catch {
    // continue
  }

  // 2. 提取 ```json ... ``` 代码块
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced) {
    try {
      return JSON.parse(fenced[1].trim());
    } catch {
      // continue
    }
  }

  // 3. 提取最外层花括号
  const start = trimmed.indexOf('{');
  const end = trimmed.lastIndexOf('}');
  if (start !== -1 && end > start) {
    try {
      return JSON.parse(trimmed.slice(start, end + 1));
    } catch {
      return null;
    }
  }

  return null;
}

export function getPublicProviderList() {
  return Object.values(LLM_PROVIDERS);
}

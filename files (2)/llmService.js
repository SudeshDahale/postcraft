// services/llmService.js
// Unified LLM caller. Reads user's chosen provider + API key from DB.
// Supports: Groq, OpenAI, Anthropic, Mistral, OpenRouter

const axios = require("axios");
const { getUserConfig } = require("../db/database");

// ── Provider configs ─────────────────────────────────────────────────────────

const PROVIDERS = {
  groq: {
    name: "Groq",
    endpoint: "https://api.groq.com/openai/v1/chat/completions",
    keyConfig: "GROQ_API_KEY",
    defaultModel: "llama-3.3-70b-versatile",
    authHeader: (key) => `Bearer ${key}`,
    models: [
      { id: "llama-3.3-70b-versatile", label: "Llama 3.3 70B (Fast)" },
      { id: "llama-3.1-8b-instant", label: "Llama 3.1 8B (Instant)" },
      { id: "mixtral-8x7b-32768", label: "Mixtral 8x7B" },
      { id: "gemma2-9b-it", label: "Gemma 2 9B" },
    ],
  },
  openai: {
    name: "OpenAI",
    endpoint: "https://api.openai.com/v1/chat/completions",
    keyConfig: "OPENAI_API_KEY",
    defaultModel: "gpt-4o-mini",
    authHeader: (key) => `Bearer ${key}`,
    models: [
      { id: "gpt-4o", label: "GPT-4o" },
      { id: "gpt-4o-mini", label: "GPT-4o Mini (Fast)" },
      { id: "gpt-4-turbo", label: "GPT-4 Turbo" },
      { id: "gpt-3.5-turbo", label: "GPT-3.5 Turbo" },
    ],
  },
  anthropic: {
    name: "Anthropic",
    endpoint: "https://api.anthropic.com/v1/messages",
    keyConfig: "ANTHROPIC_API_KEY",
    defaultModel: "claude-haiku-4-5-20251001",
    authHeader: (key) => key,
    isAnthropic: true, // different API format
    models: [
      { id: "claude-opus-4-6", label: "Claude Opus 4.6" },
      { id: "claude-sonnet-4-6", label: "Claude Sonnet 4.6" },
      { id: "claude-haiku-4-5-20251001", label: "Claude Haiku 4.5 (Fast)" },
    ],
  },
  mistral: {
    name: "Mistral",
    endpoint: "https://api.mistral.ai/v1/chat/completions",
    keyConfig: "MISTRAL_API_KEY",
    defaultModel: "mistral-large-latest",
    authHeader: (key) => `Bearer ${key}`,
    models: [
      { id: "mistral-large-latest", label: "Mistral Large" },
      { id: "mistral-small-latest", label: "Mistral Small (Fast)" },
      { id: "open-mixtral-8x22b", label: "Mixtral 8x22B" },
      { id: "codestral-latest", label: "Codestral" },
    ],
  },
  openrouter: {
    name: "OpenRouter",
    endpoint: "https://openrouter.ai/api/v1/chat/completions",
    keyConfig: "OPENROUTER_API_KEY",
    defaultModel: "meta-llama/llama-3.1-70b-instruct",
    authHeader: (key) => `Bearer ${key}`,
    models: [
      { id: "meta-llama/llama-3.1-70b-instruct", label: "Llama 3.1 70B" },
      { id: "google/gemini-pro-1.5", label: "Gemini Pro 1.5" },
      { id: "anthropic/claude-3.5-sonnet", label: "Claude 3.5 Sonnet" },
      { id: "openai/gpt-4o", label: "GPT-4o" },
    ],
  },
};

// ── Get available providers list (for frontend) ──────────────────────────────

function getProviderList() {
  return Object.entries(PROVIDERS).map(([id, p]) => ({
    id,
    name: p.name,
    models: p.models,
    defaultModel: p.defaultModel,
    keyConfig: p.keyConfig,
  }));
}

// ── Generate text via user's chosen provider ─────────────────────────────────

async function generate(userId, messages) {
  const provider = getUserConfig(userId, "LLM_PROVIDER") || "groq";
  const cfg = PROVIDERS[provider];
  if (!cfg) throw new Error(`Unknown LLM provider: ${provider}`);

  const apiKey = getUserConfig(userId, cfg.keyConfig);
  if (!apiKey) throw new Error(`${cfg.name} API key not configured. Please add it in Settings → LLM Provider.`);

  const model = getUserConfig(userId, "LLM_MODEL") || cfg.defaultModel;

  // Anthropic has a different API format
  if (cfg.isAnthropic) {
    return callAnthropic(apiKey, model, messages);
  }

  return callOpenAICompatible(cfg.endpoint, cfg.authHeader(apiKey), model, messages, provider);
}

// ── OpenAI-compatible call (Groq, OpenAI, Mistral, OpenRouter) ───────────────

async function callOpenAICompatible(endpoint, authHeader, model, messages, provider) {
  const headers = {
    "Content-Type": "application/json",
    Authorization: authHeader,
  };

  // OpenRouter requires extra headers
  if (provider === "openrouter") {
    headers["HTTP-Referer"] = "https://postcraft.ai";
    headers["X-Title"] = "PostCraft AI";
  }

  const response = await axios.post(
    endpoint,
    { model, messages, temperature: 0.9, max_tokens: 1200 },
    { headers }
  );

  return response.data.choices[0].message.content;
}

// ── Anthropic call ────────────────────────────────────────────────────────────

async function callAnthropic(apiKey, model, messages) {
  // Anthropic separates system from messages
  const system = messages.find((m) => m.role === "system")?.content || "";
  const convo = messages.filter((m) => m.role !== "system");

  const response = await axios.post(
    "https://api.anthropic.com/v1/messages",
    { model, max_tokens: 1200, system, messages: convo },
    {
      headers: {
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01",
        "Content-Type": "application/json",
      },
    }
  );

  return response.data.content[0].text;
}

module.exports = { generate, getProviderList, PROVIDERS };

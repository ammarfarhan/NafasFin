"use client";

import { useEffect, useState } from "react";
import {
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Lightbulb,
  Loader2,
  Save,
  Sparkles,
  Trash2,
} from "lucide-react";
import { api } from "@/lib/api";
import type { AiConfig, AiInsight } from "@/types/nafasfin";

interface InsightsViewProps {
  onNotify: (msg: string, tone?: "success" | "error") => void;
}

const PROVIDER_PRESETS: Record<string, { label: string; baseUrl: string; model: string }> = {
  openai: {
    label: "OpenAI",
    baseUrl: "https://api.openai.com/v1",
    model: "gpt-4o-mini",
  },
  gemini: {
    label: "Google Gemini (OpenAI API)",
    baseUrl: "https://generativelanguage.googleapis.com/v1beta/openai",
    model: "gemini-2.5-flash",
  },
  groq: {
    label: "Groq",
    baseUrl: "https://api.groq.com/openai/v1",
    model: "llama-3.3-70b-versatile",
  },
  openrouter: {
    label: "OpenRouter",
    baseUrl: "https://openrouter.ai/api/v1",
    model: "openai/gpt-4o-mini",
  },
  deepseek: {
    label: "DeepSeek",
    baseUrl: "https://api.deepseek.com/v1",
    model: "deepseek-chat",
  },
  ollama: {
    label: "Ollama (Local)",
    baseUrl: "http://localhost:11434/v1",
    model: "llama3.1",
  },
  custom: {
    label: "Custom (OpenAI-Compatible)",
    baseUrl: "https://api.openai.com/v1",
    model: "gpt-4o-mini",
  },
};

const FOCUS_PRESETS = [
  { key: "Overall financial health and budget pacing", label: "Overall Health" },
  { key: "Identify unnecessary subscriptions and annual savings", label: "Subscription Audit" },
  { key: "Daily spending habits and top expense categories", label: "Spending Habits" },
  { key: "Practical 30-day savings plan", label: "Savings Plan" },
];

export function InsightsView({ onNotify }: InsightsViewProps) {
  const [config, setConfig] = useState<AiConfig | null>(null);
  const [provider, setProvider] = useState("openai");
  const [baseUrl, setBaseUrl] = useState("https://api.openai.com/v1");
  const [model, setModel] = useState("gpt-4o-mini");
  const [apiKey, setApiKey] = useState("");
  const [showKey, setShowKey] = useState(false);
  const [savingConfig, setSavingConfig] = useState(false);

  const [focus, setFocus] = useState(FOCUS_PRESETS[0].key);
  const [analyzing, setAnalyzing] = useState(false);
  const [insight, setInsight] = useState<AiInsight | null>(null);
  const [analyzeError, setAnalyzeError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    api
      .getAiConfig()
      .then((cfg) => {
        if (!active) return;
        setConfig(cfg);
        setProvider(cfg.provider || "openai");
        setBaseUrl(cfg.base_url || "https://api.openai.com/v1");
        setModel(cfg.model || "gpt-4o-mini");
      })
      .catch(() => {
        // ignore initial load errors; handled on save/analyze
      });
    return () => {
      active = false;
    };
  }, []);

  function handleProviderChange(nextProvider: string) {
    setProvider(nextProvider);
    const preset = PROVIDER_PRESETS[nextProvider];
    if (preset && nextProvider !== "custom") {
      setBaseUrl(preset.baseUrl);
      setModel(preset.model);
    }
  }

  async function handleSaveConfig(e: React.FormEvent) {
    e.preventDefault();
    setSavingConfig(true);
    try {
      const updated = await api.updateAiConfig({
        provider,
        base_url: baseUrl.trim(),
        model: model.trim(),
        api_key: apiKey.trim() || undefined,
      });
      setConfig(updated);
      setApiKey("");
      onNotify("AI provider settings saved.");
    } catch (err) {
      onNotify(err instanceof Error ? err.message : "Failed to save AI settings.", "error");
    } finally {
      setSavingConfig(false);
    }
  }

  async function handleClearKey() {
    setSavingConfig(true);
    try {
      const updated = await api.updateAiConfig({
        provider,
        base_url: baseUrl.trim(),
        model: model.trim(),
        clear_api_key: true,
      });
      setConfig(updated);
      setApiKey("");
      onNotify("Saved API key removed.");
    } catch (err) {
      onNotify(err instanceof Error ? err.message : "Failed to clear API key.", "error");
    } finally {
      setSavingConfig(false);
    }
  }

  async function handleAnalyze() {
    setAnalyzing(true);
    setAnalyzeError(null);
    try {
      const res = await api.analyzeInsights(focus);
      setInsight(res);
      onNotify("AI analysis complete.");
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to run AI analysis.";
      setAnalyzeError(msg);
      onNotify(msg, "error");
    } finally {
      setAnalyzing(false);
    }
  }

  const inputClass =
    "w-full rounded-xl border border-[#e9e9ef] bg-white px-3.5 py-2.5 text-sm text-slate-800 focus:border-violet-400 focus:outline-none focus:ring-2 focus:ring-violet-500/20 dark:border-zinc-600 dark:bg-zinc-700/50 dark:text-gray-100";

  return (
    <div className="animate-fade-up grid gap-6 lg:grid-cols-12">
      {/* Left Card: AI API & Secret Configuration */}
      <section className="minia-card p-6 lg:col-span-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-slate-800 dark:text-gray-100">
              AI Provider &amp; Secret
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-gray-300">
              Connect any OpenAI-compatible API key. Your secret is stored per-user on the backend
              and never returned in plaintext.
            </p>
          </div>
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-violet-50 text-violet-500 dark:bg-violet-500/15 dark:text-violet-300">
            <KeyRound className="h-4 w-4" aria-hidden="true" />
          </span>
        </div>

        <form onSubmit={handleSaveConfig} className="mt-5 space-y-4">
          <div>
            <label
              htmlFor="ai-provider"
              className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-gray-200"
            >
              Provider
            </label>
            <select
              id="ai-provider"
              value={provider}
              onChange={(e) => handleProviderChange(e.target.value)}
              className={`${inputClass} dark:bg-zinc-800`}
            >
              {Object.entries(PROVIDER_PRESETS).map(([key, item]) => (
                <option key={key} value={key}>
                  {item.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="ai-base-url"
              className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-gray-200"
            >
              API Base URL
            </label>
            <input
              id="ai-base-url"
              type="url"
              value={baseUrl}
              onChange={(e) => setBaseUrl(e.target.value)}
              placeholder="https://api.openai.com/v1"
              className={`${inputClass} font-mono text-xs`}
              required
            />
          </div>

          <div>
            <label
              htmlFor="ai-model"
              className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-gray-200"
            >
              Model
            </label>
            <input
              id="ai-model"
              type="text"
              value={model}
              onChange={(e) => setModel(e.target.value)}
              placeholder="gpt-4o-mini"
              className={`${inputClass} font-mono text-xs`}
              required
            />
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label
                htmlFor="ai-secret"
                className="text-xs font-semibold text-slate-700 dark:text-gray-200"
              >
                API Key / Secret
              </label>
              {config?.has_api_key && (
                <span className="rounded-full bg-green-500/15 px-2 py-0.5 font-mono text-xs font-semibold text-green-700 dark:text-green-300">
                  Saved: {config.api_key_masked}
                </span>
              )}
            </div>
            <div className="flex">
              <input
                id="ai-secret"
                type={showKey ? "text" : "password"}
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                placeholder={
                  config?.has_api_key
                    ? "Leave blank to keep existing key"
                    : "Paste your API key (sk-...)"
                }
                autoComplete="off"
                className={`${inputClass} rounded-r-none font-mono text-xs`}
              />
              <button
                type="button"
                onClick={() => setShowKey((v) => !v)}
                aria-label={showKey ? "Hide API key" : "Show API key"}
                className="flex items-center justify-center rounded-r-xl border border-l-0 border-[#e9e9ef] bg-slate-50 px-3 text-slate-500 transition hover:bg-slate-100 dark:border-zinc-600 dark:bg-zinc-700 dark:text-gray-200 dark:hover:bg-zinc-600"
              >
                {showKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <button
              type="submit"
              disabled={savingConfig}
              className="minia-btn-primary flex-1 py-2.5 text-sm font-semibold"
            >
              <Save className="h-4 w-4" aria-hidden="true" />
              {savingConfig ? "Saving..." : "Save AI Settings"}
            </button>
            {config?.has_api_key && (
              <button
                type="button"
                disabled={savingConfig}
                onClick={handleClearKey}
                title="Remove saved API key"
                className="inline-flex items-center gap-1 rounded-xl border border-red-200 px-3 py-2.5 text-xs font-semibold text-red-600 transition hover:bg-red-50 dark:border-red-500/30 dark:text-red-300 dark:hover:bg-red-500/15"
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
                Clear Key
              </button>
            )}
          </div>
        </form>
      </section>

      {/* Right Card: AI Financial Analysis */}
      <section className="minia-card p-6 lg:col-span-7">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-slate-800 dark:text-gray-100">
              AI Financial Insights
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-gray-300">
              Analyze your budgets, category trends, and recurring subscriptions with AI.
            </p>
          </div>
          <button
            type="button"
            onClick={handleAnalyze}
            disabled={analyzing}
            className="minia-btn-primary px-4 py-2.5 text-sm font-semibold"
          >
            {analyzing ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Sparkles className="h-4 w-4" aria-hidden="true" />
            )}
            {analyzing ? "Analyzing..." : "Analyze My Finances"}
          </button>
        </div>

        {/* Focus Presets + Custom Question */}
        <div className="mt-5 space-y-3">
          <div className="flex flex-wrap gap-2">
            {FOCUS_PRESETS.map((preset) => (
              <button
                key={preset.label}
                type="button"
                onClick={() => setFocus(preset.key)}
                className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                  focus === preset.key
                    ? "bg-violet-500 text-white"
                    : "bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-zinc-700 dark:text-gray-200 dark:hover:bg-zinc-600"
                }`}
              >
                {preset.label}
              </button>
            ))}
          </div>

          <input
            type="text"
            value={focus}
            onChange={(e) => setFocus(e.target.value)}
            placeholder="Ask a specific question about your spending or budget..."
            aria-label="Analysis focus"
            className={inputClass}
          />
        </div>

        {analyzeError && (
          <div className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3.5 text-xs text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300">
            {analyzeError}
          </div>
        )}

        {/* Result Panel */}
        {analyzing ? (
          <div className="mt-6 flex flex-col items-center justify-center gap-3 rounded-xl bg-[#fbfaff] py-14 text-slate-500 dark:bg-zinc-700/40 dark:text-gray-300">
            <Loader2 className="h-7 w-7 animate-spin text-violet-500" />
            <p className="text-sm font-medium">Reviewing your transactions &amp; subscriptions...</p>
          </div>
        ) : insight ? (
          <div className="mt-6 space-y-5">
            <div className="rounded-xl border border-violet-200 bg-violet-50/70 p-4 dark:border-violet-500/30 dark:bg-violet-500/15">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-base font-bold text-violet-900 dark:text-violet-100">
                  {insight.headline}
                </h3>
                <span className="rounded bg-white/80 px-2 py-0.5 font-mono text-xs font-semibold text-violet-700 dark:bg-zinc-800 dark:text-violet-300">
                  {insight.model_used}
                </span>
              </div>
              <p className="mt-2 text-sm leading-relaxed text-slate-700 dark:text-gray-200">
                {insight.summary}
              </p>
            </div>

            {insight.findings.length > 0 && (
              <div>
                <h4 className="mb-2.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-gray-300">
                  <CheckCircle2 className="h-4 w-4 text-violet-500" aria-hidden="true" />
                  Key Findings
                </h4>
                <ul className="space-y-2">
                  {insight.findings.map((item, idx) => (
                    <li
                      key={idx}
                      className="rounded-lg border border-[#e9e9ef] bg-[#fbfaff] px-3.5 py-2.5 text-sm text-slate-700 dark:border-zinc-600 dark:bg-zinc-700/50 dark:text-gray-200"
                    >
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {insight.recommendations.length > 0 && (
              <div>
                <h4 className="mb-2.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-gray-300">
                  <Lightbulb className="h-4 w-4 text-amber-500" aria-hidden="true" />
                  Recommendations
                </h4>
                <ul className="space-y-2">
                  {insight.recommendations.map((rec, idx) => (
                    <li
                      key={idx}
                      className="flex items-start gap-2.5 rounded-lg border border-green-500/25 bg-green-500/10 px-3.5 py-2.5 text-sm text-slate-800 dark:text-gray-100"
                    >
                      <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-green-500 text-xs font-bold text-white">
                        {idx + 1}
                      </span>
                      <span>{rec}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        ) : (
          <div className="mt-6 rounded-xl border border-dashed border-[#e9e9ef] bg-[#fbfaff] p-8 text-center dark:border-zinc-600 dark:bg-zinc-700/30">
            <Sparkles className="mx-auto h-7 w-7 text-violet-500" aria-hidden="true" />
            <p className="mt-3 text-sm font-semibold text-slate-800 dark:text-gray-100">
              Ready to analyze your finances
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-gray-300">
              Save your API key on the left, pick a focus above, and click{" "}
              <strong>Analyze My Finances</strong>.
            </p>
          </div>
        )}
      </section>
    </div>
  );
}

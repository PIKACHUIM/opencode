import { createSignal, createEffect, onMount, Show } from "solid-js"
import { DialogV2 } from "@opencode-ai/ui/v2/dialog-v2"
import { Icon } from "@opencode-ai/ui/icon"
import { Spinner } from "@opencode-ai/ui/spinner"
import { usePlatform } from "@opencode-ai/app"
import type { Platform } from "@opencode-ai/app"
// Styles imported via desktop styles.css

const STORAGE_KEY = "sub2api.config"
const DEFAULT_API_URL = "https://llmapi.opkg.cn"

interface Sub2ApiConfig {
  api_url: string
  access_token: string | null
  refresh_token: string | null
  token_expires_at: number | null
  selected_key_id: number | null
  selected_key_name: string | null
  selected_key_value: string | null
}

async function loadConfig(platform: Platform): Promise<Sub2ApiConfig | null> {
  try {
    const storage = platform.storage?.()
    if (!storage) return null
    const raw = await storage.getItem(STORAGE_KEY)
    if (!raw) return null
    return JSON.parse(raw)
  } catch {
    return null
  }
}

async function saveConfig(platform: Platform, config: Sub2ApiConfig) {
  const storage = platform.storage?.()
  await storage?.setItem(STORAGE_KEY, JSON.stringify(config))
}

export function Sub2ApiInitDialog() {
  const platform = usePlatform()
  const [open, setOpen] = createSignal(false)
  const [checked, setChecked] = createSignal(false)

  onMount(async () => {
    const config = await loadConfig(platform)
    setChecked(true)
    // Show dialog if not logged in
    if (!config?.access_token) {
      setTimeout(() => setOpen(true), 500)
    }
  })

  return (
    <Show when={checked() && open()}>
      <DialogV2 open={open()} onOpenChange={(v) => setOpen(v)}>
        <LoginContent platform={platform} onClose={() => setOpen(false)} />
      </DialogV2>
    </Show>
  )
}

function LoginContent(props: { platform: Platform; onClose: () => void }) {
  const [mode, setMode] = createSignal<"login" | "register">("login")
  const [email, setEmail] = createSignal("")
  const [password, setPassword] = createSignal("")
  const [apiUrl, setApiUrl] = createSignal(DEFAULT_API_URL)
  const [loading, setLoading] = createSignal(false)
  const [error, setError] = createSignal("")

  const handleSubmit = async (e: Event) => {
    e.preventDefault()
    setLoading(true)
    setError("")
    try {
      const endpoint = mode() === "login" ? "/auth/login" : "/auth/register"
      const res = await fetch(`${apiUrl()}/api/v1${endpoint}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email(), password: password() }),
      })
      const json = await res.json()
      if (!res.ok || json.code !== 0) throw new Error(json.message ?? "Request failed")

      await saveConfig(props.platform, {
        api_url: apiUrl(),
        access_token: json.data.access_token,
        refresh_token: json.data.refresh_token,
        token_expires_at: Date.now() + json.data.expires_in * 1000,
        selected_key_id: null,
        selected_key_name: null,
        selected_key_value: null,
      })
      props.onClose()
    } catch (err: any) {
      setError(err.message ?? "Operation failed")
    } finally {
      setLoading(false)
    }
  }

  return (
    <div class="sub2api-dialog" style="min-width:400px">
      <div class="sub2api-login-header">
        <div class="sub2api-logo">
          <svg width="40" height="40" viewBox="0 0 40 40" fill="none">
            <rect width="40" height="40" rx="10" fill="url(#g2)" />
            <path d="M12 28L20 12L28 28H12Z" stroke="white" stroke-width="2" fill="none" />
            <circle cx="20" cy="20" r="3" fill="white" />
            <defs>
              <linearGradient id="g2" x1="0" y1="0" x2="40" y2="40">
                <stop offset="0%" stop-color="#6366f1" />
                <stop offset="100%" stop-color="#8b5cf6" />
              </linearGradient>
            </defs>
          </svg>
        </div>
        <h1 class="sub2api-login-title">Sub2API</h1>
        <p class="sub2api-login-subtitle">Connect your AI API Gateway</p>
      </div>

      <div class="sub2api-mode-tabs">
        <button
          class={`sub2api-mode-tab ${mode() === "login" ? "active" : ""}`}
          onClick={() => setMode("login")}
          type="button"
        >
          Sign In
        </button>
        <button
          class={`sub2api-mode-tab ${mode() === "register" ? "active" : ""}`}
          onClick={() => setMode("register")}
          type="button"
        >
          Register
        </button>
      </div>

      <form onSubmit={handleSubmit} class="sub2api-login-form">
        <div class="sub2api-field">
          <label class="sub2api-field-label">API Endpoint</label>
          <div class="sub2api-api-url-input">
            <input
              type="text"
              class="sub2api-input"
              value={apiUrl()}
              onInput={(e) => setApiUrl(e.currentTarget.value)}
              placeholder="https://llmapi.opkg.cn"
            />
            <button type="button" class="sub2api-icon-btn" onClick={() => setApiUrl(DEFAULT_API_URL)} title="Reset">
              <Icon name="undo" />
            </button>
          </div>
        </div>

        <div class="sub2api-field">
          <label class="sub2api-field-label">Email</label>
          <input
            type="email"
            class="sub2api-input"
            value={email()}
            onInput={(e) => setEmail(e.currentTarget.value)}
            placeholder="you@example.com"
            required
          />
        </div>

        <div class="sub2api-field">
          <label class="sub2api-field-label">Password</label>
          <input
            type="password"
            class="sub2api-input"
            value={password()}
            onInput={(e) => setPassword(e.currentTarget.value)}
            placeholder={mode() === "register" ? "Min 6 characters" : "Enter password"}
            required
            minlength={6}
          />
        </div>

        <Show when={error()}>
          <div class="sub2api-error">{error()}</div>
        </Show>

        <button type="submit" class="sub2api-submit-btn" disabled={loading()}>
          <Show when={loading()} fallback={mode() === "login" ? "Sign In" : "Create Account"}>
            <Spinner />
            <span style="margin-left:8px">Loading...</span>
          </Show>
        </button>
      </form>

      <div class="sub2api-login-footer">
        <button type="button" class="sub2api-link" style="background:none;border:none;cursor:pointer" onClick={props.onClose}>
          Skip for now
        </button>
        <a href="https://llmapi.opkg.cn" target="_blank" class="sub2api-link">
          <Icon name="external-link" />
          Visit Website
        </a>
      </div>
    </div>
  )
}

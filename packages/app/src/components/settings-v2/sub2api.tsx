import { createSignal, createEffect, createMemo, For, Show, Switch, Match, onMount } from "solid-js"
import { ButtonV2 } from "@opencode-ai/ui/v2/button-v2"
import { TextInputV2 } from "@opencode-ai/ui/v2/text-input-v2"
import { SelectV2 } from "@opencode-ai/ui/v2/select-v2"
import { BadgeV2 } from "@opencode-ai/ui/v2/badge-v2"
import { DialogV2 } from "@opencode-ai/ui/v2/dialog-v2"
import { Icon } from "@opencode-ai/ui/icon"
import { TabsV2 } from "@opencode-ai/ui/v2/tabs-v2"
import { Spinner } from "@opencode-ai/ui/spinner"
import { useDialog } from "@opencode-ai/ui/context/dialog"
import { showToast } from "@/utils/toast"
import { usePlatform } from "@/context/platform"
import type { Sub2ApiConfig, UserInfo, ApiKeyInfo, GroupInfo, UsageStats, WalletInfo, TransactionRecord } from "./types"
import { createSub2ApiStore } from "./store"
import { useSub2ApiProviderRegistration } from "./use-sub2api-provider"
import "./sub2api.css"

export function SettingsSub2ApiV2() {
  const platform = usePlatform()
  const dialog = useDialog()
  const { registerKeyAsProvider, unregisterProvider } = useSub2ApiProviderRegistration()

  const handleKeyChange = async (key: ApiKeyInfo | null, apiUrl: string) => {
    if (key) {
      await registerKeyAsProvider(key, apiUrl).catch(() => {})
    } else {
      await unregisterProvider().catch(() => {})
    }
  }

  const store = createSub2ApiStore(platform, handleKeyChange)
  const [tab, setTab] = createSignal("overview")

  onMount(() => {
    if (store.isLoggedIn()) {
      store.refresh()
    }
  })

  return (
    <div class="sub2api-settings">
      <Show when={!store.isLoggedIn()} fallback={<LoggedInView store={store} tab={tab()} setTab={setTab} dialog={dialog} />}>
        <LoginView store={store} dialog={dialog} />
      </Show>
    </div>
  )
}

// ===== Login View =====

function LoginView(props: { store: ReturnType<typeof createSub2ApiStore>; dialog: ReturnType<typeof useDialog> }) {
  const [mode, setMode] = createSignal<"login" | "register">("login")
  const [email, setEmail] = createSignal("")
  const [password, setPassword] = createSignal("")
  const [loading, setLoading] = createSignal(false)
  const [error, setError] = createSignal("")

  const handleSubmit = async (e: Event) => {
    e.preventDefault()
    setLoading(true)
    setError("")
    try {
      if (mode() === "login") {
        await props.store.login(email(), password())
      } else {
        await props.store.register(email(), password())
      }
    } catch (err: any) {
      setError(err.message ?? "Operation failed")
    } finally {
      setLoading(false)
    }
  }

  return (
    <div class="sub2api-login-container">
      <div class="sub2api-login-card">
        <div class="sub2api-login-header">
          <div class="sub2api-logo">
            <svg width="40" height="40" viewBox="0 0 40 40" fill="none">
              <rect width="40" height="40" rx="10" fill="url(#g1)" />
              <path d="M12 28L20 12L28 28H12Z" stroke="white" stroke-width="2" fill="none" />
              <circle cx="20" cy="20" r="3" fill="white" />
              <defs>
                <linearGradient id="g1" x1="0" y1="0" x2="40" y2="40">
                  <stop offset="0%" stop-color="#6366f1" />
                  <stop offset="100%" stop-color="#8b5cf6" />
                </linearGradient>
              </defs>
            </svg>
          </div>
          <h1 class="sub2api-login-title">Sub2API</h1>
          <p class="sub2api-login-subtitle">AI API Gateway</p>
        </div>

        <div class="sub2api-mode-tabs">
          <button
            class={`sub2api-mode-tab ${mode() === "login" ? "active" : ""}`}
            onClick={() => setMode("login")}
          >
            Sign In
          </button>
          <button
            class={`sub2api-mode-tab ${mode() === "register" ? "active" : ""}`}
            onClick={() => setMode("register")}
          >
            Register
          </button>
        </div>

        <form onSubmit={handleSubmit} class="sub2api-login-form">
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
          <a href="https://llmapi.opkg.cn" target="_blank" class="sub2api-link">
            <Icon name="external-link" />
            Visit Website
          </a>
        </div>
      </div>

      <div class="sub2api-api-url-section">
        <label class="sub2api-field-label">API Endpoint</label>
        <div class="sub2api-api-url-input">
          <input
            type="text"
            class="sub2api-input"
            value={props.store.apiUrl()}
            onInput={(e) => props.store.setApiUrl(e.currentTarget.value)}
            placeholder="https://llmapi.opkg.cn"
          />
          <button class="sub2api-icon-btn" onClick={() => props.store.setApiUrl("https://llmapi.opkg.cn")} title="Reset to default">
            <Icon name="undo" />
          </button>
        </div>
      </div>
    </div>
  )
}

// ===== Logged In View =====

function LoggedInView(props: {
  store: ReturnType<typeof createSub2ApiStore>
  tab: string
  setTab: (v: string) => void
  dialog: ReturnType<typeof useDialog>
}) {
  return (
    <div class="sub2api-logged-in">
      <div class="sub2api-user-bar">
        <div class="sub2api-user-info">
          <div class="sub2api-user-avatar">
            {props.store.user()?.email?.charAt(0).toUpperCase() ?? "?"}
          </div>
          <div>
            <div class="sub2api-user-email">{props.store.user()?.email}</div>
            <div class="sub2api-user-balance">
              Balance: <span class="sub2api-balance-amount">${(props.store.wallet()?.balance ?? 0).toFixed(4)}</span>
            </div>
          </div>
        </div>
        <div class="sub2api-user-actions">
          <a href="https://llmapi.opkg.cn" target="_blank" class="sub2api-link-sm">
            <Icon name="external-link" />
            Website
          </a>
          <button class="sub2api-link-sm danger" onClick={() => props.store.logout()}>
            <Icon name="log-out" />
            Logout
          </button>
        </div>
      </div>

      <div class="sub2api-tabs">
        <button class={`sub2api-tab ${props.tab === "overview" ? "active" : ""}`} onClick={() => props.setTab("overview")}>
          <Icon name="dashboard" />
          Overview
        </button>
        <button class={`sub2api-tab ${props.tab === "keys" ? "active" : ""}`} onClick={() => props.setTab("keys")}>
          <Icon name="key" />
          API Keys
        </button>
        <button class={`sub2api-tab ${props.tab === "usage" ? "active" : ""}`} onClick={() => props.setTab("usage")}>
          <Icon name="chart" />
          Usage
        </button>
        <button class={`sub2api-tab ${props.tab === "wallet" ? "active" : ""}`} onClick={() => props.setTab("wallet")}>
          <Icon name="wallet" />
          Wallet
        </button>
        <button class={`sub2api-tab ${props.tab === "settings" ? "active" : ""}`} onClick={() => props.setTab("settings")}>
          <Icon name="settings" />
          Settings
        </button>
      </div>

      <div class="sub2api-tab-content">
        <Switch>
          <Match when={props.tab === "overview"}>
            <OverviewTab store={props.store} />
          </Match>
          <Match when={props.tab === "keys"}>
            <KeysTab store={props.store} dialog={props.dialog} />
          </Match>
          <Match when={props.tab === "usage"}>
            <UsageTab store={props.store} />
          </Match>
          <Match when={props.tab === "wallet"}>
            <WalletTab store={props.store} />
          </Match>
          <Match when={props.tab === "settings"}>
            <SettingsTab store={props.store} />
          </Match>
        </Switch>
      </div>
    </div>
  )
}

// ===== Overview Tab =====

function OverviewTab(props: { store: ReturnType<typeof createSub2ApiStore> }) {
  const stats = () => props.store.usageStats()
  const wallet = () => props.store.wallet()
  const activeKey = () => props.store.activeKey()

  return (
    <div class="sub2api-overview">
      <div class="sub2api-stats-grid">
        <div class="sub2api-stat-card">
          <div class="sub2api-stat-icon balance">
            <Icon name="wallet" />
          </div>
          <div class="sub2api-stat-info">
            <div class="sub2api-stat-value">${(wallet()?.balance ?? 0).toFixed(4)}</div>
            <div class="sub2api-stat-label">Balance</div>
          </div>
        </div>
        <div class="sub2api-stat-card">
          <div class="sub2api-stat-icon today">
            <Icon name="calendar" />
          </div>
          <div class="sub2api-stat-info">
            <div class="sub2api-stat-value">${(stats()?.today_cost ?? 0).toFixed(6)}</div>
            <div class="sub2api-stat-label">Today's Cost</div>
          </div>
        </div>
        <div class="sub2api-stat-card">
          <div class="sub2api-stat-icon month">
            <Icon name="chart" />
          </div>
          <div class="sub2api-stat-info">
            <div class="sub2api-stat-value">${(stats()?.month_cost ?? 0).toFixed(4)}</div>
            <div class="sub2api-stat-label">This Month</div>
          </div>
        </div>
        <div class="sub2api-stat-card">
          <div class="sub2api-stat-icon total">
            <Icon name="layers" />
          </div>
          <div class="sub2api-stat-info">
            <div class="sub2api-stat-value">{(stats()?.total_tokens ?? 0).toLocaleString()}</div>
            <div class="sub2api-stat-label">Total Tokens</div>
          </div>
        </div>
      </div>

      <Show when={activeKey()}>
        <div class="sub2api-active-key-card">
          <div class="sub2api-active-key-header">
            <Icon name="key" />
            <span>Active Key</span>
          </div>
          <div class="sub2api-active-key-detail">
            <div class="sub2api-key-name">{activeKey()?.name}</div>
            <div class="sub2api-key-value">{activeKey()?.key?.substring(0, 16)}...</div>
          </div>
        </div>
      </Show>
    </div>
  )
}

// ===== Keys Tab =====

function KeysTab(props: { store: ReturnType<typeof createSub2ApiStore>; dialog: ReturnType<typeof useDialog> }) {
  const [showCreate, setShowCreate] = createSignal(false)

  return (
    <div class="sub2api-keys">
      <div class="sub2api-section-header">
        <h3 class="sub2api-section-title">API Keys</h3>
        <button class="sub2api-create-btn" onClick={() => setShowCreate(true)}>
          <Icon name="plus" />
          Create Key
        </button>
      </div>

      <Show when={props.store.keys.loading} fallback={
        <Show when={props.store.keys()?.length ?? 0 > 0} fallback={
          <div class="sub2api-empty">
            <Icon name="key" />
            <p>No API keys yet</p>
            <button class="sub2api-submit-btn" onClick={() => setShowCreate(true)}>Create Your First Key</button>
          </div>
        }>
          <div class="sub2api-keys-list">
            <For each={props.store.keys()}>
              {(key) => <KeyCard keyInfo={key} store={props.store} />}
            </For>
          </div>
        </Show>
      }>
        <div class="sub2api-loading"><Spinner /></div>
      </Show>

      <Show when={showCreate()}>
        <CreateKeyDialog
          store={props.store}
          onClose={() => setShowCreate(false)}
        />
      </Show>
    </div>
  )
}

function KeyCard(props: { keyInfo: ApiKeyInfo; store: ReturnType<typeof createSub2ApiStore> }) {
  const isActive = () => props.store.activeKeyId() === props.keyInfo.id
  const [deleting, setDeleting] = createSignal(false)

  const handleUse = async () => {
    await props.store.selectKey(props.keyInfo)
    showToast("Key activated: " + props.keyInfo.name)
  }

  const handleDelete = async () => {
    setDeleting(true)
    try {
      await props.store.deleteKey(props.keyInfo.id)
      showToast("Key deleted")
    } catch {
      showToast("Failed to delete key")
    } finally {
      setDeleting(false)
    }
  }

  return (
    <div class={`sub2api-key-card ${isActive() ? "active" : ""}`}>
      <div class="sub2api-key-card-header">
        <div class="sub2api-key-card-name">
          <Icon name="key" />
          <span>{props.keyInfo.name}</span>
          <Show when={isActive()}>
            <span class="sub2api-active-badge">ACTIVE</span>
          </Show>
        </div>
        <div class="sub2api-key-card-actions">
          <Show when={!isActive()}>
            <button class="sub2api-key-action-btn use" onClick={handleUse}>Use</button>
          </Show>
          <button
            class="sub2api-key-action-btn delete"
            onClick={handleDelete}
            disabled={deleting()}
          >
            <Show when={!deleting()} fallback={<Spinner />}>
              <Icon name="trash" />
            </Show>
          </button>
        </div>
      </div>
      <div class="sub2api-key-card-body">
        <div class="sub2api-key-detail-row">
          <span class="sub2api-key-detail-label">Key</span>
          <code class="sub2api-key-detail-value">{props.keyInfo.key.substring(0, 16)}...</code>
        </div>
        <div class="sub2api-key-detail-row">
          <span class="sub2api-key-detail-label">Group</span>
          <span class="sub2api-key-detail-value">{props.keyInfo.group_name ?? `Group ${props.keyInfo.group_id}`}</span>
        </div>
        <div class="sub2api-key-detail-row">
          <span class="sub2api-key-detail-label">Status</span>
          <BadgeV2 variant={props.keyInfo.status === "active" ? "success" : "warning"}>
            {props.keyInfo.status}
          </BadgeV2>
        </div>
        <Show when={props.keyInfo.expires_at}>
          <div class="sub2api-key-detail-row">
            <span class="sub2api-key-detail-label">Expires</span>
            <span class="sub2api-key-detail-value">{props.keyInfo.expires_at}</span>
          </div>
        </Show>
        <Show when={props.keyInfo.monthly_limit}>
          <div class="sub2api-key-detail-row">
            <span class="sub2api-key-detail-label">Monthly Limit</span>
            <span class="sub2api-key-detail-value">${props.keyInfo.monthly_limit}</span>
          </div>
        </Show>
      </div>
    </div>
  )
}

// ===== Create Key Dialog =====

function CreateKeyDialog(props: {
  store: ReturnType<typeof createSub2ApiStore>
  onClose: () => void
}) {
  const [name, setName] = createSignal("")
  const [selectedGroup, setSelectedGroup] = createSignal<number | null>(null)
  const [quota, setQuota] = createSignal("")
  const [monthly, setMonthly] = createSignal("")
  const [expires, setExpires] = createSignal("")
  const [loading, setLoading] = createSignal(false)
  const [error, setError] = createSignal("")

  const groups = () => props.store.groups()

  const handleCreate = async (e: Event) => {
    e.preventDefault()
    if (!selectedGroup()) return
    setLoading(true)
    setError("")
    try {
      await props.store.createKey({
        name: name(),
        group_id: selectedGroup()!,
        quota: quota() ? parseFloat(quota()) : undefined,
        monthly_limit: monthly() ? parseFloat(monthly()) : undefined,
        expires_at: expires() || undefined,
      })
      showToast("Key created: " + name())
      props.onClose()
    } catch (err: any) {
      setError(err.message ?? "Failed to create key")
    } finally {
      setLoading(false)
    }
  }

  return (
    <DialogV2 open onOpenChange={(v) => !v && props.onClose()}>
      <div class="sub2api-dialog">
        <h2 class="sub2api-dialog-title">Create API Key</h2>
        <form onSubmit={handleCreate} class="sub2api-dialog-form">
          <div class="sub2api-field">
            <label class="sub2api-field-label">Key Name</label>
            <input class="sub2api-input" value={name()} onInput={(e) => setName(e.currentTarget.value)} placeholder="My Key" required />
          </div>
          <div class="sub2api-field">
            <label class="sub2api-field-label">Group</label>
            <select class="sub2api-input" onChange={(e) => setSelectedGroup(Number(e.currentTarget.value))} required>
              <option value="">Select group...</option>
              <For each={groups()}>{(g) => <option value={g.id}>{g.name}</option>}</For>
            </select>
          </div>
          <div class="sub2api-field-row">
            <div class="sub2api-field">
              <label class="sub2api-field-label">Quota Limit</label>
              <input class="sub2api-input" type="number" value={quota()} onInput={(e) => setQuota(e.currentTarget.value)} placeholder="Optional" />
            </div>
            <div class="sub2api-field">
              <label class="sub2api-field-label">Monthly Limit</label>
              <input class="sub2api-input" type="number" value={monthly()} onInput={(e) => setMonthly(e.currentTarget.value)} placeholder="Optional" />
            </div>
          </div>
          <div class="sub2api-field">
            <label class="sub2api-field-label">Expiry Date</label>
            <input class="sub2api-input" type="date" value={expires()} onInput={(e) => setExpires(e.currentTarget.value)} />
          </div>
          <Show when={error()}>
            <div class="sub2api-error">{error()}</div>
          </Show>
          <div class="sub2api-dialog-actions">
            <button type="button" class="sub2api-btn-secondary" onClick={props.onClose}>Cancel</button>
            <button type="submit" class="sub2api-submit-btn" disabled={loading()}>
              <Show when={!loading()} fallback={<><Spinner /> Creating...</>}>Create Key</Show>
            </button>
          </div>
        </form>
      </div>
    </DialogV2>
  )
}

// ===== Usage Tab =====

function UsageTab(props: { store: ReturnType<typeof createSub2ApiStore> }) {
  const stats = () => props.store.usageStats()
  const records = () => props.store.usageRecords()

  return (
    <div class="sub2api-usage">
      <div class="sub2api-stats-grid">
        <div class="sub2api-stat-card">
          <div class="sub2api-stat-value">${(stats()?.today_cost ?? 0).toFixed(6)}</div>
          <div class="sub2api-stat-label">Today Cost</div>
        </div>
        <div class="sub2api-stat-card">
          <div class="sub2api-stat-value">{(stats()?.today_tokens ?? 0).toLocaleString()}</div>
          <div class="sub2api-stat-label">Today Tokens</div>
        </div>
        <div class="sub2api-stat-card">
          <div class="sub2api-stat-value">${(stats()?.month_cost ?? 0).toFixed(4)}</div>
          <div class="sub2api-stat-label">Month Cost</div>
        </div>
        <div class="sub2api-stat-card">
          <div class="sub2api-stat-value">${(stats()?.total_cost ?? 0).toFixed(4)}</div>
          <div class="sub2api-stat-label">Total Cost</div>
        </div>
      </div>

      <div class="sub2api-section-header">
        <h3 class="sub2api-section-title">Recent Usage</h3>
      </div>

      <Show when={!props.store.usageRecords.loading} fallback={<div class="sub2api-loading"><Spinner /></div>}>
        <Show when={(records()?.length ?? 0) > 0} fallback={
          <div class="sub2api-empty"><p>No usage records yet</p></div>
        }>
          <div class="sub2api-table-container">
            <table class="sub2api-table">
              <thead>
                <tr>
                  <th>Model</th>
                  <th>Key</th>
                  <th>Tokens</th>
                  <th>Cost</th>
                  <th>Time</th>
                </tr>
              </thead>
              <tbody>
                <For each={records()?.slice(0, 20)}>
                  {(r) => (
                    <tr>
                      <td>{r.model}</td>
                      <td class="sub2api-mono">{r.key_name ?? `Key#${r.key_id}`}</td>
                      <td>{r.total_tokens.toLocaleString()}</td>
                      <td>${r.cost.toFixed(6)}</td>
                      <td class="sub2api-muted">{r.created_at}</td>
                    </tr>
                  )}
                </For>
              </tbody>
            </table>
          </div>
        </Show>
      </Show>
    </div>
  )
}

// ===== Wallet Tab =====

function WalletTab(props: { store: ReturnType<typeof createSub2ApiStore> }) {
  const wallet = () => props.store.wallet()
  const txs = () => props.store.transactions()

  return (
    <div class="sub2api-wallet">
      <div class="sub2api-wallet-card">
        <div class="sub2api-wallet-balance">
          <div class="sub2api-wallet-amount">${(wallet()?.balance ?? 0).toFixed(6)}</div>
          <div class="sub2api-wallet-amount-label">Available Balance</div>
        </div>
        <div class="sub2api-wallet-stats">
          <div class="sub2api-wallet-stat">
            <div class="sub2api-wallet-stat-value">${(wallet()?.total_recharged ?? 0).toFixed(2)}</div>
            <div class="sub2api-wallet-stat-label">Total Recharged</div>
          </div>
          <div class="sub2api-wallet-stat">
            <div class="sub2api-wallet-stat-value">${(wallet()?.total_consumed ?? 0).toFixed(2)}</div>
            <div class="sub2api-wallet-stat-label">Total Consumed</div>
          </div>
          <div class="sub2api-wallet-stat">
            <div class="sub2api-wallet-stat-value">${(wallet()?.frozen_balance ?? 0).toFixed(4)}</div>
            <div class="sub2api-wallet-stat-label">Frozen</div>
          </div>
        </div>
        <div class="sub2api-wallet-action">
          <a href="https://llmapi.opkg.cn" target="_blank" class="sub2api-submit-btn">
            <Icon name="external-link" />
            Recharge on Website
          </a>
        </div>
      </div>

      <div class="sub2api-section-header">
        <h3 class="sub2api-section-title">Transaction History</h3>
      </div>

      <Show when={!props.store.transactions.loading} fallback={<div class="sub2api-loading"><Spinner /></div>}>
        <Show when={(txs()?.length ?? 0) > 0} fallback={
          <div class="sub2api-empty"><p>No transactions yet</p></div>
        }>
          <div class="sub2api-table-container">
            <table class="sub2api-table">
              <thead>
                <tr>
                  <th>Type</th>
                  <th>Amount</th>
                  <th>Balance</th>
                  <th>Description</th>
                  <th>Time</th>
                </tr>
              </thead>
              <tbody>
                <For each={txs()}>
                  {(tx) => (
                    <tr>
                      <td>
                        <BadgeV2 variant={tx.type === "recharge" ? "success" : tx.type === "refund" ? "info" : "default"}>
                          {tx.type}
                        </BadgeV2>
                      </td>
                      <td class={tx.type === "recharge" ? "sub2api-positive" : "sub2api-negative"}>
                        {tx.type === "recharge" ? "+" : "-"}${tx.amount.toFixed(2)}
                      </td>
                      <td>${tx.balance_after.toFixed(2)}</td>
                      <td>{tx.description}</td>
                      <td class="sub2api-muted">{tx.created_at}</td>
                    </tr>
                  )}
                </For>
              </tbody>
            </table>
          </div>
        </Show>
      </Show>
    </div>
  )
}

// ===== Settings Tab =====

function SettingsTab(props: { store: ReturnType<typeof createSub2ApiStore> }) {
  return (
    <div class="sub2api-settings-tab">
      <div class="sub2api-section">
        <h3 class="sub2api-section-title">API Configuration</h3>
        <div class="sub2api-field">
          <label class="sub2api-field-label">API Endpoint URL</label>
          <div class="sub2api-api-url-input">
            <input
              type="text"
              class="sub2api-input"
              value={props.store.apiUrl()}
              onInput={(e) => props.store.setApiUrl(e.currentTarget.value)}
              placeholder="https://llmapi.opkg.cn"
            />
            <button class="sub2api-icon-btn" onClick={() => props.store.setApiUrl("https://llmapi.opkg.cn")}>
              <Icon name="undo" />
            </button>
          </div>
          <p class="sub2api-field-help">Default: https://llmapi.opkg.cn</p>
        </div>
      </div>

      <div class="sub2api-section">
        <h3 class="sub2api-section-title">Account</h3>
        <div class="sub2api-field">
          <button class="sub2api-btn-danger" onClick={() => props.store.logout()}>
            <Icon name="log-out" />
            Logout from Sub2API
          </button>
        </div>
      </div>

      <div class="sub2api-section">
        <h3 class="sub2api-section-title">Links</h3>
        <div class="sub2api-links">
          <a href="https://llmapi.opkg.cn" target="_blank" class="sub2api-link">
            <Icon name="external-link" />
            Official Website
          </a>
          <a href="https://llmapi.opkg.cn/dashboard" target="_blank" class="sub2api-link">
            <Icon name="dashboard" />
            Dashboard
          </a>
        </div>
      </div>
    </div>
  )
}

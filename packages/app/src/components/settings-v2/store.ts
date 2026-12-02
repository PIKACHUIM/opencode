import { createSignal, createResource, createMemo } from "solid-js"
import type { Platform } from "@/context/platform"
import type { ApiKeyInfo, GroupInfo, UsageStats, WalletInfo, TransactionRecord, UsageRecord, CreateKeyRequest } from "./types"

const STORAGE_KEY = "sub2api.config"

interface Sub2ApiConfig {
  api_url: string
  access_token: string | null
  refresh_token: string | null
  token_expires_at: number | null
  selected_key_id: number | null
  selected_key_name: string | null
  selected_key_value: string | null
}

export function createSub2ApiStore(platform: Platform, onKeyChange?: (key: ApiKeyInfo | null, apiUrl: string) => void) {
  const storage = platform.storage?.()

  const [config, setConfig] = createSignal<Sub2ApiConfig>({
    api_url: "https://llmapi.opkg.cn",
    access_token: null,
    refresh_token: null,
    token_expires_at: null,
    selected_key_id: null,
    selected_key_name: null,
    selected_key_value: null,
  })

  // Load config from storage
  if (storage) {
    storage.getItem(STORAGE_KEY).then((raw) => {
      if (raw) {
        try {
          const parsed = JSON.parse(raw)
          setConfig(parsed)
        } catch {}
      }
    })
  }

  const persist = (next: Sub2ApiConfig) => {
    setConfig(next)
    storage?.setItem(STORAGE_KEY, JSON.stringify(next))
  }

  const apiUrl = createMemo(() => config().api_url)
  const isLoggedIn = createMemo(() => !!config().access_token)
  const activeKeyId = createMemo(() => config().selected_key_id)
  const activeKeyValue = createMemo(() => config().selected_key_value)

  function setApiUrl(url: string) {
    persist({ ...config(), api_url: url })
  }

  function authHeaders(): Record<string, string> {
    const h: Record<string, string> = { "Content-Type": "application/json" }
    if (config().access_token) h["Authorization"] = `Bearer ${config().access_token}`
    return h
  }

  async function apiRequest<T>(path: string, options: { method?: string; body?: unknown; noAuth?: boolean } = {}): Promise<T> {
    const url = `${config().api_url}/api/v1${path}`
    const res = await fetch(url, {
      method: options.method ?? "GET",
      headers: options.noAuth ? { "Content-Type": "application/json" } : authHeaders(),
      body: options.body ? JSON.stringify(options.body) : undefined,
    })
    if (!res.ok) {
      const err = await res.json().catch(() => ({ message: res.statusText }))
      throw new Error(err.message ?? `HTTP ${res.status}`)
    }
    const json = await res.json()
    if (json.code !== 0) throw new Error(json.message ?? "API error")
    return json.data as T
  }

  // ===== Auth =====

  async function login(email: string, password: string) {
    const data = await apiRequest<any>("/auth/login", {
      method: "POST",
      body: { email, password },
      noAuth: true,
    })
    if (data.requires_2fa) throw new Error("2FA is required. Please use the website to login.")
    persist({
      ...config(),
      access_token: data.access_token,
      refresh_token: data.refresh_token,
      token_expires_at: Date.now() + data.expires_in * 1000,
    })
    await refreshUserData()
  }

  async function register(email: string, password: string) {
    const data = await apiRequest<any>("/auth/register", {
      method: "POST",
      body: { email, password },
      noAuth: true,
    })
    persist({
      ...config(),
      access_token: data.access_token,
      refresh_token: data.refresh_token,
      token_expires_at: Date.now() + data.expires_in * 1000,
    })
    await refreshUserData()
  }

  async function logout() {
    try {
      await apiRequest("/auth/logout", {
        method: "POST",
        body: { refresh_token: config().refresh_token },
      })
    } catch {}
    persist({
      api_url: config().api_url,
      access_token: null,
      refresh_token: null,
      token_expires_at: null,
      selected_key_id: null,
      selected_key_name: null,
      selected_key_value: null,
    })
  }

  // ===== Data =====

  const [user, setUser] = createSignal<any>(null)
  const [wallet, setWallet] = createSignal<WalletInfo | null>(null)
  const [usageStats, setUsageStats] = createSignal<UsageStats | null>(null)
  const [groups, setGroups] = createSignal<GroupInfo[]>([])
  const [keys, setKeys] = createSignal<ApiKeyInfo[]>([])
  const [keysLoading, setKeysLoading] = createSignal(false)
  const [usageRecords, setUsageRecords] = createSignal<UsageRecord[]>([])
  const [usageRecordsLoading, setUsageRecordsLoading] = createSignal(false)
  const [transactions, setTransactions] = createSignal<TransactionRecord[]>([])
  const [transactionsLoading, setTransactionsLoading] = createSignal(false)

  const activeKey = createMemo(() => keys().find((k) => k.id === config().selected_key_id))

  async function refreshUserData() {
    try {
      const [userData, walletData, statsData, groupsData] = await Promise.all([
        apiRequest<any>("/auth/me"),
        apiRequest<WalletInfo>("/wallet").catch(() => null),
        apiRequest<UsageStats>("/usage/stats").catch(() => null),
        apiRequest<GroupInfo[]>("/groups").catch(() => []),
      ])
      setUser(userData)
      setWallet(walletData)
      setUsageStats(statsData)
      setGroups(groupsData)
    } catch {}
  }

  async function refresh() {
    await Promise.all([refreshUserData(), refreshKeys(), refreshUsageRecords(), refreshTransactions()])
  }

  async function refreshKeys() {
    setKeysLoading(true)
    try {
      const data = await apiRequest<{ items: ApiKeyInfo[] }>("/keys?page_size=50")
      setKeys(data.items)
    } catch {} finally {
      setKeysLoading(false)
    }
  }

  async function refreshUsageRecords() {
    setUsageRecordsLoading(true)
    try {
      const qs = config().selected_key_id ? `?key_id=${config().selected_key_id}&page_size=20` : "?page_size=20"
      const data = await apiRequest<{ items: UsageRecord[] }>(`/usage/records${qs}`)
      setUsageRecords(data.items)
    } catch {} finally {
      setUsageRecordsLoading(false)
    }
  }

  async function refreshTransactions() {
    setTransactionsLoading(true)
    try {
      const data = await apiRequest<{ items: TransactionRecord[] }>("/wallet/transactions?page_size=20")
      setTransactions(data.items)
    } catch {} finally {
      setTransactionsLoading(false)
    }
  }

  async function selectKey(key: ApiKeyInfo) {
    persist({
      ...config(),
      selected_key_id: key.id,
      selected_key_name: key.name,
      selected_key_value: key.key,
    })
    onKeyChange?.(key, config().api_url)
  }

  async function createKey(req: CreateKeyRequest) {
    await apiRequest<ApiKeyInfo>("/keys", { method: "POST", body: req })
    await refreshKeys()
  }

  async function deleteKey(id: number) {
    await apiRequest(`/keys/${id}`, { method: "DELETE" })
    if (config().selected_key_id === id) {
      persist({
        ...config(),
        selected_key_id: null,
        selected_key_name: null,
        selected_key_value: null,
      })
      onKeyChange?.(null, config().api_url)
    }
    await refreshKeys()
  }

  return {
    apiUrl,
    isLoggedIn,
    activeKeyId,
    activeKeyValue,
    setApiUrl,
    login,
    register,
    logout,
    refresh,
    user,
    wallet,
    usageStats,
    groups,
    keys: Object.assign(keys, { loading: keysLoading }),
    activeKey,
    usageRecords: Object.assign(usageRecords, { loading: usageRecordsLoading }),
    transactions: Object.assign(transactions, { loading: transactionsLoading }),
    selectKey,
    createKey,
    deleteKey,
  }
}

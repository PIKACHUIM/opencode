import type { ApiResponse, Sub2ApiConfig } from "./types"

const DEFAULT_API_URL = "https://llmapi.opkg.cn"

export class Sub2ApiClient {
  private config: Sub2ApiConfig

  constructor(config?: Partial<Sub2ApiConfig>) {
    this.config = {
      api_url: config?.api_url ?? DEFAULT_API_URL,
      access_token: config?.access_token ?? null,
      refresh_token: config?.refresh_token ?? null,
      token_expires_at: config?.token_expires_at ?? null,
      selected_key_id: config?.selected_key_id ?? null,
      selected_key_name: config?.selected_key_name ?? null,
      selected_key_value: config?.selected_key_value ?? null,
      user: config?.user ?? null,
    }
  }

  get apiUrl() {
    return this.config.api_url
  }

  get token() {
    return this.config.access_token
  }

  get isLoggedIn() {
    return !!this.config.access_token
  }

  get currentConfig(): Sub2ApiConfig {
    return { ...this.config }
  }

  setApiUrl(url: string) {
    this.config.api_url = url
  }

  setTokens(access: string, refresh: string, expiresIn: number) {
    this.config.access_token = access
    this.config.refresh_token = refresh
    this.config.token_expires_at = Date.now() + expiresIn * 1000
  }

  clearAuth() {
    this.config.access_token = null
    this.config.refresh_token = null
    this.config.token_expires_at = null
    this.config.user = null
  }

  setSelectedKey(id: number, name: string, value: string) {
    this.config.selected_key_id = id
    this.config.selected_key_name = name
    this.config.selected_key_value = value
  }

  private get headers(): Record<string, string> {
    const h: Record<string, string> = { "Content-Type": "application/json" }
    if (this.config.access_token) {
      h["Authorization"] = `Bearer ${this.config.access_token}`
    }
    return h
  }

  private async request<T>(
    path: string,
    options: { method?: string; body?: unknown; noAuth?: boolean } = {},
  ): Promise<T> {
    const url = `${this.config.api_url}/api/v1${path}`
    const response = await fetch(url, {
      method: options.method ?? "GET",
      headers: options.noAuth
        ? { "Content-Type": "application/json" }
        : this.headers,
      body: options.body ? JSON.stringify(options.body) : undefined,
    })

    if (!response.ok) {
      const err = await response.json().catch(() => ({ message: response.statusText }))
      throw new Error(err.message ?? `HTTP ${response.status}`)
    }

    const result = (await response.json()) as ApiResponse<T>
    if (result.code !== 0) {
      throw new Error(result.message ?? "Unknown API error")
    }

    return result.data as T
  }

  // ===== Auth =====

  async login(email: string, password: string) {
    return this.request<import("./types").LoginResponse>("/auth/login", {
      method: "POST",
      body: { email, password },
      noAuth: true,
    })
  }

  async login2FA(tempToken: string, totpCode: string) {
    return this.request<import("./types").LoginResponse>("/auth/login/2fa", {
      method: "POST",
      body: { temp_token: tempToken, totp_code: totpCode },
      noAuth: true,
    })
  }

  async register(email: string, password: string, verifyCode?: string) {
    return this.request<import("./types").LoginResponse>("/auth/register", {
      method: "POST",
      body: { email, password, verify_code: verifyCode },
      noAuth: true,
    })
  }

  async sendVerifyCode(email: string) {
    return this.request<{ message: string; countdown: number }>("/auth/send-verify-code", {
      method: "POST",
      body: { email },
      noAuth: true,
    })
  }

  async refreshToken(refreshToken: string) {
    return this.request<import("./types").AuthTokens>("/auth/refresh", {
      method: "POST",
      body: { refresh_token: refreshToken },
      noAuth: true,
    })
  }

  async logout(refreshToken?: string) {
    return this.request<{ message: string }>("/auth/logout", {
      method: "POST",
      body: { refresh_token: refreshToken },
    })
  }

  async getMe() {
    return this.request<import("./types").UserInfo>("/auth/me")
  }

  // ===== API Keys =====

  async listKeys(params?: { group_id?: number; page?: number; page_size?: number }) {
    const query = new URLSearchParams()
    if (params?.group_id) query.set("group_id", String(params.group_id))
    if (params?.page) query.set("page", String(params.page))
    if (params?.page_size) query.set("page_size", String(params.page_size))
    const qs = query.toString()
    return this.request<import("./types").PaginatedData<import("./types").ApiKeyInfo>>(
      `/keys${qs ? `?${qs}` : ""}`,
    )
  }

  async createKey(req: import("./types").CreateKeyRequest) {
    return this.request<import("./types").ApiKeyInfo>("/keys", {
      method: "POST",
      body: req,
    })
  }

  async updateKey(
    id: number,
    req: Partial<import("./types").CreateKeyRequest & { status: string }>,
  ) {
    return this.request<import("./types").ApiKeyInfo>(`/keys/${id}`, {
      method: "PUT",
      body: req,
    })
  }

  async deleteKey(id: number) {
    return this.request<{ message: string }>(`/keys/${id}`, {
      method: "DELETE",
    })
  }

  // ===== Groups =====

  async listGroups() {
    return this.request<import("./types").GroupInfo[]>("/groups")
  }

  // ===== Usage =====

  async getUsageStats(keyId?: number) {
    const query = keyId ? `?key_id=${keyId}` : ""
    return this.request<import("./types").UsageStats>(`/usage/stats${query}`)
  }

  async getUsageRecords(params?: { key_id?: number; page?: number; page_size?: number }) {
    const query = new URLSearchParams()
    if (params?.key_id) query.set("key_id", String(params.key_id))
    if (params?.page) query.set("page", String(params.page))
    if (params?.page_size) query.set("page_size", String(params.page_size))
    const qs = query.toString()
    return this.request<import("./types").PaginatedData<import("./types").UsageRecord>>(
      `/usage/records${qs ? `?${qs}` : ""}`,
    )
  }

  // ===== Wallet =====

  async getWallet() {
    return this.request<import("./types").WalletInfo>("/wallet")
  }

  async getTransactions(params?: { page?: number; page_size?: number }) {
    const query = new URLSearchParams()
    if (params?.page) query.set("page", String(params.page))
    if (params?.page_size) query.set("page_size", String(params.page_size))
    const qs = query.toString()
    return this.request<import("./types").PaginatedData<import("./types").TransactionRecord>>(
      `/wallet/transactions${qs ? `?${qs}` : ""}`,
    )
  }

  // ===== Billing / Recharge =====

  async getRechargePlans() {
    return this.request<Array<{ id: number; amount: number; name: string; price: number }>>(
      "/billing/plans",
    )
  }

  async createRechargeOrder(planId: number, paymentMethod: string) {
    return this.request<{ order_id: string; payment_url: string; amount: number }>(
      "/billing/orders",
      {
        method: "POST",
        body: { plan_id: planId, payment_method: paymentMethod },
      },
    )
  }
}

// Sub2API API response types
// Based on the Sub2API backend API contract

export interface ApiResponse<T = unknown> {
  code: number
  data?: T
  message?: string
}

export interface PaginatedData<T> {
  items: T[]
  total: number
  page: number
  page_size: number
}

export interface UserInfo {
  id: number
  email: string
  username: string
  role: string
  balance: number
  frozen_balance: number
  concurrency: number
  status: string
  allowed_groups: GroupInfo[]
  created_at: string
  updated_at: string
  balance_notify_enabled: boolean
  balance_notify_threshold_type: string
  balance_notify_threshold: number | null
  balance_notify_extra_emails: string[]
  total_recharged: number
  rpm_limit: number
  run_mode?: string
}

export interface GroupInfo {
  id: number
  name: string
  description?: string
  platforms?: string[]
  status?: string
}

export interface AuthTokens {
  access_token: string
  refresh_token: string
  expires_in: number
  token_type: string
}

export interface LoginResponse extends AuthTokens {
  user: UserInfo
}

export interface Login2FAResponse {
  requires_2fa: true
  temp_token: string
  user_email_masked: string
}

export interface ApiKeyInfo {
  id: number
  name: string
  key: string
  group_id: number
  group_name?: string
  quota: number
  used_quota?: number
  status: "active" | "disabled"
  expires_at: string | null
  created_at: string
  updated_at: string
  last_used_at?: string
  monthly_limit?: number
  rpm_limit?: number
  rpd_limit?: number
}

export interface CreateKeyRequest {
  name: string
  group_id: number
  quota?: number
  monthly_limit?: number
  expires_at?: string
  rpm_limit?: number
  rpd_limit?: number
}

export interface UsageRecord {
  id: number
  key_id: number
  key_name?: string
  model: string
  prompt_tokens: number
  completion_tokens: number
  total_tokens: number
  cost: number
  created_at: string
}

export interface TransactionRecord {
  id: number
  amount: number
  type: string // "recharge" | "consume" | "refund"
  balance_before: number
  balance_after: number
  description: string
  created_at: string
}

export interface WalletInfo {
  balance: number
  frozen_balance: number
  total_recharged: number
  total_consumed: number
}

export interface UsageStats {
  today_cost: number
  today_tokens: number
  month_cost: number
  month_tokens: number
  total_cost: number
  total_tokens: number
}

export interface Sub2ApiConfig {
  api_url: string
  access_token: string | null
  refresh_token: string | null
  token_expires_at: number | null
  selected_key_id: number | null
  selected_key_name: string | null
  selected_key_value: string | null
  user: UserInfo | null
}

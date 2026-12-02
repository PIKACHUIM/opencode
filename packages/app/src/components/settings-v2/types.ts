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

export interface GroupInfo {
  id: number
  name: string
  description?: string
  platforms?: string[]
  status?: string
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

export interface UsageStats {
  today_cost: number
  today_tokens: number
  month_cost: number
  month_tokens: number
  total_cost: number
  total_tokens: number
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

export interface WalletInfo {
  balance: number
  frozen_balance: number
  total_recharged: number
  total_consumed: number
}

export interface TransactionRecord {
  id: number
  amount: number
  type: string
  balance_before: number
  balance_after: number
  description: string
  created_at: string
}

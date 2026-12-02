import { cmd } from "./cmd"
import { Effect, Option } from "effect"
import { UI } from "../ui"
import { effectCmd } from "../effect-cmd"
import * as Prompt from "../effect/prompt"
import { Sub2ApiClient, loadConfig, saveConfig, clearConfig } from "@/sub2api"
import type { Sub2ApiConfig, ApiKeyInfo, GroupInfo, LoginResponse } from "@/sub2api/types"

const println = (msg: string) => Effect.sync(() => UI.println(msg))
const dim = (value: string) => UI.Style.TEXT_DIM + value + UI.Style.TEXT_NORMAL
const highlight = (value: string) => UI.Style.TEXT_HIGHLIGHT_BOLD + value + UI.Style.TEXT_NORMAL

function loadOrCreateClient(): Effect.Effect<{ client: Sub2ApiClient; config: Sub2ApiConfig | null }, never> {
  return Effect.sync(() => {
    const config = loadConfig()
    const client = new Sub2ApiClient(config ?? undefined)
    return { client, config }
  })
}

// ===== Login =====

const loginEffect = Effect.fn("sub2api.login")(function* () {
  const { client } = yield* loadOrCreateClient()

  yield* Prompt.intro("Sub2API Login")

  const email = yield* Prompt.text({ message: "Email" })
  if (Option.isNone(email)) return
  const password = yield* Prompt.password({ message: "Password" })
  if (Option.isNone(password)) return

  const s = Prompt.spinner()
  yield* s.start("Logging in...")

  const result: LoginResponse = yield* Effect.tryPromise(() =>
    client.login(email.value as string, password.value as string),
  )

  // Check for 2FA
  if ((result as any).requires_2fa) {
    const totp = yield* Prompt.text({ message: "Enter 2FA code" })
    if (Option.isNone(totp)) return
    const finalResult = yield* Effect.tryPromise(() =>
      client.login2FA((result as any).temp_token, totp.value as string),
    )
    client.setTokens(finalResult.access_token, finalResult.refresh_token, finalResult.expires_in)
    saveConfig(client.currentConfig)
    yield* s.stop("Logged in as " + finalResult.user.email)
    yield* Prompt.outro("Done")
    return
  }

  client.setTokens(result.access_token, result.refresh_token, result.expires_in)
  saveConfig(client.currentConfig)
  yield* s.stop("Logged in as " + result.user.email)
  yield* Prompt.outro("Done")
})

// ===== Register =====

const registerEffect = Effect.fn("sub2api.register")(function* () {
  const { client } = yield* loadOrCreateClient()

  yield* Prompt.intro("Sub2API Register")

  const email = yield* Prompt.text({ message: "Email" })
  if (Option.isNone(email)) return
  const password = yield* Prompt.password({ message: "Password (min 6 chars)" })
  if (Option.isNone(password)) return

  const verify = yield* Prompt.text({ message: "Verification code (optional, press enter to skip)" })
  const verifyCode = Option.isSome(verify) && verify.value ? (verify.value as string) : undefined

  const s = Prompt.spinner()
  yield* s.start("Registering...")

  const result = yield* Effect.tryPromise(() =>
    client.register(email.value as string, password.value as string, verifyCode),
  )

  client.setTokens(result.access_token, result.refresh_token, result.expires_in)
  saveConfig(client.currentConfig)
  yield* s.stop("Registered as " + result.user.email)
  yield* Prompt.outro("Done")
})

// ===== Logout =====

const logoutEffect = Effect.fn("sub2api.logout")(function* () {
  const config = loadConfig()
  if (!config?.access_token) return yield* println("Not logged in")

  yield* Prompt.intro("Sub2API Logout")

  const client = new Sub2ApiClient(config)
  const s = Prompt.spinner()
  yield* s.start("Logging out...")

  yield* Effect.tryPromise(() => client.logout(config.refresh_token ?? undefined)).pipe(
    Effect.catchAll(() => Effect.void),
  )

  clearConfig()
  yield* s.stop("Logged out")
  yield* Prompt.outro("Done")
})

// ===== Status =====

const statusEffect = Effect.fn("sub2api.status")(function* () {
  const config = loadConfig()
  if (!config?.access_token) return yield* println("Not logged in")

  const client = new Sub2ApiClient(config)
  const s = Prompt.spinner()
  yield* s.start("Fetching account info...")

  const user = yield* Effect.tryPromise(() => client.getMe())

  yield* s.stop("")

  yield* println("")
  yield* println(highlight("Sub2API Account Status"))
  yield* println("  API URL:      " + dim(config.api_url))
  yield* println("  Email:        " + user.email)
  yield* println("  Username:     " + user.username)
  yield* println("  Role:         " + user.role)
  yield* println("  Balance:      $" + user.balance.toFixed(4))
  yield* println("  Total Recharged: $" + user.total_recharged.toFixed(2))

  if (config.selected_key_name) {
    yield* println("  Active Key:   " + highlight(config.selected_key_name))
  }
  yield* println("")
})

// ===== Keys =====

const listKeysEffect = Effect.fn("sub2api.keys.list")(function* () {
  const config = loadConfig()
  if (!config?.access_token) return yield* println("Not logged in. Run: opencode sub2api login")

  const client = new Sub2ApiClient(config)
  const s = Prompt.spinner()
  yield* s.start("Fetching keys...")

  const result = yield* Effect.tryPromise(() => client.listKeys({ page_size: 50 }))

  yield* s.stop("")

  if (result.items.length === 0) {
    yield* println("No API keys found. Create one with: opencode sub2api keys create")
    return
  }

  yield* println("")
  yield* println(highlight("API Keys"))
  yield* println("─".repeat(70))

  for (const key of result.items) {
    const isActive = config.selected_key_id === key.id
    const activeMark = isActive ? UI.Style.TEXT_SUCCESS + " ●" + UI.Style.TEXT_NORMAL : "  "
    const statusColor = key.status === "active" ? UI.Style.TEXT_SUCCESS : UI.Style.TEXT_WARN
    yield* println(
      `${activeMark} ${highlight(key.name)}  ${dim("ID:" + key.id)}  ${statusColor}${key.status}${UI.Style.TEXT_NORMAL}`,
    )
    yield* println(`     Key: ${dim(key.key.substring(0, 12))}...  Group: ${key.group_name ?? key.group_id}`)
    if (key.expires_at) yield* println(`     Expires: ${key.expires_at}`)
    yield* println("")
  }
})

const createKeyEffect = Effect.fn("sub2api.keys.create")(function* () {
  const config = loadConfig()
  if (!config?.access_token) return yield* println("Not logged in. Run: opencode sub2api login")

  const client = new Sub2ApiClient(config)

  yield* Prompt.intro("Create API Key")

  // Fetch groups
  const s = Prompt.spinner()
  yield* s.start("Fetching groups...")
  const groups = yield* Effect.tryPromise(() => client.listGroups())
  yield* s.stop("")

  if (groups.length === 0) return yield* println("No groups available")

  const groupOpts = groups.map((g: GroupInfo) => ({
    value: g,
    label: `${g.name} (ID:${g.id})${g.description ? " - " + g.description : ""}`,
  }))

  const selectedGroup = yield* Prompt.select({ message: "Select group", options: groupOpts })
  if (Option.isNone(selectedGroup)) return

  const name = yield* Prompt.text({ message: "Key name", defaultValue: "opencode-cli" })
  if (Option.isNone(name)) return

  const quota = yield* Prompt.text({ message: "Quota limit (optional, press enter to skip)" })
  const monthly = yield* Prompt.text({ message: "Monthly limit (optional, press enter to skip)" })
  const expires = yield* Prompt.text({
    message: "Expiry date (optional, YYYY-MM-DD, press enter for no expiry)",
  })

  const body: import("@/sub2api/types").CreateKeyRequest = {
    name: name.value as string,
    group_id: selectedGroup.value.id,
  }
  const quotaVal = Option.isSome(quota) && quota.value ? parseFloat(quota.value as string) : undefined
  if (quotaVal && !isNaN(quotaVal)) body.quota = quotaVal
  const monthlyVal = Option.isSome(monthly) && monthly.value ? parseFloat(monthly.value as string) : undefined
  if (monthlyVal && !isNaN(monthlyVal)) body.monthly_limit = monthlyVal
  if (Option.isSome(expires) && expires.value) body.expires_at = expires.value as string

  const s2 = Prompt.spinner()
  yield* s2.start("Creating key...")

  const key = yield* Effect.tryPromise(() => client.createKey(body))

  yield* s2.stop("Key created!")
  yield* println("")
  yield* println(highlight("Key Details"))
  yield* println("  Name:    " + key.name)
  yield* println("  Key:     " + key.key)
  yield* println("  Group:   " + (key.group_name ?? String(key.group_id)))
  yield* println("  Status:  " + key.status)
  if (key.expires_at) yield* println("  Expires: " + key.expires_at)
  yield* println("")

  // Ask to use this key
  const useKey = yield* Prompt.select({
    message: "Set this as active key?",
    options: [
      { value: true, label: "Yes, use this key" },
      { value: false, label: "No, just create" },
    ],
  })
  if (Option.isSome(useKey) && useKey.value) {
    client.setSelectedKey(key.id, key.name, key.key)
    saveConfig(client.currentConfig)
    yield* Prompt.outro("Key created and set as active")
  } else {
    yield* Prompt.outro("Key created")
  }
})

const useKeyEffect = Effect.fn("sub2api.keys.use")(function* () {
  const config = loadConfig()
  if (!config?.access_token) return yield* println("Not logged in. Run: opencode sub2api login")

  const client = new Sub2ApiClient(config)

  const s = Prompt.spinner()
  yield* s.start("Fetching keys...")
  const result = yield* Effect.tryPromise(() => client.listKeys({ page_size: 50 }))
  yield* s.stop("")

  const activeKeys = result.items.filter((k: ApiKeyInfo) => k.status === "active")
  if (activeKeys.length === 0) return yield* println("No active keys available")

  yield* Prompt.intro("Select API Key")

  const opts = activeKeys.map((k: ApiKeyInfo) => {
    const isActive = config.selected_key_id === k.id
    return {
      value: k,
      label: `${isActive ? UI.Style.TEXT_SUCCESS + "●" + UI.Style.TEXT_NORMAL + " " : "  "}${k.name} (${k.group_name ?? "Group " + k.group_id}) ${dim(k.key.substring(0, 8) + "...")}`,
    }
  })

  const selected = yield* Prompt.select({ message: "Choose key to use", options: opts })
  if (Option.isNone(selected)) return

  client.setSelectedKey(selected.value.id, selected.value.name, selected.value.key)
  saveConfig(client.currentConfig)
  yield* Prompt.outro("Now using: " + selected.value.name)
})

const deleteKeyEffect = Effect.fn("sub2api.keys.delete")(function* () {
  const config = loadConfig()
  if (!config?.access_token) return yield* println("Not logged in. Run: opencode sub2api login")

  const client = new Sub2ApiClient(config)

  const s = Prompt.spinner()
  yield* s.start("Fetching keys...")
  const result = yield* Effect.tryPromise(() => client.listKeys({ page_size: 50 }))
  yield* s.stop("")

  if (result.items.length === 0) return yield* println("No keys found")

  yield* Prompt.intro("Delete API Key")

  const opts = result.items.map((k: ApiKeyInfo) => ({
    value: k,
    label: `${k.name} (${k.group_name ?? "Group " + k.group_id})`,
  }))

  const selected = yield* Prompt.select({ message: "Select key to delete", options: opts })
  if (Option.isNone(selected)) return

  yield* Effect.tryPromise(() => client.deleteKey(selected.value.id))

  if (config.selected_key_id === selected.value.id) {
    client.setSelectedKey(0, "", "")
    saveConfig(client.currentConfig)
  }

  yield* Prompt.outro("Key deleted: " + selected.value.name)
})

// ===== Usage =====

const usageEffect = Effect.fn("sub2api.usage")(function* () {
  const config = loadConfig()
  if (!config?.access_token) return yield* println("Not logged in. Run: opencode sub2api login")

  const client = new Sub2ApiClient(config)

  const s = Prompt.spinner()
  yield* s.start("Fetching usage stats...")
  const stats = yield* Effect.tryPromise(() =>
    client.getUsageStats(config.selected_key_id ?? undefined),
  )
  yield* s.stop("")

  yield* println("")
  yield* println(highlight("Usage Statistics"))
  yield* println("─".repeat(40))
  yield* println("  Today Cost:    $" + stats.today_cost.toFixed(6))
  yield* println("  Today Tokens:  " + stats.today_tokens.toLocaleString())
  yield* println("  Month Cost:    $" + stats.month_cost.toFixed(4))
  yield* println("  Month Tokens:  " + stats.month_tokens.toLocaleString())
  yield* println("  Total Cost:    $" + stats.total_cost.toFixed(4))
  yield* println("  Total Tokens:  " + stats.total_tokens.toLocaleString())
  yield* println("")
})

// ===== Wallet =====

const walletEffect = Effect.fn("sub2api.wallet")(function* () {
  const config = loadConfig()
  if (!config?.access_token) return yield* println("Not logged in. Run: opencode sub2api login")

  const client = new Sub2ApiClient(config)

  const s = Prompt.spinner()
  yield* s.start("Fetching wallet info...")
  const wallet = yield* Effect.tryPromise(() => client.getWallet())
  const txResult = yield* Effect.tryPromise(() => client.getTransactions({ page_size: 10 }))
  yield* s.stop("")

  yield* println("")
  yield* println(highlight("Wallet"))
  yield* println("─".repeat(40))
  yield* println("  Balance:         $" + wallet.balance.toFixed(4))
  yield* println("  Frozen:          $" + wallet.frozen_balance.toFixed(4))
  yield* println("  Total Recharged: $" + wallet.total_recharged.toFixed(2))
  yield* println("  Total Consumed:  $" + wallet.total_consumed.toFixed(2))
  yield* println("")

  if (txResult.items.length > 0) {
    yield* println(highlight("Recent Transactions"))
    yield* println("─".repeat(60))
    for (const tx of txResult.items.slice(0, 5)) {
      const sign = tx.type === "recharge" ? "+" : "-"
      const color = tx.type === "recharge" ? UI.Style.TEXT_SUCCESS : UI.Style.TEXT_NORMAL
      yield* println(`  ${color}${sign}$${tx.amount.toFixed(2)}${UI.Style.TEXT_NORMAL}  ${tx.description}  ${dim(tx.created_at)}`)
    }
    yield* println("")
  }
})

// ===== Commands =====

export const LoginCommand = effectCmd({
  command: "login",
  describe: false,
  instance: false,
  handler: Effect.fn("Cli.sub2api.login")(function* () {
    UI.empty()
    yield* Effect.orDie(loginEffect())
  }),
})

export const RegisterCommand = effectCmd({
  command: "register",
  describe: false,
  instance: false,
  handler: Effect.fn("Cli.sub2api.register")(function* () {
    UI.empty()
    yield* Effect.orDie(registerEffect())
  }),
})

export const LogoutCommand = effectCmd({
  command: "logout",
  describe: false,
  instance: false,
  handler: Effect.fn("Cli.sub2api.logout")(function* () {
    UI.empty()
    yield* Effect.orDie(logoutEffect())
  }),
})

export const StatusCommand = effectCmd({
  command: "status",
  describe: false,
  instance: false,
  handler: Effect.fn("Cli.sub2api.status")(function* () {
    UI.empty()
    yield* Effect.orDie(statusEffect())
  }),
})

export const KeysCommand = cmd({
  command: "keys",
  describe: false,
  builder: (yargs) =>
    yargs
      .command({
        ...effectCmd({
          command: "list",
          describe: "list API keys",
          instance: false,
          handler: Effect.fn("Cli.sub2api.keys.list")(function* () {
            UI.empty()
            yield* Effect.orDie(listKeysEffect())
          }),
        }),
        describe: "list API keys",
      })
      .command({
        ...effectCmd({
          command: "create",
          describe: "create a new API key",
          instance: false,
          handler: Effect.fn("Cli.sub2api.keys.create")(function* () {
            UI.empty()
            yield* Effect.orDie(createKeyEffect())
          }),
        }),
        describe: "create a new API key",
      })
      .command({
        ...effectCmd({
          command: "use",
          describe: "select active API key",
          instance: false,
          handler: Effect.fn("Cli.sub2api.keys.use")(function* () {
            UI.empty()
            yield* Effect.orDie(useKeyEffect())
          }),
        }),
        describe: "select active API key",
      })
      .command({
        ...effectCmd({
          command: "delete",
          describe: "delete an API key",
          instance: false,
          handler: Effect.fn("Cli.sub2api.keys.delete")(function* () {
            UI.empty()
            yield* Effect.orDie(deleteKeyEffect())
          }),
        }),
        describe: "delete an API key",
      })
      .demandCommand(),
  async handler() {},
})

export const UsageCommand = effectCmd({
  command: "usage",
  describe: false,
  instance: false,
  handler: Effect.fn("Cli.sub2api.usage")(function* () {
    UI.empty()
    yield* Effect.orDie(usageEffect())
  }),
})

export const WalletCommand = effectCmd({
  command: "wallet",
  describe: false,
  instance: false,
  handler: Effect.fn("Cli.sub2api.wallet")(function* () {
    UI.empty()
    yield* Effect.orDie(walletEffect())
  }),
})

export const Sub2ApiCommand = cmd({
  command: "sub2api",
  describe: "Sub2API gateway management",
  builder: (yargs) =>
    yargs
      .command({ ...LoginCommand, describe: "log in to Sub2API" })
      .command({ ...RegisterCommand, describe: "register a Sub2API account" })
      .command({ ...LogoutCommand, describe: "log out from Sub2API" })
      .command({ ...StatusCommand, describe: "show account status" })
      .command(KeysCommand)
      .command({ ...UsageCommand, describe: "view usage statistics" })
      .command({ ...WalletCommand, describe: "view wallet balance and transactions" })
      .demandCommand(),
  async handler() {},
})

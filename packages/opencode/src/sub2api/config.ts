import * as fs from "node:fs"
import * as path from "node:path"
import type { Sub2ApiConfig } from "./types"

const CONFIG_FILENAME = "sub2api.json"

function configDir(): string {
  const home = process.env.APPDATA ?? process.env.HOME ?? process.env.USERPROFILE ?? "."
  const dir = path.join(home, ".opencode")
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true })
  return dir
}

function configPath(): string {
  return path.join(configDir(), CONFIG_FILENAME)
}

export function loadConfig(): Sub2ApiConfig | null {
  try {
    const raw = fs.readFileSync(configPath(), "utf-8")
    return JSON.parse(raw) as Sub2ApiConfig
  } catch {
    return null
  }
}

export function saveConfig(config: Sub2ApiConfig): void {
  fs.writeFileSync(configPath(), JSON.stringify(config, null, 2), "utf-8")
}

export function clearConfig(): void {
  try {
    fs.unlinkSync(configPath())
  } catch {
    // ignore
  }
}

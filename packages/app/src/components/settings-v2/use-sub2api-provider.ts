import { useServerSync } from "@/context/server-sync"
import type { ApiKeyInfo } from "./types"

/**
 * When a Sub2API key is selected, register it as an OpenAI-compatible custom provider
 * in the OpenCode config, using the Sub2API gateway URL as the base URL.
 */
export function useSub2ApiProviderRegistration() {
  const serverSync = useServerSync()

  async function registerKeyAsProvider(key: ApiKeyInfo, apiUrl: string) {
    const currentConfig = serverSync().data.config ?? {}
    const providers = { ...((currentConfig.provider as Record<string, any>) ?? {}) }

    // Register or update the "sub2api" provider
    providers["sub2api"] = {
      ...(providers["sub2api"] ?? {}),
      name: "Sub2API Gateway",
      api: "openai-compatible",
      env: [],
      options: {
        api_key: key.key,
        base_url: `${apiUrl}/v1`,
      },
      models: providers["sub2api"]?.models ?? {},
    }

    await serverSync().updateConfig({
      ...currentConfig,
      provider: providers,
    } as any)
  }

  async function unregisterProvider() {
    const currentConfig = serverSync().data.config ?? {}
    const providers = { ...((currentConfig.provider as Record<string, any>) ?? {}) }
    delete providers["sub2api"]

    await serverSync().updateConfig({
      ...currentConfig,
      provider: Object.keys(providers).length > 0 ? providers : undefined,
    } as any)
  }

  return { registerKeyAsProvider, unregisterProvider }
}

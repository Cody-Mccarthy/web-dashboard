/**
 * Configuration module that centralizes all environment variable access.
 * This provides a single source of truth for all environment configuration,
 * making it easier to validate, mock in tests, and update in the future.
 */

/**
 * Helper function to read required environment variables with validation.
 * Throws a clear error if the variable is missing.
 * @param key - The environment variable key (e.g., 'VITE_MAPBOX_TOKEN')
 * @returns The environment variable value as a string
 * @throws Error if the environment variable is missing or empty
 */
const REQUIRED_ENV_HINTS: Record<string, string> = {
  VITE_MAPBOX_TOKEN:
    'Set VITE_MAPBOX_TOKEN=pk.<your_token> in .env.local. Visit https://account.mapbox.com to generate a public token.',
  VITE_TILE_URL:
    'Ensure VITE_TILE_URL includes {source_id}, {z}, {x}, and {y} placeholders (e.g. https://tiles.example.com/{source_id}/{z}/{x}/{y}.png).',
  VITE_TRIC_BACKEND_API_URL:
    'Provide the base URL for the TRIC backend (e.g. https://api.example.com).',
  VITE_ENABLE_JOB_API:
    'Set to "true" to enable job API integration. When false, jobs are saved to localStorage only.',
} as const

function getRequiredEnvVar(key: string): string {
  const value = import.meta.env[key]
  
  if (value === undefined || value === null || value === '') {
    const hint = REQUIRED_ENV_HINTS[key]
    throw new Error(
      `Missing required environment variable: ${key}${hint ? `. ${hint}` : ''}`
    )
  }
  
  return value as string
}

/**
 * Helper function to read optional environment variables with default values.
 * @param key - The environment variable key
 * @param defaultValue - The default value if the variable is not set
 * @returns The environment variable value or the default
 */
function getOptionalEnvVar(key: string, defaultValue: string): string {
  const value = import.meta.env[key]
  return value !== undefined && value !== null && value !== '' ? (value as string) : defaultValue
}

type DashboardConfig = {
  mapboxToken: string
  mapStyleUrl: string
  tileUrl: string
  tricBackendApiUrl: string
  testFieldId: string
  enableJobApi: boolean
}

const validateConfig = (configuration: DashboardConfig) => {
  if (!configuration.mapboxToken.startsWith('pk.')) {
    if (import.meta.env.DEV) {
      console.warn(
        '[config] Mapbox token should start with "pk.". Confirm you are using a public access token.'
      )
    }
  }

  const requiredPlaceholders = ['{source_id}', '{z}', '{x}', '{y}'] as const
  const missingPlaceholders = requiredPlaceholders.filter(
    (placeholder) => !configuration.tileUrl.includes(placeholder)
  )

  if (missingPlaceholders.length > 0) {
    throw new Error(
      `[config] VITE_TILE_URL is missing required placeholder(s): ${missingPlaceholders.join(
        ', '
      )}. Example: https://tiles.example.com/{source_id}/{z}/{x}/{y}.png`
    )
  }

  if (configuration.testFieldId) {
    if (import.meta.env.DEV) {
      console.info(
        '[config] VITE_TEST_FIELD_ID enabled. Dashboard will use the hardcoded test field for Step 2 validation.'
      )
    }
  }
}

export const config: DashboardConfig = {
  mapboxToken: getRequiredEnvVar('VITE_MAPBOX_TOKEN'),
  mapStyleUrl: getOptionalEnvVar('VITE_MAPBOX_STYLE_URL', 'mapbox://styles/codymcc/cmhkv0xwt00gu01r6ek76a9z9'),
  tileUrl: getRequiredEnvVar('VITE_TILE_URL'),
  tricBackendApiUrl: getRequiredEnvVar('VITE_TRIC_BACKEND_API_URL'),
  testFieldId: getOptionalEnvVar('VITE_TEST_FIELD_ID', ''),
  enableJobApi: getOptionalEnvVar('VITE_ENABLE_JOB_API', 'false') === 'true',
}

validateConfig(config)


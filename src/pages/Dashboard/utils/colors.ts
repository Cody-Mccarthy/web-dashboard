/**
 * Shared utility for generating consistent block colors across the application.
 * Uses a curated palette with good contrast and accessibility.
 */

const PALETTE = [
  '#3b82f6', // blue
  '#ef4444', // red
  '#10b981', // green
  '#f59e0b', // amber
  '#8b5cf6', // violet
  '#ec4899', // pink
  '#06b6d4', // cyan
  '#f97316', // orange
  '#84cc16', // lime
  '#6366f1', // indigo
  '#14b8a6', // teal
  '#f43f5e', // rose
] as const;

/**
 * Zone colors provide semantic styling for non-block map overlays.
 * Unlike treatment block colors, these values map zone types to fixed,
 * meaningful hues (e.g. hazards are red) and are not rotated through
 * the shared palette.
 */
const ZONE_COLORS: Record<string, string> = {
  parking: '#FDBA74',
  hazard: '#EF4444',
  fuel: '#10B981',
  road: '#6B7280',
  water: '#3B82F6',
  default: '#9CA3AF',
};

/**
 * Generates a distinct color for a block ID using a stable palette.
 * Colors cycle through a curated set for improved contrast and accessibility.
 * 
 * @param blockId - The treatment block ID
 * @returns A hex color string from the palette
 */
export function getBlockColor(blockId: number): string {
  return PALETTE[Math.abs(blockId) % PALETTE.length];
}

function darkenColor(hex: string, percent: number): string {
  if (!hex.startsWith('#')) {
    return hex;
  }

  const normalized = hex.length === 4
    ? `#${hex[1]}${hex[1]}${hex[2]}${hex[2]}${hex[3]}${hex[3]}`
    : hex;

  if (normalized.length !== 7) {
    return hex;
  }

  const factor = Math.max(0, Math.min(1, 1 - percent / 100));
  const r = Math.round(parseInt(normalized.slice(1, 3), 16) * factor);
  const g = Math.round(parseInt(normalized.slice(3, 5), 16) * factor);
  const b = Math.round(parseInt(normalized.slice(5, 7), 16) * factor);

  if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) {
    return hex;
  }

  const toHex = (value: number) => value.toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

/**
 * Returns fill and outline colors for a zone type. Zone keys are matched in a
 * case-insensitive way and fall back to a neutral shade when the key is not
 * recognized.
 *
 * @example
 * getZoneColor('parking'); // { fill: '#FDBA74', outline: '#F59E0B' }
 *
 * @param zoneKey - Raw zone identifier (e.g. "parking", "hazard")
 * @returns Object containing fill and outline colors for the zone
 */
export function getZoneColor(zoneKey: string): { fill: string; outline: string } {
  const normalisedKey = zoneKey.toLowerCase();
  const fill = ZONE_COLORS[normalisedKey] ?? ZONE_COLORS.default;
  const outline = darkenColor(fill, 20);

  return { fill, outline };
}
/**
 * Neutral gray used for unselected grouped row geometries in job creation
 * workflows. Provides subtle visibility without overwhelming the base map.
 */
export const JOB_GROUPED_COLOR = '#6B7280';

/**
 * Accent blue used to highlight the actively selected row groups during
 * job creation. Aligned with the primary interactive accent color.
 */
export const JOB_ACTIVE_SELECTION_COLOR = '#007AFF';

/**
 * Semantic green used for created passes in job creation flows. Represents
 * confirmed or completed actions along the planned path.
 */
export const JOB_PASS_COLOR = '#10B981';

/**
 * Semantic red used for pending connection points in job creation. Indicates
 * unconnected polygon ends requiring manual operator connection.
 */
export const RED_PENDING_COLOR = '#EF4444';


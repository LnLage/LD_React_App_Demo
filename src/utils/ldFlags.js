import { aiDefaults } from './matchData';

// Utility helpers for normalizing LaunchDarkly flag payload formats.
// LD environments and SDK versions may expose the same flag key in dash/camel form
// and with optional quoting for string/JSON values.
function stripWrappingQuotes(value) {
  return value.replace(/^"(.+)"$/, '$1');
}

// Supports both kebab-case and camelCase flag keys coming from LD JSON payloads.
export function normalizeKey(source, candidates) {
  const keys = Object.keys(source || {});
  for (const candidate of candidates) {
    if (Object.prototype.hasOwnProperty.call(source, candidate)) return candidate;
    const camel = candidate.replace(/-([a-z])/g, (_, c) => c.toUpperCase());
    if (Object.prototype.hasOwnProperty.call(source, camel)) return camel;
  }
  return candidates[0];
}

// Resolves the first matching key in either kebab or camel form.
export function getLdFlag(source, candidates) {
  const key = normalizeKey(source, candidates);
  return source ? source[key] : undefined;
}

// Coerces LD boolean-like values to real booleans for reliable UI logic.
export function toBoolean(value) {
  if (typeof value === 'boolean') return value;
  if (typeof value === 'number') return value !== 0;
  if (typeof value === 'string') {
    const normalized = stripWrappingQuotes(value.trim().toLowerCase());
    if (normalized === 'true' || normalized === 'on' || normalized === '1' || normalized === 'yes') return true;
    if (normalized === 'false' || normalized === 'off' || normalized === '0' || normalized === 'no') return false;
  }
  return false;
}

// Coerces LD string variations into accepted layout variants.
export function toStatsLayout(value) {
  if (typeof value === 'string') {
    const v = stripWrappingQuotes(value.trim().toLowerCase());
    if (v === 'cards' || v === 'card') return 'cards';
    if (v === 'table' || v === 'tables') return 'table';
  }
  return 'table';
}

// Coerces LD AI config variations to a typed object; safe fallback to defaults.
export function toAiConfig(value) {
  if (!value) return aiDefaults;
  if (typeof value === 'string') {
    const dequoted = stripWrappingQuotes(value);
    try {
      const parsed = JSON.parse(dequoted);
      if (parsed && typeof parsed === 'object') return parsed;
    } catch {
      return aiDefaults;
    }
  }
  if (typeof value === 'object') return value;
  return aiDefaults;
}

// Normalized local representation used across the app:
// - liveMatchPredictor: release gate
// - statsLayout: experiment variant
// - recapAiConfig: AI behavior config
export const normalizeFlags = (flags = {}) => ({
  liveMatchPredictor: toBoolean(getLdFlag(flags, ['live-match-predictor'])),
  statsLayout: toStatsLayout(getLdFlag(flags, ['stats-layout-variant'])),
  recapAiConfig: toAiConfig(getLdFlag(flags, ['match-recap-ai-config'])),
});

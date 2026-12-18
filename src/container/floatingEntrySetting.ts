// floatingEntrySetting — host > backend `floating_setting` > built-in fallback, as ONE pure
// resolution (rb-rn-live-entry-auto-apply-floating-setting; parity iOS `lbResolveFloatingEntrySetting`
// / Android `lbResolveFloatingEntrySetting`).
//
// `POST /sdk/config` ships the merchant's floating-entry settings under
// `data.extensions.floating_setting` (flat 8 fields). `extensions` is an OPAQUE raw bag
// (`sdk-config` capability — core does not interpret it); the reference-ui CONTAINER reads it
// here so the host no longer has to. Only `enable` / `position` / `timing` / `delay` drive the container;
// `live` / `video` are read ONLY to skip a request the backend would answer with nothing
// (rb-rn-live-entry-show-non-live-video: `enable` closed, or `live` AND `video` both closed — see
// `lbFloatingSettingEntryActive`). They never select WHICH video shows (that is the backend's job);
// `video_source` / `video_id` are not read.
//
// PURE: no react / react-native imports, no clock, no I/O — node-testable.

import {
  LIVE_ENTRY_DEFAULT_DELAY_SECONDS,
  lbLiveEntryInitialAppeared,
  normalizeFloatingPosition,
  normalizeFloatingTiming,
  type LBFloatingEntryPosition,
  type LBFloatingEntryTiming,
} from './liveEntryLogic';

/** An `SDKConfig.extensions` bag, or `null`/`undefined` when the config is not readable yet. */
export type LiveEntryExtensions = Readonly<Record<string, unknown>> | null | undefined;

/** The final, already-resolved floating-entry setting. */
export interface FloatingEntrySetting {
  readonly position: LBFloatingEntryPosition;
  readonly timing: LBFloatingEntryTiming;
  /** Un-collapsed seconds (may be negative / non-finite; `lbLiveEntryAppearDelayMs` collapses them at the schedule point). Fractions kept (iOS parity). */
  readonly delaySeconds: number;
  readonly enabled: boolean;
}

/** `extensions.floating_setting` as a plain object; anything else (missing / null / string / array) → `null`. */
export function lbFloatingSettingMap(
  extensions: LiveEntryExtensions,
): Readonly<Record<string, unknown>> | null {
  const raw = extensions?.floating_setting;
  if (raw == null || typeof raw !== 'object' || Array.isArray(raw)) return null;
  return raw as Readonly<Record<string, unknown>>;
}

/** `enable`: ONLY an explicit `0` / `'0'` / `false` closes it; everything else (missing, null, `1`, `true`, `2`, `'abc'`…) is open. */
export function lbFloatingSettingEnabled(raw: unknown): boolean {
  return !(raw === 0 || raw === '0' || raw === false);
}

/**
 * Should the entry run at all (fetch + render)? `false` when `enable` is explicitly closed, OR `live` AND
 * `video` are BOTH explicitly closed (the backend answers `video: null` for both cases, so asking is a
 * wasted request). Only ONE of `live` / `video` closed is NOT enough: `live=0,video=1` still returns the
 * latest / specific video, `live=1,video=0` still returns a running live — the backend decides, the SDK
 * just doesn't ask when the answer is certainly empty. Each field uses the `enable` normalisation (only an
 * explicit `0` / `'0'` / `false` closes; missing / null / other types = open). `wire == null` → open.
 */
export function lbFloatingSettingEntryActive(
  wire: Readonly<Record<string, unknown>> | null | undefined,
): boolean {
  if (!lbFloatingSettingEnabled(wire?.enable)) return false;
  return lbFloatingSettingEnabled(wire?.live) || lbFloatingSettingEnabled(wire?.video);
}

/** Is the entry active per the backend? Unreadable config / no `floating_setting` → open. */
export function lbFloatingEntryEnabled(extensions: LiveEntryExtensions): boolean {
  return lbFloatingSettingEntryActive(lbFloatingSettingMap(extensions));
}

/**
 * Backend `delay` (Int on the wire; number / numeric string tolerated; fractions KEPT — iOS parity,
 * Android truncates because of its public `Long` signature) → seconds, or `undefined` when it cannot
 * be read (booleans, `null`, `''`, `' 3'`, `'abc'`, objects).
 */
export function lbFloatingSettingDelay(raw: unknown): number | undefined {
  if (typeof raw === 'number') return raw;
  if (typeof raw !== 'string' || raw === '' || raw.trim() !== raw) return undefined;
  const parsed = Number(raw);
  return Number.isNaN(parsed) ? undefined : parsed;
}

function wireString(map: Readonly<Record<string, unknown>> | null, key: string): string | undefined {
  const value = map?.[key];
  return typeof value === 'string' ? value : undefined;
}

/**
 * THE ONLY place the three sources are merged. Per field: a host value that is not `null` /
 * `undefined` wins (even a white-list-external string → normalised to the fallback, it does NOT fall
 * back to the backend; even `delaySeconds: 3`, the old default), else the backend value of the right
 * type, else the built-in fallback (`right_bottom` / `immediate` / 3 s — NOT the backend's own
 * `left_bottom` fill-in). position / timing white-lists stay strict equality (no trim, no case fold).
 */
export function resolveFloatingEntrySetting(
  hostPosition: string | null | undefined,
  hostTiming: string | null | undefined,
  hostDelaySeconds: number | null | undefined,
  extensions: LiveEntryExtensions,
): FloatingEntrySetting {
  const wire = lbFloatingSettingMap(extensions);
  return {
    position: normalizeFloatingPosition(hostPosition ?? wireString(wire, 'position')),
    timing: normalizeFloatingTiming(hostTiming ?? wireString(wire, 'timing')),
    delaySeconds:
      hostDelaySeconds ?? lbFloatingSettingDelay(wire?.delay) ?? LIVE_ENTRY_DEFAULT_DELAY_SECONDS,
    enabled: lbFloatingSettingEntryActive(wire),
  };
}

/**
 * Initial value of the appearance gate, from the extensions readable AT CONSTRUCTION. Unreadable
 * (`null` / `undefined`) or backend `immediate` → `true` (the default `immediate` host's entry must be
 * "already appeared" the moment it is built); readable + resolved `delay` → `false`. Goes through the
 * one existing gate `lbLiveEntryInitialAppeared` — never a hardcoded boolean.
 */
export function lbLiveEntryInitialAppearedFor(
  hostTiming: string | null | undefined,
  extensions: LiveEntryExtensions,
): boolean {
  return lbLiveEntryInitialAppeared(
    resolveFloatingEntrySetting(undefined, hostTiming, undefined, extensions).timing,
  );
}

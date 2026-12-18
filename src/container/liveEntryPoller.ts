// liveEntryPoller — the `LivebuyLiveEntry` poll loop as a plain, dependency-injected state machine
// (rb-rn-live-entry-auto-apply-floating-setting; parity iOS `LivebuyLiveEntryController.pollRound` /
// Android `LivebuyLiveEntryController.pollRound`).
//
// It owns the three things the backend `floating_setting` adds to the loop:
//   1. `enable` (or `live` AND `video` both closed — `lbFloatingEntryEnabled`) — such an entry never calls `fetchLatestLive` (the loop itself stays
//      alive and just skips the fetch, so a later "open" is picked up on the next round);
//   2. two re-reads of the SDKConfig per fetch cycle — at the START of a round (before deciding
//      `enable`) and right BEFORE `apply` (after the fetch returned) — both idempotent (an unreadable
//      config keeps the current value);
//   3. a one-time, capped wait for the config on the very first round.
//
// RN platform note: the SDKConfig is only readable through the async bridge call
// (`LivebuySDK.getSdkConfig()`), so a "re-read" is an `await` here whereas iOS / Android read a
// synchronous provider. The guarantee that matters is kept: the LAST read and `apply` run in the
// same synchronous continuation (no `await` between them), so `apply` always sees the freshest
// setting. Everything is injected, so the loop is node-testable with a fake clock — no react / RN
// value imports.

import type { LBVideoItem, SDKConfig } from 'livebuy-react-native';

import { lbFloatingEntryEnabled, type LiveEntryExtensions } from './floatingEntrySetting';
import { lbLiveEntryFloatingGate } from './liveEntryFloatingGate';
import { LIVE_ENTRY_FIRST_ROUND_CONFIG_WAIT_CAP_MS, lbAwaitSdkConfigCapped } from './sdkConfigResolution';

/** Fast-retry delay (ms) after a failed round (pre-configure / network). */
export const LIVE_ENTRY_FAST_RETRY_MS = 3000;

export interface LiveEntryPollerDeps {
  readonly pollIntervalSeconds: number;
  /** The extensions known at construction (an explicit `config.sdkConfig`), else `null`. */
  readonly initialExtensions: LiveEntryExtensions;
  /** Resolve the SDKConfig, or `null` / reject while it is not readable yet. */
  readonly readSdkConfig: () => Promise<Pick<SDKConfig, 'extensions'> | null>;
  readonly fetchLatestLive: () => Promise<LBVideoItem | null>;
  readonly sleep: (ms: number) => Promise<void>;
  readonly isCancelled: () => boolean;
  /** Called only when the extensions actually changed. */
  readonly publishExtensions: (extensions: Record<string, unknown>) => void;
  /** Called after a read that left the entry disabled — hides a live that is currently shown. */
  readonly clearLive: () => void;
  /** Apply an already-gated live (or `null`). */
  readonly apply: (gated: LBVideoItem | null) => void;
}

export interface LiveEntryPoller {
  /** One round; resolves to the number of ms to wait before the next one. */
  readonly round: () => Promise<number>;
  /** The loop: `round`, sleep, repeat, until cancelled. */
  readonly run: () => Promise<void>;
}

/** Structural equality of two extension bags (JSON-shaped data from the bridge). */
export function lbSameExtensions(a: LiveEntryExtensions, b: LiveEntryExtensions): boolean {
  if (a == null || b == null) return a == b;
  return JSON.stringify(a) === JSON.stringify(b);
}

/** Build the poller. `hasAwaitedConfig` lives in this closure (one poller per effect run). */
export function createLiveEntryPoller(deps: LiveEntryPollerDeps): LiveEntryPoller {
  let current: LiveEntryExtensions = deps.initialExtensions ?? null;
  let hasAwaitedConfig = false;
  const intervalMs = deps.pollIntervalSeconds * 1000;

  const safeRead = (): Promise<Pick<SDKConfig, 'extensions'> | null> =>
    Promise.resolve()
      .then(() => deps.readSdkConfig())
      .catch(() => null);

  /** Fold a read into `current` (unreadable → keep it). Returns whether the config was readable. */
  const absorb = (config: Pick<SDKConfig, 'extensions'> | null): boolean => {
    if (config == null) return false;
    const next = config.extensions ?? {};
    if (!lbSameExtensions(next, current)) {
      current = next;
      deps.publishExtensions(next);
    }
    if (!lbFloatingEntryEnabled(current)) deps.clearLive();
    return true;
  };

  const reload = async (): Promise<boolean> => absorb(await safeRead());

  /** First round only: wait (capped) for the config when it was not readable. Skipped when ready. */
  const awaitConfigOnce = async (ready: boolean): Promise<void> => {
    if (ready || hasAwaitedConfig) return;
    hasAwaitedConfig = true;
    await lbAwaitSdkConfigCapped({
      capMs: LIVE_ENTRY_FIRST_ROUND_CONFIG_WAIT_CAP_MS,
      isReady: reload,
      sleep: deps.sleep,
      isCancelled: deps.isCancelled,
    });
  };

  /** fetch → re-read → apply. The re-read and `apply` share one synchronous continuation. */
  const fetchAndApply = async (): Promise<number> => {
    try {
      const video = await deps.fetchLatestLive();
      if (deps.isCancelled()) return intervalMs;
      absorb(await safeRead());
      if (deps.isCancelled()) return intervalMs;
      deps.apply(lbFloatingEntryEnabled(current) ? lbLiveEntryFloatingGate(video) : null);
      return intervalMs;
    } catch {
      return LIVE_ENTRY_FAST_RETRY_MS; // NOT_CONFIGURED / network → keep state, retry soon
    }
  };

  const round = async (): Promise<number> => {
    const ready = await reload();
    if (deps.isCancelled()) return intervalMs;
    await awaitConfigOnce(ready);
    if (deps.isCancelled() || !lbFloatingEntryEnabled(current)) return intervalMs;
    return fetchAndApply();
  };

  const run = async (): Promise<void> => {
    while (!deps.isCancelled()) {
      const wait = await round();
      if (deps.isCancelled()) return;
      await deps.sleep(wait);
    }
  };

  return { round, run };
}

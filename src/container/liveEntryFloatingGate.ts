// liveEntryFloatingGate — pure gate / LIVE-判準 / display-copy helpers for the floating「現正直播」
// ENTRY card (rb-rn-live-entry-show-non-live-video; parity iOS `lbLiveEntryFloatingGate` /
// `lbLiveEntryHasPlayableURL` / `lbLiveEntryIsLiveNow` / `lbLiveEntryDisplayItem` and Android
// `LiveEntryFloatingGate.kt`).
//
// The backend (`/sdk/widget/live`, inapp=1) already filters by the merchant's `floating_setting`
// (enable / live / video / video_source / video_id): it returns the live, or — when there is no live
// and `video` is on — the latest / a specific VIDEO (replay, `type = 1`; or a `type = 2` whose
// `live_status` is 0 / 2 / 3). The SDK does NOT re-select; it only asks "is there something playable?".
//
// `liveEntryGate` (liveEntryLogic.ts, `liveStatus === 1` only) is deliberately UNTOUCHED: it still feeds
// the in-player live-now pill (`LivebuyPlayer`), which must stay live-only.
//
// PURE: type-only `LBVideoItem` import, no react / react-native, no clock, no I/O.

import type { LBVideoItem } from 'livebuy-react-native';

/** Non-empty after trimming. JS defence: `null` / `undefined` / non-strings count as empty. */
function nonBlank(value: unknown): boolean {
  return typeof value === 'string' && value.trim() !== '';
}

/**
 * Playable = `liveurl` OR `playbackurl` is non-empty after trimming. The RN native bridge may still hand
 * out `null` for either field (the core DTO tolerance only arrives with a newer native pin), so anything
 * that is not a string is treated as empty. No file-extension rule (a non-`.m3u8` VOD is fine).
 */
export function lbLiveEntryHasPlayableUrl(video: LBVideoItem): boolean {
  return nonBlank(video.liveurl) || nonBlank(video.playbackurl);
}

/**
 * The ONLY "is live right now" criterion for the floating entry: `type === 2 && liveStatus === 1`.
 * `null` → false. A `type = 1` replay that happens to carry `liveStatus === 1` is NOT live.
 */
export function lbLiveEntryIsLiveNow(video: LBVideoItem | null | undefined): boolean {
  return video != null && video.type === 2 && video.liveStatus === 1;
}

/**
 * Floating-entry gate: any returned video with a playable URL shows; `null` or no playable URL → `null`
 * (= "no video": not an error, no fast retry, the 30 s cadence is unchanged).
 */
export function lbLiveEntryFloatingGate(video: LBVideoItem | null): LBVideoItem | null {
  return video != null && lbLiveEntryHasPlayableUrl(video) ? video : null;
}

/**
 * The video handed to the PIXEL layer. The card draws its LIVE tag from `liveStatus === 1` alone, so a
 * non-live video that still carries `liveStatus === 1` (e.g. a `type = 1` replay) gets a copy with
 * `liveStatus: 3` (finished). Live, upcoming (`type 2 && liveStatus 0`) and everything else return the
 * SAME instance. Never reuse `floatingCardDisplayItem` here (it rewrites `liveStatus` to 0 and `type`
 * to 1 — that would turn a replay into an upcoming card). Callers MUST route tap / close with the
 * ORIGINAL object, never this copy.
 */
export function lbLiveEntryDisplayItem(video: LBVideoItem): LBVideoItem {
  return video.liveStatus === 1 && !lbLiveEntryIsLiveNow(video) ? { ...video, liveStatus: 3 } : video;
}

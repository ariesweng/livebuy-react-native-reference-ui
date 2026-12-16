// ModerationModel — 留言檢舉與封鎖的唯讀 bridge + 純函式（rb-rn-comment-moderation）。
//
// Spec: `reference-ui-rendering/spec.md`（RN 留言檢舉與封鎖 requirements）。
// Design: 與 `PlayerShellModel` / `FeedWinModel` / `GapSurfacesModel` 同一模式 ——
// **唯讀 bridge、不持第二份 state**：所有 getter 現讀 view-model（`template.moderation`），
// template 的單一 coalesced `subscribe()` 通知由 overlay 訂閱後重讀。使用者動作一律轉發
// `DefaultModeration` 的公開方法；reference-ui **不**直接呼叫 core。
//
// 這層**只**把狀態 / outcome 轉成畫面與 toast 文案（view-model 不含文案）。
// parity iOS `Moderation/ModerationModel.swift` / Android `moderation/ModerationModel.kt`。

import type {
  DefaultModeration,
  FeedItem,
  LBBlockListState,
  LBModerationOutcome,
  LBModerationState,
} from 'livebuy-react-native-ui';
import type { LBModerationReportReason } from 'livebuy-react-native';

import { text } from '../i18n';
import { ModerationTokens } from './ModerationTokens';

// MARK: - ModerationScreen — 目前該畫哪個畫面（純函式，由 `LBModerationState` 映射）

/** 狀態機狀態對應的畫面（discriminated union，供 overlay 與測試直接斷言）。 */
export type ModerationScreen =
  /** 沒有任何 moderation 畫面（含封鎖送出中——畫面已關、結果以 toast 回報）。 */
  | { readonly type: 'none' }
  /** 長按選單（被長按留言的預覽：暱稱 / 內文）。 */
  | { readonly type: 'chatAction'; readonly name?: string; readonly text: string }
  /** 條款同意對話框。 */
  | { readonly type: 'terms' }
  /** 檢舉理由 sheet；`submitting` 為 true 時送出鈕顯示「送出中…」並停用。 */
  | { readonly type: 'reportReason'; readonly submitting: boolean }
  /** 封鎖名單 sheet（含載入中 / 空 / 失敗 / 列表）。 */
  | { readonly type: 'blockList'; readonly list: LBBlockListState };

const SCREEN_NONE: ModerationScreen = { type: 'none' };

/** PURE：`LBModerationState` → 畫面。封鎖送出中不畫任何畫面（選單已關，結果以 toast 回報）。 */
export function resolveModerationScreen(state: LBModerationState): ModerationScreen {
  switch (state.type) {
    case 'idle':
      return SCREEN_NONE;
    case 'chatAction':
      return { type: 'chatAction', name: state.target.name, text: state.target.text };
    case 'termsConsent':
      return { type: 'terms' };
    case 'reportReason':
      return { type: 'reportReason', submitting: false };
    case 'submitting':
      return state.action === 'report' ? { type: 'reportReason', submitting: true } : SCREEN_NONE;
    case 'blockList':
      return { type: 'blockList', list: state.list };
  }
}

/** 以底部 sheet 呈現（其餘為置中對話框或不顯示）。 */
export function isSheetScreen(screen: ModerationScreen): boolean {
  return screen.type === 'chatAction' || screen.type === 'reportReason' || screen.type === 'blockList';
}

/**
 * PURE：送出檢舉中不得以拖曳 / scrim 關閉 sheet——view-model 對 `submitting` 的 `cancel()` 是 no-op，
 * 若仍把關閉意圖當成真的，使用者會看到「看似關了但狀態仍在」。RN 的拖曳手勢只在放開時才送出 dismiss 意圖
 * （卡片本身不跟手位移），所以「彈回」＝不處理這個意圖，卡片自始至終留在原位（parity Android `dismissBlocked`）。
 */
export function dismissBlocked(screen: ModerationScreen): boolean {
  return screen.type === 'reportReason' && screen.submitting;
}

// MARK: - 文案純函式（文案走字串表 `moderation_*`）

/** 一則 toast 的內容。 */
export interface ModerationToast {
  readonly text: string;
  /** true → 失敗樣式（`CartToastView` 的 error 變體）；false → 成功樣式。 */
  readonly isError: boolean;
}

/**
 * PURE：`LBModerationOutcome` → toast。`rateLimited` 與 `failed` 是**兩條不同文案**
 * （檢舉太頻繁 vs. 一般失敗），不可併成同一句。`blocked(name)` 缺名稱時去掉多餘空白。
 */
export function moderationToastFor(outcome: LBModerationOutcome): ModerationToast {
  switch (outcome.type) {
    case 'reported':
      return { text: text('moderation_toast_reported'), isError: false };
    case 'blocked':
      return { text: text('moderation_toast_blocked', { name: outcome.name ?? '' }).trim(), isError: false };
    case 'unblocked':
      return { text: text('moderation_toast_unblocked'), isError: false };
    case 'rateLimited':
      return { text: text('moderation_toast_rate_limited'), isError: true };
    case 'failed':
      return { text: text('moderation_toast_failed'), isError: true };
  }
}

/** PURE：長按選單「封鎖 {name}」列標籤；缺名稱時去掉多餘空白。 */
export function blockActionLabel(name: string | undefined): string {
  return text('moderation_action_block', { name: name ?? '' }).trim();
}

/**
 * PURE：封鎖名單列的時間顯示。後端回 `Y-m-d H:i:s`；設計稿顯示到分鐘，故去掉秒；非預期格式原樣顯示。
 */
export function displayBlockedTime(raw: string): string {
  const full = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/;
  return full.test(raw) ? raw.slice(0, 16) : raw;
}

/** PURE：封鎖名單列「封鎖於 {time}」。 */
export function blockedAtLabel(rawTime: string): string {
  return text('moderation_blocklist_blocked_at', { time: displayBlockedTime(rawTime) });
}

/**
 * PURE：把 `{email}` 已代入的整句切成（前, email, 後）三段，供畫面把信箱加粗。
 * 找不到信箱（空 / 不在句中）→ 整句為前段。
 */
export function splitAroundEmail(sentence: string, email: string): readonly [string, string, string] {
  if (email.length === 0) return [sentence, '', ''];
  const at = sentence.indexOf(email);
  if (at < 0) return [sentence, '', ''];
  return [sentence.slice(0, at), email, sentence.slice(at + email.length)];
}

/** 補充說明上限（與 core 截斷值一致）。 */
export const NOTE_LIMIT = 200;

/** PURE：補充說明字數（以 code point 計，與 core `normalizedReportNote` 一致——emoji 算一個字）。 */
export function noteLength(note: string): number {
  return Array.from(note).length;
}

/** PURE：超過上限時截斷（以 code point 計，emoji 不會被切半）。 */
export function clampNote(note: string): string {
  const points = Array.from(note);
  return points.length > NOTE_LIMIT ? points.slice(0, NOTE_LIMIT).join('') : note;
}

/** PURE：送出鈕是否可點——已選理由且不在送出中。 */
export function canSubmitReport(selected: number | null, submitting: boolean): boolean {
  return selected !== null && !submitting;
}

/** PURE：封鎖名單頭像首字（大寫；空名稱為「?」）。以 code point 取首字。 */
export function avatarInitial(name: string): string {
  const first = Array.from(name)[0];
  return first === undefined ? '?' : first.toUpperCase();
}

/**
 * PURE：該列的長按動作；`canLongPress` / `onLongPress` 任一缺席、或判定 false → `null`（不掛手勢）。
 * 與 iOS / Android 的 `longPressAction(for:canLongPress:onLongPress:)` 同形。
 */
export function chatLongPressAction(
  item: FeedItem,
  canLongPress: ((item: FeedItem) => boolean) | undefined,
  onLongPress: ((item: FeedItem) => void) | undefined,
): (() => void) | null {
  if (canLongPress === undefined || onLongPress === undefined) return null;
  if (!canLongPress(item)) return null;
  return (): void => onLongPress(item);
}

// MARK: - ModerationModel

/** `ModerationModel` 需要 template 提供的最小形狀（真實 `DefaultPlayerTemplate` 滿足；測試可傳 fake）。 */
export interface ModerationTemplateLike {
  readonly moderation?: DefaultModeration;
  subscribe?(listener: () => void): () => void;
}

/**
 * 唯讀 bridge：綁 `template.moderation`。無 template（demo / 預設實例）或 template 沒有 `moderation`
 * → 入口全部關閉、所有動作 no-op。getter 每次現讀，不快取。
 *
 * 公開成員皆以箭頭函式 / getter 提供，可直接當 callback 傳遞（`canOpenActions` / `openActions`）。
 */
export class ModerationModel {
  constructor(private readonly template: ModerationTemplateLike | null = null) {}

  private get moderation(): DefaultModeration | undefined {
    return this.template?.moderation;
  }

  // MARK: Read-only mirrors

  /** 入口總開關（`sdkConfig.moderation?.enabled === true`）。無 view-model → false。 */
  get isEnabled(): boolean {
    return this.moderation?.isModerationEnabled ?? false;
  }

  /** 直播底部列「⋯」是否取代分享鈕、更多選單是否出現「封鎖名單」格。 */
  get showsMoreButton(): boolean {
    return this.moderation?.showsMoreButton ?? false;
  }

  get contactEmail(): string | undefined {
    return this.moderation?.contactEmail;
  }

  get termsUrl(): string | undefined {
    return this.moderation?.termsUrl;
  }

  get reportReasons(): readonly LBModerationReportReason[] {
    return this.moderation?.reportReasons ?? [];
  }

  /** 目前該畫的畫面（`LBModerationState` 的純函式映射）。 */
  get screen(): ModerationScreen {
    const state = this.moderation?.state;
    return state === undefined ? SCREEN_NONE : resolveModerationScreen(state);
  }

  get lastOutcome(): LBModerationOutcome | null {
    return this.moderation?.lastOutcome ?? null;
  }

  /** template 的 coalesced 變更通知（無 template → 不訂閱、回傳 no-op 取消函式）。 */
  subscribe(listener: () => void): () => void {
    return this.template?.subscribe?.(listener) ?? ((): void => {});
  }

  /** 這一列能否開長按選單（啟用 **且** 為一般觀眾留言）。 */
  readonly canOpenActions = (item: FeedItem): boolean => this.moderation?.canOpenActions(item) ?? false;

  // MARK: Forwarders（皆轉發 view-model 公開方法；無 view-model → no-op）

  readonly openActions = (item: FeedItem): void => this.moderation?.openActions(item);
  chooseReport(): void {
    this.moderation?.chooseReport();
  }
  declineTerms(): void {
    this.moderation?.declineTerms();
  }
  cancel(): void {
    this.moderation?.cancel();
  }
  clearOutcome(): void {
    this.moderation?.clearOutcome();
  }
  chooseBlock(): void {
    void this.moderation?.chooseBlock();
  }
  acceptTerms(): void {
    void this.moderation?.acceptTerms();
  }
  submitReport(reason: number, note?: string): void {
    void this.moderation?.submitReport(reason, note);
  }
  openBlockList(): void {
    void this.moderation?.openBlockList();
  }
  unblock(blockId: string): void {
    void this.moderation?.unblock(blockId);
  }
}

/** 長按門檻 / 字數上限等常數的單一出口（測試與畫面共用）。 */
export const MODERATION_LONG_PRESS_MILLIS = ModerationTokens.longPressMillis;

// moderationHarness — 留言檢舉與封鎖 reference-ui 測試共用的 harness（rb-rn-comment-moderation）。
//
// 走**真實** `attachPlayerTemplate` + 真實 `DefaultPlayerTemplate` / `DefaultModeration`（與 view-model 的
// `comment_moderation_template.test.ts` 同一條路徑），只把 core 的四個呼叫（`ModerationService`）與條款同意紀錄換成
// `Fake*`——reference-ui 層不可 mock view-model，否則「入口只在啟用時出現」「shopId 一路傳到 core」這類生產端
// 組裝問題測不出來。

import { attachPlayerTemplate } from 'livebuy-react-native-ui';
import type {
  DefaultPlayerTemplate,
  ModerationService,
  ModerationTermsStore,
  PlayerTemplateAttachment,
} from 'livebuy-react-native-ui';
import type { LBBlockResult, LBBlockedUser, LBModerationConfig, SDKConfig } from 'livebuy-react-native';

// 這是**測試用** harness，不是 production 的 attach 站點。`LivebuyPlayerMuteIconSeed.test.tsx` 有一個原始碼掃描
// 守門（`attachPlayerTemplate(` 只能出現在 `container/LivebuyPlayer.tsx`，掃描範圍＝`src/` 下排除 `__tests__` 目錄的
// 所有檔案）；這個檔放在 `__testSupport__`（jest 不把它當測試檔收集，所以不能放進 `__tests__`），故以別名呼叫，
// 不讓守門把測試 harness 誤判成第二個 production attach 站點。
const attachForTest = attachPlayerTemplate;

export interface LBSdkEventLike {
  eventName: string;
  params?: Record<string, unknown>;
}

export function makeFakeBus(): {
  registerListener: never;
  emit: (e: LBSdkEventLike) => void;
} {
  let handler: ((e: LBSdkEventLike) => void) | null = null;
  const registerListener = ((h: (e: LBSdkEventLike) => void) => {
    handler = h;
    return () => {
      handler = null;
    };
  }) as never;
  return { registerListener, emit: (e) => handler?.(e) };
}

export function moderationConfig(over: Partial<LBModerationConfig> = {}): LBModerationConfig {
  return {
    enabled: true,
    contactEmail: 'support@example.com',
    termsUrl: 'https://livebuy.tv/terms-of-use',
    reportReasons: [
      { id: 1, label: '垃圾訊息或廣告' },
      { id: 2, label: '騷擾或仇恨言論' },
      { id: 3, label: '色情或不雅內容' },
      { id: 4, label: '詐騙或不實資訊' },
      { id: 5, label: '其他' },
    ],
    ...over,
  };
}

export function sdkWith(moderation?: LBModerationConfig): SDKConfig {
  return {
    schemaVersion: 1,
    visibility: null,
    theme: null,
    behavior: null,
    layout: null,
    extensions: {},
    ...(moderation ? { moderation } : {}),
  };
}

/** Capturing fake of the four core calls（可閘控、可丟錯）。 */
export class FakeModerationService implements ModerationService {
  reports: Array<{ videoId: string; commentId: string; reason: number; note?: string }> = [];
  blocks: Array<{ videoId: string; commentId: string }> = [];
  unblocks: string[] = [];
  fetchedShopIds: string[] = [];
  reportError: unknown = null;
  blockError: unknown = null;
  fetchError: unknown = null;
  blockResult: LBBlockResult = { blockId: '7', authors: ['k1'] };
  blockedUsers: LBBlockedUser[] = [];
  reportGate: Promise<void> | null = null;

  async report(args: { videoId: string; commentId: string; reason: number; note?: string }): Promise<void> {
    this.reports.push(args);
    if (this.reportGate) await this.reportGate;
    if (this.reportError) throw this.reportError;
  }
  async block(args: { videoId: string; commentId: string }): Promise<LBBlockResult> {
    this.blocks.push(args);
    if (this.blockError) throw this.blockError;
    return this.blockResult;
  }
  async unblock(blockId: string): Promise<void> {
    this.unblocks.push(blockId);
  }
  async fetchBlocked(shopId: string): Promise<LBBlockedUser[]> {
    this.fetchedShopIds.push(shopId);
    if (this.fetchError) throw this.fetchError;
    return this.blockedUsers;
  }
}

export class FakeModerationTermsStore implements ModerationTermsStore {
  constructor(public accepted = false) {}
  isAccepted(): boolean {
    return this.accepted;
  }
  markAccepted(): void {
    this.accepted = true;
  }
}

export interface ModerationHarness {
  bus: ReturnType<typeof makeFakeBus>;
  attachment: PlayerTemplateAttachment;
  template: DefaultPlayerTemplate;
  svc: FakeModerationService;
  store: FakeModerationTermsStore;
}

/** 真實 `attachPlayerTemplate`；`config` 缺 → 未啟用（`sdkConfig.moderation` 缺席）。 */
export function moderationHarness(
  opts: { accepted?: boolean; config?: LBModerationConfig | undefined } = {},
): ModerationHarness {
  const bus = makeFakeBus();
  const svc = new FakeModerationService();
  const store = new FakeModerationTermsStore(opts.accepted ?? false);
  const config = 'config' in opts ? opts.config : moderationConfig();
  const attachment = attachForTest({
    sdkConfig: sdkWith(config),
    registerListener: bus.registerListener,
    moderationService: svc,
    moderationTermsStore: store,
  });
  return { bus, attachment, template: attachment.template, svc, store };
}

/**
 * 讓 template 進入「直播中、已開始播放」並帶 videoId / shopId。
 *
 * 提前條款的觸發是「播放狀態通知為 `playing`」（comment-moderation-entry-trigger-rn-template）：**條款紀錄未同意**
 * （`moderationHarness()` 預設）時，這個函式本身就會讓 `termsConsent(enterChat)` 彈出——與條款無關的測試改傳
 * `moderationHarness({ accepted: true })`，主題是保險攔截者接著呼叫 `declineEarlyTerms`。要驗「進入主播放才彈」的測試
 * 傳 `playing = false`（只載入頻道、不送 `playing`），再自行 `h.template.handlePlayerStateChange(...)`。
 */
export function goLive(h: ModerationHarness, videoId = 'v1', shopId = 'shop1', playing = true): void {
  h.bus.emit({ eventName: 'VIDEO_OPEN', params: { video_id: videoId } });
  h.template.handleChannelShopId(shopId);
  if (playing) h.template.handlePlayerStateChange('playing');
  h.template.handleHeaderChrome({ isLive: true });
}

export function pushRow(
  text: string,
  id: string | undefined,
  author: string | undefined,
  kind = 'comment',
  name = `n-${text}`,
): Record<string, unknown> {
  return { text, name, kind, ...(id !== undefined ? { id } : {}), ...(author !== undefined ? { author } : {}) };
}

export function poll(h: ModerationHarness, params: Record<string, unknown>): void {
  h.bus.emit({ eventName: 'POLL_RECEIVED', params });
}

/**
 * 明確按「暫不同意」清掉提前條款（`termsConsent(enterChat)`，comment-moderation-adjustments-rn-template），回到 `idle`。
 * 用於「測試主題是檢舉／封鎖前的保險攔截條款」的情境：本 session 已拒絕 → 不再提前提示，首次檢舉／封鎖仍會被攔。
 * 與條款無關的測試改傳 `moderationHarness({ accepted: true })`，不要用這個。
 */
export function declineEarlyTerms(h: ModerationHarness): void {
  if (h.template.moderation.state.type !== 'termsConsent') {
    throw new Error(`expected early termsConsent, got ${h.template.moderation.state.type}`);
  }
  h.template.moderation.declineTerms();
}

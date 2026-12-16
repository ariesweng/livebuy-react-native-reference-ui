// ModerationOverlayView — 留言檢舉與封鎖的畫面宿主（rb-rn-comment-moderation）。
//
// Spec: `reference-ui-rendering/spec.md`（RN 留言檢舉與封鎖 requirements）。
// 訂閱 `template.subscribe()`（經 `ModerationModel`）重讀 view-model 狀態，依
// `ModerationScreen.resolve(state)` 組出：
//   • 底部 sheet（長按選單 / 檢舉理由 / 封鎖名單）——**一次只有一個** `BottomSheetPresenter`，內容依畫面切換；
//     滑出動畫期間畫面已回 none，用最後一個 sheet 畫面維持內容到動畫結束；
//   • 條款同意對話框（置中卡，不是 sheet）；
//   • outcome toast（沿用既有 `CartToastView`，成功 / 失敗兩種樣式）。
// 閒置（從未出現過畫面也沒有 toast）→ `null`（零節點）。未啟用時 view-model 的 `state` 恆為 idle、
// `lastOutcome` 恆為 null，所以這裡永遠不會畫出任何東西。
//
// 動作一律轉發 `ModerationModel`（→ `DefaultModeration` 公開方法）；reference-ui 不呼叫 core。
// 非同步動作由 view-model 自己的 Promise 處理，JS 沒有 Compose 那種隨組合離開而取消的協程，所以進入 PiP
// 或 overlay 卸載都不會中斷進行中的請求（parity Android Decision 4 的結論）。

import { useEffect, useRef, useState } from 'react';
import type { ReactElement } from 'react';
import { Platform, View } from 'react-native';

import type { ReferenceUITheme } from '../theme';
import { LBTestIDs } from '../testing/LBTestIDs';
import { CartToastView } from '../productsheets/CartToastView';
import { BottomSheetPresenter } from '../productsheets/BottomSheetPresenter';
import { productListKeyboardLift } from '../productsheets/productListKeyboardAvoidance';
import { legalLinkRoute, openLegalLink } from '../feedwin/FeedWinView';
import { useLBImeBottomInset, useLBSafeAreaInsets } from '../safearea/LBSafeArea';
import { BlockListSheetView } from './BlockListSheetView';
import { ChatActionSheetView } from './ChatActionSheetView';
import {
  dismissBlocked,
  isSheetScreen,
  moderationToastFor,
} from './ModerationModel';
import type { ModerationModel, ModerationScreen, ModerationToast } from './ModerationModel';
import { ReportReasonSheetView } from './ReportReasonSheetView';
import { TermsConsentDialogView } from './TermsConsentDialogView';
import { ModerationTokens as T } from './ModerationTokens';

/** 「畫面動作 → model 方法」的轉發表（獨立成型別供測試逐一驗證；對應 iOS / Android `ModerationSheetActions`）。 */
export interface ModerationSheetActions {
  readonly report: () => void;
  readonly block: () => void;
  readonly openBlockList: () => void;
  readonly cancel: () => void;
  readonly submit: (reason: number, note: string) => void;
  readonly unblock: (blockId: string) => void;
  readonly agree: () => void;
  readonly decline: () => void;
}

export function moderationSheetActions(model: ModerationModel): ModerationSheetActions {
  return {
    report: () => model.chooseReport(),
    block: () => model.chooseBlock(),
    // 先關閉長按選單、再開封鎖名單（單一 sheet 語意）。
    openBlockList: () => {
      model.cancel();
      model.openBlockList();
    },
    cancel: () => model.cancel(),
    submit: (reason, note) => model.submitReport(reason, note),
    unblock: (blockId) => model.unblock(blockId),
    agree: () => model.acceptTerms(),
    decline: () => model.declineTerms(),
  };
}

/** PURE：條款連結可否開啟——`termsUrl` 非空且經 `LBURLOpenPolicy` 判定可開（本層不自己判斷網域）。 */
export function canOpenTermsUrl(termsUrl: string | undefined): boolean {
  if (termsUrl === undefined || termsUrl.length === 0) return false;
  return legalLinkRoute(termsUrl).kind !== 'none';
}

export interface ModerationOverlayProps {
  readonly model: ModerationModel;
  readonly theme: ReferenceUITheme;
}

/** 留言檢舉與封鎖的 sheet / 對話框 / toast 宿主。 */
export function ModerationOverlayView(props: ModerationOverlayProps): ReactElement | null {
  const { model, theme } = props;
  const safeArea = useLBSafeAreaInsets();
  const imeBottom = useLBImeBottomInset();

  const [, setTick] = useState(0);
  useEffect(() => model.subscribe(() => setTick((t) => t + 1)), [model]);

  // outcome → toast：取走（`clearOutcome()`）與計時分成兩個 effect——`clearOutcome()` 會讓 outcome 變 null
  // 而重啟前一個 effect，計時若放同一個 effect 會被自己取消。
  const [toast, setToast] = useState<ModerationToast | null>(null);
  const outcome = model.lastOutcome;
  useEffect(() => {
    if (outcome === null) return;
    setToast({ ...moderationToastFor(outcome) });
    model.clearOutcome();
  }, [outcome, model]);
  useEffect(() => {
    if (toast === null) return;
    const timer = setTimeout(() => setToast(null), T.toastMillis);
    return (): void => clearTimeout(timer);
  }, [toast]);

  const screen = model.screen;
  const isSheet = isSheetScreen(screen);
  // 滑出動畫期間 screen 已回 none：保留最後一個 sheet 畫面維持內容；每次「非 sheet → sheet」換新 key，讓檢舉
  // 理由 / 補充說明這類畫面本地狀態在新一次呈現時重置。
  const lastSheetRef = useRef<ModerationScreen>(screen);
  const presentationRef = useRef(0);
  const wasSheetRef = useRef(false);
  if (isSheet) {
    lastSheetRef.current = screen;
    if (!wasSheetRef.current) presentationRef.current += 1;
  }
  wasSheetRef.current = isSheet;

  const engagedRef = useRef(false);
  if (screen.type !== 'none' || toast !== null) engagedRef.current = true;
  if (!engagedRef.current) return null;

  const actions = moderationSheetActions(model);
  const sheetScreen = isSheet ? screen : lastSheetRef.current;
  // 送出檢舉中拖曳 / scrim 關閉 → 不處理（view-model 對 submitting 的 cancel 是 no-op，見 `dismissBlocked`）。
  const onDismissSheet = (): void => {
    if (dismissBlocked(screen)) return;
    actions.cancel();
  };
  // 只有檢舉理由畫面有輸入框：iOS 依鍵盤重疊量把卡片抬起（Android adjustResize 已處理，抬起量為 0）。
  const keyboardLift =
    sheetScreen.type === 'reportReason' ? productListKeyboardLift(Platform.OS, imeBottom, safeArea.bottom) : 0;

  return (
    <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} pointerEvents="box-none">
      <BottomSheetPresenter
        visible={isSheet}
        onDismiss={onDismissSheet}
        sheetStyle={{ position: 'absolute', left: 0, right: 0, bottom: keyboardLift }}
      >
        <SheetContent
          key={presentationRef.current}
          screen={sheetScreen}
          model={model}
          theme={theme}
          actions={actions}
        />
      </BottomSheetPresenter>
      {screen.type === 'terms' ? (
        <TermsConsentDialogView
          theme={theme}
          onOpenTerms={canOpenTermsUrl(model.termsUrl) ? (): void => openLegalLink(model.termsUrl ?? '') : undefined}
          onAgree={actions.agree}
          onDecline={actions.decline}
        />
      ) : null}
      {toast !== null ? (
        <View
          testID={LBTestIDs.moderationToast}
          pointerEvents="none"
          style={{
            position: 'absolute',
            left: safeArea.left,
            right: safeArea.right,
            bottom: T.toastBottom + safeArea.bottom,
            alignItems: 'center',
          }}
        >
          <CartToastView theme={theme} label={toast.text} isError={toast.isError} />
        </View>
      ) : null}
    </View>
  );
}

function SheetContent(props: {
  screen: ModerationScreen;
  model: ModerationModel;
  theme: ReferenceUITheme;
  actions: ModerationSheetActions;
}): ReactElement | null {
  const { screen, model, theme, actions } = props;
  switch (screen.type) {
    case 'chatAction':
      return (
        <ChatActionSheetView
          theme={theme}
          name={screen.name}
          text={screen.text}
          onReport={actions.report}
          onBlock={actions.block}
          onOpenBlockList={actions.openBlockList}
          onCancel={actions.cancel}
        />
      );
    case 'reportReason':
      return (
        <ReportReasonSheetView
          theme={theme}
          reasons={model.reportReasons}
          contactEmail={model.contactEmail}
          submitting={screen.submitting}
          onSubmit={actions.submit}
          onClose={actions.cancel}
        />
      );
    case 'blockList':
      return (
        <BlockListSheetView
          theme={theme}
          list={screen.list}
          contactEmail={model.contactEmail}
          onUnblock={actions.unblock}
          onClose={actions.cancel}
        />
      );
    case 'none':
    case 'terms':
      return null;
  }
}

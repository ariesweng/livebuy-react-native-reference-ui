// ModerationSheetScaffold — 留言檢舉與封鎖三個底部 sheet 共用的外殼 + 標題列（rb-rn-comment-moderation）。
//
// 為什麼不直接用 `productsheets/SheetScaffold`：它的 `capPct` 會同時把 sheet 切成**固定高度**模式
// （`usesFixedHeight`），而設計稿 / iOS / Android 這三個 sheet 都是「內容高度、上限為螢幕的 34% / 78% /
// 52%」。這裡自帶一個等價的外殼（頂部圓角、`maxHeight` 上限、釘死 header / 可捲 body / 釘死 footer、
// 底部 safe-area spacer），不改動共用的 `SheetScaffold`（其既有 baseline 零風險）。
//
// 抓取手把 + 頂部圓角殼放在葉子內（與 `LiveMoreMenuView` / `NotifyRestockSheetView` 同慣例），因此可直接
// 作為 `BottomSheetPresenter` 的 children。

import type { ReactElement, ReactNode } from 'react';
import { Dimensions, ScrollView, View } from 'react-native';
import { Text } from '../TightText';

import type { ReferenceUITheme } from '../theme';
import { useLBSafeAreaInsets } from '../safearea/LBSafeArea';
import { SheetHeaderCloseButton } from '../productsheets/SheetHeaderCloseButton';
import { ModerationTokens } from './ModerationTokens';

/** Top-rounded shell corner radius（同 `SheetScaffold` / `LiveMoreMenuView`）。 */
const SHELL_RADIUS = 20;

/** PURE：sheet 內容高度上限（px）＝ 螢幕高 × 比例 ＋ 底部 safe-area（殼包含底部 spacer）。 */
export function moderationSheetMaxHeight(capFraction: number, windowHeight: number, safeAreaBottom: number): number {
  return windowHeight * capFraction + safeAreaBottom;
}

export interface ModerationSheetScaffoldProps {
  readonly theme: ReferenceUITheme;
  /** 高度上限比例（design `LBPBottomSheet heightPct`：34 / 78 / 52）。 */
  readonly capFraction: number;
  /** 釘死的標題區（不捲動）；省略 → 只有抓取手把。 */
  readonly header?: ReactNode;
  /** 可捲動內容。 */
  readonly body: ReactNode;
  /** 釘死的底部區（CTA / 聯絡提示）；省略 → 無。 */
  readonly footer?: ReactNode;
  readonly testID?: string;
}

/** 內容高度、上限為比例的 sheet 外殼（含抓取手把）。 */
export function ModerationSheetScaffold(props: ModerationSheetScaffoldProps): ReactElement {
  const { theme, capFraction, header, body, footer, testID } = props;
  const safeArea = useLBSafeAreaInsets();
  return (
    <View
      testID={testID}
      style={{
        backgroundColor: theme.background,
        borderTopLeftRadius: SHELL_RADIUS,
        borderTopRightRadius: SHELL_RADIUS,
        overflow: 'hidden',
        maxHeight: moderationSheetMaxHeight(capFraction, Dimensions.get('window').height, safeArea.bottom),
        ...(safeArea.left > 0 ? { paddingLeft: safeArea.left } : null),
        ...(safeArea.right > 0 ? { paddingRight: safeArea.right } : null),
      }}
    >
      {/* Grab handle（LBPBottomSheet handle；與 `LiveMoreMenuView` 同樣式）。 */}
      <View style={{ alignItems: 'center', paddingTop: 8, paddingBottom: 4 }}>
        <View style={{ width: 36, height: 4, borderRadius: 99, backgroundColor: ModerationTokens.strokeStrong }} />
      </View>
      {header ?? null}
      <ScrollView style={{ flexShrink: 1 }}>{body}</ScrollView>
      {footer ?? null}
      {safeArea.bottom > 0 ? <View style={{ height: safeArea.bottom }} /> : null}
    </View>
  );
}

/**
 * 共用標題列（`LBPSheetHeader`：32 spacer | 置中標題 15 bold | 32 關閉）。關閉鈕沿用既有
 * `SheetHeaderCloseButton`（透明底、`✕`）。
 */
export function ModerationSheetHeader(props: {
  readonly theme: ReferenceUITheme;
  readonly title: string;
  readonly onClose?: () => void;
}): ReactElement {
  const { theme, title, onClose } = props;
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        paddingTop: 10,
        paddingHorizontal: 16,
        paddingBottom: 14,
      }}
    >
      <View style={{ width: 32, height: 32 }} />
      <View style={{ width: 8 }} />
      <Text
        style={{
          flex: 1,
          textAlign: 'center',
          color: theme.text,
          fontSize: 15 * theme.fontScale,
          fontWeight: '700',
        }}
      >
        {title}
      </Text>
      <View style={{ width: 8 }} />
      <SheetHeaderCloseButton theme={theme} onPress={onClose} />
    </View>
  );
}

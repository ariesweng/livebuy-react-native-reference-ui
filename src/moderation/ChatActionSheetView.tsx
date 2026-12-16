// ChatActionSheetView — 留言長按選單（design `LBChatActionSheet`，D12；rb-rn-comment-moderation）。
//
// Spec: `reference-ui-rendering/spec.md`（渲染留言長按選單，綁 DefaultModeration）。
// Design: `design/templates/minimal/moderation.jsx` `LBChatActionSheet` / `screens.jsx` `live_chat_action`
//   （`LBPBottomSheet heightPct={34}`）。parity iOS `ChatActionSheetView.swift` / Android `ChatActionSheetView.kt`。
//
// 純呈現：theme 首位 → 綁定值（被長按留言的暱稱 / 內文）→ 尾端動作（皆選用、預設 no-op）。內容：
// 提示列 + 被長按留言預覽 + 三個動作列（檢舉 / 封鎖 {name} / 封鎖名單與聯絡我們）+ 取消。
// 文案全走字串表；不讀回 model（單向資料流）。

import type { ReactElement } from 'react';
import { Pressable, View } from 'react-native';
import { Text } from '../TightText';

import type { ReferenceUITheme } from '../theme';
import { LBTestIDs } from '../testing/LBTestIDs';
import { WarningGlyph } from '../productsheets/WarningGlyph';
import { PersonGlyph } from '../widget/PersonGlyph';
import { text, useReferenceUILanguage } from '../i18n';
import { BlockGlyph } from './BlockGlyph';
import { blockActionLabel } from './ModerationModel';
import { ModerationSheetScaffold } from './ModerationSheetScaffold';
import { ModerationTokens as T } from './ModerationTokens';

export interface ChatActionSheetProps {
  readonly theme: ReferenceUITheme;
  /** 被長按留言的暱稱（可缺）。 */
  readonly name?: string;
  /** 被長按留言的內文。 */
  readonly text: string;
  readonly onReport?: () => void;
  readonly onBlock?: () => void;
  readonly onOpenBlockList?: () => void;
  readonly onCancel?: () => void;
}

/** 長按選單。 */
export function ChatActionSheetView(props: ChatActionSheetProps): ReactElement {
  // 訂閱 reference-ui 語系：執行期切換語言時重繪。
  useReferenceUILanguage();
  const { theme, name, onReport, onBlock, onOpenBlockList, onCancel } = props;
  const body = (
    <View style={{ paddingBottom: 8 }}>
      <Intro theme={theme} name={name} text={props.text} />
      <ActionRow
        theme={theme}
        testID={LBTestIDs.moderationActionReport}
        icon={<WarningGlyph size={T.rowIconSize} color={theme.text} />}
        label={text('moderation_action_report')}
        color={theme.text}
        onTap={onReport}
      />
      <ActionRow
        theme={theme}
        testID={LBTestIDs.moderationActionBlock}
        icon={<BlockGlyph size={T.rowIconSize} color={T.danger} />}
        label={blockActionLabel(name)}
        color={T.danger}
        onTap={onBlock}
      />
      <ActionRow
        theme={theme}
        testID={LBTestIDs.moderationActionBlockList}
        icon={<PersonGlyph size={T.rowIconSize} color={T.textDim} />}
        label={text('moderation_action_blocklist')}
        color={T.textDim}
        onTap={onOpenBlockList}
      />
      <CancelButton theme={theme} onTap={onCancel} />
    </View>
  );
  return (
    <ModerationSheetScaffold
      testID={LBTestIDs.moderationActionSheet}
      theme={theme}
      capFraction={T.chatActionCap}
      body={body}
    />
  );
}

/** 提示列（12 / textFaint）+ 留言預覽（bgSunken、圓角 10、13、單行尾端省略、暱稱與冒號加粗）。 */
function Intro(props: { theme: ReferenceUITheme; name?: string; text: string }): ReactElement {
  const { theme, name } = props;
  const hasName = typeof name === 'string' && name.length > 0;
  return (
    <View style={{ paddingHorizontal: 20, paddingTop: 4, paddingBottom: 12 }}>
      <Text style={{ fontSize: 12 * theme.fontScale, color: T.textFaint }}>
        {text('moderation_action_title')}
      </Text>
      <View style={{ height: 8 }} />
      <View
        testID={LBTestIDs.moderationActionPreview}
        style={{
          paddingHorizontal: 12,
          paddingVertical: 8,
          borderRadius: T.previewCornerRadius,
          backgroundColor: T.bgSunken,
        }}
      >
        <Text
          numberOfLines={1}
          ellipsizeMode="tail"
          style={{ fontSize: 13 * theme.fontScale, color: theme.text }}
        >
          {hasName ? (
            <Text style={{ fontWeight: '700' }}>{name + text('chat_name_separator')}</Text>
          ) : null}
          {props.text}
        </Text>
      </View>
    </View>
  );
}

/** 動作列：padding 14×20、gap 12、15 semibold、列底 hairline。 */
function ActionRow(props: {
  theme: ReferenceUITheme;
  testID: string;
  icon: ReactElement;
  label: string;
  color: string;
  onTap?: () => void;
}): ReactElement {
  const { theme, testID, icon, label, color, onTap } = props;
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={() => onTap?.()}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: T.rowHorizontalPadding,
        paddingVertical: T.rowVerticalPadding,
        borderBottomWidth: 1,
        borderBottomColor: T.stroke,
      }}
    >
      {icon}
      <View style={{ width: T.rowGap }} />
      <Text style={{ flex: 1, color, fontSize: T.rowFontSize * theme.fontScale, fontWeight: '600' }}>
        {label}
      </Text>
    </Pressable>
  );
}

/** 「取消」鈕：bgSunken、圓角 10、bold 15、margin 8×16。 */
function CancelButton(props: { theme: ReferenceUITheme; onTap?: () => void }): ReactElement {
  const { theme, onTap } = props;
  const label = text('common_cancel');
  return (
    <Pressable
      testID={LBTestIDs.moderationActionCancel}
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={() => onTap?.()}
      style={{
        marginHorizontal: 16,
        marginTop: 8,
        paddingVertical: 12,
        borderRadius: T.cancelCornerRadius,
        backgroundColor: T.bgSunken,
        alignItems: 'center',
      }}
    >
      <Text style={{ color: theme.text, fontSize: 15 * theme.fontScale, fontWeight: '700' }}>{label}</Text>
    </Pressable>
  );
}

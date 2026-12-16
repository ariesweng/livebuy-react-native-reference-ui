// BlockListSheetView — 封鎖名單畫面（design `LBBlockListSheet`，D12；rb-rn-comment-moderation）。
//
// Spec: `reference-ui-rendering/spec.md`（渲染封鎖名單畫面）。
// Design: `design/templates/minimal/moderation.jsx` `LBBlockListSheet` / `screens.jsx` `live_block_list`
//   （`LBPBottomSheet heightPct={52}`）。parity iOS `BlockListSheetView.swift` / Android `BlockListSheetView.kt`。
//
// 設計稿未涵蓋的狀態（view-model 有、設計稿沒畫），以最小一致樣式處理，與 iOS / Android 一致，不發明新視覺：
//   • `loading`：置中進度指示（最小高度 120，與空狀態同高避免 sheet 高度跳動）。
//   • `failed`：沿用空狀態版面，文案用既有字串 `moderation_toast_failed`；不加重試鈕（關閉後重開即重試）。
// 聯絡信箱提示列在四個狀態都顯示（有值時；缺值不畫、不捏造）。

import { useEffect, useRef } from 'react';
import type { ReactElement } from 'react';
import { Animated, Easing, Pressable, View } from 'react-native';
import { Text } from '../TightText';

import type { LBBlockedUser } from 'livebuy-react-native';
import type { LBBlockListState } from 'livebuy-react-native-ui';

import type { ReferenceUITheme } from '../theme';
import { LBTestIDs, moderationBlockListRow, moderationBlockListUnblock } from '../testing/LBTestIDs';
import { CartSpinnerView } from '../productsheets/CartSpinnerView';
import { MailGlyph } from '../feedwin/MailGlyph';
import { text, useReferenceUILanguage } from '../i18n';
import { avatarInitial, blockedAtLabel, splitAroundEmail } from './ModerationModel';
import { ModerationSheetHeader, ModerationSheetScaffold } from './ModerationSheetScaffold';
import { ModerationTokens as T } from './ModerationTokens';

export interface BlockListSheetProps {
  readonly theme: ReferenceUITheme;
  readonly list: LBBlockListState;
  /** 聯絡信箱；缺值 / 空字串 → 不畫提示列。 */
  readonly contactEmail?: string;
  readonly onUnblock?: (blockId: string) => void;
  readonly onClose?: () => void;
}

/** 封鎖名單 sheet。 */
export function BlockListSheetView(props: BlockListSheetProps): ReactElement {
  useReferenceUILanguage();
  const { theme, list, contactEmail, onUnblock, onClose } = props;
  return (
    <ModerationSheetScaffold
      testID={LBTestIDs.moderationBlockListSheet}
      theme={theme}
      capFraction={T.blockListCap}
      header={<ModerationSheetHeader theme={theme} title={text('moderation_blocklist_title')} onClose={onClose} />}
      body={
        <View style={{ paddingHorizontal: 20, minHeight: T.blockListMinHeight }}>
          <ListContent theme={theme} list={list} onUnblock={onUnblock} />
        </View>
      }
      footer={<ContactHint theme={theme} contactEmail={contactEmail} />}
    />
  );
}

function ListContent(props: {
  theme: ReferenceUITheme;
  list: LBBlockListState;
  onUnblock?: (blockId: string) => void;
}): ReactElement {
  const { theme, list, onUnblock } = props;
  switch (list.type) {
    case 'loading':
      return (
        <View
          testID={LBTestIDs.moderationBlockListLoading}
          style={{ minHeight: T.blockListMinHeight, alignItems: 'center', justifyContent: 'center' }}
        >
          <SpinningRing />
        </View>
      );
    case 'empty':
      return <Message theme={theme} id={LBTestIDs.moderationBlockListEmpty} label={text('moderation_blocklist_empty')} />;
    case 'failed':
      return <Message theme={theme} id={LBTestIDs.moderationBlockListFailed} label={text('moderation_toast_failed')} />;
    case 'items':
      return (
        <View>
          {list.items.map((item, index) => (
            <ItemRow
              key={item.blockId}
              theme={theme}
              item={item}
              isLast={index === list.items.length - 1}
              onUnblock={onUnblock}
            />
          ))}
        </View>
      );
  }
}

/** 載入中指示：既有靜態環（`CartSpinnerView`，28、textDim 色）+ 持續旋轉（動畫，不拍 baseline）。 */
function SpinningRing(): ReactElement {
  const spin = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.timing(spin, { toValue: 1, duration: 900, easing: Easing.linear, useNativeDriver: true }),
    );
    loop.start();
    return (): void => loop.stop();
  }, [spin]);
  const rotate = spin.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });
  return (
    <Animated.View style={{ transform: [{ rotate }] }}>
      <CartSpinnerView size={28} lineWidth={2.5} color={T.textDim} />
    </Animated.View>
  );
}

/** 空 / 失敗訊息：垂直 padding 28、13.5、textFaint、置中。 */
function Message(props: { theme: ReferenceUITheme; id: string; label: string }): ReactElement {
  const { theme, id, label } = props;
  return (
    <Text
      testID={id}
      style={{
        textAlign: 'center',
        paddingVertical: 28,
        fontSize: 13.5 * theme.fontScale,
        color: T.textFaint,
      }}
    >
      {label}
    </Text>
  );
}

/** 一列：36 圓形首字頭像 + 暱稱（14.5 bold）+「封鎖於 {time}」（11.5）+「解除封鎖」外框膠囊。 */
function ItemRow(props: {
  theme: ReferenceUITheme;
  item: LBBlockedUser;
  isLast: boolean;
  onUnblock?: (blockId: string) => void;
}): ReactElement {
  const { theme, item, isLast, onUnblock } = props;
  const unblock = text('moderation_blocklist_unblock');
  return (
    <View
      testID={moderationBlockListRow(item.blockId)}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: 12,
        borderBottomWidth: isLast ? 0 : 1,
        borderBottomColor: T.stroke,
      }}
    >
      <View
        style={{
          width: T.avatarSize,
          height: T.avatarSize,
          borderRadius: T.avatarSize / 2,
          backgroundColor: T.bgSunken,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Text style={{ color: T.textDim, fontSize: 14 * theme.fontScale, fontWeight: '700' }}>
          {avatarInitial(item.name)}
        </Text>
      </View>
      <View style={{ width: 12 }} />
      <View style={{ flex: 1 }}>
        <Text numberOfLines={1} style={{ color: theme.text, fontSize: 14.5 * theme.fontScale, fontWeight: '700' }}>
          {item.name}
        </Text>
        <Text style={{ color: T.textFaint, fontSize: 11.5 * theme.fontScale }}>{blockedAtLabel(item.time)}</Text>
      </View>
      <View style={{ width: 12 }} />
      <Pressable
        testID={moderationBlockListUnblock(item.blockId)}
        accessibilityRole="button"
        accessibilityLabel={`${unblock} ${item.name}`}
        onPress={() => onUnblock?.(item.blockId)}
        style={{
          paddingHorizontal: 14,
          paddingVertical: 6,
          borderRadius: 999,
          borderWidth: 1,
          borderColor: T.strokeStrong,
        }}
      >
        <Text style={{ color: theme.text, fontSize: 13 * theme.fontScale, fontWeight: '600' }}>{unblock}</Text>
      </Pressable>
    </View>
  );
}

/** 聯絡提示：bgSunken、圓角 10、`MailGlyph` 16 + 句子（12.5、textDim、信箱加粗）。 */
function ContactHint(props: { theme: ReferenceUITheme; contactEmail?: string }): ReactElement | null {
  const { theme, contactEmail } = props;
  if (contactEmail === undefined || contactEmail.length === 0) return null;
  const [before, email, after] = splitAroundEmail(
    text('moderation_blocklist_contact_hint', { email: contactEmail }),
    contactEmail,
  );
  return (
    <View
      testID={LBTestIDs.moderationBlockListContact}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        marginTop: 12,
        marginHorizontal: 20,
        marginBottom: 6,
        paddingHorizontal: 12,
        paddingVertical: 10,
        borderRadius: 10,
        backgroundColor: T.bgSunken,
      }}
    >
      <MailGlyph size={T.contactIconSize} color={T.textDim} />
      <View style={{ width: 8 }} />
      <Text style={{ flex: 1, color: T.textDim, fontSize: 12.5 * theme.fontScale }}>
        {before}
        {email.length > 0 ? <Text style={{ fontWeight: '700', color: theme.text }}>{email}</Text> : null}
        {after}
      </Text>
    </View>
  );
}

// TermsConsentDialogView — 條款同意對話框（design `LBTermsConsentDialog`，D12；rb-rn-comment-moderation）。
//
// Spec: `reference-ui-rendering/spec.md`（渲染條款同意對話框）。
// Design: `design/templates/minimal/moderation.jsx` `LBTermsConsentDialog`（比照暱稱 / 聯絡商家 modal）：
//   黑 0.55 scrim（點擊＝暫不同意）＋ 置中卡（寬 = 容器 82%、上限 330、圓角 18、padding 24/22/18、gap 12、陰影）。
//   parity iOS `TermsConsentDialogView.swift` / Android `TermsConsentDialogView.kt`。
//
// 條款連結只在 `onOpenTerms` 有值時畫（`termsUrl` 缺值或判定不可開 → 不畫死連結）；內文因字串表是單一純
// 文字 key（無標記），無法局部粗體，整段用 textDim（與 iOS / Android 同一項已記載差異）。

import type { ReactElement } from 'react';
import { Dimensions, Pressable, View } from 'react-native';
import { Text } from '../TightText';

import type { ReferenceUITheme } from '../theme';
import { LBTestIDs } from '../testing/LBTestIDs';
import { lbSafeAreaPaddingStyle, useLBSafeAreaInsets } from '../safearea/LBSafeArea';
import { text, useReferenceUILanguage } from '../i18n';
import { ModerationTokens as T } from './ModerationTokens';

/** PURE：卡片寬度＝容器寬 × 82%，上限 330。 */
export function termsCardWidth(containerWidth: number): number {
  return Math.min(containerWidth * T.termsWidthFraction, T.termsMaxWidth);
}

export interface TermsConsentDialogProps {
  readonly theme: ReferenceUITheme;
  /** 開啟完整條款；`undefined` → 不畫連結。 */
  readonly onOpenTerms?: () => void;
  /** 「同意並繼續」。 */
  readonly onAgree?: () => void;
  /** 「暫不同意」與 scrim 點擊。 */
  readonly onDecline?: () => void;
  /** 容器寬度（測試用；省略 → 取視窗寬）。 */
  readonly containerWidth?: number;
}

/** 條款同意對話框（置中卡）。 */
export function TermsConsentDialogView(props: TermsConsentDialogProps): ReactElement {
  useReferenceUILanguage();
  const safeAreaPadding = lbSafeAreaPaddingStyle(useLBSafeAreaInsets());
  const windowWidth = Dimensions.get('window').width;
  const { theme, onOpenTerms, onAgree, onDecline, containerWidth = windowWidth } = props;
  return (
    <View
      testID={LBTestIDs.moderationTermsDialog}
      style={{
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        alignItems: 'center',
        justifyContent: 'center',
        ...safeAreaPadding,
      }}
    >
      {/* 黑 0.55 scrim — 點擊＝暫不同意。 */}
      <Pressable
        testID={LBTestIDs.moderationTermsScrim}
        accessibilityRole="button"
        accessibilityLabel={text('moderation_terms_decline')}
        onPress={() => onDecline?.()}
        style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.55)' }}
      />
      <View
        style={{
          width: termsCardWidth(containerWidth),
          paddingTop: 24,
          paddingHorizontal: 22,
          paddingBottom: 18,
          borderRadius: T.termsCornerRadius,
          backgroundColor: theme.background,
          shadowColor: '#000000',
          shadowOpacity: 0.3,
          shadowRadius: 30,
          shadowOffset: { width: 0, height: 20 },
          elevation: 24,
        }}
      >
        <Text
          style={{
            textAlign: 'center',
            color: theme.text,
            fontSize: 17 * theme.fontScale,
            fontWeight: '700',
          }}
        >
          {text('moderation_terms_title')}
        </Text>
        <View style={{ height: 12 }} />
        <Text
          style={{
            color: T.textDim,
            fontSize: 13 * theme.fontScale,
            lineHeight: 13 * theme.fontScale * 1.6,
          }}
        >
          {text('moderation_terms_body')}
        </Text>
        {onOpenTerms !== undefined ? (
          <>
            <View style={{ height: 12 }} />
            <Pressable
              testID={LBTestIDs.moderationTermsLink}
              accessibilityRole="link"
              accessibilityLabel={text('moderation_terms_link')}
              onPress={onOpenTerms}
            >
              <Text
                style={{
                  textAlign: 'center',
                  color: theme.accent,
                  fontSize: 13 * theme.fontScale,
                  fontWeight: '600',
                  textDecorationLine: 'underline',
                }}
              >
                {text('moderation_terms_link')}
              </Text>
            </Pressable>
          </>
        ) : null}
        <View style={{ height: 12 }} />
        <Pressable
          testID={LBTestIDs.moderationTermsAgree}
          accessibilityRole="button"
          accessibilityLabel={text('moderation_terms_agree')}
          onPress={() => onAgree?.()}
          style={{ paddingVertical: 12, borderRadius: 10, backgroundColor: theme.accent, alignItems: 'center' }}
        >
          <Text style={{ color: '#FFFFFF', fontSize: 15 * theme.fontScale, fontWeight: '700' }}>
            {text('moderation_terms_agree')}
          </Text>
        </Pressable>
        <View style={{ height: 12 }} />
        <Pressable
          testID={LBTestIDs.moderationTermsDecline}
          accessibilityRole="button"
          accessibilityLabel={text('moderation_terms_decline')}
          onPress={() => onDecline?.()}
          style={{ paddingVertical: 10, alignItems: 'center' }}
        >
          <Text style={{ color: T.textDim, fontSize: 14 * theme.fontScale, fontWeight: '600' }}>
            {text('moderation_terms_decline')}
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

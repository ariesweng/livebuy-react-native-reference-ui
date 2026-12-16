// ModerationTokens — 留言檢舉與封鎖四個畫面共用的設計 token（rb-rn-comment-moderation）。
//
// Design: `design/templates/minimal/moderation.jsx`（claude-design-sync.md D12）。顏色皆為設計稿
// `theme.surface.*` 的固定字面值（與 `ContactMerchantModalView` / `AuthGateModalView` 同一份 light
// mode），不隨 theme 解析；accent / text / background 來自解析後的 `ReferenceUITheme`。
// 與 iOS `ModerationTokens.swift` / Android `ModerationTokens.kt` 逐項同值。

export const ModerationTokens = {
  /** `theme.surface.textDim`。 */
  textDim: '#6B6775',
  /** `theme.surface.textFaint`。 */
  textFaint: '#B6B2BE',
  /** `theme.surface.stroke`（hairline 分隔線 / 輸入框邊框）。 */
  stroke: '#ECEAF0',
  /** `theme.surface.strokeStrong`（單選圈 / 外框鈕邊框 / 停用鈕底 / 抓取手把）。 */
  strokeStrong: '#D8D5DE',
  /** `theme.surface.bgSunken`（預覽框 / 取消鈕 / 輸入框 / 聯絡提示底色）。 */
  bgSunken: '#F4F4F6',
  /** 設計稿封鎖列的危險色（與 `CartToastView` 的 `DANGER` 同值）。 */
  danger: '#EB6E5F',

  // Long-press menu (`LBChatActionSheet`)
  rowVerticalPadding: 14,
  rowHorizontalPadding: 20,
  rowGap: 12,
  rowFontSize: 15,
  rowIconSize: 18,
  previewCornerRadius: 10,
  cancelCornerRadius: 10,

  // Report reason (`LBReportReasonSheet`)
  radioSize: 20,
  radioDotSize: 10,
  radioStrokeWidth: 2,
  reasonFontSize: 14.5,
  noteCornerRadius: 10,
  noteFontSize: 13,
  noteCounterFontSize: 11,
  /** 補充說明輸入區的內容高度（design `rows={3}` × 約 16 行高）。 */
  noteTextHeight: 48,
  submitCornerRadius: 10,

  // Terms dialog (`LBTermsConsentDialog`)
  termsWidthFraction: 0.82,
  termsMaxWidth: 330,
  termsCornerRadius: 18,

  // Block list (`LBBlockListSheet`)
  avatarSize: 36,
  blockListMinHeight: 120,
  contactIconSize: 16,
  /** 更多選單第 3 格的 glyph 尺寸（design `Icons.block size={20}`）。 */
  moreMenuIconSize: 20,

  // Sheet height caps (design `LBPBottomSheet heightPct`)
  chatActionCap: 0.34,
  reportReasonCap: 0.78,
  blockListCap: 0.52,

  /** 長按門檻（design `setTimeout(…, 450)`）。 */
  longPressMillis: 450,
  /** outcome toast 顯示時間（與加購 toast 同為 ~1.8s）。 */
  toastMillis: 1800,
  /** toast 離底距離（與 `ProductSheetsView` 加購 toast 同為 96）。 */
  toastBottom: 96,
} as const;

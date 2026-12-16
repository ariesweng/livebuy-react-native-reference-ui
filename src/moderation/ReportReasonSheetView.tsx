// ReportReasonSheetView — 檢舉理由畫面（design `LBReportReasonSheet`，D12；rb-rn-comment-moderation）。
//
// Spec: `reference-ui-rendering/spec.md`（渲染檢舉理由畫面）。
// Design: `design/templates/minimal/moderation.jsx` `LBReportReasonSheet` / `screens.jsx` `live_report_reason`
//   （`LBPBottomSheet heightPct={78}`）。parity iOS `ReportReasonSheetView.swift` / Android `ReportReasonSheetView.kt`。
//
// 理由清單與標籤取自 `template.moderation.reportReasons`（後端已依語系翻譯）——**不走字串表**。選中的理由與
// 補充說明是這個畫面自己的暫存狀態（送出時才一次轉發給 view-model）；送出中（`submitting`）送出鈕顯示
// 「送出中…」並停用，已選理由與補充說明保持不重置。補充說明上限 200 字（code point 計，與 core 截斷一致）。

import { useState } from 'react';
import type { ReactElement } from 'react';
import { Pressable, TextInput, View } from 'react-native';
import { Text } from '../TightText';

import type { LBModerationReportReason } from 'livebuy-react-native';

import type { ReferenceUITheme } from '../theme';
import { LBTestIDs, moderationReportReason } from '../testing/LBTestIDs';
import { text, useReferenceUILanguage } from '../i18n';
import { NOTE_LIMIT, canSubmitReport, clampNote, noteLength } from './ModerationModel';
import { ModerationSheetHeader, ModerationSheetScaffold } from './ModerationSheetScaffold';
import { ModerationTokens as T } from './ModerationTokens';

export interface ReportReasonSheetProps {
  readonly theme: ReferenceUITheme;
  /** 後端回的理由清單（id 固定 1~5，label 已依語系翻譯）。 */
  readonly reasons: readonly LBModerationReportReason[];
  /** 聯絡信箱；缺值 / 空字串 → 不畫提示列（不捏造信箱）。 */
  readonly contactEmail?: string;
  /** 送出中：送出鈕顯示「送出中…」並停用。 */
  readonly submitting?: boolean;
  /** 初始選中的理由 id（預設無；snapshot / 測試用）。 */
  readonly initialReason?: number | null;
  /** 初始補充說明（預設空；snapshot / 測試用）。 */
  readonly initialNote?: string;
  /** 送出：（理由 id、去頭尾空白的補充說明）。 */
  readonly onSubmit?: (reason: number, note: string) => void;
  readonly onClose?: () => void;
}

/** 檢舉理由 sheet。 */
export function ReportReasonSheetView(props: ReportReasonSheetProps): ReactElement {
  useReferenceUILanguage();
  const {
    theme,
    reasons,
    contactEmail,
    submitting = false,
    initialReason = null,
    initialNote = '',
    onSubmit,
    onClose,
  } = props;
  const [selected, setSelected] = useState<number | null>(initialReason);
  const [note, setNote] = useState<string>(initialNote);

  const body = (
    <View style={{ paddingHorizontal: 20 }}>
      {reasons.map((reason) => (
        <ReasonRow
          key={reason.id}
          theme={theme}
          reason={reason}
          on={selected === reason.id}
          onSelect={() => setSelected(reason.id)}
        />
      ))}
      <NoteBox theme={theme} note={note} onChange={(value) => setNote(clampNote(value))} />
    </View>
  );

  const can = canSubmitReport(selected, submitting);
  const footer = (
    <View style={{ paddingHorizontal: 20, paddingTop: 14, paddingBottom: 6 }}>
      <SubmitButton
        theme={theme}
        can={can}
        submitting={submitting}
        onTap={() => {
          if (!can || selected === null) return;
          onSubmit?.(selected, note.trim());
        }}
      />
      {contactEmail !== undefined && contactEmail.length > 0 ? (
        <Text
          testID={LBTestIDs.moderationReportContact}
          style={{
            marginTop: 10,
            textAlign: 'center',
            fontSize: 11.5 * theme.fontScale,
            color: T.textFaint,
          }}
        >
          {text('moderation_report_contact_hint', { email: contactEmail })}
        </Text>
      ) : null}
    </View>
  );

  return (
    <ModerationSheetScaffold
      testID={LBTestIDs.moderationReportSheet}
      theme={theme}
      capFraction={T.reportReasonCap}
      header={<ModerationSheetHeader theme={theme} title={text('moderation_report_title')} onClose={onClose} />}
      body={body}
      footer={footer}
    />
  );
}

/** 單選列：20 圈（2 邊框；選中 accent 邊 + 10 實心 accent 點）+ 標籤（14.5，選中 bold）。 */
function ReasonRow(props: {
  theme: ReferenceUITheme;
  reason: LBModerationReportReason;
  on: boolean;
  onSelect: () => void;
}): ReactElement {
  const { theme, reason, on, onSelect } = props;
  return (
    <Pressable
      testID={moderationReportReason(reason.id)}
      accessibilityRole="radio"
      accessibilityLabel={reason.label}
      accessibilityState={{ selected: on }}
      onPress={onSelect}
      style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 12, paddingHorizontal: 4 }}
    >
      <View
        style={{
          width: T.radioSize,
          height: T.radioSize,
          borderRadius: T.radioSize / 2,
          borderWidth: T.radioStrokeWidth,
          borderColor: on ? theme.accent : T.strokeStrong,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {on ? (
          <View
            style={{
              width: T.radioDotSize,
              height: T.radioDotSize,
              borderRadius: T.radioDotSize / 2,
              backgroundColor: theme.accent,
            }}
          />
        ) : null}
      </View>
      <View style={{ width: 12 }} />
      <Text
        style={{
          flex: 1,
          color: theme.text,
          fontSize: T.reasonFontSize * theme.fontScale,
          fontWeight: on ? '700' : '500',
        }}
      >
        {reason.label}
      </Text>
    </Pressable>
  );
}

/** 補充說明：3 列高、bgSunken、1 stroke、圓角 10、13；右下 11 的「n/200」計數。 */
function NoteBox(props: {
  theme: ReferenceUITheme;
  note: string;
  onChange: (value: string) => void;
}): ReactElement {
  const { theme, note, onChange } = props;
  return (
    <View
      style={{
        marginTop: 8,
        borderRadius: T.noteCornerRadius,
        borderWidth: 1,
        borderColor: T.stroke,
        backgroundColor: T.bgSunken,
      }}
    >
      <TextInput
        testID={LBTestIDs.moderationReportNote}
        value={note}
        onChangeText={onChange}
        multiline
        placeholder={text('moderation_report_note_placeholder')}
        placeholderTextColor={T.textFaint}
        style={{
          height: T.noteTextHeight,
          marginTop: 10,
          marginHorizontal: 12,
          marginBottom: 22,
          padding: 0,
          textAlignVertical: 'top',
          fontSize: T.noteFontSize * theme.fontScale,
          color: theme.text,
        }}
      />
      <Text
        testID={LBTestIDs.moderationReportNoteCounter}
        style={{
          position: 'absolute',
          right: 10,
          bottom: 8,
          fontSize: T.noteCounterFontSize * theme.fontScale,
          color: T.textFaint,
        }}
      >
        {`${noteLength(note)}/${NOTE_LIMIT}`}
      </Text>
    </View>
  );
}

/** 送出鈕：全寬、圓角 10、bold 15；未選理由 / 送出中停用（strokeStrong 底、textFaint 字）。 */
function SubmitButton(props: {
  theme: ReferenceUITheme;
  can: boolean;
  submitting: boolean;
  onTap: () => void;
}): ReactElement {
  const { theme, can, submitting, onTap } = props;
  const label = submitting ? text('moderation_report_submitting') : text('moderation_report_submit');
  return (
    <Pressable
      testID={LBTestIDs.moderationReportSubmit}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !can }}
      disabled={!can}
      onPress={onTap}
      style={{
        paddingVertical: 12,
        borderRadius: T.submitCornerRadius,
        backgroundColor: can ? theme.accent : T.strokeStrong,
        alignItems: 'center',
      }}
    >
      <Text style={{ color: can ? '#FFFFFF' : T.textFaint, fontSize: 15 * theme.fontScale, fontWeight: '700' }}>
        {label}
      </Text>
    </Pressable>
  );
}

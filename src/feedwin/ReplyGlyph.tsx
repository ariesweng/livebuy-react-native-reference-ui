import type { ReactElement } from 'react';
import Svg, { Path } from 'react-native-svg';

// MARK: - ReplyGlyph — self-drawn filled reply arrow (design `Icons.reply`)
//
// Spec: `reference-ui-rendering/spec.md` (rb-rn-chat-ai-tag-reply-line, design D11 in
// `design/contract/claude-design-sync.md`). The chat quote line (host reply / AI reply / greeting)
// starts with this glyph, drawn at 9 in the quote grey `#A0A0A0`.
//
// The path is copied verbatim from `design/shared/icons.jsx` `Icons.reply` — Font Awesome 5 solid
// `fa-reply`, `viewBox="0 0 512 512"`, filled, no stroke. The source path only uses L / C / V / l / c
// commands (no arc), so `icon-authoring.md` rule 1 needs no conversion. Drawn with
// `react-native-svg` like every other glyph in this package (NOT a `View` / `borderWidth` hack).
//
// Pure presentation: only `color` / `size` props, no state.

/** `Icons.reply` path data, verbatim from `design/shared/icons.jsx`. Exported for the parity test. */
export const REPLY_GLYPH_PATH =
  'M8.309 189.836L184.313 37.851C199.719 24.546 224 35.347 224 56.015v80.053c160.629 1.839 288 34.032 288 186.258 0 61.441-39.581 122.309-83.333 154.132-13.653 9.931-33.111-2.533-28.077-18.631 45.344-145.012-21.507-183.51-176.59-185.742V360c0 20.7-24.3 31.453-39.687 18.164l-176.004-152c-11.071-9.562-11.086-26.753 0-36.328z';

export interface ReplyGlyphProps {
  readonly color: string;
  readonly size?: number;
}

/** The design's filled reply-arrow glyph. Default size 9 — the chat quote line's size (D11). */
export function ReplyGlyph(props: ReplyGlyphProps): ReactElement {
  const { color, size = 9 } = props;
  return (
    <Svg width={size} height={size} viewBox="0 0 512 512" fill={color} stroke="none">
      <Path d={REPLY_GLYPH_PATH} />
    </Svg>
  );
}

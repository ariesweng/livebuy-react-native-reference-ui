// BlockGlyph — self-drawn outline "block" (circle + slash) glyph (design `Icons.block`).
//
// Spec: `reference-ui-rendering/spec.md` (rb-rn-comment-moderation).
// Design: `design/shared/icons.jsx` `block` (24px viewBox, stroke 1.8, round cap/join, fill none):
//   <circle cx="12" cy="12" r="8.5" /><path d="M6 6l12 12" />
//
// Drawn with `react-native-svg` (peer dependency, same technique as `MailGlyph` / `PersonGlyph`):
// a REAL `<Circle>` element (not an arc path — `design/contract/icon-authoring.md` rule 1: no arc
// commands) + a straight stroked path. No `View` + `borderWidth` construction, so there is no
// "borderWidth × 2 vs container" hollow-collapse risk. Rule 2 (smallest real size): rendered at
// 18 (long-press menu row) and 20 (更多選單第 3 格) — stroke 1.8 / 24 viewBox → 1.35 / 1.5 px.
//
// Pure presentation: only `color` / `size` props, no state.

import type { ReactElement } from 'react';
import Svg, { Circle, Path } from 'react-native-svg';

export interface BlockGlyphProps {
  readonly color: string;
  readonly size?: number;
}

/** The design's outline block glyph, hand-drawn to match `Icons.block`. Default size 24
 *  (design viewBox). */
export function BlockGlyph(props: BlockGlyphProps): ReactElement {
  const { color, size = 24 } = props;
  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {/* Ring (design `<circle cx=12 cy=12 r=8.5/>`). */}
      <Circle cx={12} cy={12} r={8.5} />
      {/* Slash (design `<path d="M6 6l12 12"/>`, written absolute: M6 6 L18 18). */}
      <Path d="M6 6L18 18" />
    </Svg>
  );
}

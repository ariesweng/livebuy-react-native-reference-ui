// rb-rn-scaffold — reference-ui theme model + resolver (PURE TypeScript).
//
// Parity source: flutter-reference-ui/lib/src/reference_ui_theme.dart
// (ReferenceUITheme + ReferenceUIThemeResolver, merge precedence host > core >
// minimal) and iOS/Android `ReferenceUIThemeResolver`. RN consumes hex strings
// directly (unlike Flutter's `Color` objects), so colors are kept as `#RRGGBB`
// strings.
//
// NO react / react-native imports — this is platform-agnostic theme logic,
// reliably testable in a plain node environment.
//
// Layer rule: reference-ui (this package) -> template (livebuy-react-native-ui)
//   -> core (livebuy-react-native). Type-only imports keep the one-way dep
//   purely structural.

import type { LBSdkTheme } from 'livebuy-react-native';
import type { LBUIOptions } from 'livebuy-react-native-ui';

/**
 * Resolved theme consumed by reference-ui surfaces. Colors are `#RRGGBB`
 * hex strings (RN style props accept hex directly).
 */
export interface ReferenceUITheme {
  accent: string;
  background: string;
  text: string;
  cornerRadius: number;
  fontScale: number;
}

/**
 * The minimal-palette default (source `design/templates/minimal/*.jsx`).
 * Same values as the iOS / Android / Flutter reference-ui scaffolds.
 */
export const MINIMAL_PALETTE: ReferenceUITheme = {
  accent: '#F03246',
  text: '#15131A',
  background: '#FFFFFF',
  cornerRadius: 12,
  fontScale: 1.0,
};

/**
 * Validate + normalize a hex color string to `#RRGGBB` (uppercase).
 * Accepts `#RRGGBB` / `RRGGBB` and the 3-digit shorthand `#RGB` / `RGB`
 * (expanded to 6 digits). Malformed / empty / nullish → `null`
 * (so the resolver falls through to the next precedence source).
 *
 * Mirrors the iOS / Android / Flutter `colorFromHex` contract.
 */
export function colorFromHex(hex: string | null | undefined): string | null {
  if (hex == null) return null;
  const trimmed = hex.trim();
  if (trimmed.length === 0) return null;
  let body = trimmed.startsWith('#') ? trimmed.slice(1) : trimmed;
  // Expand 3-digit shorthand (#RGB → #RRGGBB), like iOS / Android / Flutter.
  if (body.length === 3) {
    body = body
      .split('')
      .map((c) => `${c}${c}`)
      .join('');
  }
  if (!/^[0-9a-fA-F]{6}$/.test(body)) return null;
  return `#${body.toUpperCase()}`;
}

/**
 * Pure, side-effect-free theme resolver.
 *
 * Field-wise merge with precedence **host > core > minimal**
 * (`hostOptions?.theme?.X ?? coreTheme?.X ?? minimal`). This theme order is
 * deliberately the reverse of the view-model layer's `ConfigMerger`; the
 * "backend config wins" rule for other settings is unaffected.
 *
 * Core `LBSdkTheme` only carries `primaryColor` (→ accent) and `fontScale`;
 * `background` / `text` / `cornerRadius` are not overridable by core/host
 * (same as the other platforms) and always come from the minimal palette.
 */
export const ReferenceUIThemeResolver = {
  resolve(args: {
    coreTheme?: LBSdkTheme | null;
    hostOptions?: LBUIOptions | null;
  }): ReferenceUITheme {
    const { coreTheme, hostOptions } = args;
    const accent =
      colorFromHex(hostOptions?.theme?.primaryColor) ??
      colorFromHex(coreTheme?.primaryColor) ??
      MINIMAL_PALETTE.accent;
    const fontScale =
      hostOptions?.theme?.fontScale ?? coreTheme?.fontScale ?? MINIMAL_PALETTE.fontScale;
    return {
      accent,
      background: MINIMAL_PALETTE.background,
      text: MINIMAL_PALETTE.text,
      cornerRadius: MINIMAL_PALETTE.cornerRadius,
      fontScale,
    };
  },
};

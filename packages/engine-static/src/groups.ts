import type { StyleGroup } from "@fe-verdict/schema";

/** CSS 속성 → 스타일 속성군 (functional-spec/style.md §2.2, configuration.md property_levels) */
export function groupOf(property: string): StyleGroup {
  const p = property.toLowerCase();
  if (/(^|-)color$|^background(-color)?$|^fill$|^stroke$|^outline-color$|^accent-color$|^caret-color$/.test(p))
    return "color";
  if (/^(font|line-height|letter-spacing|text-indent|word-spacing)/.test(p)) return "typography";
  if (/radius|shadow|^border(-\w+)?-width$|^outline-width$|^opacity$|^z-index$/.test(p)) return "decoration";
  if (/^(width|height|min-|max-|inline-size|block-size|flex-basis|aspect-ratio)/.test(p)) return "layout_size";
  if (/^(padding|margin|gap|row-gap|column-gap|inset|top|right|bottom|left|scroll-[mp])/.test(p)) return "spacing";
  return "other";
}

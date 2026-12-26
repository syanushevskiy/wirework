/**
 * The words the add-widget card and the widget editor share (doc/ADR/0026-customization-ux.md "Adding a widget"):
 * a widget's name as a person reads it, and what the form still needs, said in the form's own section words.
 */
import type { FormGap } from "@wirework/builder";

/**
 * The class every confirmation toast carries: a toast only TELLS — it has no control of its own —, so it lets the
 * pointer through to whatever is under it (styles.css), never in the way of the next press or drag.
 */
export const TOAST = "ww-toast";

/**
 * A widget's name as a person reads it: its type without the library's prefix, dashes as spaces, the first letter
 * up — "antd-infinite-table" is "Infinite table", "status-badge" is "Status badge".
 */
export function widgetTitle(type: string): string {
  const words = type.replace(/^antd-/, "").replace(/-/g, " ");
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/** One thing still needed, in words that point at where to do it. */
export function gapText(gap: FormGap): string {
  switch (gap.kind) {
    case "setting":
      return `the setting “${gap.name}”`;
    case "items":
      return `named entries for “${gap.name}”`;
    case "input":
      return `where “${gap.name}” comes from (Data it reads)`;
    case "reaction":
      return `what happens on “${gap.name}”`;
    case "action":
      return `the details of the action called on “${gap.name}”`;
    case "condition":
      return "a condition that is not finished (Show when)";
  }
}

/** The whole line: "Still needed: the setting “text”, what happens on “refresh”." — undefined when nothing is. */
export const stillNeeded = (gaps: readonly FormGap[]): string | undefined =>
  gaps.length === 0 ? undefined : `Still needed: ${gaps.map(gapText).join(", ")}.`;

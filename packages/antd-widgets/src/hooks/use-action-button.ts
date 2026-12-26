/**
 * The standard `button` — a row action's and a toolbar item's — and a row's
 * standard `menu` (use-more-menu.ts)
 * (doc/ADR/0031-row-selection-and-bulk-actions.md): its `params` read as the
 * contract says. A page's check refuses a table whose button is described
 * wrongly (the contract's `toolbar` and `rowActions` hold a `button` to
 * these schemas). This second reading is still needed: it is what APPLIES
 * THE DEFAULTS (`danger`, `pinned`, `needsSelection` — the contract's check
 * validates and changes nothing), and it covers a table mounted outside any
 * check: params the contract refuses show no button, and the console says
 * why — once.
 */
import { useMemo, useState } from "react";
import type { z } from "zod";

/**
 * Whether a button's QUESTION is open (`confirm`). A row's button is in view only under the pointer — and the
 * pointer leaves the row for the question: while it is asked the button says it is pinned, so the question points
 * at something.
 */
export function useAsking(): { asking: boolean; setAsking: (open: boolean) => void } {
  const [asking, setAsking] = useState(false);
  return { asking, setAsking };
}

/** A schema of a button's params: what it reads is anything (configuration), what it gives is the button. */
type ParamsSchema<Button> = z.ZodType<Button, z.ZodTypeDef, unknown>;

const warned = new Set<string>();

/** Once per message (see use-table-cell.ts: a runtime name has no boot-time report to land in). */
function warnOnce(message: string): void {
  if (warned.has(message)) return;
  warned.add(message);
  // eslint-disable-next-line no-console -- configuration read at runtime has no boot-time report to land in
  console.warn(message);
}

export function useActionButton<Button>(
  schema: ParamsSchema<Button>,
  params: Record<string, unknown>,
  /** The standard name the params are of: what the console says was left out. */
  name = "button",
): Button | undefined {
  return useMemo(() => {
    const read = schema.safeParse(params);
    if (read.success) return read.data;
    const [issue] = read.error.issues;
    warnOnce(`table: a "${name}" is left out — ${issue?.path.join(".") ?? ""}: ${issue?.message ?? "invalid params"}`);
    return undefined;
  }, [schema, params, name]);
}

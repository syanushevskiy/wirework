/**
 * The GRID table (@wirework/ag-grid) as this host registers it: the
 * package's LAZY definition, given the application's pieces — its cells,
 * toolbar items, row actions and menu filters — with its loader put through
 * the demo's request tracking (`loadedCode`), so a scenario waits for the
 * grid's code like for a server's answer and can read that it arrived
 * (`wirework.loaded()`).
 */
import { AG_GRID_TABLE_TYPE, gridTableContract, loadAgGridTable } from "@wirework/ag-grid";
import { implementContract } from "@wirework/react";
import type { Pieces } from "@wirework/schema";
import { loadedCode } from "../api/requests";

export function gridTable(pieces: Pieces) {
  const load = loadAgGridTable({ pieces });
  return implementContract(gridTableContract, {
    type: AG_GRID_TABLE_TYPE,
    load: () => loadedCode(AG_GRID_TABLE_TYPE, load),
    placeholder: { minHeight: "12rem" },
  });
}

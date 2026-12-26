/** The piece: a widget of the application's own — its contract and the definition that implements it. */
import { defineWidgetPiece } from "@wirework/engine";
import { implementContract } from "@wirework/react";
import { statusBadgeContract } from "./contract";
import { StatusBadge } from "./status-badge";

export default defineWidgetPiece({
  contract: statusBadgeContract,
  definition: implementContract(statusBadgeContract, {
    type: "status-badge",
    preview: {
      seed: { preview: { state: "Success" } },
      viewModel: { inputs: { state: "preview.state" }, prefix: "Run: " },
    },
    component: StatusBadge,
  }),
});

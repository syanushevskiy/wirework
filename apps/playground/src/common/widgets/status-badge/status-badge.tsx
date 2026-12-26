/**
 * The application's own implementation of its own contract (status-badge),
 * rendered as an antd Tag. Render-only: logic in use-status-badge.
 */
import { Tag } from "antd";
import type { ContractProps } from "@wirework/schema";
import { statusBadgeContract } from "./contract";
import { useStatusBadge } from "./use-status-badge";

export function StatusBadge({ viewModel, store }: ContractProps<typeof statusBadgeContract>) {
  const { state, text } = useStatusBadge(
    store,
    viewModel.inputs.state,
    statusBadgeContract.io.inputs.state.default,
    viewModel.prefix,
  );
  return (
    <Tag data-testid="status-badge" data-state={state}>
      {text}
    </Tag>
  );
}

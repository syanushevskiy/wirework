/**
 * The piece: the page's own widget — a DOCUMENT to read (contract.ts). The
 * page "AI instructions" shows the application's instructions for an AI
 * agent in it; it knows nothing of them — any Markdown text at its port is
 * drawn the same.
 */
import { defineWidgetPiece } from "@wirework/engine";
import { implementContract } from "@wirework/react";
import { documentContract } from "./contract";
import { DocumentReader } from "./document";

export default defineWidgetPiece({
  contract: documentContract,
  definition: implementContract(documentContract, { type: "ai-document", component: DocumentReader }),
});

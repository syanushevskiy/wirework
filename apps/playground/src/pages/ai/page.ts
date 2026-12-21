/**
 * The application's INSTRUCTIONS FOR AN AI AGENT, to read and to download
 * (doc/ADR/0032-ai-instructions.md): the text `pnpm ai:instructions` writes
 * into `doc/ai/`, made here by the running application from what it has
 * registered — for anybody, with no page's file in it.
 */
import { demoPageData } from "@wirework/view-data-models-examples";
import { definePage } from "@app/services";

export default definePage({ initialState: () => demoPageData.ai });

import { z } from "zod";
import { defineAction } from "@app/services";

const runId = z.string().min(1);

export default defineAction({
  name: "runs/open-selected",
  description: "Open the page of the run at pagination.selected (nothing happens while none is selected)",
  uses: ["navigator"],
  handler:
    ({ navigator }) =>
    ({ store }) => {
      const id = store.getAs("pagination.selected", runId);
      if (id !== undefined) navigator.go(`/demo/runs/${encodeURIComponent(id)}`);
    },
});

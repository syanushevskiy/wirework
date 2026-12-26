import { defineTableMenuFilter } from "@wirework/ag-grid";
import { FailedOnlyFilter } from "./failed-only-filter";

export default defineTableMenuFilter({
  name: "failed-only",
  description: "A switch “Only failed runs”: the Status filtered by Failed alone",
  component: FailedOnlyFilter,
});

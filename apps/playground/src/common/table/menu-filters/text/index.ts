import { defineTableMenuFilter } from "@wirework/ag-grid";
import { AppTextFilter } from "./text-filter";

export default defineTableMenuFilter({
  name: "common-text",
  replaces: "text",
  description: "The application's own text filter, in the standard one's place in the filters menu",
  component: AppTextFilter,
});

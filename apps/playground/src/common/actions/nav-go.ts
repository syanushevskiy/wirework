/**
 * Navigation as an ACTION: a page never touches the router. A reaction
 * names `nav/go` and where to go; the HOST owns the router and the action
 * is given its `navigator` (doc/ADR/0005-actions.md). It only ever goes to
 * an address of the application (appPathSchema): never another origin.
 */
import { appPathSchema } from "@wirework/widget-contracts";
import { defineAction } from "@app/services";

export default defineAction({
  name: "nav/go",
  description: 'Open another page: with { to: "/demo/pagination" }',
  uses: ["navigator"],
  handler:
    ({ navigator }) =>
    ({ args }) => {
      const to = appPathSchema.safeParse(args["to"]);
      if (!to.success) throw new Error('nav/go needs with: { to: "/a/path" }');
      navigator.go(to.data);
    },
});

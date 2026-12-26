/**
 * The roles the user holds are a LIST (app.user.roles,
 * doc/ADR/0012-roles.md): "has the role" reads it — "is one of" and
 * "equals" are for a single value and do not apply to the list.
 */
import { z } from "zod";
import { definePredicate } from "@wirework/engine";

export default definePredicate({
  name: "user/has-role",
  description: "The list of roles at the path contains the given role name (for app.user.roles)",
  phrase: "has the role",
  argument: z.string().min(1),
  test: (roles, role: string) => Array.isArray(roles) && roles.includes(role),
});

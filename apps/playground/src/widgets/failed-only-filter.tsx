/**
 * A filter of this application's OWN for the grid table's filters menu,
 * registered as `failed-only`: one switch, "Only failed runs". It is what a
 * standard filter cannot be — a control that is not a list, a text or a
 * period — and all it may do is what every menu filter may: read what the
 * table is filtered by and change one property's choice. On, the Status is
 * filtered by "Failed" alone; off, by nothing — so it shows on while that is
 * exactly what the Status is filtered by, whoever chose it (the column's own
 * header does the same).
 */
import { Switch } from "antd";
import type { MenuFilterProps } from "@wirework/ag-grid";

const PROPERTY = "state";
const FAILED = "Failed";

export function FailedOnlyFilter({ choice, choose }: MenuFilterProps) {
  const chosen = choice.filterIn[PROPERTY] ?? [];
  const on = chosen.length === 1 && chosen[0] === FAILED;
  return (
    <label data-testid="failed-only-filter" data-on={on}>
      <Switch
        size="small"
        checked={on}
        aria-label="Only failed runs"
        onChange={(checked) => choose(PROPERTY, { kind: "values", values: checked ? [FAILED] : [] })}
      />
      <span>Only failed runs</span>
    </label>
  );
}

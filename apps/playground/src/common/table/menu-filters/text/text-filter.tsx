/**
 * The application's OWN text filter of the filters menu, in the standard
 * `text`'s place — here the standard one in a box that says whose it is.
 */
import { TextMenuFilter, type MenuFilterProps } from "@wirework/ag-grid";

export function AppTextFilter(props: MenuFilterProps) {
  return (
    <span data-host-filter="text">
      <TextMenuFilter {...props} />
    </span>
  );
}

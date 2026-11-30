/**
 * The blank space around the infinite table's ROW WINDOW
 * (doc/ADR/0007-row-window-and-header-filters.md): antd renders the window's rows into a table
 * body of ours, which puts a blank row as tall as the rows above the window
 * before them and one as tall as the rows below after them — so the
 * scrollbar and the end of the list are where every row rendered would put
 * them. The body is ONE stable component (a new one per scroll would
 * remount every row); the space reaches it through a context the widget
 * provides. Render-only: the numbers come from useRowWindow.
 */
import { createContext, useContext, type HTMLAttributes } from "react";
import type { TableProps } from "antd";
import type { RenderedRow } from "../hooks/use-table-rows";

export interface RowSpace {
  /** Blank space above and below the rendered rows, px. */
  above: number;
  below: number;
  /** How many columns a blank row spans. */
  columns: number;
  /**
   * The places of the window whose rows are ON THEIR WAY (a windowed list that does not hold them yet): how many
   * before the rows rendered and after them, how tall one is, and what each says. Absent: such places are blank.
   */
  loading?: { before: number; after: number; rowHeight: number; text: string } | undefined;
}

const NO_SPACE: RowSpace = { above: 0, below: 0, columns: 1 };
const RowSpaceContext = createContext<RowSpace>(NO_SPACE);
export const RowSpaceProvider = RowSpaceContext.Provider;

/** A blank row as tall as the rows it stands in for; nothing when there are none. */
function Spacer({ height, place, columns }: { height: number; place: "above" | "below"; columns: number }) {
  if (height <= 0) return null;
  return (
    <tr className="ww-infinite-table__spacer" data-spacer={place} aria-hidden style={{ height }}>
      <td colSpan={columns} />
    </tr>
  );
}

/**
 * A row in place of each row the list does not hold yet: exactly as tall as a row, saying so in one line that stays
 * at the left while the columns scroll. Hidden from a screen reader as the blank space it stands in is: two dozen
 * rows reading the same words are noise, and the table's `loading` is what says a fetch is on.
 */
function LoadingRows({
  count,
  rowHeight,
  text,
  columns,
}: {
  count: number;
  rowHeight: number;
  text: string;
  columns: number;
}) {
  return Array.from({ length: count }, (_, at) => (
    <tr
      key={at}
      className="ww-infinite-table__loading"
      data-testid="table-loading-row"
      aria-hidden
      style={{ height: rowHeight }}
    >
      <td colSpan={columns}>
        <span className="ww-infinite-table__loading-text">{text}</span>
      </td>
    </tr>
  ));
}

function SpacedBody({ children, ...rest }: HTMLAttributes<HTMLTableSectionElement>) {
  const { above, below, columns, loading } = useContext(RowSpaceContext);
  return (
    <tbody {...rest}>
      <Spacer height={above} place="above" columns={columns} />
      {loading === undefined ? null : <LoadingRows {...loading} count={loading.before} columns={columns} />}
      {children}
      {loading === undefined ? null : <LoadingRows {...loading} count={loading.after} columns={columns} />}
      <Spacer height={below} place="below" columns={columns} />
    </tbody>
  );
}

/** antd's `components` for a table whose body is a window of its rows. */
export const SPACED_BODY: NonNullable<TableProps<RenderedRow>["components"]> = { body: { wrapper: SpacedBody } };

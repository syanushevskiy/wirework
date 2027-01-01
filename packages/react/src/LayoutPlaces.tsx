/**
 * Where a layout's widgets will stand, drawn while the library that places them is on its way
 * (doc/ADR/0018-lazy-widgets.md): a quiet block per widget, or per pane of tabs, and the height of the whole, so that
 * nothing on the page moves when the library arrives. The engine says both from the template (`places`); render-only.
 */

/** A box as CSS lengths, measured from the layout's own corner. */
export interface Place {
  /** One of its own among the places: the cell's id where a cell has a place to itself. */
  id: string;
  left: string;
  top: string;
  width: string;
  height: string;
}

export interface LayoutPlacesOf {
  /** How high the layout will be: a CSS length. */
  height: string;
  cells: readonly Place[];
}

export function LayoutPlaces({ places }: { places?: LayoutPlacesOf | undefined }) {
  // An engine that says nothing gets one block of the height a loading widget has.
  if (places === undefined) return <div className="ww-cell-loading" />;
  return (
    // Computed from the template: the inline styles the guidelines allow.
    <div className="ww-layout-places" style={{ height: places.height }}>
      {places.cells.map(({ id, ...box }) => (
        <div key={id} className="ww-layout-place" data-testid="layout-place" data-place={id} style={box} />
      ))}
    </div>
  );
}

# @wirework/engine-flexlayout

The FlexLayout layout engine for Wirework: docking tabs and split panes,
each cell a tab. Peers: `react`, `react-dom`.

```ts
import { flexLayoutEngine } from "@wirework/engine-flexlayout";
import "@wirework/engine-flexlayout/styles.css";
layoutEngines.register(flexLayoutEngine); // page templates use engine: "flexlayout"
```

The template holds the library's model document; a drag while editing
reports the whole document as the change. An added cell is a new tab of the
first group of tabs, and `spotFor` says so. Exports: `flexLayoutEngine`, the
template schema and its types, and the pure tree helpers it is built on —
`emptyModel`, `addTab`, `removeTab`, `tabIds`, `reconcile`.

The library is in the application's first file. To load it with the first page
that uses it, import the same engine from `@wirework/engine-flexlayout/lazy`; the stylesheet stays
(doc/ADR/0018-lazy-widgets.md, "Layout engines"). That entry also exports the
two halves, `flexLayoutRules` and `loadFlexLayoutView`, for a host that wraps the
loading in something of its own.

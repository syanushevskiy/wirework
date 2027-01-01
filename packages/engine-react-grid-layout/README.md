# @wirework/engine-react-grid-layout

The react-grid-layout layout engine for Wirework: cells on a 12-column grid
with drag and resize in edit mode. Peers: `react`, `react-dom`.

```ts
import { reactGridLayoutEngine } from "@wirework/engine-react-grid-layout";
import "@wirework/engine-react-grid-layout/styles.css";
layoutEngines.register(reactGridLayoutEngine); // page templates use engine: "react-grid-layout"
```

A drop or resize while editing reports placements by cell id. Exports:
`reactGridLayoutEngine`, the template and placement schemas and their types.

The library is in the application's first file. To load it with the first page
that uses it, import the same engine from `@wirework/engine-react-grid-layout/lazy`; the stylesheet stays
(doc/ADR/0018-lazy-widgets.md, "Layout engines"). That entry also exports the
two halves, `reactGridLayoutRules` and `loadGridLayoutView`, for a host that wraps the
loading in something of its own.

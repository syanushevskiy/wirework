/**
 * WidgetPreview — a live, NON-INTERACTIVE render of a widget definition in
 * an isolated sandbox, scaled into a fixed frame: what a palette or catalog
 * shows. A view model that fails
 * validation shows "no preview"; a widget that throws shows the error
 * boundary's placeholder — the catalog tells the truth.
 * Render-only: logic in useWidgetPreview.
 */
import type { ComponentType } from "react";
import type { AnyWidgetDefinition, WidgetPreviewSpec, WidgetProps } from "@wirework/schema";
import { AsksAgain } from "./lazy";
import { useWidgetPreview } from "./useWidgetPreview";
import { WidgetErrorBoundary } from "./WidgetErrorBoundary";

export interface WidgetPreviewProps extends WidgetPreviewSpec {
  definition: AnyWidgetDefinition;
  /** Frame size in px (the widget renders at 1/scale and is scaled down into it); `"fill"`: as wide as the place it is in. */
  width?: number | "fill";
  height?: number;
  scale?: number;
  /** As high as the widget is, up to `height`: a line of text takes a line. */
  grows?: boolean;
}

export function WidgetPreview({
  definition,
  seed,
  viewModel,
  width = 240,
  height = 110,
  scale = 0.7,
  grows = false,
}: WidgetPreviewProps) {
  const { parsed, emit, readable } = useWidgetPreview(definition, { seed, viewModel });
  const Widget = definition.component as ComponentType<WidgetProps>;
  const [frame, inside] = width === "fill" ? ["100%", `${100 / scale}%`] : [width, width / scale];
  // A transform draws small and still takes the full room: what grows is zoomed, so that the frame can go by it.
  const [outer, inner] = grows
    ? [{ width: frame, maxHeight: height }, { zoom: scale }]
    : [
        { width: frame, height },
        { transform: `scale(${scale})`, width: inside, height: height / scale },
      ];
  return (
    <div className="ww-preview" data-testid="widget-preview" data-widget={definition.type} style={outer} inert>
      <div className="ww-preview-scale" style={inner}>
        {parsed.problem !== undefined ? (
          <div className="ww-preview-empty" title={parsed.problem}>
            no preview
          </div>
        ) : (
          <WidgetErrorBoundary widgetType={definition.type}>
            <AsksAgain value={false}>
              <Widget viewModel={parsed.viewModel} store={readable} emit={emit} />
            </AsksAgain>
          </WidgetErrorBoundary>
        )}
      </div>
    </div>
  );
}

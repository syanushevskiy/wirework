/**
 * Widget palette — ONLY presentation (search and press logic in
 * use-widget-palette). A search box with autocomplete on top, and a "Show
 * widgets" button for the whole list without typing; the matching widgets
 * appear below as cards WHILE THE SEARCH IS IN USE (focused, or holding a
 * query) or the list was asked for, each card a live, non-interactive preview with the
 * contract kind, the type and the description, flowing into as many
 * columns as the panel is wide.
 */
import { useId, type ReactNode } from "react";
import { AutoComplete, Button, Card, Flex, Tag, Typography } from "antd";
import { WidgetPreview } from "@wirework/react";
import { usePalettePress, type WidgetSearch } from "@wirework/builder";

export interface WidgetPaletteProps {
  /** The search and "Show widgets" state — owned by the builder, which starts it over after an add. */
  search: WidgetSearch;
  selected: string;
  onSelect: (type: string) => void;
  /** Rendered next to the search box (the host's "Add widget"). */
  action?: ReactNode;
}

export function WidgetPalette({ search, selected, onSelect, action }: WidgetPaletteProps) {
  const press = usePalettePress(onSelect);
  const baseId = useId();
  const { query, setQuery, options, items, total, open, focusProps, toggleBrowsing } = search;

  return (
    <div
      data-testid="widget-palette"
      data-state={open ? "open" : "closed"}
      data-registered={total}
      className="ww-builder-palette"
      {...focusProps}
    >
      <Flex gap="small" wrap align="center">
        <AutoComplete
          data-testid="widget-search"
          className="ww-builder-palette-search"
          aria-label="Search widgets"
          placeholder="Search widgets — a name, a kind, what it does…"
          size="small"
          allowClear
          value={query}
          options={options}
          onChange={(value: string) => setQuery(value ?? "")}
        />
        {/* The whole list without typing anything; pressed again it hides it. */}
        <Button
          size="small"
          data-testid="widget-browse"
          // Its focus must not open the catalog by itself (use-widget-palette).
          data-palette-toggle
          aria-expanded={open}
          aria-controls="widget-catalog"
          onClick={toggleBrowsing}
        >
          {open ? "Hide widgets" : "Show widgets"}
        </Button>
        {action}
      </Flex>

      {!open ? null : items.length === 0 ? (
        <Typography.Text type="secondary" data-testid="widget-palette-empty">
          No widget matches “{query}”.
        </Typography.Text>
      ) : (
        <div className="ww-builder-palette-cards" id="widget-catalog">
          {items.map(({ type, title, description, definition, kind, kindTag }) => (
            <Card
              key={type}
              size="small"
              hoverable
              className="ww-builder-palette-card"
              data-testid="widget-card"
              data-widget={type}
              data-kind={kind}
              role="button"
              tabIndex={0}
              aria-pressed={selected === type}
              // Its name in plain words, and the type a developer searches for: "Label — antd-label"; what it does
              // stays its description, which tells two widgets apart.
              aria-label={`${title} — ${type}`}
              {...(description ? { "aria-describedby": `${baseId}-${type}` } : {})}
              {...press(type)}
            >
              <Flex vertical gap={4} align="start">
                {/* Half the default frame, drawn close to life size: a
                    small widget fills it instead of sitting in a corner,
                    and a big one shows its top-left part. */}
                <WidgetPreview definition={definition} width={120} height={55} scale={0.6} />
                {/* Its name in plain words; the type a developer names it by, quieter, under it. */}
                <strong className="ww-builder-palette-title">{title}</strong>
                <Flex gap={4} wrap align="center">
                  <Typography.Text code className="ww-builder-palette-type">
                    {type}
                  </Typography.Text>
                  {/* The contract this widget implements — unless the
                      widget's own name already says it. */}
                  {kindTag ? <Tag>{kindTag}</Tag> : null}
                </Flex>
                {description ? (
                  <span id={`${baseId}-${type}`} className="ww-builder-palette-description">
                    {description}
                  </span>
                ) : null}
              </Flex>
            </Card>
          ))}
        </div>
      )}
      {open ? <span className="ww-add-quiet">Previews show sample data. Pick one to set it up.</span> : null}
    </div>
  );
}

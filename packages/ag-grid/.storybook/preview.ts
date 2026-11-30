import type { Preview } from "@storybook/react-vite";
import "@wirework/react/styles.css";
// The bar above the grid, the menus and the dropdowns are the antd tables' own.
import "@wirework/antd-widgets/styles.css";
import "../src/styles.css";

const preview: Preview = {
  parameters: {
    layout: "padded",
    controls: { expanded: true },
  },
};

export default preview;

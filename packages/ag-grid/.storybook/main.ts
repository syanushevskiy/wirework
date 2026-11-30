import type { StorybookConfig } from "@storybook/react-vite";

/**
 * Storybook for the grid table: its stories drive the widget through its
 * own declaration, as the antd widgets' do — and double as tests
 * (`vitest.config.ts` runs every one in Microsoft Edge).
 */
const config: StorybookConfig = {
  stories: ["../src/**/*.stories.tsx"],
  framework: { name: "@storybook/react-vite", options: {} },
  addons: ["@storybook/addon-vitest"],
};

export default config;

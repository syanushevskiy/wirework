/**
 * The gridstack engine plugin: its rules (rules.ts), drawn by gridstack. Written against the plugin contract with NO
 * change to schema, engine core or adapter.
 */
import { defineLayoutEngine } from "@wirework/react";
import { GridstackView } from "./GridstackView";
import { gridstackRules } from "./rules";

export const gridstackEngine = defineLayoutEngine({ ...gridstackRules, renderer: GridstackView });

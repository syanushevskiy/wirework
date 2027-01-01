/** The react-grid-layout engine plugin: its rules (rules.ts), drawn by react-grid-layout. */
import { defineLayoutEngine } from "@wirework/react";
import { GridLayoutView } from "./GridLayoutView";
import { reactGridLayoutRules } from "./rules";

export const reactGridLayoutEngine = defineLayoutEngine({ ...reactGridLayoutRules, renderer: GridLayoutView });

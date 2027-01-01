/** The FlexLayout engine plugin: its rules (rules.ts), drawn by FlexLayout. */
import { defineLayoutEngine } from "@wirework/react";
import { FlexLayoutView } from "./FlexLayoutView";
import { flexLayoutRules } from "./rules";

export const flexLayoutEngine = defineLayoutEngine({ ...flexLayoutRules, renderer: FlexLayoutView });

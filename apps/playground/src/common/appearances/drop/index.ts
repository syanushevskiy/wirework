/**
 * An appearance of this application's own (doc/ADR/0008-conditions.md,
 * "Appearance"): the name here, the keyframes `ww-drop` beside it.
 */
import { defineAppearance } from "@wirework/engine";
import "./drop.css";

export default defineAppearance({ name: "drop", description: "Drops in from above" });

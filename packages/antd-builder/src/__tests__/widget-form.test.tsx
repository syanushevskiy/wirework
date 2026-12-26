/**
 * WidgetForm — the shared form of the builder and the editor: one field per
 * input port and per setting, a reaction per event, every field reachable
 * by the id its helper promises; a typed reaction reaches the form's state;
 * with the bindings locked, ports and reactions are read-only and say why.
 */
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { useWidgetForm } from "@wirework/builder";
import { createStore } from "@wirework/store";
import type { AnyWidgetDefinition } from "@wirework/schema";
import {
  WidgetForm,
  conditionFieldId,
  itemFieldId,
  portFieldId,
  reactionFieldId,
  settingFieldId,
} from "../widget-form";
import { actions, counter, dial, panels } from "./fixtures";

function Harness({
  bindingsLocked = false,
  definition = counter,
}: {
  bindingsLocked?: boolean;
  definition?: AnyWidgetDefinition;
}) {
  const form = useWidgetForm({ definition, store: createStore({}), actions: actions() });
  return (
    <>
      <WidgetForm form={form} bindingsLocked={bindingsLocked} />
      <output data-testid="valid">{String(form.valid)}</output>
    </>
  );
}

/** The text box of a port field (antd's combobox puts the test id on its wrapper). */
const portInput = (port: string): HTMLInputElement => {
  const input = screen.getByTestId(portFieldId(port)).querySelector("input");
  if (!input) throw new Error(`port field "${port}" has no input`);
  return input;
};

describe("WidgetForm", () => {
  it("renders a field per port, per setting and per event under the promised ids", () => {
    render(<Harness />);
    expect(portInput("value").id).toBe("port-input-value");
    expect(screen.getByTestId("widget-settings")).toBeTruthy();
    expect(screen.getByTestId(settingFieldId("label")).getAttribute("id")).toBe("setting-label");
    expect(screen.getByTestId("widget-event").getAttribute("data-event")).toBe("changed");
    expect(screen.getByTestId(reactionFieldId("changed", "kind"))).toBeTruthy();
    expect(screen.getByTestId(reactionFieldId("changed", "set")).getAttribute("id")).toBe("reaction-changed-set");
  });

  it("marks what is required and describes what has a description", () => {
    render(<Harness />);
    // The data it reads, under its section: the port's name, marked as required.
    expect(screen.getByText("Data it reads")).toBeTruthy();
    expect(document.querySelector(`label[for="port-input-value"]`)?.textContent).toMatch(/^value \*/);
    expect(screen.getByText(/a number/)).toBeTruthy();
    expect(screen.getByText(/Shown above the number/)).toBeTruthy();
    expect(screen.getByText(/on changed:/).textContent).toContain("*");
  });

  it("hands a typed reaction path to the form, which then holds everything the widget needs", () => {
    render(<Harness />);
    expect(screen.getByTestId("valid").textContent).toBe("false");

    fireEvent.change(portInput("value"), { target: { value: "demo.count" } });
    expect(screen.getByTestId("valid").textContent).toBe("false");
    fireEvent.change(screen.getByTestId(reactionFieldId("changed", "set")), { target: { value: "demo.count" } });
    expect(screen.getByTestId("valid").textContent).toBe("true");
  });

  it("locks ports and reactions, and says why", () => {
    render(<Harness bindingsLocked />);
    expect(screen.getByTestId("bindings-locked")).toBeTruthy();
    expect(portInput("value").disabled).toBe(true);
    expect(screen.getByTestId<HTMLInputElement>(reactionFieldId("changed", "set")).disabled).toBe(true);
    expect(screen.getByTestId<HTMLButtonElement>(reactionFieldId("changed", "add")).disabled).toBe(true);
    expect(screen.getByTestId<HTMLInputElement>(settingFieldId("label")).disabled).toBe(false);
  });

  it("shows an event's default write-back following the port's path, with no row to fill, and is complete at once", () => {
    render(<Harness definition={dial} />);
    expect(screen.getByTestId("valid").textContent).toBe("false");
    const fallback = screen.getByTestId(reactionFieldId("turned", "default"));
    expect(fallback.textContent).toContain("bind it above");
    expect(screen.queryByTestId("widget-reaction")).toBeNull();

    fireEvent.change(portInput("value"), { target: { value: "demo.level" } });
    expect(fallback.getAttribute("data-path")).toBe("demo.level");
    expect(fallback.textContent).toContain("demo.level");
    expect(screen.getByTestId("valid").textContent).toBe("true");
  });

  it("offers the condition rows under their ids: a check by its phrase, a value field of its kind, the sentence, the problem", () => {
    render(<Harness definition={dial} />);
    expect(screen.getByTestId("widget-conditions-always")).toBeTruthy();
    fireEvent.click(screen.getByTestId(conditionFieldId("add")));
    expect(screen.getByTestId("widget-condition").getAttribute("data-index")).toBe("0");
    expect(screen.getByTestId(conditionFieldId("path"))).toBeTruthy();
    expect(screen.getByTestId(conditionFieldId("is"))).toBeTruthy();
    // No check chosen yet: no value field, no sentence.
    expect(screen.queryByTestId(conditionFieldId("to"))).toBeNull();
    expect(screen.queryByTestId(conditionFieldId("sentence"))).toBeNull();
    fireEvent.click(screen.getByTestId(conditionFieldId("remove")));
    expect(screen.queryByTestId("widget-condition")).toBeNull();
  });

  it("locks the conditions with the other bindings", () => {
    render(<Harness bindingsLocked />);
    expect(screen.getByTestId<HTMLButtonElement>(conditionFieldId("add")).disabled).toBe(true);
  });

  it("adds rows under an event, each under its own ids, and removes the one asked", () => {
    render(<Harness definition={dial} />);
    fireEvent.click(screen.getByTestId(reactionFieldId("turned", "add")));
    fireEvent.click(screen.getByTestId(reactionFieldId("turned", "add")));
    expect(screen.getAllByTestId("widget-reaction").map((row) => row.getAttribute("data-index"))).toEqual(["0", "1"]);
    expect(screen.getByTestId(reactionFieldId("turned", "set")).getAttribute("id")).toBe("reaction-turned-set");
    expect(screen.getByTestId(reactionFieldId("turned", "set", 1)).getAttribute("id")).toBe("reaction-turned-2-set");
    // Under a default write-back every row is what FOLLOWS it.
    expect(screen.getAllByText("then:")).toHaveLength(2);

    fireEvent.change(screen.getByTestId(reactionFieldId("turned", "set", 1)), { target: { value: "demo.log" } });
    fireEvent.click(screen.getByTestId(reactionFieldId("turned", "remove")));
    expect(screen.getAllByTestId("widget-reaction")).toHaveLength(1);
    expect(screen.getByTestId<HTMLInputElement>(reactionFieldId("turned", "set")).value).toBe("demo.log");
  });

  it("edits a named list's entries under their ids: the default's row to name, one more added, one removed, each entry's own fields", () => {
    render(<Harness definition={panels} />);
    // The contract's default entry, labelled, so the form is complete at once.
    expect(screen.getAllByTestId("setting-item")).toHaveLength(1);
    expect(screen.getByTestId<HTMLInputElement>(itemFieldId("panels", "label")).value).toBe("First");
    expect(screen.getByTestId<HTMLInputElement>(itemFieldId("panels", "open")).checked).toBe(true);
    expect(screen.getByTestId("valid").textContent).toBe("true");

    fireEvent.click(screen.getByTestId(itemFieldId("panels", "add")));
    expect(screen.getByTestId(itemFieldId("panels", "label", 1)).getAttribute("id")).toBe("setting-panels-2-label");
    // A blank label holds the form.
    expect(screen.getByTestId("valid").textContent).toBe("false");
    fireEvent.change(screen.getByTestId(itemFieldId("panels", "label", 1)), { target: { value: "More" } });
    expect(screen.getByTestId("valid").textContent).toBe("true");

    fireEvent.click(screen.getByTestId(itemFieldId("panels", "remove")));
    expect(screen.getAllByTestId("setting-item")).toHaveLength(1);
    expect(screen.getByTestId<HTMLInputElement>(itemFieldId("panels", "label")).value).toBe("More");
  });
});

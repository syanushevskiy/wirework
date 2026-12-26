/**
 * The common registration of an application's pieces
 * (doc/ADR/0029-client-pages-in-pieces.md): the lists are read once, what is
 * wrong with them fails loudly by name, every piece has a scope, and the
 * sorts the engine has registries for are registered.
 */
import { describe, expect, it } from "vitest";
import { z } from "zod";
import {
  NO_EVENTS,
  defineContract,
  defineExtensionPoint,
  extensionOf,
  type AnyWidgetDefinition,
} from "@wirework/schema";
import {
  actionsOf,
  collectPieces,
  createActions,
  createAppearances,
  createContracts,
  createPredicates,
  createRegistry,
  defineAppearance,
  definePieces,
  definePredicate,
  defineWidgetPiece,
  only,
  registerPieces,
} from "../index";
import { RegistrationError } from "../named-registry";

interface Services {
  invoices: { remind: (key: string) => string };
  clock: () => number;
}
const services: Services = { invoices: { remind: (key) => `reminded ${key}` }, clock: () => 7 };
const defineAction = actionsOf<Services>();

const CELLS = defineExtensionPoint({
  id: "table/cells",
  description: "A table's cell",
  acceptedBy: ["table", "grid-table"],
  standard: [],
});
const TOOLS = defineExtensionPoint({
  id: "table/toolbar-items",
  description: "A table's tool",
  acceptedBy: ["table", "grid-table"],
  standard: ["refresh"],
});
const cells = extensionOf<string>(CELLS);
const tools = extensionOf<string>(TOOLS);

const badgeContract = defineContract({
  kind: "badge",
  description: "A word of state",
  io: { inputs: {} },
  events: NO_EVENTS,
  settings: z.object({}),
});
const badge: AnyWidgetDefinition = {
  type: "invoices-badge",
  kind: badgeContract.kind,
  io: badgeContract.io,
  events: badgeContract.events,
  viewModel: badgeContract.viewModel,
  component: () => null,
};

const remind = defineAction({
  name: "invoices/remind",
  description: "Remind the customer",
  uses: ["invoices"],
  handler:
    (given) =>
    ({ store }) =>
      store.set("said", [given.invoices.remind("7"), Object.keys(given)]),
});
const overdue = definePredicate({
  name: "invoices/overdue",
  description: "Past its due date",
  phrase: "is overdue",
  test: (value) => value === "Overdue",
});
const drop = defineAppearance({ name: "common-drop", description: "Drops in" });
const amount = cells.define({ name: "invoices-amount", description: "An amount", value: "amount-cell" });
const copy = cells.define({ name: "common-copy", description: "A copy button", value: "copy-cell" });
const reload = tools.define({
  name: "common-refresh",
  description: "The application's own Reload",
  value: "own-reload",
  replaces: "refresh",
  widgets: ["grid-table"],
});

const common = definePieces({ common: true, pieces: [drop], extends: { table: [copy, reload] } });
const invoices = definePieces({
  page: "invoices",
  pieces: [remind, overdue, defineWidgetPiece({ contract: badgeContract, definition: badge })],
  extends: { table: [only("manager", amount)] },
});

const collected = (lists = [common, invoices]) => collectPieces(lists, { services, layout: 1 });
const registries = () => {
  const contracts = createContracts();
  return {
    contracts,
    registry: createRegistry({ contracts }),
    actions: createActions(),
    predicates: createPredicates(),
    appearances: createAppearances(),
  };
};

describe("collectPieces", () => {
  it("knows every piece's scope: everybody's, a page's, one template's", () => {
    const pieces = collected();
    expect(pieces.scopeOf("appearances", "common-drop")).toEqual({ common: true });
    expect(pieces.scopeOf("actions", "invoices/remind")).toEqual({ page: "invoices" });
    expect(pieces.scopeOf("table/cells", "invoices-amount")).toEqual({ page: "invoices", template: "manager" });
    expect(pieces.scopeOf("table/cells", "no-such")).toBeUndefined();
  });

  it("hands a widget of one kind the extensions made for it, a replacement under the standard name it takes", () => {
    const pieces = collected();
    expect(cells.byName(pieces, "table")).toEqual({ "common-copy": "copy-cell", "invoices-amount": "amount-cell" });
    expect(tools.byName(pieces, "grid-table")).toEqual({ refresh: "own-reload" });
    expect(tools.byName(pieces, "table")).toEqual({});
  });

  it("refuses a layout it does not read, an owner listed twice and a template's piece in common", () => {
    // The one cast: an application built for another layout.
    expect(() => collectPieces([common], { services, layout: 2 as 1 })).toThrow(/reads the pieces layout 1/);
    expect(() => collected([invoices, definePieces({ page: "invoices" })])).toThrow(RegistrationError);
    expect(() => collected([definePieces({ common: true, pieces: [only("manager", drop)] })])).toThrow(
      /a common piece is every page's/,
    );
  });

  it("refuses a piece in the wrong list", () => {
    expect(() => collected([definePieces({ page: "invoices", pieces: [amount] })])).toThrow(
      /extends "table": list it under extends.table/,
    );
    expect(() => collected([definePieces({ page: "invoices", extends: { table: [remind] } })])).toThrow(
      /is made for no extension point/,
    );
    expect(() => collected([definePieces({ page: "invoices", extends: { menu: [amount] } })])).toThrow(
      /listed under extends.menu and extends "table"/,
    );
  });

  it("refuses a name used twice, a malformed one, one of the library's, and a standard one taken without saying so", () => {
    expect(() => collected([common, definePieces({ page: "invoices", extends: { table: [copy] } })])).toThrow(
      /"common-copy" of the page "invoices" is listed twice/,
    );
    const named = (name: string) =>
      definePieces({ common: true, extends: { table: [cells.define({ name, description: "A cell", value: "" })] } });
    expect(() => collected([named("Not Kebab")])).toThrow(/is not a valid name/);
    expect(() => collected([named("antd-cell")])).toThrow(/a prefix of the library's/);
    const tool = (name: string, replaces?: string) =>
      definePieces({
        common: true,
        extends: {
          table: [tools.define({ name, description: "A tool", value: "", ...(replaces ? { replaces } : {}) })],
        },
      });
    expect(() => collected([tool("refresh")])).toThrow(/takes the standard name "refresh"/);
    expect(() => collected([tool("common-tool", "no-such")])).toThrow(/is no standard name of table\/toolbar-items/);
  });

  it("checks names against what the application declared, when it declared them", () => {
    const names = { namespaces: ["billing"], retired: ["invoices-old"], legacy: ["copy"] };
    const named = (name: string) =>
      definePieces({
        page: "invoices",
        extends: { table: [cells.define({ name, description: "A cell", value: "" })] },
      });
    const withNames = (name: string) => collectPieces([named(name)], { services, layout: 1, names });
    expect(() => withNames("invoices-total")).not.toThrow();
    expect(() => withNames("billing-total")).not.toThrow();
    expect(() => withNames("common-total")).not.toThrow();
    expect(() => withNames("copy")).not.toThrow();
    expect(() => withNames("total")).toThrow(/starts with no namespace/);
    expect(() => withNames("invoices-old")).toThrow(/is a retired name/);
  });

  it("refuses a piece with no description, and an action whose service the application has not", () => {
    expect(() =>
      collected([
        definePieces({ common: true, pieces: [defineAppearance({ name: "common-fade", description: " " })] }),
      ]),
    ).toThrow(/has no description/);
    // An action written against services this application does not have.
    const lost = actionsOf<{ mail: string }>()({
      name: "common/mail",
      description: "Send a mail",
      uses: ["mail"],
      handler: () => () => undefined,
    });
    expect(() => collected([definePieces({ common: true, pieces: [lost] })])).toThrow(
      /uses the service "mail", which the application has not/,
    );
  });
});

describe("registerPieces", () => {
  it("registers widgets with their contracts, actions with only the services they use, predicates and appearances", () => {
    const into = registries();
    registerPieces(into, collected());
    expect(into.contracts.get("badge")).toBe(badgeContract);
    expect(into.registry.get("invoices-badge")).toBe(badge);
    expect(into.predicates.get("invoices/overdue")?.phrase).toBe("is overdue");
    expect(into.appearances.get("common-drop")?.description).toBe("Drops in");

    const written: unknown[] = [];
    const action = into.actions.get("invoices/remind");
    // The one cast: the handler writes one path; nothing else of a store is touched.
    void action?.handler({ store: { set: (_path: string, value: unknown) => written.push(value) } } as never);
    expect(written).toEqual([["reminded 7", ["invoices"]]]);
  });

  it("leaves a contract the host registered already as it is", () => {
    const into = registries();
    into.contracts.register(badgeContract);
    expect(() => registerPieces(into, collected())).not.toThrow();
    expect(into.registry.get("invoices-badge")).toBe(badge);
  });
});

/**
 * `ai/download` hands out the application's two files and NOTHING ELSE: the
 * file's name comes from a page's JSON — a page file from somebody else may
 * hold it —, so anything but the two names is refused before a file is made.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ActionContext } from "@wirework/schema";
import { downloadTextFile } from "@wirework/builder";
import download from "./download";

// The browser's part — a link pressed for the reader — is not this test's: what is asked of it is.
vi.mock("@wirework/builder", () => ({ downloadTextFile: vi.fn() }));

const FILES = { "instructions.md": "# The text", "catalog.json": '{ "widgets": [] }' };
const asked = vi.fn(() => FILES);
const action = download.value.make({ describe: asked });

/** A reaction's call with these `with` arguments. Boundary cast: the action reads `args` alone. */
const call = (args: Record<string, unknown>) => action.handler({ args } as ActionContext);

describe("ai/download", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it.each([
    ["catalog.json", "wirework.catalog.json", FILES["catalog.json"], "application/json"],
    ["instructions.md", "wirework.ai-instructions.md", FILES["instructions.md"], "text/markdown"],
  ])("saves %s as %s, the text the application gave", async (file, saveAs, text, type) => {
    await call({ file });
    expect(downloadTextFile).toHaveBeenCalledExactlyOnceWith(saveAs, text, type);
  });

  it.each([
    ["another file's name", { file: "page.json" }],
    ["a path out of the two", { file: "../catalog.json" }],
    ["a name of the object's own making", { file: "__proto__" }],
    ["a name that only looks like one", { file: "catalog.json " }],
    ["no name", {}],
    ["a name that is no text", { file: ["catalog.json"] }],
  ])("refuses %s, and makes no file", async (_what, args) => {
    await expect(async () => call(args)).rejects.toThrow('ai/download needs with: { "file": one of');
    expect(downloadTextFile).not.toHaveBeenCalled();
    // Nothing was even asked of the application.
    expect(asked).not.toHaveBeenCalled();
  });

  it("names the two files it has in its catalog entry: an enumeration, nothing free", () => {
    expect(action.name).toBe("ai/download");
    expect(action.params?.parse({ file: "catalog.json" })).toEqual({ file: "catalog.json" });
    expect(() => action.params?.parse({ file: "viewModels" })).toThrow();
  });
});

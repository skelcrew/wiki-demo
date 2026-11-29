import { afterEach, beforeEach, expect, spyOn, test } from "bun:test";
import { mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import search, { searchUsage } from "../src/commands/search";
import { match } from "../src/highlight";
import { pagesDir, writePage } from "../src/pages";

let dir: string;
let oldCwd: string;
let oldNoColor: string | undefined;
let oldIsTTY: boolean;
let log: ReturnType<typeof spyOn>;
let error: ReturnType<typeof spyOn>;

beforeEach(() => {
  oldCwd = process.cwd();
  dir = mkdtempSync(join(tmpdir(), "wiki-search-"));
  process.chdir(dir);
  oldNoColor = process.env.NO_COLOR;
  oldIsTTY = process.stdout.isTTY;
  log = spyOn(console, "log").mockImplementation(() => {});
  error = spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  log.mockRestore();
  error.mockRestore();
  if (oldNoColor === undefined) delete process.env.NO_COLOR;
  else process.env.NO_COLOR = oldNoColor;
  process.stdout.isTTY = oldIsTTY;
  process.chdir(oldCwd);
  rmSync(dir, { recursive: true, force: true });
});

function withColor(on: boolean) {
  if (on) delete process.env.NO_COLOR;
  else process.env.NO_COLOR = "1";
  process.stdout.isTTY = on;
}

const printed = () => log.mock.calls.map((c: unknown[]) => c.join(" "));

test("prints each matching page in title order, with its matching lines", () => {
  withColor(false);
  writePage("Zebra", "# Zebra\nStripes and a cat.\nNo match here.\n");
  writePage("Apple", "# Apple\nThe cat sat.\nAnother cat line.\n");
  writePage("Middle", "# Middle\nNothing.\n");
  expect(search(["cat"])).toBe(0);
  expect(printed()).toEqual([
    "Apple",
    "  The cat sat.",
    "  Another cat line.",
    "Zebra",
    "  Stripes and a cat.",
  ]);
});

test("highlights every match, keeping its case, inside longer words too", () => {
  withColor(true);
  writePage("Home", "Cat and concatenate\r\n");
  expect(search(["cat"])).toBe(0);
  expect(printed()).toEqual([
    "Home",
    `  ${match("Cat", true)} and con${match("cat", true)}enate`,
  ]);
});

test("matching is case-insensitive and treats the word literally", () => {
  withColor(false);
  writePage("Home", "Costs $5.00 (USD)\nCosts 5x00\n");
  expect(search(["$5.00", "(usd)"])).toBe(0);
  expect(printed()).toEqual(["Home", "  Costs $5.00 (USD)"]);
});

test("no matches prints a one-line message and succeeds", () => {
  writePage("Home", "Hello\n");
  expect(search(["missing"])).toBe(0);
  expect(printed()).toEqual(['No pages contain "missing".']);
});

test("without a pages/ folder behaves like no matches", () => {
  expect(search(["cat"])).toBe(0);
  expect(printed()).toEqual(['No pages contain "cat".']);
});

test("with an empty pages/ folder behaves like no matches", () => {
  mkdirSync(pagesDir());
  expect(search(["cat"])).toBe(0);
  expect(printed()).toEqual(['No pages contain "cat".']);
});

test("without a word prints the usage and fails", () => {
  expect(search([])).toBe(1);
  expect(search(["  "])).toBe(1);
  expect(error).toHaveBeenCalledWith(searchUsage);
  expect(log).not.toHaveBeenCalled();
});

test("matches case pairs outside the Basic Multilingual Plane", () => {
  withColor(false);
  writePage("Home", "Deseret 𐐨 here\n");
  expect(search(["𐐀"])).toBe(0);
  expect(printed()).toEqual(["Home", "  Deseret 𐐨 here"]);
});

test("a word with a line break still gives a one-line message", () => {
  expect(search(["a\nb"])).toBe(0);
  expect(printed()).toEqual(['No pages contain "a b".']);
});

test("each color guard turns off the highlight on its own", () => {
  writePage("Home", "cat\n");
  // NO_COLOR set, on a terminal.
  process.env.NO_COLOR = "1";
  process.stdout.isTTY = true;
  search(["cat"]);
  // NO_COLOR unset, not a terminal.
  delete process.env.NO_COLOR;
  process.stdout.isTTY = false;
  search(["cat"]);
  expect(printed()).toEqual(["Home", "  cat", "Home", "  cat"]);
});

import { afterEach, beforeEach, expect, spyOn, test } from "bun:test";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import links, { linksUsage } from "../src/commands/links";
import { pagePath, pagesDir, writePage } from "../src/pages";

let dir: string;
let oldCwd: string;
let log: ReturnType<typeof spyOn>;
let error: ReturnType<typeof spyOn>;

beforeEach(() => {
  oldCwd = process.cwd();
  dir = mkdtempSync(join(tmpdir(), "wiki-links-"));
  process.chdir(dir);
  log = spyOn(console, "log").mockImplementation(() => {});
  error = spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  log.mockRestore();
  error.mockRestore();
  process.chdir(oldCwd);
  rmSync(dir, { recursive: true, force: true });
});

const printed = () => log.mock.calls.map((c: unknown[]) => c.join(" "));

test("prints every page that links to the page, sorted", () => {
  writePage("Target", "# Target\n");
  writePage("Zebra", "See [[Target]].\n");
  writePage("Apple", "Two links: [[Target]] and [[ Target ]].\n");
  writePage("Middle", "Also [[Target]] here.\n");
  writePage("Unrelated", "Links to [[Other]] and mentions Target without a link.\n");
  expect(links(["Target"])).toBe(0);
  expect(printed()).toEqual(["Apple", "Middle", "Zebra"]);
  expect(error).not.toHaveBeenCalled();
});

test("matches the whole title, not part of it", () => {
  writePage("Home", "");
  writePage("Home page", "");
  writePage("A", "[[Home page]]\n");
  writePage("B", "[[Home]]\n");
  expect(links(["Home"])).toBe(0);
  expect(printed()).toEqual(["B"]);
});

test("joins the arguments into a multi-word title", () => {
  writePage("Getting started", "");
  writePage("Home", "Start with [[Getting started]].\n");
  expect(links(["Getting", "started"])).toBe(0);
  expect(printed()).toEqual(["Home"]);
});

test("a page nobody links to prints a short message and succeeds", () => {
  writePage("Lonely", "# Lonely\n");
  writePage("Other", "No links here.\n");
  expect(links(["Lonely"])).toBe(0);
  expect(printed()).toEqual(['No pages link to "Lonely".']);
});

test("an unknown page prints a one-line error and fails", () => {
  writePage("Home", "[[Nope]]\n");
  expect(links(["Nope"])).toBe(1);
  expect(error).toHaveBeenCalledTimes(1);
  expect(error.mock.calls[0]![0]).toBe('wiki links: no page named "Nope"');
  expect(log).not.toHaveBeenCalled();
});

test("a title with a line break still gives a one-line error", () => {
  expect(links(["Unknown\nTitle"])).toBe(1);
  expect(error).toHaveBeenCalledTimes(1);
  const text = String(error.mock.calls[0]![0]);
  expect(text.split("\n")).toHaveLength(1);
  expect(text).toBe('wiki links: no page named "Unknown\\nTitle"');
  expect(log).not.toHaveBeenCalled();
});

test("a directory named like a page is not a page", () => {
  writePage("Home", "[[Target]]\n");
  mkdirSync(pagePath("Target"));
  expect(links(["Target"])).toBe(1);
  expect(error.mock.calls[0]![0]).toBe('wiki links: no page named "Target"');
});

test.skipIf(process.getuid?.() === 0)("an unreadable page gives an error naming it", () => {
  writePage("Target", "");
  writePage("Locked", "[[Target]]\n");
  chmodSync(pagePath("Locked"), 0o000);
  try {
    expect(links(["Target"])).toBe(1);
    expect(error).toHaveBeenCalledTimes(1);
    expect(error.mock.calls[0]![0]).toStartWith('wiki links: can\'t read the page "Locked"');
    expect(log).not.toHaveBeenCalled();
  } finally {
    chmodSync(pagePath("Locked"), 0o644);
  }
});

// Only meaningful where the filesystem ignores case, such as macOS by default.
test("on a case-insensitive filesystem, a title in other case finds the page", () => {
  writePage("Home", "");
  writePage("Source", "[[home]]\n");
  if (!existsSync(pagePath("home"))) return;
  expect(links(["home"])).toBe(0);
  expect(printed()).toEqual(["Source"]);
});

test("a pages path that isn't a folder gives a one-line error", () => {
  writeFileSync(pagesDir(), "not a folder");
  expect(links(["Home"])).toBe(1);
  expect(error).toHaveBeenCalledTimes(1);
  expect(String(error.mock.calls[0]![0]).split("\n")).toHaveLength(1);
  expect(log).not.toHaveBeenCalled();
});

test("an invalid title prints an error and fails", () => {
  expect(links(["../secret"])).toBe(1);
  expect(error).toHaveBeenCalledTimes(1);
  expect(log).not.toHaveBeenCalled();
});

test("a missing title prints the usage and fails", () => {
  expect(links([])).toBe(1);
  expect(error).toHaveBeenCalledWith(linksUsage);
  expect(links(["  "])).toBe(1);
  expect(log).not.toHaveBeenCalled();
});

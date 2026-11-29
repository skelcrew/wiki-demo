import { expect, test } from "bun:test";
import { highlightLinks, link, match, missingLink, useColor } from "../src/highlight";

test("styles wrap text in ANSI codes only with color", () => {
  expect(link("x", true)).toBe("\x1b[1;36mx\x1b[0m");
  expect(missingLink("x", true)).toBe("\x1b[4;31mx\x1b[0m");
  expect(match("x", true)).toBe("\x1b[30;43mx\x1b[0m");
  expect(link("x", false)).toBe("x");
  expect(missingLink("x", false)).toBe("x");
});

test("highlightLinks styles existing and missing links", () => {
  const exists = (t: string) => t === "Home";
  expect(highlightLinks("See [[Home]] and [[Gone]].", exists, true)).toBe(
    `See ${link("[[Home]]", true)} and ${missingLink("[[Gone]]", true)}.`,
  );
  expect(highlightLinks("See [[Home]] and [[Gone]].", exists, false)).toBe(
    "See [[Home]] and [[Gone]] (missing).",
  );
});

test("useColor follows NO_COLOR and the terminal check", () => {
  const oldNoColor = process.env.NO_COLOR;
  const oldIsTTY = process.stdout.isTTY;
  try {
    process.stdout.isTTY = true;
    delete process.env.NO_COLOR;
    expect(useColor()).toBe(true);
    process.env.NO_COLOR = "1";
    expect(useColor()).toBe(false);
    // https://no-color.org: only a non-empty value turns color off.
    process.env.NO_COLOR = "";
    expect(useColor()).toBe(true);
    delete process.env.NO_COLOR;
    process.stdout.isTTY = false;
    expect(useColor()).toBe(false);
  } finally {
    if (oldNoColor === undefined) delete process.env.NO_COLOR;
    else process.env.NO_COLOR = oldNoColor;
    process.stdout.isTTY = oldIsTTY;
  }
});

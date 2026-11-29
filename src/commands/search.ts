import { match } from "../highlight";
import { listPages, readPage } from "../pages";

export const searchUsage = "Usage: wiki search <word>";

/** A case-insensitive pattern for the word, matching it inside longer words too. */
function wordPattern(word: string): RegExp {
  return new RegExp(word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "giu");
}

/**
 * `wiki search <word>`: for each page with a match, in title order, prints the
 * title, then each matching line, indented, with the word highlighted.
 * Matching is case-insensitive and finds the word inside longer words. The
 * arguments are joined with spaces, like `wiki show`. Returns the exit code.
 */
export default function search(args: string[]): number {
  // Line breaks become spaces: a word with one could never match a single
  // line, and they would break the one-line messages.
  const word = args.join(" ").replace(/\s+/g, " ").trim();
  if (word === "") {
    console.error(searchUsage);
    return 1;
  }

  const pattern = wordPattern(word);
  let found = false;
  for (const title of listPages()) {
    const lines = readPage(title)
      .split(/\r?\n/)
      .filter((line) => line.search(pattern) !== -1);
    if (lines.length === 0) continue;
    found = true;
    console.log(title);
    for (const line of lines) console.log(`  ${line.replace(pattern, (m) => match(m))}`);
  }

  if (!found) console.log(`No pages contain "${word}".`);
  return 0;
}

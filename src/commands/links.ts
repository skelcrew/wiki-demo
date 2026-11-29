import { statSync } from "node:fs";
import { listPages, pagePath, pagesDir, parseLinks, readPage } from "../pages";

export const linksUsage = "Usage: wiki links <title>";

/** Escapes line breaks so a diagnostic stays on one line. */
function oneLine(text: string): string {
  return text.replace(/\r/g, "\\r").replace(/\n/g, "\\n");
}

function message(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}

/**
 * `wiki links <title>`: prints the title of every page that contains a
 * `[[link]]` to the page, one per line, sorted. A page that links to itself
 * is listed too. The arguments are joined with spaces, so
 * `wiki links Getting started` works without quotes. Returns the exit code.
 */
export default function links(args: string[]): number {
  const title = args.join(" ").trim();
  if (title === "") {
    console.error(linksUsage);
    return 1;
  }

  // A page is a regular file. The lookup goes through the filesystem, so on a
  // case-insensitive one `home` finds `Home.md`, as in `wiki show`.
  let isPage: boolean;
  try {
    isPage = statSync(pagePath(title), { throwIfNoEntry: false })?.isFile() ?? false;
  } catch (err) {
    console.error(oneLine(`wiki links: ${message(err)}`));
    return 1;
  }
  if (!isPage) {
    console.error(oneLine(`wiki links: no page named "${title}"`));
    return 1;
  }

  // listPages() is sorted, so the result is too.
  let pages: string[];
  try {
    pages = listPages();
  } catch (err) {
    console.error(oneLine(`wiki links: can't list the pages in ${pagesDir()}: ${message(err)}`));
    return 1;
  }

  const linking: string[] = [];
  for (const page of pages) {
    let text: string;
    try {
      text = readPage(page);
    } catch (err) {
      console.error(oneLine(`wiki links: can't read the page "${page}": ${message(err)}`));
      return 1;
    }
    if (parseLinks(text).includes(title)) linking.push(page);
  }

  if (linking.length === 0) {
    console.log(oneLine(`No pages link to "${title}".`));
    return 0;
  }
  for (const page of linking) console.log(page);
  return 0;
}

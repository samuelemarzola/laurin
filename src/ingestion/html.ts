/**
 * Reading HTML written by others: article pages, listings, the snippets inside feeds.
 *
 * Three small libraries of the same family, used directly: htmlparser2 reads, css-select finds, domutils
 * extracts the text. cheerio wraps the same three, but its latest version is tied to an old domutils that
 * a hostile page can freeze or crash, and it does not work with the corrected one.
 */
import { selectAll, selectOne } from "css-select";
import { DomHandler, type AnyNode, type Document, type Element } from "domhandler";
import { innerText } from "domutils";
import { Parser } from "htmlparser2";

/**
 * How many elements may be open one inside the other. The time these libraries take grows with the square of
 * the depth: 50,000 nested tags, 150 KB, would block the whole server for seconds. Real pages stay far
 * below this; browsers themselves stop nesting at about 500.
 */
const MAX_DEPTH = 1000;

/** The page as a tree. Past MAX_DEPTH reading stops, and what came before is kept. */
export function parseHtml(html: string): Document {
  let depth = 0;
  const handler = new DomHandler();
  const parser = new Parser({
    onparserinit: (instance) => handler.onparserinit(instance),
    onopentag: (name, attributes) => {
      handler.onopentag(name, attributes);
      depth += 1;
      if (depth > MAX_DEPTH) parser.pause();
    },
    onclosetag: () => {
      handler.onclosetag();
      depth -= 1;
    },
    ontext: (data) => handler.ontext(data),
  });
  parser.write(html);
  if (depth <= MAX_DEPTH) parser.end();
  return handler.root;
}

/** Every element inside `root` that matches the CSS selector, in page order. */
export function findAll(root: Document | Element, selector: string): Element[] {
  return selectAll<AnyNode, Element>(selector, root.children);
}

/** The first element inside `root` that matches the CSS selector. */
export function findFirst(root: Document | Element, selector: string): Element | null {
  return selectOne<AnyNode, Element>(selector, root.children);
}

/** The text a reader would see: tags, scripts and styles left out. Empty when there is no node. */
export function textOf(node: Document | Element | null): string {
  return node ? innerText(node) : "";
}

export function attributeOf(element: Element | null, name: string): string | undefined {
  return element?.attribs[name];
}

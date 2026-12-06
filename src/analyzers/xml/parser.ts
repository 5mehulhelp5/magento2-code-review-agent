/**
 * Minimal, dependency-free XML parser with line numbers and well-formedness
 * diagnostics (tag balance, duplicate attributes, quoting, entities, roots).
 * It is intentionally small: Magento XML files are config, not documents.
 */
import { lineIndex, lineOf } from "../source.js";

export interface XmlAttr {
  name: string;
  value: string;
  line: number;
}

export interface XmlElement {
  name: string;
  attrs: Record<string, string>;
  attrList: XmlAttr[];
  children: XmlElement[];
  parent?: XmlElement;
  text: string;
  line: number;
  endLine: number;
}

export interface XmlError {
  line: number;
  message: string;
}

export interface XmlDocument {
  root: XmlElement | null;
  errors: XmlError[];
  hasDeclaration: boolean;
}

const NAME = /^[A-Za-z_:][\w:.-]*/;
const ENTITY = /^&(lt|gt|amp|quot|apos|#\d+|#x[0-9a-fA-F]+);/;

function decode(s: string): string {
  return s
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&amp;/g, "&");
}

export function parseXml(source: string): XmlDocument {
  const starts = lineIndex(source);
  const errors: XmlError[] = [];
  const err = (offset: number, message: string) => errors.push({ line: lineOf(starts, offset), message });
  const stack: XmlElement[] = [];
  let root: XmlElement | null = null;
  let hasDeclaration = false;
  let i = 0;
  const n = source.length;

  const checkText = (text: string, offset: number) => {
    let k = text.indexOf("&");
    while (k >= 0) {
      if (!ENTITY.test(text.slice(k))) {
        err(offset + k, "Unescaped '&' (use &amp; or CDATA)");
        break;
      }
      k = text.indexOf("&", k + 1);
    }
  };

  while (i < n) {
    const lt = source.indexOf("<", i);
    const textEnd = lt === -1 ? n : lt;
    if (textEnd > i) {
      const text = source.slice(i, textEnd);
      if (stack.length) {
        checkText(text, i);
        stack[stack.length - 1].text += decode(text);
      } else if (text.trim()) {
        err(i, root ? "Content after the root element" : "Text before the root element");
      }
    }
    if (lt === -1) break;
    i = lt;

    if (source.startsWith("<!--", i)) {
      const end = source.indexOf("-->", i + 4);
      if (end < 0) {
        err(i, "Unterminated comment");
        break;
      }
      if (source.slice(i + 4, end).includes("--")) err(i, "'--' is not allowed inside comments");
      i = end + 3;
      continue;
    }
    if (source.startsWith("<![CDATA[", i)) {
      const end = source.indexOf("]]>", i);
      if (end < 0) {
        err(i, "Unterminated CDATA section");
        break;
      }
      if (stack.length) stack[stack.length - 1].text += source.slice(i + 9, end);
      i = end + 3;
      continue;
    }
    if (source.startsWith("<?", i)) {
      const end = source.indexOf("?>", i);
      if (end < 0) {
        err(i, "Unterminated processing instruction");
        break;
      }
      const target = /^<\?([\w-]+)/.exec(source.slice(i, i + 20));
      if (target && target[1].toLowerCase() === "xml") {
        if (source.slice(0, i).trim() !== "" || i !== source.search(/\S/)) err(i, "XML declaration must be at the very start of the file");
        else hasDeclaration = true;
        if (source.slice(0, i).length > 0 && i === source.search(/\S/) && i !== 0) err(i, "Whitespace/BOM before the XML declaration");
      }
      i = end + 2;
      continue;
    }
    if (source.startsWith("<!DOCTYPE", i) || source.startsWith("<!doctype", i)) {
      err(i, "DOCTYPE declarations are not allowed in Magento XML (XXE risk)");
      const end = source.indexOf(">", i);
      i = end < 0 ? n : end + 1;
      continue;
    }
    if (source[i + 1] === "/") {
      const m = /^<\/\s*([A-Za-z_:][\w:.-]*)\s*>/.exec(source.slice(i, i + 300));
      if (!m) {
        err(i, "Malformed closing tag");
        i++;
        continue;
      }
      const name = m[1];
      const top = stack[stack.length - 1];
      if (!top) err(i, `Unexpected closing tag </${name}>`);
      else if (top.name !== name) {
        err(i, `Mismatched closing tag </${name}>; expected </${top.name}> (opened at line ${top.line})`);
        const idx = [...stack].reverse().findIndex(e => e.name === name);
        if (idx >= 0) {
          const pos = stack.length - 1 - idx;
          for (let k = stack.length - 1; k >= pos; k--) stack[k].endLine = lineOf(starts, i);
          stack.length = pos;
        }
      } else {
        top.endLine = lineOf(starts, i);
        stack.pop();
      }
      i += m[0].length;
      continue;
    }

    // Start tag
    const nameMatch = NAME.exec(source.slice(i + 1, i + 200));
    if (!nameMatch) {
      err(i, "Invalid '<' (use &lt; or CDATA)");
      i++;
      continue;
    }
    const el: XmlElement = { name: nameMatch[0], attrs: {}, attrList: [], children: [], text: "", line: lineOf(starts, i), endLine: lineOf(starts, i) };
    let k = i + 1 + nameMatch[0].length;
    let selfClosing = false;
    let closed = false;
    while (k < n) {
      while (k < n && /\s/.test(source[k])) k++;
      if (source.startsWith("/>", k)) {
        selfClosing = true;
        closed = true;
        k += 2;
        break;
      }
      if (source[k] === ">") {
        closed = true;
        k++;
        break;
      }
      const an = NAME.exec(source.slice(k, k + 200));
      if (!an) {
        err(k, `Invalid character in <${el.name}> tag`);
        const gt = source.indexOf(">", k);
        k = gt < 0 ? n : gt + 1;
        closed = gt >= 0;
        break;
      }
      const attrOffset = k;
      k += an[0].length;
      while (k < n && /\s/.test(source[k])) k++;
      if (source[k] !== "=") {
        err(attrOffset, `Attribute '${an[0]}' has no value`);
        continue;
      }
      k++;
      while (k < n && /\s/.test(source[k])) k++;
      const q = source[k];
      if (q !== '"' && q !== "'") {
        err(k, `Attribute '${an[0]}' value must be quoted`);
        const sp = source.slice(k).search(/[\s>]/);
        k += sp < 0 ? n : sp;
        continue;
      }
      const endQ = source.indexOf(q, k + 1);
      if (endQ < 0) {
        err(k, `Unterminated value for attribute '${an[0]}'`);
        k = n;
        break;
      }
      const raw = source.slice(k + 1, endQ);
      if (raw.includes("<")) err(k, `'<' is not allowed in attribute '${an[0]}' value`);
      checkText(raw, k + 1);
      if (an[0] in el.attrs) err(attrOffset, `Duplicate attribute '${an[0]}' on <${el.name}>`);
      el.attrs[an[0]] = decode(raw);
      el.attrList.push({ name: an[0], value: decode(raw), line: lineOf(starts, attrOffset) });
      k = endQ + 1;
      if (k < n && !/[\s/>]/.test(source[k])) err(k, `Missing whitespace between attributes on <${el.name}>`);
    }
    if (!closed) {
      err(i, `Unterminated start tag <${el.name}>`);
      break;
    }
    const parent = stack[stack.length - 1];
    if (parent) {
      el.parent = parent;
      parent.children.push(el);
    } else if (root) {
      err(i, `Multiple root elements (<${root.name}> and <${el.name}>)`);
    } else {
      root = el;
    }
    el.endLine = lineOf(starts, k - 1);
    if (!selfClosing) stack.push(el);
    i = k;
  }
  for (const open of stack) err(starts[open.line - 1] ?? 0, `Unclosed element <${open.name}>`);
  if (!root && !errors.length) errors.push({ line: 1, message: "Document has no root element" });
  return { root, errors, hasDeclaration };
}

/** Depth-first iteration over all elements. */
export function* walk(el: XmlElement | null): Generator<XmlElement> {
  if (!el) return;
  yield el;
  for (const c of el.children) yield* walk(c);
}

export function childrenNamed(el: XmlElement, name: string): XmlElement[] {
  return el.children.filter(c => c.name === name);
}

/** Local name without namespace prefix. */
export function localName(name: string): string {
  const i = name.indexOf(":");
  return i >= 0 ? name.slice(i + 1) : name;
}

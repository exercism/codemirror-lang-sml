// The grammar tests check the tree. These check what the tree is for: that the
// highlighter tags the right nodes, that new lines are indented under the line
// that opens a block, and that blocks fold.

import { expect, test } from "bun:test";
import { highlightTree, tagHighlighter, tags as t } from "@lezer/highlight";
import { EditorState } from "@codemirror/state";
import { ensureSyntaxTree, foldable, getIndentation } from "@codemirror/language";
import { sml, smlLanguage } from "../dist/index.js";

const probe = tagHighlighter([
  { tag: t.definitionKeyword, class: "definition" },
  { tag: t.moduleKeyword, class: "module" },
  { tag: t.controlKeyword, class: "control" },
  { tag: t.keyword, class: "keyword" },
  { tag: t.logicOperator, class: "logic" },
  { tag: t.number, class: "number" },
  { tag: t.string, class: "string" },
  { tag: t.character, class: "char" },
  { tag: t.blockComment, class: "comment" },
  { tag: t.namespace, class: "namespace" },
  { tag: t.definition(t.function(t.variableName)), class: "defFunction" },
  { tag: t.definition(t.variableName), class: "defVariable" },
  { tag: t.function(t.variableName), class: "call" },
  { tag: t.variableName, class: "variable" },
  { tag: t.definition(t.typeName), class: "defType" },
  { tag: t.typeName, class: "type" },
  { tag: t.definition(t.className), class: "defConstructor" },
  { tag: t.className, class: "constructor" },
  { tag: t.propertyName, class: "property" },
  { tag: t.operator, class: "operator" },
  { tag: t.bool, class: "bool" },
]);

function classes(code: string) {
  const tree = smlLanguage.parser.parse(code);
  const found: { [text: string]: string } = {};
  highlightTree(tree, probe, (from, to, cls) => {
    found[code.slice(from, to)] = cls;
  });
  return found;
}

function stateFor(doc: string) {
  const created = EditorState.create({ doc, extensions: [sml()] });
  ensureSyntaxTree(created, doc.length, 5000);
  return created.update({}).state;
}

test("keywords, literals and comments are highlighted", () => {
  const found = classes('(* note *)\nfun f x = if x andalso true then "a" else #"b"\nval n = 42');
  expect(found["(* note *)"]).toBe("comment");
  expect(found["fun"]).toBe("definition");
  expect(found["if"]).toBe("control");
  expect(found["andalso"]).toBe("logic");
  expect(found["true"]).toBe("bool");
  expect(found['"a"']).toBe("string");
  expect(found['#"b"']).toBe("char");
  expect(found["42"]).toBe("number");
});

test("definitions, calls, types and constructors are highlighted", () => {
  const found = classes(
    "datatype shape = Circle of real\nfun area (Circle r) = Math.sqrt r * 2.0\nstructure S = struct end"
  );
  expect(found["shape"]).toBe("defType");
  expect(found["Circle"]).toBe("constructor");
  expect(found["real"]).toBe("type");
  expect(found["area"]).toBe("defFunction");
  expect(found["r"]).toBe("variable");
  expect(found["Math"]).toBe("namespace");
  expect(found["sqrt"]).toBe("call");
  expect(found["*"]).toBe("operator");
  expect(found["structure"]).toBe("module");
});

test("a new line after an opening line is indented", () => {
  const indentAt = (doc: string) => getIndentation(stateFor(doc), doc.length);
  expect(indentAt("fun f x =\n")).toBe(2);
  expect(indentAt("val x =\n  let\n")).toBe(4);
  expect(indentAt("fun f x =\n  case x of\n")).toBe(4);
  expect(indentAt("fun f x =\n  x + 1\n")).toBe(2);
  expect(indentAt("structure S =\nstruct\n")).toBe(2);
});

test("a closing word lines up with the line that opened its block", () => {
  const indentBefore = (doc: string, word: string) => {
    const state = stateFor(doc);
    return getIndentation(state, doc.lastIndexOf(word));
  };
  expect(indentBefore("fun f x =\n  let\n    val y = 1\n    in", "in")).toBe(2);
  expect(indentBefore("fun f x =\n  let\n    val y = 1\n  in\n    y\n    end", "end")).toBe(2);
  expect(indentBefore("structure S = struct\n  val x = 1\n  end", "end")).toBe(0);
});

test("blocks fold, keeping their first line and their end", () => {
  const doc = "fun f x =\n  let\n    val y = x\n  in\n    y\n  end\n";
  const state = stateFor(doc);
  const letLine = state.doc.line(2);
  const range = foldable(state, letLine.from, letLine.to);
  expect(range).not.toBeNull();
  expect(state.sliceDoc(range!.to, range!.to + 3)).toBe("end");
  const funRange = foldable(state, 0, state.doc.line(1).to);
  expect(funRange).not.toBeNull();
});

// These tests put the cursor at the `‸` in each snippet of code and ask every
// completion source the language provides what it would offer there.

import { expect, test } from "bun:test";
import { EditorState } from "@codemirror/state";
import { ensureSyntaxTree } from "@codemirror/language";
import { CompletionContext } from "@codemirror/autocomplete";
import type { CompletionResult, CompletionSource } from "@codemirror/autocomplete";
import { sml } from "../dist/index.js";

async function labelsAt(code: string, explicit = false) {
  const pos = code.indexOf("‸");
  const doc = code.slice(0, pos) + code.slice(pos + 1);
  // A new state parses for a short time and then stops, which on a busy machine
  // leaves the tree unfinished. This finishes the parse, and the empty
  // transaction hands the finished tree to the state.
  const created = EditorState.create({ doc, extensions: [sml()] });
  ensureSyntaxTree(created, doc.length, 5000);
  const state = created.update({}).state;
  const context = new CompletionContext(state, pos, explicit);
  const sources = state.languageDataAt<CompletionSource>("autocomplete", pos);
  const labels: string[] = [];
  for (const source of sources) {
    const result = (await source(context)) as CompletionResult | null;
    if (result) for (const option of result.options) labels.push(option.label);
  }
  return labels;
}

async function offers(code: string, ...names: string[]) {
  const labels = await labelsAt(code);
  for (const name of names) expect(labels).toContain(name);
}

async function withholds(code: string, ...names: string[]) {
  const labels = await labelsAt(code);
  for (const name of names) expect(labels).not.toContain(name);
}

test("keywords and snippets are offered", async () => {
  await offers("fu‸", "fun", "functor");
  await offers("val x = l‸", "let");
  await offers("val x = c‸", "case");
  await offers("val x = i‸", "if");
  await offers("da‸", "datatype");
  await offers("st‸", "structure");
  await offers("si‸", "signature");
  await offers("val x = a andal‸", "andalso");
});

test("top-level Basis names and structures are offered", async () => {
  await offers("val x = pr‸", "print");
  await offers("val x = fo‸", "foldl");
  await offers("val x = SO‸", "SOME");
  await offers("val x = Li‸", "List", "ListPair");
  await offers("val x : in‸", "int");
});

test("structure members are offered after the structure name", async () => {
  await offers("val x = List.‸", "map", "foldl", "filter", "Empty");
  await offers("val x = String.‸", "concat", "explode", "isPrefix");
  await offers("val x = Int.to‸", "toString");
  await offers("val x = Char.is‸", "isDigit", "isAlpha");
  await offers("val x = Option.‸", "valOf", "getOpt", "SOME");
  await offers("val x = Real.‸", "floor", "fromInt");
  await offers("val x = Math.‸", "sqrt", "pi");
  await offers("val x = TextIO.‸", "print", "inputLine");
  await withholds("val x = List.‸", "case", "String", "explode", "@");
  await withholds("val x = List.‸", "print");
});

test("a structure declared in the file offers its members", async () => {
  const code = "structure Stack = struct\n  val empty = []\n  fun push x s = x :: s\nend\n\nval s = Stack.‸";
  await offers(code, "empty", "push");
});

test("open brings a structure's members into scope", async () => {
  await offers("open List\n\nval x = filt‸", "filter");
});

test("declared functions, values, datatypes and constructors are offered", async () => {
  await offers("fun double x = x * 2\n\nval y = dou‸", "double");
  await offers("val limit = 10\n\nfun f x = li‸", "limit");
  await offers("datatype shape = Circle of real | Square of real\n\nval s = Ci‸", "Circle", "Square");
  await offers("datatype shape = Circle of real\n\nval s : sh‸", "shape");
  await offers("exception Invalid of string\n\nval e = Inv‸", "Invalid");
  await offers("val (quot, rest) = (1, 2)\n\nval s = qu‸", "quot", "rest");
});

test("a function's own name is offered in its body", async () => {
  await offers("fun loop n = if n = 0 then 0 else lo‸", "loop");
});

test("parameters are offered in their own clause only", async () => {
  await offers("fun area width height = wid‸", "width", "height");
  await withholds("fun area width height = width * height\n\nval other = wid‸", "width", "height");
  await offers("fun f (first, second) {name, ...} = fi‸", "first", "second", "name");
  await withholds("fun f 0 = 0\n  | f n = n + ‸", "first");
  await offers("fun f [] = 0\n  | f (head :: tail) = he‸", "head", "tail");
});

test("let and local bindings are offered inside only", async () => {
  await offers("fun f n =\n  let\n    val doubled = n * 2\n  in\n    dou‸\n  end", "doubled", "n");
  await withholds("fun f n = let val doubled = n * 2 in doubled end\n\nval g = dou‸", "doubled");
  await offers("local\n  fun helper x = x\nin\n  fun visible y = hel‸\nend", "helper");
  await withholds("local\n  fun helper x = x\nin\n  fun visible y = helper y\nend\n\nval z = hel‸", "helper");
  await offers("local\n  fun helper x = x\nin\n  fun visible y = helper y\nend\n\nval z = vis‸", "visible");
});

test("case and fn bindings are offered in their own rule only", async () => {
  await offers("fun f m =\n  case m of\n    SOME inner => inn‸\n  | NONE => 0", "inner");
  await withholds("fun f m =\n  case m of\n    SOME inner => 0\n  | NONE => inn‸", "inner");
  await offers("val f = List.map (fn item => ite‸) xs", "item");
});

test("constructors in patterns are not offered as variables", async () => {
  const labels = await labelsAt("fun f NONE = 0\n  | f (SOME x) = ‸", true);
  expect(labels.filter((l) => l == "NONE").length).toBeLessThanOrEqual(1);
  expect(labels).toContain("x");
});

test("nothing is offered inside strings and comments", async () => {
  await withholds('val limit = 1\nval s = "li‸"', "limit", "let");
  await withholds("val limit = 1\n(* li‸ *)", "limit", "let");
  await withholds('val s = "List.‸"', "map");
});

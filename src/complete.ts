import {
  Completion,
  CompletionContext,
  CompletionResult,
  CompletionSource,
  completeFromList,
  ifNotIn,
  snippetCompletion as snip,
} from "@codemirror/autocomplete";
import { syntaxTree } from "@codemirror/language";
import { EditorState } from "@codemirror/state";
import { SyntaxNode } from "@lezer/common";
import { StructureMembers, structures, topLevel } from "./basis";
import { onlyAtCursor } from "./typed-word";

/// Snippets for the constructs people write most often in Standard ML.
export const snippets: readonly Completion[] = [
  snip("fun ${name} ${arg} =\n\t${}", { label: "fun", detail: "function", type: "keyword" }),
  snip("val ${name} = ${}", { label: "val", detail: "value", type: "keyword" }),
  snip("let\n\tval ${name} = ${value}\nin\n\t${}\nend", {
    label: "let",
    detail: "in end",
    type: "keyword",
  }),
  snip("case ${expression} of\n\t${pattern} => ${}\n| ${pattern} => ${}", {
    label: "case",
    detail: "of",
    type: "keyword",
  }),
  snip("if ${condition}\nthen ${}\nelse ${}", { label: "if", detail: "then else", type: "keyword" }),
  snip("fn ${x} => ${}", { label: "fn", detail: "anonymous function", type: "keyword" }),
  snip("datatype ${name} =\n\t${First}\n| ${Second} of ${type}", {
    label: "datatype",
    detail: "constructors",
    type: "keyword",
  }),
  snip("structure ${Name} =\nstruct\n\t${}\nend", {
    label: "structure",
    detail: "struct end",
    type: "keyword",
  }),
  snip("signature ${NAME} =\nsig\n\t${}\nend", {
    label: "signature",
    detail: "sig end",
    type: "keyword",
  }),
  snip("local\n\t${}\nin\n\t${}\nend", { label: "local", detail: "in end", type: "keyword" }),
];

const keywords = `
  abstype and andalso as case datatype do else end eqtype exception fn fun
  functor handle if in include infix infixr let local nonfix of op open orelse
  raise rec sharing sig signature struct structure then type val where while
  with withtype div mod`
  .split(/\s+/)
  .filter(Boolean)
  .map((label) => ({ label, type: "keyword" }));

// Symbolic names such as `@` or `<=` are members too, but nobody completes them.
const isWord = (name: string) => /^[A-Za-z]/.test(name);

function membersToCompletions(members: StructureMembers): Completion[] {
  return [
    ...members.values.filter(isWord).map((label) => ({ label, type: "function" })),
    ...(members.types ?? []).map((label) => ({ label, type: "type" })),
    ...(members.constructors ?? []).map((label) => ({ label, type: "enum" })),
    ...(members.exceptions ?? []).map((label) => ({ label, type: "class" })),
  ];
}

const structureNames = Object.keys(structures).map((label) => ({ label, type: "namespace" }));

const dontComplete = ["String", "Char", "BlockComment"];

const Identifier = /^[\w']*$/;

// A word straight after a dot names a member of a structure, and the sources
// for bare names have nothing useful to say there.
function afterDot(context: CompletionContext) {
  const word = context.matchBefore(/[\w']*/);
  const from = word ? word.from : context.pos;
  return from > 0 && context.state.sliceDoc(from - 1, from) == ".";
}

const fixedNames = completeFromList([
  ...snippets,
  ...keywords,
  ...membersToCompletions(topLevel),
  ...structureNames,
]);

/// Keywords, snippets, the top-level Basis Library names and the names of the
/// Basis structures. It offers nothing inside strings and comments, or after a
/// dot.
export const smlCompletion: CompletionSource = ifNotIn(dontComplete, (context) =>
  afterDot(context) ? null : fixedNames(context)
);

// ── Names declared in the file ────────────────────────────────────────────────

type Add = (label: string, type: string) => void;

const text = (state: EditorState, node: SyntaxNode) => state.sliceDoc(node.from, node.to);

// Every name a pattern binds. A pattern holds no expressions, so the search
// can go all the way down.
function patternVariables(state: EditorState, node: SyntaxNode, add: Add) {
  const cursor = node.cursor();
  const end = node.to;
  do {
    if (cursor.from >= end) break;
    if (cursor.name == "PatternVariable") add(text(state, cursor.node), "variable");
  } while (cursor.next());
}

// The names that a declaration brings into the scope around it.
function declared(state: EditorState, decl: SyntaxNode, add: Add) {
  switch (decl.name) {
    case "ValueDeclaration":
      for (const binding of decl.getChildren("ValueBinding")) {
        const pattern = binding.firstChild;
        if (pattern) patternVariables(state, pattern, add);
      }
      break;
    case "FunctionDeclaration":
      for (const clause of decl.getChildren("FunctionClause")) {
        const name = clause.getChild("FunctionName") ?? clause.getChild("InfixFunctionName");
        if (name) add(text(state, name), "function");
      }
      break;
    case "DatatypeDeclaration":
    case "AbstypeDeclaration":
      for (const name of decl.getChildren("TypeDefinition")) add(text(state, name), "type");
      for (const con of decl.getChildren("Constructor")) {
        const name = con.getChild("ConstructorDefinition");
        if (name) add(text(state, name), "enum");
      }
      if (decl.name == "AbstypeDeclaration") declaredIn(state, decl, add);
      break;
    case "TypeDeclaration":
      for (const name of decl.getChildren("TypeDefinition")) add(text(state, name), "type");
      break;
    case "ExceptionDeclaration":
      for (const name of decl.getChildren("ExceptionDefinition")) add(text(state, name), "class");
      break;
    case "LocalDeclaration": {
      // What follows `in` is visible after the `local`, and what comes before
      // it is visible only inside.
      const inKeyword = decl.getChild("in");
      for (let child = decl.firstChild; child; child = child.nextSibling)
        if (inKeyword && child.from > inKeyword.from) declared(state, child, add);
      break;
    }
    case "OpenDeclaration":
      for (const name of decl.getChildren("StructureName")) {
        const members = structures[text(state, name)];
        if (members) for (const option of membersToCompletions(members)) add(option.label, option.type!);
        const own = structureBody(state, text(state, name));
        if (own) declaredIn(state, own, add);
      }
      break;
    case "StructureDeclaration":
      for (const name of decl.getChildren("StructureDefinition")) add(text(state, name), "namespace");
      break;
    case "SignatureDeclaration":
      for (const name of decl.getChildren("SignatureDefinition")) add(text(state, name), "namespace");
      break;
    case "FunctorDeclaration":
      for (const name of decl.getChildren("FunctorDefinition")) add(text(state, name), "namespace");
      break;
  }
}

function declaredIn(state: EditorState, block: SyntaxNode, add: Add) {
  for (let child = block.firstChild; child; child = child.nextSibling) declared(state, child, add);
}

// The `struct ... end` of a structure declared in the file, by its name.
function structureBody(state: EditorState, name: string): SyntaxNode | null {
  for (const decl of syntaxTree(state).topNode.getChildren("StructureDeclaration")) {
    const def = decl.getChild("StructureDefinition");
    if (def && text(state, def) == name) return decl.getChild("Structure");
  }
  return null;
}

// The names a node binds for the code inside it.
function ownBindings(state: EditorState, node: SyntaxNode, add: Add) {
  switch (node.name) {
    case "FunctionClause":
      // The parameters are the patterns before the `=`.
      for (let child = node.firstChild; child && child.name != "="; child = child.nextSibling)
        if (child.name != "FunctionName" && child.name != "InfixFunctionName")
          patternVariables(state, child, add);
      break;
    case "Rule": {
      const pattern = node.firstChild;
      if (pattern) patternVariables(state, pattern, add);
      break;
    }
    case "ValueDeclaration":
      // `val rec f = fn ...` can call itself.
      if (node.getChild("rec")) declared(state, node, add);
      break;
    case "Program":
    case "Structure":
    case "LetExpression":
    case "LetStructure":
    case "LocalDeclaration":
    case "AbstypeDeclaration":
      // Inside a `local`, this takes in the declarations on both sides of `in`.
      for (let child = node.firstChild; child; child = child.nextSibling) declared(state, child, add);
      break;
  }
}

// Constructors share the syntax of variables in a pattern, so `NONE` in
// `case x of NONE => ...` reads as a variable. A name that is a known
// constructor is left out.
function constructorsIn(state: EditorState) {
  const names = new Set(topLevel.constructors);
  syntaxTree(state).iterate({
    enter: (node) => {
      if (node.name == "ConstructorDefinition" || node.name == "ExceptionDefinition")
        names.add(text(state, node.node));
    },
  });
  return names;
}

/// The names declared in the file that are in scope at the cursor: functions,
/// values, parameters, the variables bound by patterns, datatypes and their
/// constructors, exceptions, and structures.
export const localCompletionSource: CompletionSource = (context): CompletionResult | null => {
  const inner = syntaxTree(context.state).resolveInner(context.pos, -1);
  if (dontComplete.includes(inner.name) || afterDot(context)) return null;
  const word = context.matchBefore(/[A-Za-z][\w']*/);
  if (!word && !context.explicit) return null;
  const state = context.state;
  const constructors = constructorsIn(state);
  const seen = new Set<string>();
  const options: Completion[] = [];
  const add: Add = (label, type) => {
    if (seen.has(label) || label == word?.text || onlyAtCursor(context, label)) return;
    if (type == "variable" && constructors.has(label)) return;
    seen.add(label);
    options.push({ label, type });
  };
  for (let node: SyntaxNode | null = inner; node; node = node.parent) ownBindings(state, node, add);
  return { from: word ? word.from : context.pos, options, validFor: Identifier };
};

/// The members of a structure after its name and a dot: `List.` offers `map`
/// and `foldl`. A structure declared in the file offers what it declares.
export const structureCompletionSource: CompletionSource = (context) => {
  const inner = syntaxTree(context.state).resolveInner(context.pos, -1);
  if (dontComplete.includes(inner.name)) return null;
  const match = context.matchBefore(/(?:[A-Za-z][\w']*\.)+[\w']*/);
  if (!match) return null;
  const lastDot = match.text.lastIndexOf(".");
  const path = match.text.slice(0, lastDot).split(".");
  const name = path[path.length - 1];
  const from = match.from + lastDot + 1;

  const options: Completion[] = [];
  const members = structures[name];
  if (members) options.push(...membersToCompletions(members));
  const own = structureBody(context.state, name);
  if (own) {
    const seen = new Set(options.map((o) => o.label));
    declaredIn(context.state, own, (label, type) => {
      if (!seen.has(label)) {
        seen.add(label);
        options.push({ label, type });
      }
    });
  }
  return options.length ? { from, options, validFor: Identifier } : null;
};

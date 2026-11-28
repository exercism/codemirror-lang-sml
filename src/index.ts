import { parser } from "./syntax.grammar";
import {
  LRLanguage,
  LanguageSupport,
  foldNodeProp,
  indentService,
  syntaxTree,
} from "@codemirror/language";
import { styleTags, tags as t } from "@lezer/highlight";
import { EditorState } from "@codemirror/state";
import { SyntaxNode } from "@lezer/common";
import {
  localCompletionSource,
  smlCompletion,
  snippets,
  structureCompletionSource,
} from "./complete";

// A fold keeps the first line in view, which says what was folded away. A
// block that closes with `end` keeps the `end` in view too.
function foldBody(node: SyntaxNode, state: EditorState) {
  const line = state.doc.lineAt(node.from);
  const last = node.lastChild;
  const to = last && last.name == "end" ? last.from : node.to;
  return to > line.to ? { from: line.to, to } : null;
}

// SML has no layout rule, so the line above decides how far a new line is
// indented. A line that ends by opening something is followed by one indented
// under it, and any other line keeps its indentation.
const opensBlock =
  /(=|=>|\bof|\blet|\bin|\bthen|\belse|\blocal|\bstruct|\bsig|\bdo|\bhandle|\(|\[|\{)$/;

// A line that starts by closing a block lines up with the line that opened it.
const closers: { [word: string]: string[] } = {
  end: ["LetExpression", "LocalDeclaration", "Structure", "Signature", "LetStructure", "AbstypeDeclaration"],
  in: ["LetExpression", "LocalDeclaration", "LetStructure"],
  else: ["IfExpression"],
  ")": ["ParenthesizedExpression", "TuplePattern", "ParenthesizedType"],
  "]": ["ListExpression", "ListPattern"],
  "}": ["RecordExpression", "RecordPattern", "RecordType"],
};

const indentSml = indentService.of((context, pos) => {
  const state = context.state;
  const tree = syntaxTree(state);
  const inside = tree.resolveInner(pos, -1).name;
  if (inside == "BlockComment" || inside == "String") return null;

  const after = /^\s*(end|in|else|\)|\]|\})/.exec(state.doc.sliceString(pos, pos + 10));
  if (after) {
    const kinds = closers[after[1]];
    for (let node: SyntaxNode | null = tree.resolveInner(pos, 1); node; node = node.parent)
      if (kinds.includes(node.name) && node.from < pos)
        return context.lineIndent(state.doc.lineAt(node.from).from);
  }

  let line = context.lineAt(pos, -1);
  while (!/\S/.test(line.text) && line.from > 0) line = context.lineAt(line.from - 1, -1);
  if (!/\S/.test(line.text)) return 0;
  const code = line.text.replace(/\(\*.*?\*\)/g, "").trimEnd();
  const base = context.lineIndent(line.from);
  return opensBlock.test(code) ? base + context.unit : base;
});

export const smlLanguage = LRLanguage.define({
  name: "sml",
  parser: parser.configure({
    props: [
      foldNodeProp.add({
        "FunctionDeclaration ValueDeclaration DatatypeDeclaration": foldBody,
        "LetExpression LocalDeclaration CaseExpression Structure Signature": foldBody,
        "ListExpression RecordExpression ParenthesizedExpression RecordType": foldBody,
        BlockComment: foldBody,
      }),
      styleTags({
        "val fun and rec type datatype abstype withtype exception eqtype": t.definitionKeyword,
        "infix infixr nonfix op": t.definitionKeyword,
        "structure signature functor struct sig open include sharing where with": t.moduleKeyword,
        "let in end local": t.keyword,
        "if then else case of fn raise handle while do": t.controlKeyword,
        as: t.keyword,
        "andalso orelse": t.logicOperator,
        "div mod o before": t.arithmeticOperator,
        "true false": t.bool,
        Number: t.number,
        String: t.string,
        Char: t.character,
        BlockComment: t.blockComment,
        Wildcard: t.special(t.variableName),
        "FunctionName InfixFunctionName": t.definition(t.function(t.variableName)),
        "PatternVariable SpecName": t.definition(t.variableName),
        "Callee/VariableName Callee/QualifiedName/VariableName": t.function(t.variableName),
        VariableName: t.variableName,
        "StructureName SignatureName": t.namespace,
        "StructureDefinition SignatureDefinition FunctorDefinition": t.definition(t.namespace),
        TypeName: t.typeName,
        TypeDefinition: t.definition(t.typeName),
        TypeVariable: t.special(t.typeName),
        ConstructorName: t.className,
        "ConstructorDefinition ExceptionDefinition": t.definition(t.className),
        FieldName: t.propertyName,
        "Operator PrefixOperator FixityName": t.operator,
        '"#" "=" "|" "*"': t.operator,
        '"=>" "->"': t.punctuation,
        '":" ":>"': t.typeOperator,
        ", ;": t.separator,
        '. "..."': t.derefOperator,
        "( )": t.paren,
        '[ ] "#["': t.squareBracket,
        "{ }": t.brace,
      }),
    ],
  }),
  languageData: {
    commentTokens: { block: { open: "(*", close: "*)" } },
    closeBrackets: { brackets: ["(", "[", "{", '"'] },
    indentOnInput: /^\s*(end|in|else|\)|\]|\})$/,
  },
});

/// Standard ML language support, with completion for keywords, snippets, the
/// Basis Library and the names declared in the file.
export function sml() {
  return new LanguageSupport(smlLanguage, [
    indentSml,
    smlLanguage.data.of({ autocomplete: smlCompletion }),
    smlLanguage.data.of({ autocomplete: structureCompletionSource }),
    smlLanguage.data.of({ autocomplete: localCompletionSource }),
  ]);
}

export { parser, snippets, smlCompletion, structureCompletionSource, localCompletionSource };

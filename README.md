# Standard ML language support for CodeMirror

![NPM Version](https://img.shields.io/npm/v/@exercism/codemirror-lang-sml)

This package gives CodeMirror 6 a Lezer grammar for Standard ML (SML '97), with highlighting, indentation, folding and autocomplete.
Exercism's in-browser editor uses it for the Standard ML track.

⚠️ To ensure that the package can be integrated on the Exercism website, don't change the packages' versions:

```json
"@codemirror/language": "^6.10.1",
"@lezer/highlight": "^1.2.0",
"@lezer/lr": "^1.4.0"
```

## Install

- NPM: `npm install @exercism/codemirror-lang-sml`
- Yarn: `yarn add @exercism/codemirror-lang-sml`
- Bun: `bun add @exercism/codemirror-lang-sml`

## Usage

```js
import { EditorView, basicSetup } from "codemirror";
import { sml } from "@exercism/codemirror-lang-sml";

new EditorView({ extensions: [basicSetup, sml()], parent: document.body });
```

## What the grammar reads

The grammar reads the core language and the module language: values, functions with several clauses, datatypes, exceptions, `local`, `let`, `case`, `fn`, `handle`, records, structures, signatures and functors.
Comments nest, as they do in SML.

SML lets a program declare its own infix operators, and a grammar can't follow those declarations.
So the grammar reads every symbolic name (`+`, `::`, `@`, `|>`) and the words `div`, `mod`, `o` and `before` as infix operators, all with the same precedence.
If a program declares a word such as `add` as infix, the grammar will read `a add b` as a function call.

## Completion

The completion offers:

- the keywords, and snippets for `fun`, `val`, `let`, `case`, `if`, `fn`, `datatype`, `structure`, `signature` and `local`.
- the names that every program can use without a structure, such as `print`, `map`, `SOME` and `Fail`.
- the members of a Basis Library structure after its name and a dot, as in `List.` or `String.`, and the members of a structure declared in the file.
- the names declared in the file where they are in scope: functions, values, parameters, the variables bound by patterns, datatypes, constructors, exceptions and structures. After `open List`, the members of `List` are offered without the prefix.

Completion switches off inside strings and comments.

## Developing

Run `bun install` to install the dependencies.
Then run `bun run dev` to start a [Vite](https://vite.dev/) server (usually at http://localhost:5173/), which shows `index.html` with a sample program in the editor.

The source files are:

```text
src
├── index.ts (the language, highlighting, indentation and folding)
├── syntax.grammar (the Lezer grammar)
├── tokens.ts (the tokenizer for nested comments)
├── complete.ts (the completion sources)
└── basis.ts (the Basis Library names)
```

## Building

Run `bun run prepare` to build the package into `dist`.
`bun install` also runs this script.

## Testing

Run `bun run test`.
It builds the package and then runs the tests in `test/`.
The grammar tests in `test/cases` use the built parser, because the grammar needs the tokenizer in `src/tokens.ts`.

## Publishing

To publish a new version, set `version` in `package.json` and commit it.
Then push a git tag named `v` followed by that version, such as `v1.0.1` for version 1.0.1.
The publish workflow builds and tests the package, then publishes it to npm.

import { ExternalTokenizer } from "@lezer/lr";
import { BlockComment } from "./syntax.grammar.terms";

const parenL = 40, parenR = 41, star = 42;

// SML comments nest, so `(* a (* b *) c *)` is one comment. A Lezer token
// can't count, so this tokenizer does. An unclosed comment runs to the end of
// the file, which is what the compiler does too.
export const comments = new ExternalTokenizer((input) => {
  if (input.next != parenL || input.peek(1) != star) return;
  input.advance(2);
  let depth = 1;
  for (let next: number = input.next; next >= 0; next = input.next) {
    if (next == parenL && input.peek(1) == star) {
      input.advance(2);
      depth++;
    } else if (next == star && input.peek(1) == parenR) {
      input.advance(2);
      if (--depth == 0) break;
    } else {
      input.advance();
    }
  }
  input.acceptToken(BlockComment);
});

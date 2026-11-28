// The parts of the Standard ML Basis Library that the editor offers. The lists
// follow the Basis Library specification at https://smlfamily.github.io/Basis/.

export interface StructureMembers {
  values: string[];
  types?: string[];
  constructors?: string[];
  exceptions?: string[];
}

const words = (text: string) => text.split(/\s+/).filter(Boolean);

const integer: StructureMembers = {
  values: words(`
    toLarge fromLarge toInt fromInt precision minInt maxInt + - * div mod quot rem
    compare < <= > >= ~ abs min max sign sameSign fmt toString scan fromString`),
  types: ["int"],
};

const word: StructureMembers = {
  values: words(`
    wordSize toLarge toLargeX fromLarge toInt toIntX fromInt toLargeInt
    toLargeIntX fromLargeInt andb orb xorb notb << >> ~>> + - * div mod compare
    < <= > >= ~ min max fmt toString scan fromString`),
  types: ["word"],
};

const real: StructureMembers = {
  values: words(`
    radix precision maxFinite minPos minNormalPos posInf negInf + - * / rem *+
    *- ~ abs min max sign signBit sameSign copySign compare compareReal < <= >
    >= == != ?= unordered isFinite isNan isNormal class toManExp fromManExp
    split realMod nextAfter checkFloat realFloor realCeil realTrunc realRound
    floor ceil trunc round toInt toLargeInt fromInt fromLargeInt toLarge
    fromLarge fmt toString scan fromString toDecimal fromDecimal`),
  types: ["real"],
};

export const structures: { [name: string]: StructureMembers } = {
  List: {
    values: words(`
      null length @ hd tl last getItem nth take drop rev concat revAppend app
      map mapPartial find filter partition foldl foldr exists all tabulate
      collate`),
    types: ["list"],
    constructors: ["nil"],
    exceptions: ["Empty"],
  },
  ListPair: {
    values: words(`
      zip zipEq unzip app appEq map mapEq foldl foldr foldlEq foldrEq all exists
      allEq`),
    exceptions: ["UnequalLengths"],
  },
  String: {
    values: words(`
      maxSize size sub extract substring ^ concat concatWith str implode explode
      map translate tokens fields isPrefix isSubstring isSuffix compare collate
      < <= > >= toString scan fromString toCString fromCString`),
    types: ["string", "char"],
  },
  Char: {
    values: words(`
      minChar maxChar maxOrd ord chr succ pred compare < <= > >= contains
      notContains isAscii toLower toUpper isAlpha isAlphaNum isCntrl isDigit
      isGraph isHexDigit isLower isPrint isSpace isPunct isUpper toString scan
      fromString toCString fromCString`),
    types: ["char"],
  },
  Substring: {
    values: words(`
      sub size base string substring extract full isEmpty getc first triml
      trimr slice concat concatWith explode isPrefix isSubstring isSuffix
      compare collate splitl splitr splitAt dropl dropr takel taker position
      span translate tokens fields app foldl foldr`),
    types: ["substring"],
  },
  StringCvt: {
    values: words(`padLeft padRight splitl takel dropl skipWS scanString`),
    types: ["radix", "realfmt", "reader", "cs"],
    constructors: words(`BIN OCT DEC HEX SCI FIX GEN EXACT`),
  },
  Int: integer,
  Int32: integer,
  Int64: integer,
  IntInf: {
    values: [...integer.values, ...words(`divMod quotRem pow log2 orb xorb andb notb << ~>>`)],
    types: ["int"],
  },
  LargeInt: integer,
  Position: integer,
  Word: word,
  Word8: word,
  Word32: word,
  Word64: word,
  LargeWord: word,
  Real: real,
  LargeReal: real,
  Math: {
    values: words(`
      pi e sqrt sin cos tan asin acos atan atan2 exp pow ln log10 sinh cosh
      tanh`),
  },
  Bool: {
    values: words(`not toString scan fromString`),
    types: ["bool"],
    constructors: ["true", "false"],
  },
  Option: {
    values: words(`getOpt isSome valOf filter join app map mapPartial compose composePartial`),
    types: ["option"],
    constructors: ["SOME", "NONE"],
    exceptions: ["Option"],
  },
  General: {
    values: words(`exnName exnMessage ! := o before ignore`),
    types: words(`unit exn order`),
    constructors: words(`LESS EQUAL GREATER`),
    exceptions: words(`Bind Match Chr Div Domain Fail Overflow Size Span Subscript`),
  },
  Array: {
    values: words(`
      maxLen array fromList tabulate length sub update vector copy copyVec
      appi app modifyi modify foldli foldri foldl foldr findi find exists all
      collate`),
    types: ["array"],
  },
  Array2: {
    values: words(`
      array fromList tabulate sub update dimensions nRows nCols row column
      copy appi app modifyi modify foldi fold`),
    types: ["array", "region", "traversal"],
    constructors: ["RowMajor", "ColMajor"],
  },
  ArraySlice: {
    values: words(`
      length sub update full slice subslice base vector copy copyVec isEmpty
      getItem appi app modifyi modify foldli foldri foldl foldr findi find
      exists all collate`),
    types: ["slice"],
  },
  Vector: {
    values: words(`
      maxLen fromList tabulate length sub update concat appi app mapi map
      foldli foldri foldl foldr findi find exists all collate`),
    types: ["vector"],
  },
  VectorSlice: {
    values: words(`
      length sub full slice subslice base vector concat isEmpty getItem appi
      app mapi map foldli foldri foldl foldr findi find exists all collate`),
    types: ["slice"],
  },
  TextIO: {
    values: words(`
      print input input1 inputN inputAll inputLine endOfStream output output1
      flushOut openIn openOut openAppend closeIn closeOut stdIn stdOut stdErr`),
    types: ["instream", "outstream"],
  },
};

/// The values, types, constructors and exceptions that every SML program can
/// use without naming a structure.
export const topLevel: StructureMembers = {
  values: words(`
    map app foldl foldr rev length hd tl null nth print ord chr size str
    explode implode concat substring not abs floor ceil round trunc real ref
    ignore valOf isSome getOpt exnName exnMessage vector use`),
  types: words(`
    int real string char bool list option unit exn ref array vector word order
    substring`),
  constructors: words(`SOME NONE nil true false LESS EQUAL GREATER ref`),
  exceptions: words(`
    Bind Match Chr Div Domain Empty Fail Option Overflow Size Span Subscript`),
};

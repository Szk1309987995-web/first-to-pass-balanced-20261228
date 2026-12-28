// Balanced brackets checker.
// Reads one input file /input/<id>.in (or $MAKEFUN_INPUT_DIR/<id>.in) and
// writes /output/<id>.out (or $MAKEFUN_OUTPUT_DIR/<id>.out) with one line
// per input line: "true" if the line's brackets are balanced and properly
// nested, "false" otherwise.
//
// Rules: a line ends at LF (0x0A) only; an empty line is a line; a file
// ending in LF has no extra line after it; an empty file has zero lines.
// Only the six ASCII characters ( ) [ ] { } count, wherever they stand;
// every other byte is ignored. A line is balanced iff every opener is
// closed by the matching kind later on the same line, closing in reverse
// order of opening. Iterative stack — no recursion.
//
// Performance: a single pass over the raw bytes, no per-line allocation.
// The stack is one array reused across lines (reset by a top index), and
// once a line is known to be unbalanced its remaining bytes are scanned
// for the next LF only, with no further stack work.
const fs = require("node:fs");
const path = require("node:path");

const inputDir = process.env.MAKEFUN_INPUT_DIR || "/input";
const outputDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";

const inputFiles = fs.readdirSync(inputDir);
// Prefer a file ending in ".in" when one exists; otherwise fall back to
// the single file when there is exactly one; throw only when there is no
// usable input file at all (e.g. an empty directory).
const inFiles = inputFiles.filter((f) => f.endsWith(".in"));
let inputName;
if (inFiles.length > 0) {
  inputName = inFiles[0];
} else if (inputFiles.length === 1) {
  inputName = inputFiles[0];
} else {
  throw new Error(`expected an input file in ${inputDir}, found ${inputFiles.length} files and none ending in .in`);
}
const id = inputName.endsWith(".in") ? inputName.slice(0, -3) : inputName;
const inputPath = path.join(inputDir, inputName);
const outputPath = path.join(outputDir, `${id}.out`);

const data = fs.readFileSync(inputPath);

// Byte codes of the six brackets.
const OPEN_PAREN = 0x28; // (
const CLOSE_PAREN = 0x29; // )
const OPEN_BRACKET = 0x5b; // [
const CLOSE_BRACKET = 0x5d; // ]
const OPEN_BRACE = 0x7b; // {
const CLOSE_BRACE = 0x7d; // }

// Reusable stack of open brackets for the current line; `top` is the
// number of brackets currently open. Reset per line by setting top = 0,
// so no array is allocated per line.
const stack = [];
let top = 0;
// True once the current line is already known to be unbalanced; its
// remaining bytes are then scanned only for the next LF.
let bad = false;

const out = [];
for (let i = 0; i < data.length; i++) {
  const b = data[i];
  if (b === 0x0a) {
    // End of the current line: balanced iff nothing is open and no
    // fault was seen.
    out.push(top === 0 && !bad ? "true\n" : "false\n");
    top = 0;
    bad = false;
    continue;
  }
  if (bad) continue;
  if (b === OPEN_PAREN || b === OPEN_BRACKET || b === OPEN_BRACE) {
    stack[top++] = b;
  } else if (b === CLOSE_PAREN || b === CLOSE_BRACKET || b === CLOSE_BRACE) {
    if (top === 0) {
      bad = true; // closer with nothing open
    } else {
      const open = stack[--top];
      if (
        (b === CLOSE_PAREN && open !== OPEN_PAREN) ||
        (b === CLOSE_BRACKET && open !== OPEN_BRACKET) ||
        (b === CLOSE_BRACE && open !== OPEN_BRACE)
      ) {
        bad = true; // crossing kinds, e.g. ([)]
      }
    }
  }
  // Every other byte is ignored entirely.
}
// A file not ending in LF still has a final line; a file ending in LF
// (or an empty file) has none.
if (data.length > 0 && data[data.length - 1] !== 0x0a) {
  out.push(top === 0 && !bad ? "true\n" : "false\n");
}

// Write the output file once (never reopen per line). Do not delete or
// recreate the output directory itself.
fs.writeFileSync(outputPath, out.join(""));

import { split as shellwordsSplit } from "shellwords";

export const shellSplit = (words: string): string[] => {
  return shellwordsSplit(words.trim());
};

const needsQuoting = (word: string): boolean =>
  word === "" || /[\s"'\\]/.test(word);

/**
 * Quotes a word so that `shellSplit` restores it exactly. `shellwords` strips
 * only the first backslash of a quoted segment, so escapes inside quotes do not
 * round-trip. Plain text therefore goes into single quotes, and every `'` or
 * `\` gets its own double-quoted segment; adjacent segments form one word.
 */
const quote = (word: string): string => {
  if (word === "") {
    return "''";
  }

  return word
    .split(/(['\\])/)
    .filter((piece) => piece !== "")
    .map((piece) => {
      if (piece === "'") {
        return '"\'"';
      }
      if (piece === "\\") {
        return '"\\\\"';
      }
      return `'${piece}'`;
    })
    .join("");
};

export const shellJoin = (words: string[]): string => {
  return words
    .map((word) => (needsQuoting(word) ? quote(word) : word))
    .join(" ");
};

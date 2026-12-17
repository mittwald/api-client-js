import { describe, expect, test } from "vitest";
import { shellJoin, shellSplit } from "./shellwords.js";

describe("shellJoin", () => {
  test("leaves plain words unquoted", () => {
    expect(shellJoin(["npm", "run", "start"])).toBe("npm run start");
  });

  test("keeps commands with double quotes readable", () => {
    expect(shellJoin(["sh", "-c", 'echo "hi"'])).toBe("sh -c 'echo \"hi\"'");
  });

  test.each([
    [["sh", "-c", "echo hello world"]],
    [["sh", "-c", 'echo "hi"']],
    [["sh", "-c", "echo 'hi'"]],
    [["printf", "a\\b"]],
    [["node", "", "--flag"]],
    [["echo", "mixed \"double\" and 'single' \\ quotes"]],
  ])("round-trips %j through shellSplit", (argv) => {
    expect(shellSplit(shellJoin(argv))).toEqual(argv);
  });
});

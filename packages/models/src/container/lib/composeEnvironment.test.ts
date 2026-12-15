import { expect, test } from "vitest";
import { parseComposeEnvironmentList } from "./composeEnvironment.js";

test("keeps quotes and ` # ` as part of the value", () => {
  expect(
    parseComposeEnvironmentList([
      'CONFIG={"a":1}',
      "GREETING='hello'",
      "COLOR=#fff # not a comment",
    ]),
  ).toEqual({
    CONFIG: '{"a":1}',
    GREETING: "'hello'",
    COLOR: "#fff # not a comment",
  });
});

test("splits at the first `=` only", () => {
  expect(parseComposeEnvironmentList(["DSN=a=b=c"])).toEqual({ DSN: "a=b=c" });
});

test("keeps empty values and skips entries without a value", () => {
  expect(parseComposeEnvironmentList(["EMPTY=", "FROM_SHELL", "=x"])).toEqual({
    EMPTY: "",
  });
});

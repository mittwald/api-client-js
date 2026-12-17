import { expect, test } from "vitest";

import { arrayRemoveItem } from "./arrayRemoveItem.js";

test("removes the first matching item", () => {
  const items = ["a", "b", "c", "b"];
  arrayRemoveItem(items, (i) => i === "b");
  expect(items).toEqual(["a", "c", "b"]);
});

test("leaves the array untouched when nothing matches", () => {
  const items = ["a", "b", "c"];
  arrayRemoveItem(items, (i) => i === "x");
  expect(items).toEqual(["a", "b", "c"]);
});

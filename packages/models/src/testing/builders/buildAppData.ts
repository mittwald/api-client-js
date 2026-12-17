import type { AppData } from "../../app/App/types.js";

export function buildAppData(overrides?: Partial<AppData>): AppData {
  return {
    name: "WordPress",
    id: "app-id",
    stagingAllowed: false,
    tags: [],
    ...overrides,
  };
}

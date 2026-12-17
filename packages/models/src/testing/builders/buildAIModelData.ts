import type { AIModelData } from "../../ai/AIModel/types.js";

export function buildAIModelData(
  overrides?: Partial<AIModelData>,
): AIModelData {
  return {
    termsOfServiceLink: "https://tos.example.com/model",
    docLink: "https://docs.example.com/model",
    displayName: "GPT Test",
    name: "gpt-test",
    label: "stable",
    activeAt: "2024-01-01T00:00:00.000Z",
    replacesModelNames: [],
    status: "active",
    tokenFactor: 1,
    ...overrides,
  };
}

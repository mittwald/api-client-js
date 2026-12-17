import { OpenAPIV3 } from "openapi-types";
import { CodeGenerationModel } from "../CodeGenerationModel.js";

const doc: OpenAPIV3.Document = {
  openapi: "3.0.3",
  info: { title: "Test API", version: "1.0.0" },
  tags: [{ name: "app" }],
  paths: {
    "/apps": {
      get: {
        operationId: "app-list-apps",
        tags: ["app"],
        summary: "List apps.",
        responses: { "200": { description: "OK" } },
      },
    },
    "/experimental-v2/apps": {
      post: {
        operationId: "app-create-app-experimental",
        tags: ["app"],
        summary: "Create an app.",
        responses: { "201": { description: "Created" } },
        "x-experimental": true,
      } as OpenAPIV3.OperationObject,
    },
  },
};

describe("experimental operations", () => {
  test("are left out by default", () => {
    const model = CodeGenerationModel.fromDoc("Api", doc);

    expect(model.paths.compileDescriptors()).not.toContain(
      "appCreateAppExperimental",
    );
    expect(model.paths.compileClient()).not.toContain("createAppExperimental");
  });

  test("are emitted with includeExperimental", () => {
    const model = CodeGenerationModel.fromDoc("Api", doc, {
      includeExperimental: true,
    });

    expect(model.paths.compileDescriptors()).toContain(
      'path: "/experimental-v2/apps"',
    );
    expect(model.paths.compileClient()).toContain("createAppExperimental");
  });

  test("carry an @experimental tag, other operations do not", () => {
    const model = CodeGenerationModel.fromDoc("Api", doc, {
      includeExperimental: true,
    });
    const client = model.paths.compileClient().replace(/\s+/g, " ");

    expect(client).toMatch(
      /Create an app\. \* @experimental [^*]*\*\/ createAppExperimental:/,
    );
    expect(client).toMatch(/\/\*\* List apps\. \*\/ listApps:/);
  });

  test("carry experimental: true on their runtime descriptor, other operations do not", () => {
    const model = CodeGenerationModel.fromDoc("Api", doc, {
      includeExperimental: true,
    });
    const descriptors = model.paths.compileDescriptors().replace(/\s+/g, " ");

    expect(descriptors).toMatch(
      /export const appCreateAppExperimental: [^=]*= \{ [^}]*experimental: true, \};/,
    );
    expect(descriptors).toMatch(
      /export const appListApps: [^=]*= \{ [^}]*operationId: "app-list-apps", \};/,
    );
  });
});

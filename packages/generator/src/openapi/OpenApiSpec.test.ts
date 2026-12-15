import { OpenAPIV3 } from "openapi-types";
import { OpenApiSpec } from "./OpenApiSpec.js";
import { OpenAPISchemaValidationError } from "./OpenAPISchemaValidationError.js";
import { makePetstoreDoc } from "../generation/model/__fixtures__/petstore.js";

const documentWithSchemas = (
  schemas: Record<string, unknown>,
): OpenAPIV3.Document =>
  ({
    openapi: "3.0.3",
    info: { title: "Test", version: "1.0.0" },
    paths: {},
    components: { schemas },
  }) as unknown as OpenAPIV3.Document;

test.each([
  ["boolean", { type: "boolean", const: false }],
  ["string", { type: "string", const: "foo" }],
  ["number", { type: "number", const: 42 }],
  ["integer", { type: "integer", const: 0 }],
])("a %s schema using the const keyword validates", async (_name, schema) => {
  const spec = await OpenApiSpec.parse(documentWithSchemas({ Tagged: schema }));

  expect(spec.document.components?.schemas?.Tagged).toEqual(schema);
});

test("a discriminated union tagged with const validates", async () => {
  const schemas = {
    ProgressEvent: {
      type: "object",
      required: ["event", "done"],
      properties: {
        event: { type: "string", const: "progress" },
        done: { type: "boolean", const: false },
      },
    },
    DoneEvent: {
      type: "object",
      required: ["event", "done"],
      properties: {
        event: { type: "string", const: "done" },
        done: { type: "boolean", const: true },
      },
    },
    StreamEvent: {
      oneOf: [
        { $ref: "#/components/schemas/ProgressEvent" },
        { $ref: "#/components/schemas/DoneEvent" },
      ],
    },
  };

  const spec = await OpenApiSpec.parse(documentWithSchemas(schemas));

  expect(spec.document.components?.schemas).toEqual(schemas);
});

test("unknown schema keywords are still rejected", async () => {
  await expect(
    OpenApiSpec.parse(
      documentWithSchemas({
        Broken: { type: "string", definitelyNotAKeyword: true },
      }),
    ),
  ).rejects.toThrow(/Failed parsing OpenAPISpec/);
});

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const buildDoc = (overrides: Record<string, any> = {}): any => ({
  openapi: "3.0.3",
  info: { title: "Test API", version: "1.0.0" },
  paths: {},
  ...overrides,
});

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const docWithSchema = (schema: any) =>
  buildDoc({
    components: {
      schemas: {
        Conversation: schema,
      },
    },
  });

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const docWithOperation = (operation: any) =>
  buildDoc({
    paths: {
      "/conversations": {
        get: {
          operationId: "conversation-list",
          responses: { "200": { description: "OK" } },
          ...operation,
        },
      },
    },
  });

test("a deprecated schema property does not invalidate the spec", async () => {
  const doc = docWithSchema({
    type: "object",
    properties: {
      lastMessageAt: {
        type: "string",
        format: "date-time",
        deprecated: true,
      },
    },
  });

  await expect(OpenApiSpec.parse(doc)).resolves.toBeInstanceOf(OpenApiSpec);
});

test("a deprecated schema object does not invalidate the spec", async () => {
  const doc = docWithSchema({
    type: "object",
    deprecated: true,
    properties: { id: { type: "string" } },
  });

  await expect(OpenApiSpec.parse(doc)).resolves.toBeInstanceOf(OpenApiSpec);
});

test("a deprecated operation does not invalidate the spec", async () => {
  const doc = docWithOperation({ deprecated: true });

  await expect(OpenApiSpec.parse(doc)).resolves.toBeInstanceOf(OpenApiSpec);
});

test("a deprecated parameter does not invalidate the spec", async () => {
  const doc = docWithOperation({
    parameters: [
      {
        name: "legacyFilter",
        in: "query",
        deprecated: true,
        schema: { type: "string" },
      },
    ],
  });

  await expect(OpenApiSpec.parse(doc)).resolves.toBeInstanceOf(OpenApiSpec);
});

test("a deprecated response header does not invalidate the spec", async () => {
  const doc = docWithOperation({
    responses: {
      "200": {
        description: "OK",
        headers: {
          "X-Legacy": { deprecated: true, schema: { type: "string" } },
        },
      },
    },
  });

  await expect(OpenApiSpec.parse(doc)).resolves.toBeInstanceOf(OpenApiSpec);
});

test("unknown keywords are still rejected", async () => {
  const doc = docWithOperation({ bogusUnknownKey: true });

  await expect(OpenApiSpec.parse(doc)).rejects.toThrow(/OpenAPI is invalid/);
});

describe("parsing a valid v3 document", () => {
  test("keeps the document as-is", async () => {
    const doc = makePetstoreDoc();

    const spec = await OpenApiSpec.parse(doc);

    expect(spec.document).toBe(doc);
  });

  test("exposes the document through the instance", async () => {
    const spec = await OpenApiSpec.parse(makePetstoreDoc());

    expect(spec.document.info.title).toBe("Petstore");
    expect(Object.keys(spec.document.paths)).toEqual([
      "/pets",
      "/pets/{petId}",
    ]);
  });

  test("accepts a document constructed directly", () => {
    const doc = makePetstoreDoc();

    expect(new OpenApiSpec(doc).document).toBe(doc);
  });
});

describe("validation", () => {
  const invalidDoc = { openapi: "3.0.3", info: { title: "Broken" } };

  test("rejects a document that does not satisfy the OpenAPI schema", async () => {
    await expect(OpenApiSpec.parse(invalidDoc)).rejects.toThrow(
      "Failed parsing OpenAPISpec",
    );
  });

  test("names the failure OpenAPIParserError", async () => {
    await expect(OpenApiSpec.parse(invalidDoc)).rejects.toMatchObject({
      name: "OpenAPIParserError",
    });
  });

  test("keeps the validation error as the cause", async () => {
    const error = await OpenApiSpec.parse(invalidDoc).catch((e) => e);

    expect(error.cause()).toBeInstanceOf(OpenAPISchemaValidationError);
  });

  test("accepts the same document when validation is skipped", async () => {
    const spec = await OpenApiSpec.parse(invalidDoc, { skipValidation: true });

    expect(spec.document.info.title).toBe("Broken");
  });
});

describe("swagger 2 conversion", () => {
  const swaggerDoc = {
    swagger: "2.0",
    info: { title: "Legacy", version: "1.0.0" },
    paths: {
      "/pets": {
        get: {
          operationId: "listPets",
          responses: {
            "200": { description: "ok", schema: { type: "array", items: {} } },
          },
        },
      },
    },
  };

  test("converts a swagger 2 document to OpenAPI 3", async () => {
    const spec = await OpenApiSpec.parse(swaggerDoc);

    expect(spec.document.openapi).toMatch(/^3\./);
    expect(spec.document.paths["/pets"]?.get?.operationId).toBe("listPets");
  });
});

describe("malformed input", () => {
  test("rejects a document without a version field", async () => {
    await expect(OpenApiSpec.parse({ info: {} })).rejects.toThrow(
      "Failed parsing OpenAPISpec",
    );
  });
});

describe("OpenAPI 3.1 and 3.2 documents", () => {
  const document32 = {
    openapi: "3.2.0",
    info: { title: "Test", version: "1.0.0" },
    paths: {
      "/search": {
        query: {
          operationId: "search",
          requestBody: {
            content: {
              "application/json": {
                schema: { type: ["string", "null"] },
              },
            },
          },
          responses: { "200": { description: "ok" } },
        },
      },
    },
    components: {
      schemas: {
        Nullable: { anyOf: [{ type: "string" }, { type: "null" }] },
      },
    },
  };

  // The same document without the query operation, which only OpenAPI 3.2 has.
  const { query: searchOperation } = document32.paths["/search"];
  const documentWithoutQuery = {
    ...document32,
    paths: { "/search": { post: searchOperation } },
  };

  test("a 3.2.0 document with a query operation, type lists and null types validates", async () => {
    const spec = await OpenApiSpec.parse(document32);

    expect(spec.document.openapi).toBe("3.2.0");
  });

  test("a 3.1.0 document with type lists and null types validates", async () => {
    const spec = await OpenApiSpec.parse({
      ...documentWithoutQuery,
      openapi: "3.1.0",
    });

    expect(spec.document.openapi).toBe("3.1.0");
  });

  test("a 3.1.0 document with a query operation is rejected", async () => {
    await expect(
      OpenApiSpec.parse({ ...document32, openapi: "3.1.0" }),
    ).rejects.toThrow("Failed parsing OpenAPISpec");
  });

  test("the document is not modified by the validation", async () => {
    const input = structuredClone(document32);

    const spec = await OpenApiSpec.parse(input);

    expect(spec.document).toEqual(document32);
  });

  test("an invalid 3.2 document is rejected", async () => {
    await expect(
      OpenApiSpec.parse({ ...document32, info: { title: "Test" } }),
    ).rejects.toThrow("Failed parsing OpenAPISpec");
  });

  test("a 3.0 document using a type list is still rejected", async () => {
    await expect(
      OpenApiSpec.parse({ ...documentWithoutQuery, openapi: "3.0.3" }),
    ).rejects.toThrow("Failed parsing OpenAPISpec");
  });
});

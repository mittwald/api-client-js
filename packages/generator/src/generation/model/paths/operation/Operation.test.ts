import { OpenAPIV3 } from "openapi-types";
import { OpenApiSpec } from "../../../../openapi/OpenApiSpec.js";
import { CodeGenerationModel } from "../../CodeGenerationModel.js";
import { makePetstoreDoc } from "../../__fixtures__/petstore.js";

const oauth2Scheme = (): OpenAPIV3.OAuth2SecurityScheme => ({
  type: "oauth2",
  flows: {
    authorizationCode: {
      authorizationUrl: "https://example.com/authorize",
      tokenUrl: "https://example.com/token",
      scopes: {
        "pet:read": "Read pets",
        "pet:write": "Write pets",
      },
    },
  },
});

const buildModel = (doc: OpenAPIV3.Document) =>
  CodeGenerationModel.fromDoc("PetstoreAPI", doc);

type OperationDoc = OpenAPIV3.OperationObject & {
  "x-oauth-unsupported"?: unknown;
};

const getOperation = (
  doc: OpenAPIV3.Document,
  path: string,
  method: OpenAPIV3.HttpMethods,
): OperationDoc => {
  const pathItem = doc.paths[path] as OpenAPIV3.PathItemObject;
  return pathItem[method] as OperationDoc;
};

const flat = (s: string) => s.replace(/\s+/g, " ").trim();

const operationFor = (model: CodeGenerationModel, id: string) =>
  model.paths.getFlattenedOperations().find((op) => op.id.raw === id)!;

describe("oauth2 security schemes", () => {
  /** @see https://spec.openapis.org/oas/v3.1.0#security-scheme-object */
  test("accepts an oauth2 scheme when parsing and compiling", async () => {
    const doc = makePetstoreDoc();
    doc.components!.securitySchemes!.oauth = oauth2Scheme();
    getOperation(doc, "/pets", OpenAPIV3.HttpMethods.POST).security = [
      { oauth: ["pet:read"] },
    ];

    const parsed = await OpenApiSpec.parse(doc);
    const model = CodeGenerationModel.fromDoc("PetstoreAPI", parsed.document);

    await expect(
      model.compileTypes({ rootNamespace: "PetstoreAPI" }),
    ).resolves.toContain("export declare namespace PetstoreAPI");
    expect(
      flat(operationFor(model, "createPet").compileDescriptor()),
    ).toContain('scopes: [{"oauth":["pet:read"]}],');
  });

  /** @see https://spec.openapis.org/oas/v3.1.0#security-requirement-object */
  test("maps oauth2 scope requirements and skips oauth2 schemes in request headers", async () => {
    const doc = makePetstoreDoc();
    doc.components!.securitySchemes!.oauth = oauth2Scheme();
    getOperation(doc, "/pets", OpenAPIV3.HttpMethods.POST).security = [
      { accessToken: [] },
      { oauth: ["pet:read"] },
    ];

    const model = buildModel(doc);
    const operation = operationFor(model, "createPet");
    const types = await model.compileTypes({ rootNamespace: "PetstoreAPI" });

    expect(operation.scopes).toEqual([{ oauth: ["pet:read"] }]);
    expect(flat(operation.compileDescriptor())).toContain(
      'scopes: [{"oauth":["pet:read"]}],',
    );
    expect(JSON.stringify(operation.parameters.header?.schemaObject)).toContain(
      "Partial<PetstoreAPI.Components.SecuritySchemes.AccessToken>",
    );
    expect(
      JSON.stringify(operation.parameters.header?.schemaObject),
    ).not.toContain("Oauth");
    expect(flat(types)).toContain(
      'export interface AccessToken { "x-access-token": string; }',
    );
    expect(flat(types)).toContain(
      "Partial<PetstoreAPI.Components.SecuritySchemes.AccessToken>",
    );
    expect(flat(types)).not.toContain("SecuritySchemes.Oauth");
  });

  /** @see https://spec.openapis.org/oas/v3.1.0#security-requirement-object */
  test("requires a header scheme when oauth2 alternatives are unsupported", () => {
    const doc = makePetstoreDoc();
    doc.components!.securitySchemes!.oauth = oauth2Scheme();
    getOperation(doc, "/pets", OpenAPIV3.HttpMethods.POST).security = [
      { accessToken: [] },
      { oauth: ["pet:read"] },
    ];
    getOperation(doc, "/pets", OpenAPIV3.HttpMethods.POST)[
      "x-oauth-unsupported"
    ] = true;

    const operation = operationFor(buildModel(doc), "createPet");
    const header = JSON.stringify(operation.parameters.header?.schemaObject);

    expect(header).toContain(
      '"tsType":"PetstoreAPI.Components.SecuritySchemes.AccessToken"',
    );
    expect(header).not.toContain("Partial<");
  });

  /** @see https://spec.openapis.org/oas/v3.1.0#security-requirement-object */
  test("requires a header security scheme for a single requirement alternative", () => {
    const doc = makePetstoreDoc();
    getOperation(doc, "/pets", OpenAPIV3.HttpMethods.POST).security = [
      { accessToken: [] },
    ];

    const operation = operationFor(buildModel(doc), "createPet");
    const header = JSON.stringify(operation.parameters.header?.schemaObject);

    expect(header).toContain(
      '"tsType":"PetstoreAPI.Components.SecuritySchemes.AccessToken"',
    );
    expect(header).not.toContain("Partial<");
  });

  /** @see https://spec.openapis.org/oas/v3.1.0#security-requirement-object */
  test("makes a header security scheme optional when another alternative omits it", () => {
    const doc = makePetstoreDoc();
    getOperation(doc, "/pets", OpenAPIV3.HttpMethods.POST).security = [
      { accessToken: [] },
      {},
    ];

    const operation = operationFor(buildModel(doc), "createPet");
    const header = JSON.stringify(operation.parameters.header?.schemaObject);

    expect(header).toContain(
      '"tsType":"Partial<PetstoreAPI.Components.SecuritySchemes.AccessToken>"',
    );
  });

  /** @see https://spec.openapis.org/oas/v3.1.0#security-requirement-object */
  test("requires a header scheme present in the only combined requirement object", () => {
    const doc = makePetstoreDoc();
    doc.components!.securitySchemes!.oauth = oauth2Scheme();
    getOperation(doc, "/pets", OpenAPIV3.HttpMethods.POST).security = [
      { accessToken: [], oauth: ["pet:read"] },
    ];

    const operation = operationFor(buildModel(doc), "createPet");
    const header = JSON.stringify(operation.parameters.header?.schemaObject);

    expect(header).toContain(
      '"tsType":"PetstoreAPI.Components.SecuritySchemes.AccessToken"',
    );
    expect(header).not.toContain("Partial<");
  });

  /** @see https://spec.openapis.org/oas/v3.1.0#security-requirement-object */
  test("keeps two oauth2 alternatives in order", () => {
    const doc = makePetstoreDoc();
    doc.components!.securitySchemes!.oauth = oauth2Scheme();
    doc.components!.securitySchemes!.other = oauth2Scheme();
    getOperation(doc, "/pets", OpenAPIV3.HttpMethods.POST).security = [
      { oauth: ["pet:read"] },
      { other: ["pet:write"] },
    ];

    const operation = operationFor(buildModel(doc), "createPet");

    expect(operation.scopes).toEqual([
      { oauth: ["pet:read"] },
      { other: ["pet:write"] },
    ]);
  });

  /** @see https://spec.openapis.org/oas/v3.1.0#security-requirement-object */
  test("keeps only the oauth2 scheme from a combined requirement object", () => {
    const doc = makePetstoreDoc();
    doc.components!.securitySchemes!.oauth = oauth2Scheme();
    getOperation(doc, "/pets", OpenAPIV3.HttpMethods.POST).security = [
      { accessToken: [], oauth: ["pet:read"] },
    ];

    const operation = operationFor(buildModel(doc), "createPet");

    expect(operation.scopes).toEqual([{ oauth: ["pet:read"] }]);
  });

  /** @see https://spec.openapis.org/oas/v3.0.3#operation-object */
  test("inherits the document top-level security", () => {
    const doc = makePetstoreDoc();
    doc.components!.securitySchemes!.oauth = oauth2Scheme();
    doc.security = [{ oauth: ["pet:read"] }];

    const operation = operationFor(buildModel(doc), "getPet");

    expect(operation.scopes).toEqual([{ oauth: ["pet:read"] }]);
  });

  /** @see https://spec.openapis.org/oas/v3.0.3#operation-object */
  test("an empty operation security removes top-level oauth2 requirements", () => {
    const doc = makePetstoreDoc();
    doc.components!.securitySchemes!.oauth = oauth2Scheme();
    doc.security = [{ oauth: ["pet:read"] }];
    getOperation(doc, "/pets/{petId}", OpenAPIV3.HttpMethods.GET).security = [];

    const model = buildModel(doc);

    expect(operationFor(model, "getPet").scopes).toBeUndefined();
    expect(operationFor(model, "createPet").scopes).toEqual([
      { oauth: ["pet:read"] },
    ]);
  });

  /** @see https://spec.openapis.org/oas/v3.1.0#security-requirement-object */
  test("omits oauth2 descriptor fields when no oauth2 scheme exists", () => {
    const model = buildModel(makePetstoreDoc());
    const descriptors = model.paths
      .getFlattenedOperations()
      .map((operation) => flat(operation.compileDescriptor()));

    expect(descriptors.join(" ")).not.toContain("scopes");
    expect(descriptors.join(" ")).not.toContain("oauthUnsupported");
    expect(
      flat(operationFor(model, "createPet").compileDescriptor()),
    ).toContain(
      '= { path: "/pets", method: "POST", operationId: "createPet", };',
    );
  });

  /** @see https://spec.openapis.org/oas/v3.1.0#specification-extensions */
  test("emits oauthUnsupported only for strict boolean true", () => {
    const doc = makePetstoreDoc();
    getOperation(doc, "/pets", OpenAPIV3.HttpMethods.POST)[
      "x-oauth-unsupported"
    ] = true;
    getOperation(doc, "/pets/{petId}", OpenAPIV3.HttpMethods.GET)[
      "x-oauth-unsupported"
    ] = false;
    getOperation(doc, "/pets/{petId}", OpenAPIV3.HttpMethods.DELETE)[
      "x-oauth-unsupported"
    ] = "true";

    const model = buildModel(doc);

    expect(operationFor(model, "createPet").oauthUnsupported).toBe(true);
    expect(operationFor(model, "getPet").oauthUnsupported).toBeUndefined();
    expect(operationFor(model, "deletePet").oauthUnsupported).toBeUndefined();
    expect(
      flat(operationFor(model, "createPet").compileDescriptor()),
    ).toContain("oauthUnsupported: true,");
    expect(
      flat(operationFor(model, "getPet").compileDescriptor()),
    ).not.toContain("oauthUnsupported");
    expect(
      flat(operationFor(model, "deletePet").compileDescriptor()),
    ).not.toContain("oauthUnsupported");
  });

  /** @see https://spec.openapis.org/oas/v3.1.0#security-requirement-object */
  test("emits an empty scope list as an empty array", () => {
    const doc = makePetstoreDoc();
    doc.components!.securitySchemes!.oauth = oauth2Scheme();
    getOperation(doc, "/pets", OpenAPIV3.HttpMethods.POST).security = [
      { oauth: [] },
    ];

    const operation = operationFor(buildModel(doc), "createPet");

    expect(operation.scopes).toEqual([{ oauth: [] }]);
    expect(flat(operation.compileDescriptor())).toContain(
      'scopes: [{"oauth":[]}],',
    );
  });

  /** @see https://spec.openapis.org/oas/v3.0.3#security-scheme-object */
  test("still rejects openIdConnect security schemes", () => {
    const doc = makePetstoreDoc();
    doc.components!.securitySchemes!.oidc = {
      type: "openIdConnect",
      openIdConnectUrl: "https://example.com/.well-known/openid-configuration",
    };

    expect(() => buildModel(doc)).toThrow(
      "Security scheme type 'openIdConnect' is not supported (allowed types: 'apiKey', 'http', 'oauth2')",
    );
  });

  /** @see https://spec.openapis.org/oas/v3.0.3#operation-object */
  test("operation security overrides document top-level security", () => {
    const doc = makePetstoreDoc();
    doc.components!.securitySchemes!.oauth = oauth2Scheme();
    doc.security = [{ oauth: ["pet:read"] }];
    getOperation(doc, "/pets", OpenAPIV3.HttpMethods.POST).security = [
      { oauth: ["pet:write"] },
    ];

    const operation = operationFor(buildModel(doc), "createPet");

    expect(operation.scopes).toEqual([{ oauth: ["pet:write"] }]);
  });

  /** @see https://spec.openapis.org/oas/v3.1.0#security-requirement-object */
  test("keeps two oauth2 schemes from one requirement object in one entry", () => {
    const doc = makePetstoreDoc();
    doc.components!.securitySchemes!.oauth = oauth2Scheme();
    doc.components!.securitySchemes!.other = oauth2Scheme();
    getOperation(doc, "/pets", OpenAPIV3.HttpMethods.POST).security = [
      { oauth: ["pet:read"], other: ["pet:write"] },
    ];

    const operation = operationFor(buildModel(doc), "createPet");

    expect(operation.scopes).toEqual([
      { oauth: ["pet:read"], other: ["pet:write"] },
    ]);
  });

  /** @see https://spec.openapis.org/oas/v3.1.0#specification-extensions */
  test("emits only oauthUnsupported when scopes would otherwise be emitted", () => {
    const declaredDoc = makePetstoreDoc();
    declaredDoc.components!.securitySchemes!.oauth = oauth2Scheme();
    const declared = getOperation(
      declaredDoc,
      "/pets",
      OpenAPIV3.HttpMethods.POST,
    );
    declared.security = [{ oauth: ["pet:read"] }];
    declared["x-oauth-unsupported"] = true;

    const inheritedDoc = makePetstoreDoc();
    inheritedDoc.components!.securitySchemes!.oauth = oauth2Scheme();
    inheritedDoc.security = [{ oauth: ["pet:read"] }];
    getOperation(inheritedDoc, "/pets", OpenAPIV3.HttpMethods.POST)[
      "x-oauth-unsupported"
    ] = true;

    for (const doc of [declaredDoc, inheritedDoc]) {
      const operation = operationFor(buildModel(doc), "createPet");
      const descriptor = flat(operation.compileDescriptor());

      expect(operation.oauthUnsupported).toBe(true);
      expect(operation.scopes).toBeUndefined();
      expect(descriptor).toContain("oauthUnsupported: true,");
      expect(descriptor).not.toContain("scopes");
    }
  });
});

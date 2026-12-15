import { OpenAPIV3 } from "openapi-types";
import { OpenAPISchemaValidationError } from "./OpenAPISchemaValidationError.js";
import VError from "verror";
import { makeError } from "../lib/makeError.js";
import openApiSchemaValidatorModule from "openapi-schema-validator";
import type {
  IOpenAPISchemaValidator,
  OpenAPISchemaValidatorArgs,
  OpenAPISchemaValidatorResult,
} from "openapi-schema-validator";
import { convert } from "swagger2openapi";
import { ux } from "@oclif/core";
import { openApiSchemaValidatorExtensions } from "./openApiSchemaValidatorExtensions.js";
import { Validator as OpenAPI32Validator } from "@seriousme/openapi-schema-validator";

type OpenAPISchemaValidatorConstructor = new (
  args: OpenAPISchemaValidatorArgs,
) => IOpenAPISchemaValidator;

/**
 * `openapi-schema-validator` is a CommonJS module. Depending on the module
 * interop of the environment, the default import either _is_ the class or is a
 * namespace object carrying it in a nested `default` property.
 */
const interopDefault = (
  imported:
    | OpenAPISchemaValidatorConstructor
    | { default: OpenAPISchemaValidatorConstructor },
): OpenAPISchemaValidatorConstructor =>
  typeof imported === "function" ? imported : imported.default;

const OpenAPISchemaValidator = interopDefault(openApiSchemaValidatorModule);

const validator = new OpenAPISchemaValidator({
  version: 3,
  extensions: openApiSchemaValidatorExtensions,
});

/**
 * `openapi-schema-validator` only knows OpenAPI 2.0 and 3.0. Documents of
 * OpenAPI 3.2 (JSON Schema 2020-12: `type` lists, `{type: "null"}`, the `query`
 * operation) are validated with `@seriousme/openapi-schema-validator` instead.
 * OpenAPI 3.1 is not supported: the mittwald API spec goes from 3.0 to 3.2, so
 * a 3.1 document still meets the 3.0 validator and is rejected.
 */
const isOpenAPI32 = (version: string): boolean => /^3\.2\./.test(version);

const validate = async (
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  doc: any,
): Promise<OpenAPISchemaValidatorResult["errors"]> => {
  if (!isOpenAPI32(String(doc.openapi))) {
    return (await validator.validate(doc)).errors;
  }

  // The validator resolves refs into the document it is given, so it gets a copy.
  const result = await new OpenAPI32Validator().validate(structuredClone(doc));
  if (result.valid) {
    return [];
  }

  // Both validators report Ajv error objects; a plain string means the document could not be read at all.
  return (
    Array.isArray(result.errors)
      ? result.errors
      : [{ message: result.errors ?? "invalid document" }]
  ) as OpenAPISchemaValidatorResult["errors"];
};

interface ParserOptions {
  skipValidation?: boolean;
}

export class OpenApiSpec {
  public readonly document: OpenAPIV3.Document;

  public constructor(document: OpenAPIV3.Document) {
    this.document = document;
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private static async convertToOpenApi(doc: any): Promise<OpenAPIV3.Document> {
    const version = doc.openapi ?? doc.swagger;
    if (version.startsWith("3")) {
      return doc;
    }

    ux.action.start("Converting doc to OpenAPI v3");
    const spec = await convert(doc, {
      patch: true,
    });
    ux.action.stop();
    return spec.openapi;
  }

  public static async parse(
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    doc: any,
    opts: ParserOptions = {},
  ): Promise<OpenApiSpec> {
    try {
      const { skipValidation = false } = opts;
      doc = await OpenApiSpec.convertToOpenApi(doc);

      const validationErrors = await validate(doc);

      if (validationErrors.length > 0 && !skipValidation) {
        throw new OpenAPISchemaValidationError(validationErrors);
      }

      return new OpenApiSpec(doc as OpenAPIV3.Document);
    } catch (error) {
      throw new VError(
        { cause: makeError(error), name: "OpenAPIParserError" },
        "Failed parsing OpenAPISpec",
      );
    }
  }
}

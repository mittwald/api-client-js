import { JSONSchema as JSONSchemaObject } from "json-schema-to-typescript";
import { JSONSchema } from "../../global/JSONSchema.js";
import { Operation } from "./Operation.js";
import { Name } from "../../global/Name.js";
import { TypeCompilationOptions } from "../../CodeGenerationModel.js";
import { OpenAPIV3 } from "openapi-types";
import { SecurityScheme } from "../../components/SecurityScheme.js";
import { Components, ComponentType } from "../../components/Components.js";
import { isRef } from "../../../refs/isRef.js";
import { withDeprecation } from "../../../deprecation.js";
import invariant from "invariant";

type ParameterDocType = ComponentType<"parameters">;

export class RequestParameters {
  public static readonly ns = "Parameters";

  public readonly path?: JSONSchema;
  public readonly query?: JSONSchema;
  public readonly header?: JSONSchema;
  public readonly body?: JSONSchema;
  public readonly operation: Operation;

  private constructor(
    operation: Operation,
    body?: JSONSchema,
    path?: JSONSchema,
    query?: JSONSchema,
    header?: JSONSchema,
  ) {
    this.operation = operation;
    this.path = path;
    this.query = query;
    this.header = header;
    this.body = body;
  }

  private static constructParametersSchema(
    components: Components,
    name: Name,
    $in: string,
    parameters: ParameterDocType[] = [],
    securitySchemes: { scheme: SecurityScheme; required: boolean }[],
  ): JSONSchema {
    const properties: Record<string, JSONSchemaObject> = {};
    const required: string[] = [];

    for (const parameter of parameters) {
      const resolvedParameter = components.resolveRef("parameters", parameter);

      if (resolvedParameter.in === $in) {
        const jsonSchemaObject = isRef(parameter)
          ? parameter
          : parameter.schema;

        invariant(
          !!jsonSchemaObject,
          `Could not find schema for request parameter ${name.raw}`,
        );

        // `deprecated` lives on the Parameter Object, not on its schema, so it
        // has to be carried over explicitly to end up in the generated JSDoc.
        properties[resolvedParameter.name] = withDeprecation(
          jsonSchemaObject,
          resolvedParameter,
        );

        if (resolvedParameter.required) {
          required.push(resolvedParameter.name);
        }
      }
    }

    const securitySchemesJSONSchemas = securitySchemes
      .filter(({ scheme }) => scheme.in === $in)
      .map(({ scheme, required }) =>
        required
          ? scheme.jsonSchema.asCustomTypeRef()
          : scheme.jsonSchema.asPartialCustomTypeRef(),
      );

    const jsonSchemaObject: JSONSchemaObject = {
      allOf: [
        { type: "object", required, properties },
        ...securitySchemesJSONSchemas,
      ],
    };

    return new JSONSchema(new Name($in, name), jsonSchemaObject);
  }

  public static fromDoc(
    operation: Operation,
    doc: OpenAPIV3.OperationObject,
  ): RequestParameters {
    const name = new Name(RequestParameters.ns, operation.httpMethod);

    const requestBodySchema =
      doc.requestBody &&
      "content" in doc.requestBody &&
      "application/json" in doc.requestBody.content
        ? doc.requestBody.content["application/json"].schema
        : doc.requestBody;

    const body = requestBodySchema
      ? new JSONSchema(new Name("requestBody", name), requestBodySchema)
      : undefined;

    const securitySchemes =
      operation.path.paths.model.components.securitySchemes;
    const securityRequirements = (doc.security ?? []).filter(
      (obj) =>
        !operation.oauthUnsupported ||
        !Object.keys(obj).some((name) => securitySchemes.isOAuth2Scheme(name)),
    );
    const securitySchemeNames = [
      ...new Set(
        securityRequirements
          .flatMap((obj) => Object.keys(obj))
          .filter((name) => !securitySchemes.isOAuth2Scheme(name)),
      ),
    ];

    const requiredSecuritySchemes = securitySchemeNames.map((name) => ({
      scheme: securitySchemes.requireScheme(name),
      required: securityRequirements.every((obj) =>
        Object.prototype.hasOwnProperty.call(obj, name),
      ),
    }));

    const components = operation.path.paths.model.components;
    const path = RequestParameters.constructParametersSchema(
      components,
      name,
      "path",
      doc.parameters,
      requiredSecuritySchemes,
    );

    const header = RequestParameters.constructParametersSchema(
      components,
      name,
      "header",
      doc.parameters,
      requiredSecuritySchemes,
    );

    const query = RequestParameters.constructParametersSchema(
      components,
      name,
      "query",
      doc.parameters,
      requiredSecuritySchemes,
    );

    return new RequestParameters(operation, body, path, query, header);
  }

  public async compileTypes(opts: TypeCompilationOptions): Promise<string> {
    const header = this.header?.cloneWithOptionalProperties(
      opts.optionalHeaders ?? [],
    );

    const dateTimeInputs =
      this.operation.path.paths.model.dateTimeInputSchemaNames;

    const t = {
      ns: RequestParameters.ns,
      path:
        (await this.path?.compileAsRequestInput(opts, dateTimeInputs)) ?? "",
      body:
        (await this.body?.compileAsRequestInput(opts, dateTimeInputs)) ?? "",
      header: (await header?.compileAsRequestInput(opts, dateTimeInputs)) ?? "",
      query:
        (await this.query?.compileAsRequestInput(opts, dateTimeInputs)) ?? "",
    };

    return `\
      namespace ${t.ns} {
        ${t.path}
        ${t.body}
        ${t.header}
        ${t.query}
      }      
    `;
  }

  public compileDescriptorRequestType(): string {
    const t = {
      body: this.body?.name.tsTypeWithNamespace ?? "null",
      path: this.path?.name.tsTypeWithNamespace ?? "null",
      header: this.header?.name.tsTypeWithNamespace ?? "null",
      query: this.query?.name.tsTypeWithNamespace ?? "null",
    };

    return `\
      RequestType<
        Simplify<${t.body}>,
        Simplify<${t.path}>,
        Simplify<${t.query}>,
        Simplify<${t.header}>
      >      
    `;
  }
}

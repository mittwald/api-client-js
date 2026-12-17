import { RequestParameters } from "./RequestParameters.js";
import { Path } from "../Path.js";
import { Name } from "../../global/Name.js";
import { Responses } from "./responses/Responses.js";
import { Tag } from "../../tags/Tag.js";
import { TypeCompilationOptions } from "../../CodeGenerationModel.js";
import { OpenAPIV3 } from "openapi-types";
import { isDeprecated } from "../../../deprecation.js";
import { isExperimental } from "../../../experimental.js";

export class Operation {
  public readonly path: Path;
  public readonly id: Name;
  public readonly httpMethod: Name;
  public readonly parameters: RequestParameters;
  public readonly responses: Responses;
  public readonly summary?: string;
  public readonly experimental: boolean;
  public readonly tags: Tag[];
  public readonly deprecated: boolean;
  public readonly scopes?: OpenAPIV3.SecurityRequirementObject[];
  public readonly oauthUnsupported: true | undefined;

  private constructor(
    path: Path,
    httpMethod: Name,
    doc: OpenAPIV3.OperationObject,
  ) {
    const fallbackId = `${httpMethod.raw}-${path.name.raw}`;
    this.id = new Name(doc.operationId ?? fallbackId);
    this.path = path;
    this.httpMethod = httpMethod;
    const extension = (doc as Record<string, unknown>)["x-oauth-unsupported"];
    if (extension === true) {
      this.oauthUnsupported = true;
    }
    this.parameters = RequestParameters.fromDoc(this, doc);
    this.responses = new Responses(this, doc.responses);
    this.summary = doc.summary;
    this.deprecated = isDeprecated(doc);
    this.experimental = isExperimental(doc);
    this.tags =
      doc.tags
        ?.map((name) => path.paths.model.tags.find((t) => t.name.raw === name))
        .filter((t): t is Tag => !!t) ?? [];

    const model = path.paths.model;
    const security = doc.security ?? model.doc.security;
    const securitySchemes = model.components.securitySchemes;

    const requirements = (security ?? [])
      .map((requirement) => {
        const oauth2Requirement: OpenAPIV3.SecurityRequirementObject = {};
        for (const [name, scopes] of Object.entries(requirement)) {
          if (securitySchemes.isOAuth2Scheme(name)) {
            oauth2Requirement[name] = scopes;
          }
        }
        return oauth2Requirement;
      })
      .filter((requirement) => Object.keys(requirement).length > 0);

    if (extension !== true && requirements.length > 0) {
      this.scopes = requirements;
    }
  }

  public static fromDoc(
    path: Path,
    httpMethod: string,
    doc: OpenAPIV3.OperationObject,
  ): Operation {
    return new Operation(path, new Name(httpMethod, path.name), doc);
  }

  /** JSDoc for declarations that carry the summary, e.g. client methods. */
  private compileSummaryComment(): string {
    const tags = [
      this.deprecated && "@deprecated",
      this.experimental &&
        "@experimental This operation may change or be removed without notice.",
    ].filter(Boolean);
    return tags.length === 0
      ? `/** ${this.summary} */`
      : `/**\n * ${[this.summary, ...tags].join("\n * ")}\n */`;
  }

  /** JSDoc for declarations without a summary, e.g. type namespaces. */
  private compileDeprecationComment(): string {
    return this.deprecated ? "/** @deprecated */" : "";
  }

  public async compileTypes(options: TypeCompilationOptions): Promise<string> {
    const t = {
      ns: this.httpMethod.tsType,
      parameters: await this.parameters.compileTypes(options),
      responses: await this.responses.compileTypes(options),
    };

    return `\
      ${this.compileDeprecationComment()}
      namespace ${t.ns} {
        ${t.parameters};
        ${t.responses};
      }
    `;
  }

  public compileDescriptor(): string {
    const t = {
      constName: this.id.tsVar,
      requestType: this.parameters.compileDescriptorRequestType(),
      responseTypes: this.responses.compileDescriptorTypes(),
      path: this.path.name.raw,
      method: this.httpMethod.raw.toUpperCase(),
      operationId: this.id.raw,
      deprecated: this.deprecated ? "\n          deprecated: true," : "",
      experimental: this.experimental ? "\n          experimental: true," : "",
      oauthFields: [
        this.scopes && `scopes: ${JSON.stringify(this.scopes)},`,
        this.oauthUnsupported && "oauthUnsupported: true,",
      ]
        .filter(Boolean)
        .join("\n"),
    };

    return `\
        ${this.compileSummaryComment()}
        export const ${t.constName}: OpenAPIOperation<
          ${t.requestType},
          ${t.responseTypes}
        > = {
          path: "${t.path}",
          method: "${t.method}",
          operationId: "${t.operationId}",${t.deprecated}${t.experimental}
          ${t.oauthFields}
        };
    `;
  }

  public compileRequestResponseTypes(): string {
    const t = {
      ns: this.id.tsType,
      descriptor: this.id.tsVar,
    };

    return `\
        ${this.compileDeprecationComment()}
        namespace ${t.ns} {
          type RequestData = InferredRequestData<typeof descriptors.${t.descriptor}>;
          type ResponseData<TStatus extends HttpStatus = 200> = InferredResponseData<typeof descriptors.${t.descriptor}, TStatus>;
        }
    `;
  }

  private getMethodName(tag: Tag): string {
    const methodName = this.id.tsVar;
    return new Name(
      methodName.startsWith(tag.name.tsVar)
        ? methodName.substring(tag.name.tsVar.length)
        : methodName,
    ).tsVar;
  }

  public compileClientMethod(tag: Tag): string {
    const methodName = this.getMethodName(tag);

    const t = {
      methodName,
      descriptorName: this.id.tsVar,
    };

    return `\
      ${this.compileSummaryComment()}
      ${t.methodName}: this.requestFunctionFactory(
        descriptors.${t.descriptorName}
      )
    `;
  }

  public compileReactClientMethod(tag: Tag): string {
    const methodName = this.getMethodName(tag);

    const t = {
      methodName,
      descriptorName: this.id.tsVar,
      tag: tag.name.tsVar,
    };

    return `\
      ${this.compileSummaryComment()}
      ${t.methodName}: new ApiCallAsyncResourceFactory(
        descriptors.${t.descriptorName},
        baseClient.${t.tag}.${t.methodName}
      ).getApiResource
    `;
  }
}

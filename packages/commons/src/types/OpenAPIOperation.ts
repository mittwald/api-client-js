import { AnyResponse, Response } from "./Response.js";
import { AnyRequest, RequestType } from "./RequestType.js";
import { HttpMediaType, HttpMethod, HttpStatus } from "./http.js";

/**
 * Scope names per OAuth2 security scheme name, as in an OpenAPI Security
 * Requirement Object.
 *
 * @see https://spec.openapis.org/oas/v3.1.0#security-requirement-object
 */
export type OAuth2ScopeRequirement = Record<string, string[]>;

export interface OpenAPIOperation<
  TIgnoredRequest extends AnyRequest = RequestType,
  IgnoredResponse extends AnyResponse = Response,
> {
  operationId: string;
  path: string;
  method: HttpMethod;
  /**
   * Media type the request body has to be sent as. Only set when the operation
   * does not use `application/json`; `undefined` means JSON.
   */
  requestContentType?: HttpMediaType;
  /**
   * The OAuth2 part of each security requirement alternative; each entry is
   * taken from the operation's `security` when present, else the document's
   * top-level `security`. Alternatives without an OAuth2 scheme are left out,
   * and other schemes required alongside OAuth2 in the same alternative are not
   * listed. Absent when `oauthUnsupported` is set.
   *
   * @see https://spec.openapis.org/oas/v3.1.0#operation-object
   */
  scopes?: OAuth2ScopeRequirement[];
  /**
   * Set from the `x-oauth-unsupported` extension when the operation cannot be
   * called with an OAuth2 access token at all. The operation then has no
   * `scopes`.
   */
  oauthUnsupported?: true;
}

export type InferredRequestType<TOp> =
  TOp extends OpenAPIOperation<infer TReq> ? TReq : never;

export type InferredResponseType<TOp> =
  TOp extends OpenAPIOperation<RequestType, infer TRes> ? TRes : never;

export type InferredResponseData<
  TOp,
  TStatus extends HttpStatus = 200,
> = Extract<InferredResponseType<TOp>, { status: TStatus }>["data"];

export type InferredRequestData<TOp> = TOp extends OpenAPIOperation
  ? InferredRequestType<TOp> extends { data: infer TData }
    ? TData
    : never
  : never;

/** @deprecated Use InferredResponseData */
export type ResponseData<TOp> = InferredResponseData<TOp>;

/** @deprecated Use InferredRequestData */
export type RequestData<TOp> = InferredRequestData<TOp>;

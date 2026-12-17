import { OpenAPIV3 } from "openapi-types";

/**
 * The operation keys of a path item. `OpenAPIV3.HttpMethods` stops at OpenAPI
 * 3.0; `query` is the operation of the HTTP method QUERY (RFC 10008) added with
 * OpenAPI 3.2.
 */
export const operationKeys: readonly string[] = [
  ...Object.values(OpenAPIV3.HttpMethods),
  "query",
];

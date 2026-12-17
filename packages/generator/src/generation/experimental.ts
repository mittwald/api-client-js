import { OpenAPIV3 } from "openapi-types";

/**
 * The gateway marks operations of experimental routes with the OpenAPI
 * extension `x-experimental: true`.
 */
export const isExperimental = (doc: OpenAPIV3.OperationObject): boolean =>
  (doc as Record<string, unknown>)["x-experimental"] === true;

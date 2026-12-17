import { oncePerOperation, OperationEvent } from "./deprecation.js";

/** An operation marked with `x-experimental` in the OpenAPI spec was called. */
export type ExperimentalEvent = OperationEvent;

/**
 * Called each time an experimental operation is used. Errors thrown (or
 * promises rejected) by the handler are swallowed and never affect the
 * request.
 */
export type ExperimentalHandler = (
  event: ExperimentalEvent,
) => void | Promise<void>;

export const experimentalWarningCode = "MITTWALD_API_EXPERIMENTAL_OPERATION";

export const formatExperimentalMessage = (event: ExperimentalEvent): string =>
  `API operation "${event.operationId}" (${event.method} ${event.path}) is experimental and may change or be removed without notice.`;

/**
 * Emits a Node `ExperimentalWarning` via `process.emitWarning`, or a
 * `console.warn` in environments without it, e.g. browsers.
 */
export const emitExperimentalWarning = (event: ExperimentalEvent): void => {
  const message = formatExperimentalMessage(event);
  const nodeProcess = globalThis.process;

  if (typeof nodeProcess?.emitWarning === "function") {
    nodeProcess.emitWarning(message, {
      type: "ExperimentalWarning",
      code: experimentalWarningCode,
      detail:
        "Pass an `onExperimental` handler in the client options to handle or silence this warning.",
    });
  } else {
    console.warn(`[${experimentalWarningCode}] ${message}`);
  }
};

/** Warns once per operation, shared by all clients in the process. */
export const defaultExperimentalHandler: ExperimentalHandler = oncePerOperation(
  emitExperimentalWarning,
);

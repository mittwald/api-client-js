import is from "@sindresorhus/is";
import cloneDeep from "clone-deep";

/**
 * The TypeScript type emitted for `string` schemas with `format: date-time` in
 * request position.
 *
 * The parentheses are required: `json-schema-to-typescript` appends `[]` to the
 * `tsType` of array items without wrapping it, so an unparenthesized union
 * would compile to `string | Date[]` instead of `(string | Date)[]`.
 */
export const dateTimeInputTsType = "(string | Date)";

/**
 * The TypeScript type emitted for a nullable date-time given as a `type` list
 * (OpenAPI 3.2: `type: ["string", "null"]`). `tsType` replaces the whole type
 * in `json-schema-to-typescript`, so the `null` has to be part of it.
 *
 * A nullable date-time from OpenAPI 3.0 needs none of this: `nullable` becomes
 * `anyOf: [schema, { type: "null" }]` and only the inner schema is widened.
 */
export const nullableDateTimeInputTsType = "(string | Date | null)";

/**
 * Only `date-time` is widened, _not_ `date`.
 *
 * The wire format of `format: date` is `YYYY-MM-DD`, while a `Date` can only be
 * serialized generically (i.e. without knowing the schema) to a full ISO 8601
 * timestamp. Accepting a `Date` there would therefore produce a value the API
 * rejects.
 */
const dateTimeInputTsTypeOf = (
  schema: Record<string, unknown>,
): string | undefined => {
  if (
    schema.format !== "date-time" ||
    schema.enum !== undefined ||
    schema.const !== undefined ||
    schema.tsType !== undefined
  ) {
    return undefined;
  }

  if (schema.type === "string") {
    return dateTimeInputTsType;
  }

  // OpenAPI 3.2 may give the type as a list; only `string`, optionally with
  // `null`, is a date-time. Any other type in the list keeps the schema as it is.
  const types: unknown = schema.type;
  if (
    is.array(types) &&
    types.includes("string") &&
    types.every((type) => type === "string" || type === "null")
  ) {
    return types.includes("null")
      ? nullableDateTimeInputTsType
      : dateTimeInputTsType;
  }

  return undefined;
};

/**
 * Recursively widens every `{ type: "string", format: "date-time" }` sub-schema
 * (also with `type: ["string", "null"]`) to `string | Date`, so that callers
 * may pass a JS `Date` instead of a hand-formatted ISO 8601 string.
 *
 * This must only be applied to schemas in _request_ position: widening a
 * response type would be a breaking change for consumers.
 */
export const widenDateTimeInputs = (
  something: unknown,
  clone = true,
): unknown => {
  if (clone) {
    something = cloneDeep(something);
  }

  // Note: as of @sindresorhus/is v8, `is.nonEmptyObject()` no longer reports
  // `true` for arrays, so arrays have to be handled before that check.
  if (is.array(something)) {
    return something.map((item) => widenDateTimeInputs(item, false));
  }

  if (!is.nonEmptyObject(something)) {
    return something;
  }

  const tsType = dateTimeInputTsTypeOf(something);
  if (tsType !== undefined) {
    return { ...something, tsType };
  }

  return Object.fromEntries(
    Object.entries(something).map(([key, value]) => [
      key,
      widenDateTimeInputs(value, false),
    ]),
  );
};

/**
 * Returns `true` if the given schema contains a `date-time` string _itself_,
 * i.e. without following `$ref`s.
 */
export const containsDateTimeInput = (something: unknown): boolean => {
  // see the note in `widenDateTimeInputs()` on why arrays come first
  if (is.array(something)) {
    return something.some((item) => containsDateTimeInput(item));
  }

  if (!is.nonEmptyObject(something)) {
    return false;
  }

  if (dateTimeInputTsTypeOf(something) !== undefined) {
    return true;
  }

  return Object.entries(something).some(
    ([key, value]) => key !== "$ref" && containsDateTimeInput(value),
  );
};

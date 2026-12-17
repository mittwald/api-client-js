/**
 * Parses the list form of a Compose `environment` (`["KEY=value", …]`).
 *
 * Unlike a `.env` file, every entry is already an unquoted YAML string, so the
 * value is everything after the first `=`, including quotes and `#`. Entries
 * without `=` take their value from the shell in Compose and are skipped here,
 * as there is no shell to take it from.
 */
export const parseComposeEnvironmentList = (
  entries: readonly string[],
): Record<string, string> => {
  const environment: Record<string, string> = {};

  for (const entry of entries) {
    const separatorIndex = entry.indexOf("=");
    if (separatorIndex <= 0) {
      continue;
    }
    environment[entry.slice(0, separatorIndex)] = entry.slice(
      separatorIndex + 1,
    );
  }

  return environment;
};

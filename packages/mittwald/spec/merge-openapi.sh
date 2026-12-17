#!/bin/bash
# Merges the paths and components of a second OpenAPI document (e.g. the
# gateway's experimental spec) into the first one. On conflicts the first
# document wins; tags are united by name.
#
# Usage: merge-openapi.sh <base.json> <additional.json>

jq -s '
  .[0] as $base | .[1] as $add |
  $base
  | .paths = (($base.paths // {}) + (($add.paths // {}) | with_entries(select(.key as $k | ($base.paths // {}) | has($k) | not))))
  | .components = (
      (($add.components // {}) | keys) + (($base.components // {}) | keys)
      | unique
      | map({ (.): (($add.components[.] // {}) + ($base.components[.] // {})) })
      | add // {}
    )
  | .tags = reduce ((($base.tags // []) + ($add.tags // []))[]) as $t ([]; if any(.[]; .name == $t.name) then . else . + [$t] end)
' "$1" "$2"

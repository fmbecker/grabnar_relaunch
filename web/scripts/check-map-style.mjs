/**
 * Validates the hand-written map style (src/lib/map-style.ts) against the MapLibre style spec.
 *
 * A style is data, not code: a mistyped layer name, a colour in the wrong place or a filter with
 * one bracket too few does not throw – the map simply stays empty, and nothing in lint, type
 * check or build would say a word. This is the check that does.
 *
 * Run: pnpm check:map-style
 */
import { validateStyleMin } from "@maplibre/maplibre-gl-style-spec";
import { mapStyle } from "../src/lib/map-style.ts";

let failed = false;
for (const labels of [true, false]) {
  const style = mapStyle(labels);
  const errors = validateStyleMin(style);
  const what = `Stil mit ${style.layers.length} Ebenen (Beschriftung: ${labels ? "an" : "aus"})`;
  if (errors.length) {
    failed = true;
    console.error(`✖ ${what}`);
    for (const e of errors) console.error(`  ${e.identifier ?? ""} ${e.message}`);
  } else {
    console.log(`✔ ${what}`);
  }
}
process.exit(failed ? 1 : 0);

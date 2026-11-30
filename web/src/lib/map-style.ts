/**
 * MapLibre style for the address map (components/blocks/Map.astro).
 *
 * Hand-written instead of taken from a ready-made style: a finished OpenMapTiles style such as
 * "Liberty" draws 111 layers – landuse, contours, points of interest, railways, paths – and all
 * of it in colours of its own. Here only what an address map has to show is listed, in the site's
 * brand blue, and whatever is missing from this list is never drawn in the first place. That also
 * keeps the work per tile small, which is what makes the map cheap on a phone.
 *
 * Tiles and glyphs come from our own origin (deploy/nginx/site.conf, public/map-fonts), so the
 * visitor's browser contacts no third party and the page needs no consent notice – the same rule
 * the raster map followed before. Schema: OpenMapTiles.
 */
import type {
  ExpressionSpecification,
  FilterSpecification,
  LineLayerSpecification,
  StyleSpecification,
  SymbolLayerSpecification,
} from "maplibre-gl";

/** Our own origin, proxied to OpenFreeMap by Nginx; the release path inside is rewritten there. */
const TILEJSON = "/map-tiles/planet";

/** Noto Sans, Latin-1 range only (public/map-fonts/NotoSans/0-255.pbf) – enough for German names. */
const GLYPHS = "/map-fonts/{fontstack}/{range}.pbf";
const FONT = ["NotoSans"];

/** OpenStreetMap asks for this, OpenMapTiles and OpenFreeMap for the rest of it. */
const ATTRIBUTION =
  '&copy; <a href="https://www.openstreetmap.org/copyright" rel="noopener" target="_blank">OpenStreetMap</a>-Mitwirkende, ' +
  'Kacheln: <a href="https://openfreemap.org" rel="noopener" target="_blank">OpenFreeMap</a> / ' +
  '<a href="https://www.openmaptiles.org/" rel="noopener" target="_blank">OpenMapTiles</a>';

// Road classes of the OpenMapTiles schema, grouped into three widths. Anything not listed here
// (railways, ferries, aerialways, tracks and paths) never reaches the map.
const MAJOR = ["motorway", "trunk"];
const MEDIUM = ["primary", "secondary"];
const MINOR = ["tertiary", "minor", "street", "service", "residential", "unclassified", "living_street"];

// Place classes of the schema, in two groups by the zoom at which they are worth reading: the
// town itself, and what is named inside or next to it. Villages belong to the second group – at
// the zoom where the first group is drawn, every village around Stuttgart would be in the way.
// Country, state and continent are left out: an address map does not need to write "Deutschland"
// across Stuttgart.
const TOWNS = ["city", "town"];
const DISTRICTS = ["suburb", "quarter", "neighbourhood", "village"];

const INK = {
  // brand-50, the background of the block the map lies in (blocks/Map.astro): where the fade
  // frees the text, map ground and block background have to be the same colour, or the edge of
  // the fade draws itself as a visible step across the picture.
  ground: "#eef4fa",
  water: "#b4d7ee",
  building: "#dde9f4",
  buildingEdge: "#b4d7ee",
  major: "#2d78bc",
  medium: "#5c9cd0",
  minor: "#8bc1e5",
  label: "#21588b",
  // Districts one step lighter than the town they sit in, so the two can be told apart at a
  // glance where both are on the map.
  labelMinor: "#4f86bb",
  labelHalo: "#ffffff",
};

/** Zoom level and the line width that belongs to it; in between MapLibre interpolates. */
type Stop = [zoom: number, width: number];

/**
 * One line layer per road group: width and colour grow differently with the zoom for each group,
 * and a single expression covering all three would no longer be readable.
 *
 * The two casts are the price of building the expressions from lists: the style spec describes
 * them as fixed-length tuples, which a list assembled at runtime can never satisfy. What they
 * cannot catch is checked instead: scripts/check-map-style.mjs validates the whole style against
 * the style spec, in CI on every change.
 */
function roads(id: string, classes: string[], color: string, stops: Stop[]): LineLayerSpecification {
  const filter = [
    "all",
    ["==", ["geometry-type"], "LineString"],
    ["in", ["get", "class"], ["literal", classes]],
  ] as FilterSpecification;
  const width = ["interpolate", ["linear"], ["zoom"], ...stops.flat()] as ExpressionSpecification;
  return {
    id,
    type: "line",
    source: "basemap",
    "source-layer": "transportation",
    filter,
    layout: { "line-cap": "round", "line-join": "round" },
    paint: { "line-color": color, "line-width": width },
  };
}

/**
 * One symbol layer per place group. Point labels, unlike the street names, which run along their
 * line – and with their own zoom range each: the town carries the map as long as it is small
 * enough to be read whole, the districts take over as it grows, the street names from 14.
 */
function places(
  id: string,
  classes: string[],
  color: string,
  size: Stop[],
  minzoom: number,
  maxzoom?: number,
): SymbolLayerSpecification {
  const filter = [
    "all",
    ["==", ["geometry-type"], "Point"],
    ["in", ["get", "class"], ["literal", classes]],
  ] as FilterSpecification;
  const textSize = ["interpolate", ["linear"], ["zoom"], ...size.flat()] as ExpressionSpecification;
  return {
    id,
    type: "symbol",
    source: "basemap",
    "source-layer": "place",
    minzoom,
    ...(maxzoom === undefined ? {} : { maxzoom }),
    filter,
    layout: {
      "text-field": ["get", "name"],
      "text-font": FONT,
      "text-size": textSize,
      "text-letter-spacing": 0.04,
      "text-max-width": 8,
    },
    paint: { "text-color": color, "text-halo-color": INK.labelHalo, "text-halo-width": 1.6 },
  };
}

/**
 * The complete style. `labels` draws the names: towns and districts, which are what a map zoomed
 * out has to show, and the street names, which only make sense from zoom 14.
 */
export function mapStyle(labels = true): StyleSpecification {
  const style: StyleSpecification = {
    version: 8,
    glyphs: GLYPHS,
    sources: {
      // `attribution` here and not from the TileJSON: that way no HTML of a third party is
      // written into our page, however the proxied answer may look.
      basemap: { type: "vector", url: TILEJSON, attribution: ATTRIBUTION },
    },
    layers: [
      { id: "ground", type: "background", paint: { "background-color": INK.ground } },
      {
        id: "water",
        type: "fill",
        source: "basemap",
        "source-layer": "water",
        // Tunnels: a covered watercourse is not visible on the ground either.
        filter: ["!=", ["get", "brunnel"], "tunnel"] as FilterSpecification,
        paint: { "fill-color": INK.water },
      },
      {
        // Building outlines from zoom 13: below that the schema does not carry them, and as an
        // area they would only be a grey veil over half the city. The ramp fades them in so they
        // do not appear in one step.
        id: "buildings",
        type: "fill",
        source: "basemap",
        "source-layer": "building",
        minzoom: 13,
        paint: {
          "fill-color": INK.building,
          "fill-outline-color": INK.buildingEdge,
          "fill-opacity": ["interpolate", ["linear"], ["zoom"], 13, 0, 14, 1],
        },
      },
      roads("roads-minor", MINOR, INK.minor, [[12, 0.4], [14, 1.2], [16, 3], [19, 10]]),
      roads("roads-medium", MEDIUM, INK.medium, [[9, 0.6], [12, 1.6], [14, 3], [16, 6], [19, 18]]),
      roads("roads-major", MAJOR, INK.major, [[6, 0.6], [10, 1.8], [14, 4], [16, 8], [19, 24]]),
    ],
  };
  if (labels) {
    // Towns, then districts, then the street names. Their zoom ranges hardly overlap, so the
    // three rarely compete for the same spot and MapLibre seldom has to drop one of them.
    style.layers.push(
      places("place-towns", TOWNS, INK.label, [[5, 11], [9, 14], [13, 18]], 4, 13),
      places("place-districts", DISTRICTS, INK.labelMinor, [[11, 10], [14, 13], [16, 15]], 11, 16),
    );
    style.layers.push({
      id: "road-labels",
      type: "symbol",
      source: "basemap",
      "source-layer": "transportation_name",
      minzoom: 14,
      layout: {
        "text-field": ["get", "name"],
        "text-font": FONT,
        "text-size": 12,
        "symbol-placement": "line",
        "text-letter-spacing": 0.02,
      },
      paint: { "text-color": INK.label, "text-halo-color": INK.labelHalo, "text-halo-width": 1.4 },
    });
  }
  return style;
}

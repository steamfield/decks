#!/usr/bin/env node
/**
 * Works out where slide 19 draws each county of data/counties.csv, and writes the places back into
 * it. The first and last columns are the data and stay as they are (data-sources.md, slide 19).
 * Unzip the Census Bureau's 2020 gazetteer of counties and run:
 *
 *   node examples/agent-experience/scripts/counties.mjs <2020_Gaz_counties_national.txt>
 */
import { readFile, writeFile } from "node:fs/promises";
import { geoAlbersUsa } from "d3-geo";

const [gazetteer] = process.argv.slice(2);
if (!gazetteer) throw new Error("Pass the path of 2020_Gaz_counties_national.txt.");

/** Page pixels: the map's width without Alaska and Hawaii, and a hole's smallest and largest side. */
const WIDTH = 1080;
const SIDE = { least: 5, most: 15 };
const GAP = 2;
/** A hole's share of its county's width. */
const SHARE = 0.62;
/** The projection draws Alaska at this much of its size. */
const ALASKA = 0.35;
const EARTH_MILES = 3959;

/** The Bureau of Economic Analysis counts these with a county. Each is drawn at that county. */
const JOINED = {
  15901: "15009",
  51901: "51003",
  51903: "51005",
  51907: "51015",
  51911: "51031",
  51913: "51035",
  51918: "51053",
  51919: "51059",
  51921: "51069",
  51923: "51081",
  51929: "51089",
  51931: "51095",
  51933: "51121",
  51939: "51143",
  51941: "51149",
  51942: "51153",
  51944: "51161",
  51945: "51163",
  51947: "51165",
  51949: "51175",
  51951: "51177",
  51953: "51191",
  51955: "51195",
  51958: "51199",
};

const places = new Map(
  (await readFile(gazetteer, "utf8"))
    .split("\n")
    .slice(1)
    .filter(Boolean)
    .map((line) => line.split("\t").map((field) => field.trim()))
    .map(([, fips, , , , , squareMiles, , lat, lon]) => [
      fips,
      { squareMiles: Number(squareMiles), at: [Number(lon), Number(lat)] },
    ]),
);

const file = new URL("../data/counties.csv", import.meta.url);
const [head, ...lines] = (await readFile(file, "utf8")).trim().split("\n");
const scale = 1000;
const project = geoAlbersUsa().scale(scale).translate([0, 0]);
const counties = lines.map((line) => {
  const [fips, , , , shrank] = line.split(",");
  const place = places.get(JOINED[fips] ?? fips);
  const point = place && project(place.at);
  if (!point) throw new Error(`County ${fips} has no place on the map.`);
  const miles = Math.sqrt(place.squareMiles) * (fips.startsWith("02") ? ALASKA : 1);
  return { fips, shrank, x: point[0], y: point[1], side: (miles * scale) / EARTH_MILES };
});

const mainland = counties.filter(({ fips }) => !/^(02|15)/.test(fips));
const left = Math.min(...mainland.map(({ x }) => x));
const top = Math.min(...mainland.map(({ y }) => y));
const zoom = WIDTH / (Math.max(...mainland.map(({ x }) => x)) - left);
for (const county of counties) {
  county.x = (county.x - left) * zoom;
  county.y = (county.y - top) * zoom;
  county.side = Math.round(Math.min(SIDE.most, Math.max(SIDE.least, county.side * zoom * SHARE)));
}

// Eastern counties are smaller than a hole, so neighbours push each other apart until none touch.
counties.sort((a, b) => a.x - b.x);
for (let round = 0; round < 600; round++) {
  let touching = 0;
  for (let i = 0; i < counties.length; i++) {
    const a = counties[i];
    for (let j = i + 1; j < counties.length && counties[j].x - a.x < SIDE.most + 8; j++) {
      const b = counties[j];
      const apart = (a.side + b.side) / 2 + GAP;
      const [dx, dy] = [b.x - a.x, b.y - a.y];
      const [overX, overY] = [apart - Math.abs(dx), apart - Math.abs(dy)];
      if (overX <= 0.05 || overY <= 0.05) continue;
      touching++;
      const axis = overX < overY ? "x" : "y";
      const push = (axis === "x" ? overX * (dx < 0 ? -1 : 1) : overY * (dy < 0 ? -1 : 1)) * 0.3;
      a[axis] -= push;
      b[axis] += push;
    }
  }
  counties.sort((a, b) => a.x - b.x);
  if (touching === 0) break;
}

const rows = counties.map(({ fips, x, y, side, shrank }) =>
  [fips, Math.round(x - side / 2), Math.round(y - side / 2), side, shrank].join(","),
);
await writeFile(file, `${[head, ...rows].join("\n")}\n`);
const bottom = Math.max(...counties.map(({ y }) => y));
console.log(`Placed ${rows.length} counties on a map ${WIDTH} by ${Math.round(bottom)} pixels.`);

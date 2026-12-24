// Rebuilds data/marble-fractions.json from a checkout of the Marble Skill
// Taxonomy (https://github.com/withmarbleapp/os-taxonomy):
//   node scripts/update-marble.mjs <path-to-os-taxonomy>
// It fails if Bodh's teaching order would contradict a hard Marble prerequisite.
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const PATH = {
  "half": ["mt_-hTTat0mBR"],
  "equal-parts": ["mt_Xp-rj46S2w"],
  "part-of-a-group": ["mt_cFltwUQi-d"],
  "name-a-part": ["mt_ndGqFPWyen"],
  "more-than-one": ["mt_09sySPqM9Z", "mt_o_p-3tCxiM"],
  "number-line": ["mt_Kr3IyA6m-O"],
  "same-amount": ["mt_Ep7TDFuYUa", "mt_ebPelt-qAl"],
  "compare": ["mt_SXbZ3bC9z7", "mt_HnKbuCliNS"],
  "add-same": ["mt_CBHwluE6Lp"],
  "add-different": ["mt_-V7EnqU7gG"],
  "times": ["mt_TgHxujL81r"],
  "part-of-a-part": ["mt_AabJisinfi"],
  "fair-share": ["mt_4Km38F4L-6"],
  "how-many-fit": ["mt_1PAWhRhpdg"],
  "share-a-part": ["mt_ifPDOYvUqm"],
  "divide": ["mt_9Y96vxG_LH"],
};

const source = process.argv[2];
if (!source) throw new Error("Usage: node scripts/update-marble.mjs <path-to-os-taxonomy>");
const read = (file) => JSON.parse(readFileSync(join(source, "data", file), "utf8"));
const topics = new Map(read("topics.json").topics.map((topic) => [topic.id, topic]));
const hard = read("dependencies.json").dependencies.filter((edge) => edge.strength === "hard");

const ideas = Object.keys(PATH);
const place = new Map(ideas.flatMap((idea, index) => PATH[idea].map((id) => [id, index])));
for (const id of place.keys()) if (!topics.has(id)) throw new Error(`Marble no longer has ${id}`);

function beneath(topicId, found = new Set()) {
  for (const edge of hard) {
    if (edge.topicId !== topicId || found.has(edge.prerequisiteId)) continue;
    found.add(edge.prerequisiteId);
    beneath(edge.prerequisiteId, found);
  }
  return found;
}

const needs = ideas.map((idea, index) => new Set(PATH[idea]
  .flatMap((id) => [...beneath(id)])
  .filter((id) => place.has(id) && place.get(id) !== index)
  .map((id) => place.get(id))));
needs.forEach((below, index) => below.forEach((other) => {
  if (other > index) throw new Error(`${ideas[index]} is taught before ${ideas[other]}, which Marble says it needs`);
}));

const slice = {
  source: {
    name: "Marble Skill Taxonomy",
    repository: "https://github.com/withmarbleapp/os-taxonomy",
    commit: execFileSync("git", ["-C", source, "rev-parse", "HEAD"], { encoding: "utf8" }).trim(),
    databaseLicense: "ODbL-1.0",
    contentLicense: "CC-BY-SA-4.0",
  },
  ideas: ideas.map((idea, index) => ({
    id: idea,
    // Only the ideas directly underneath: anything already needed by one of them is left out.
    buildsOn: [...needs[index]].filter((other) => ![...needs[index]].some((third) => needs[third].has(other))).sort((a, b) => a - b).map((other) => ideas[other]),
    topics: PATH[idea].map((id) => {
      const { name, description, ageRangeStart, ageRangeEnd, evidence, standards } = topics.get(id);
      return {
        id, name, description, ages: [ageRangeStart, ageRangeEnd], evidence,
        ncert: standards.filter((key) => key.startsWith("ncert-")).map((key) => key.slice(key.indexOf(":") + 1)),
      };
    }),
  })),
};

writeFileSync(new URL("../data/marble-fractions.json", import.meta.url), `${JSON.stringify(slice, null, 2)}\n`);
console.log(`Wrote ${slice.ideas.length} ideas from Marble ${slice.source.commit.slice(0, 7)}.`);

// Makes invites for the private preview:
//   node scripts/make-invites.mjs 100
// It writes outputs/invites.csv, to send the links from and note who has which,
// and outputs/invites.txt, for "npx wrangler secret put BODH_INVITES < outputs/invites.txt".
// To make more later, rename invites.csv first. invites.txt grows, so that earlier invites keep working.
import { randomInt } from "node:crypto";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { SITE } from "../lib/site.ts";

const families = Number(process.argv[2]);
if (!Number.isInteger(families) || families < 1 || families > 400) throw new Error("Usage: node scripts/make-invites.mjs <how many families, 1 to 400>");

// It may be the only list of invites already sent.
if (existsSync("outputs/invites.csv")) throw new Error("outputs/invites.csv is there already. Rename it, then run this again.");

// No vowels, so that no code is a word, and nothing that is easily read as something else (0 O, 1 I L).
const SIGNS = "23456789BCDFGHJKMNPQRSTVWXYZ";
const four = () => Array.from({ length: 4 }, () => SIGNS[randomInt(SIGNS.length)]).join("");
const codes = new Set();
while (codes.size < families + 1) codes.add(`${four()}-${four()}`);

const rows = [...codes].map((code, index) => [index || "Team", `${SITE}/invite/${code}`, code, index ? "" : "For trying Bodh yourself", ""]);
mkdirSync("outputs", { recursive: true });
writeFileSync("outputs/invites.csv", [["Invite", "Link", "Code", "Family", "Sent on"], ...rows].map((row) => row.join(",")).join("\r\n") + "\r\n", { flag: "wx" });
writeFileSync("outputs/invites.txt", `${[...codes].join(" ")}\n`, { flag: "a" });
console.log(`${families} invites, and one for yourself, are in outputs/invites.csv.`);

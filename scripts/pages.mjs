// Add the online showcase after staging the game. Desktop builds only run site.mjs.
import "./site.mjs";
import assert from "node:assert/strict";
import { access, copyFile, mkdir, readFile, writeFile } from "node:fs/promises";
import { CLUBS } from "../src/clubs.js";
import { VENUES } from "../src/venues.js";

const site = "build/site";
const output = site + "/highlights";
const repo = process.env.GITHUB_REPOSITORY || "caizefan34/NBA2K26";
const [owner, name] = repo.split("/");
const base = new URL(`https://${owner}.github.io/${name}/`);
const escape = value => value.replaceAll("&", "&amp;").replaceAll('"', "&quot;")
  .replaceAll("<", "&lt;").replaceAll(">", "&gt;");
const social = (title, description, location) => `
  <meta property="og:type" content="website">
  <meta property="og:title" content="${escape(title)}">
  <meta property="og:description" content="${escape(description)}">
  <meta property="og:url" content="${new URL(location, base)}">
  <meta property="og:image" content="${base}share.jpg">
  <meta property="og:image:width" content="1800">
  <meta property="og:image:height" content="900">
  <meta property="og:image:alt" content="COURTLINE 27 巅峰球场，场边视角下的跳投与防守">
  <meta name="twitter:card" content="summary_large_image">`;

await mkdir(output, {recursive: true});
for (const file of ["share.jpg", "tipoff.jpg", "highlights.mp4"]) {
  await copyFile(`docs/media/${file}`, `${file === "share.jpg" ? site : output}/${file}`);
}
const game = await readFile(site + "/index.html", "utf8");
const meta = social("COURTLINE 27 · 巅峰球场", "在浏览器里打全场五对五、和朋友同屏对战，或从场边接管一场比赛。", "");
assert.ok(game.includes("</title>"));
await writeFile(site + "/index.html", game.replace("</title>", "</title>" + meta));

// Use the same IDs, arena names and floor renders as the in-game arena picker.
const cards = [];
for (const {id, city, name, market} of CLUBS) {
  const arena = VENUES[id];
  assert.equal(arena.id, id);
  await access(`${site}/assets/floors/${id}.webp`);
  const label = escape(city + name);
  const search = escape([market, arena.city, arena.nickname, arena.name].join(" "));
  cards.push(`<a class="court" href="../#arenas-${id}" data-search="${search}">
    <img src="../assets/floors/${id}.webp" alt="" loading="lazy" decoding="async" width="512" height="288">
    <div><b>${id}</b><strong>${label}</strong><span aria-hidden="true">↗</span></div>
    <small>${escape(arena.name)}</small>
  </a>`);
}
assert.equal(new Set(CLUBS.map(team => team.id)).size, 30);
const template = await readFile("docs/highlights.html", "utf8");
const page = template
  .replace("<!-- social -->", social("实机回放与主场巡礼 · COURTLINE 27", "21 秒看一场球，从 30 座主场里挑你的下一站。", "highlights/"))
  .replaceAll("{{repo}}", escape(repo))
  .replace("<!-- courts -->", cards.join("\n"));
assert.equal(page.match(/href="\.\.\/#arenas-/g)?.length, 30);
assert.ok(page.includes('property="og:image"'));
await writeFile(output + "/index.html", page);
console.log("Gameplay preview and 30 arena links ready.");

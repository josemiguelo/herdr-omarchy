// What other mods add to the palette: the `palette` list in their mod.json, those that open a mod.
import { readdir, readFile } from "fs/promises";

export async function modEntries(root) {
  const dir = `${root}/mods`, found = [];
  const names = (await readdir(dir)).filter((n) => !n.startsWith(".")).sort();
  for (const mod of names) {
    let list;
    // A folder with no mod.json, or one being written: Herdr skips it too.
    try { list = JSON.parse(await readFile(`${dir}/${mod}/mod.json`, "utf8")).palette; } catch { continue; }
    for (const p of Array.isArray(list) ? list : []) {
      if (typeof p?.title !== "string" || p.command !== "mod.open" || !names.includes(p.args?.name)) continue;
      const args = { name: p.args.name };
      found.push({ name: p.command, args, group: "Mod", title: p.title, words: String(p.words ?? ""), id: `mod.open:${JSON.stringify(args)}` });
    }
  }
  return found;
}

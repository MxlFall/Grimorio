import { readdirSync } from "node:fs";
import { spawnSync } from "node:child_process";
for (const f of readdirSync("public").filter(f => f.endsWith(".js"))) {
  const result = spawnSync(process.execPath, ["--check", "public/" + f], { stdio: "inherit" });
  if (result.status !== 0) process.exit(1);
}
console.log("Sintaxe dos scripts públicos verificada.");

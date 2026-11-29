import { readdirSync, readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
for (const f of readdirSync("public").filter(f => f.endsWith(".js"))) {
  const result = spawnSync(process.execPath, ["--check", "public/" + f], { stdio: "inherit" });
  if (result.status !== 0) process.exit(1);
}
console.log("Sintaxe dos scripts públicos verificada.");

const html=readFileSync("public/index.html","utf8");
let index=0;
for (const match of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) {
  const attrs=match[1];
  if (/\bsrc\s*=/.test(attrs)||/\btype\s*=\s*["'](?:application\/(?:json|ld\+json)|importmap)["']/i.test(attrs)||!match[2].trim()) continue;
  index++;
  const result=spawnSync(process.execPath,["--check"],{input:match[2],encoding:"utf8"});
  if(result.status!==0){console.error("Script inline "+index+" de index.html:",result.stderr);process.exit(1);}
}
console.log(index+" scripts inline verificados.");

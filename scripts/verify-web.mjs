// Preflight: prevent packaging a partial migration.
import { existsSync, readFileSync, statSync } from "node:fs";
import { resolve } from "node:path";
const required = [
  "index.html", "workspace-tools.css", "file-picker.js", "project-files.js", "note-tools.js", "app.js", "media-store.js", "font-store.js", "note-export.js",
  "drive-backup.js", "gallery-app.js", "chronology.js",
  "calculator.js", "roulette.js", "roulette.css", "vinculos-app.js", "styles.css", "vinculos.css",
  "gallery.css", "utility-ui.css", "sheet-fill.css", "interface-review.css",
  "compact-note-menus.css", "shared-menu-controls.css", "webchart-layout.css",
  "chronology.css", "chronology-editor.css", "chronology-library.css",
  "chronology-menus.css", "chronology-view.css", "selection-policy.css",
  "visual-standard.css", "selection-policy.js", "android-files.js", "manifest.webmanifest", "cara.png", "coroa.png",
  "grimorio-icon-192.png", "grimorio-icon-512.png", "grimorio-lineart.svg",
  "grimorio-logo.svg", "icon.svg"
];
const missing = required.filter(name => {
  const file = resolve("public", name);
  return !existsSync(file) || !statSync(file).isFile() || statSync(file).size === 0;
});
if (missing.length) {
  console.error("Migração incompleta. Arquivos ausentes:", missing.join(", "));
  process.exit(1);
}
const config = JSON.parse(readFileSync("capacitor.config.json", "utf8"));
if (config.server?.url || config.webDir !== "dist/web") {
  console.error("O APK precisa carregar a aplicação localmente, não por URL remota.");
  process.exit(1);
}
console.log("Arquivos essenciais presentes. Ainda são necessários testes de integridade e execução.");

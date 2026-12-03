import { cpSync, mkdirSync, rmSync, readFileSync, writeFileSync, existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
const output = "dist/web";
rmSync(output,{recursive:true,force:true});
mkdirSync(output,{recursive:true});
cpSync("public",output,{recursive:true});
const pkg = JSON.parse(readFileSync("package.json","utf8"));
const styles = join(output,"styles.css");
let css = readFileSync(styles,"utf8");
const imports = [], deferredImports = [];
for (const packageName of Object.keys(pkg.dependencies).filter(n=>n.startsWith("@fontsource/"))) {
  const name = packageName.split("/")[1], src = join("node_modules",packageName), dest = join(output,"fonts",name);
  if (!existsSync(join(src,"index.css")) || !existsSync(join(src,"files"))) throw Error("Fonte ausente: "+packageName);
  mkdirSync(dest,{recursive:true});
  cpSync(join(src,"files"),join(dest,"files"),{recursive:true});
  const license = readdirSync(src).find(f=>/^license(?:\.|$)/i.test(f));
  if(!license) throw Error("Licença de fonte ausente: "+packageName);
  cpSync(join(src,license),join(dest,license));
  cpSync(join(src,"index.css"),join(dest,"index.css"));
  (name==="source-sans-3"||name==="cinzel"?imports:deferredImports).push('@import url("/fonts/'+name+'/index.css");');
  if (name==="source-sans-3"||name==="cinzel") for(const weight of [600,700]){
    const file=weight+".css";
    if(existsSync(join(src,file))){cpSync(join(src,file),join(dest,file));imports.push('@import url("/fonts/'+name+'/'+file+'");')}
  }
}
const variants=[["cinzel","700","Cinzel Bold"],["roboto","300","Roboto Light"],["roboto","900","Roboto Black"],["source-sans-3","400-italic","Source Sans 3 Italic"],["montserrat","600","Montserrat Semibold"],["eb-garamond","400-italic","EB Garamond Italic"],["lora","400-italic","Lora Italic"],["cormorant-garamond","600-italic","Cormorant Garamond Semibold Italic"]];
for(const [name,weight,label] of variants){
 const src=join("node_modules","@fontsource",name,weight+".css"),dest=join(output,"fonts",name);
 if(!existsSync(src))throw Error("Variação de fonte ausente: "+label);
 const content=readFileSync(src,"utf8").replace(/font-family\s*:[^;]+;/g,"font-family: '"+label+"';").replace(/font-weight\s*:[^;]+;/g,"font-weight: 400;").replace(/font-style\s*:[^;]+;/g,"font-style: normal;");
 const file="variant-"+weight+".css";writeFileSync(join(dest,file),content);deferredImports.push('@import url("/fonts/'+name+'/'+file+'");');
}
css=css.replace(/@import\s+url\(['"]https:\/\/fonts\.googleapis\.com\/[^;]+;/g,"");
writeFileSync(styles,imports.join("\n")+"\n"+css);
writeFileSync(join(output,"fonts-extra.css"),deferredImports.join("\n")+"\n");
let html=readFileSync(join(output,"index.html"),"utf8");
html=html.replace(/^.*<link[^>]*https:\/\/fonts\.(?:googleapis|gstatic)\.com[^>]*>.*\n/gm,"");
html=html.replace(/^.*<script[^>]*src="https:\/\/accounts\.google\.com\/gsi\/client"[^>]*><\/script>.*\n/gm,"");
html=html.replace("</head>",'  <link rel="stylesheet" href="/fonts-extra.css" media="print" onload="this.media=\'all\'">\n</head>');
writeFileSync(join(output,"index.html"),html);
if(/https:\/\/fonts\.googleapis\.com/.test(css)||/accounts\.google\.com\/gsi\/client/.test(html))throw Error("Dependência externa na inicialização");
console.log((imports.length+deferredImports.length)+" folhas de fontes locais preparadas.");

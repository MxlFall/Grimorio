import { existsSync, readFileSync, writeFileSync, mkdirSync, cpSync } from "node:fs";
import { spawnSync } from "node:child_process";
const cap = process.platform==="win32"?"npx.cmd":"npx";
function run(args){const r=spawnSync(cap,args,{stdio:"inherit",shell:process.platform==="win32"});if(r.status!==0)process.exit(r.status||1);}
if(!existsSync("android/gradlew"))run(["cap","add","android"]);
run(["cap","sync","android"]);
const file="android/app/build.gradle";
let gradle=readFileSync(file,"utf8");
const version=JSON.parse(readFileSync("package.json","utf8")).version;
const code=Number(process.env.GRIMORIO_VERSION_CODE||580);
if(!Number.isSafeInteger(code)||code<580||code>2100000000)throw Error("versionCode inválido");
if(!/versionCode\s+\d+/.test(gradle)||!/versionName\s+"[^"]*"/.test(gradle))throw Error("Estrutura Gradle inesperada");
gradle=gradle.replace(/versionCode\s+\d+/,"versionCode "+code).replace(/versionName\s+"[^"]*"/,'versionName "'+version+'"');
if(!gradle.includes("com.google.android.gms:play-services-auth:")) {
 if(!/dependencies\s*\{/.test(gradle))throw Error("Bloco de dependências Android não encontrado");
 gradle=gradle.replace(/dependencies\s*\{/,'dependencies {\n    implementation "com.google.android.gms:play-services-auth:21.2.0"');
}
writeFileSync(file,gradle);
for(const [density,size] of [["mdpi",192],["hdpi",192],["xhdpi",192],["xxhdpi",512],["xxxhdpi",512]]){
  const dest="android/app/src/main/res/mipmap-"+density;mkdirSync(dest,{recursive:true});
  for(const name of ["ic_launcher.png","ic_launcher_round.png"])cpSync("public/grimorio-icon-"+size+".png",dest+"/"+name);
}
const nativeDir="android/app/src/main/java/com/mxlfall/grimorio";
mkdirSync(nativeDir,{recursive:true});
for(const name of ["MainActivity.java","GrimorioFilesPlugin.java","GrimorioDrivePlugin.java"])cpSync("native/android/"+name,nativeDir+"/"+name);
console.log("Android preparado: "+version+" ("+code+"). Ainda não assinado.");

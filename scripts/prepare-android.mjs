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
if(!gradle.includes('androidx.core:core-splashscreen:'))gradle=gradle.replace(/dependencies\s*\{/,'dependencies {\n    implementation "androidx.core:core-splashscreen:1.0.1"');
writeFileSync(file,gradle);
const manifestFile="android/app/src/main/AndroidManifest.xml";
let manifest=readFileSync(manifestFile,"utf8");
if(!manifest.includes("android.permission.ACCESS_NETWORK_STATE")){
  if(!manifest.includes("</manifest>"))throw Error("Manifesto Android inválido");
  manifest=manifest.replace("</manifest>",'    <uses-permission android:name="android.permission.ACCESS_NETWORK_STATE" />\n</manifest>');
  writeFileSync(manifestFile,manifest);
}
for(const [density,size] of [["mdpi",192],["hdpi",192],["xhdpi",192],["xxhdpi",512],["xxxhdpi",512]]){
  const dest="android/app/src/main/res/mipmap-"+density;mkdirSync(dest,{recursive:true});
  for(const name of ["ic_launcher.png","ic_launcher_round.png"])cpSync("public/grimorio-icon-"+size+".png",dest+"/"+name);
}
// Use the same emblem for Android adaptive icons and the native startup screen.
const res="android/app/src/main/res";
mkdirSync(res+"/drawable",{recursive:true});
cpSync("native/android/grimorio_emblem.xml",res+"/drawable/grimorio_emblem.xml");
writeFileSync(res+"/values/grimorio_brand.xml",'<resources><color name="grimorio_brand_background">#f2ede4</color></resources>');
const adaptive='<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android"><background android:drawable="@color/grimorio_brand_background"/><foreground android:drawable="@drawable/grimorio_emblem"/></adaptive-icon>';
mkdirSync(res+"/mipmap-anydpi-v26",{recursive:true});
for(const name of ["ic_launcher.xml","ic_launcher_round.xml"])writeFileSync(res+"/mipmap-anydpi-v26/"+name,adaptive);
const stylesFile=res+"/values/styles.xml";
let styles=readFileSync(stylesFile,"utf8");
// Capacitor's generated launch theme can have only android:background.
// Set the splash attributes on that theme, not on the regular application theme.
const launchTheme=/<style\b[^>]*\bname="AppTheme\.NoActionBarLaunch"[^>]*>[\s\S]*?<\/style>/;
if(!launchTheme.test(styles))throw Error("Tema AppTheme.NoActionBarLaunch não encontrado");
styles=styles.replace(launchTheme,theme=>{
  const setItem=(name,value)=>{
    const item=new RegExp('<item\\s+name="'+name+'"\\s*>[\\s\\S]*?<\\/item>');
    const entry='<item name="'+name+'">'+value+'</item>';
    theme=item.test(theme)?theme.replace(item,entry):theme.replace('</style>','    '+entry+'\n    </style>');
  };
  setItem("windowSplashScreenAnimatedIcon","@drawable/grimorio_emblem");
  setItem("windowSplashScreenBackground","@color/grimorio_brand_background");
  // Remove the template's old splash drawable from the launch theme.
  theme=theme.replace(/<item\s+name="android:background"\s*>\s*@drawable\/splash\s*<\/item>/g,'');
  return theme;
});
writeFileSync(stylesFile,styles);
const nativeDir="android/app/src/main/java/com/mxlfall/grimorio";
mkdirSync(nativeDir,{recursive:true});
for(const name of ["MainActivity.java","GrimorioFilesPlugin.java","GrimorioDrivePlugin.java"])cpSync("native/android/"+name,nativeDir+"/"+name);
console.log("Android preparado: "+version+" ("+code+"). Ainda não assinado.");

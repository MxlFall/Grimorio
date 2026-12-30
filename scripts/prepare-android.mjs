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
const manifestFile="android/app/src/main/AndroidManifest.xml";
let manifest=readFileSync(manifestFile,"utf8");
if(!manifest.includes("android.permission.ACCESS_NETWORK_STATE")){
  if(!manifest.includes("</manifest>"))throw Error("Manifesto Android inválido");
  manifest=manifest.replace("</manifest>",'    <uses-permission android:name="android.permission.ACCESS_NETWORK_STATE" />\n</manifest>');
  writeFileSync(manifestFile,manifest);
}
for(const [permission,limit] of [['READ_MEDIA_IMAGES',''],['READ_EXTERNAL_STORAGE',' android:maxSdkVersion="32"']]){
 if(!manifest.includes('android.permission.'+permission+'"'))manifest=manifest.replace('</manifest>','    <uses-permission android:name="android.permission.'+permission+'"'+limit+' />\n</manifest>');
}
writeFileSync(manifestFile,manifest);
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
const iconThemes={original:['#f2ede4','#080808'],light:['#f2ede4','#302a24'],dark:['#211e1a','#b28c5c'],parchment:['#ddd0b6','#62492f'],graphite:['#292b2e','#b6c8dd'],ocean:['#172d38','#83c5e2'],forest:['#1e3128','#a5cca6']};
const emblem=readFileSync("native/android/grimorio_emblem.xml","utf8");
mkdirSync(res+"/mipmap-anydpi",{recursive:true});
for(const [key,[bg,fg]] of Object.entries(iconThemes)){
 const vector=emblem.replace(/android:fillColor="#080808"/g,'android:fillColor="'+fg+'"');
 writeFileSync(res+"/drawable/grimorio_icon_"+key+".xml",vector);
 // Vector fallback for older launchers, adaptive icon for API 26+.
 writeFileSync(res+"/mipmap-anydpi/grimorio_"+key+".xml",vector.replace(/(<vector\b[^>]*>)/,'$1<path android:fillColor="'+bg+'" android:pathData="M0,0 H1000 V1000 H0 Z"/>'));
 writeFileSync(res+"/mipmap-anydpi-v26/grimorio_"+key+".xml",'<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android"><background android:drawable="@color/grimorio_icon_'+key+'_bg"/><foreground android:drawable="@drawable/grimorio_icon_'+key+'"/></adaptive-icon>');
}
writeFileSync(res+"/values/grimorio_icon_colors.xml",'<resources>'+Object.entries(iconThemes).map(([key,[bg]])=>'<color name="grimorio_icon_'+key+'_bg">'+bg+'</color>').join('')+'</resources>');
// Keep the original Activity as the target, not as a launcher entry. The default alias is always available on a fresh install.
manifest=readFileSync(manifestFile,"utf8");
manifest=manifest.replace(/<activity-alias\b[^>]*android:name="\.Launcher_[^"]+"[\s\S]*?<\/activity-alias>/g,'');
let launcherFilter=null;
manifest=manifest.replace(/<activity\b[^>]*android:name="\.MainActivity"[^>]*>[\s\S]*?<\/activity>/,activity=>activity.replace(/<intent-filter\b[^>]*>[\s\S]*?<\/intent-filter>/g,filter=>{
 if(filter.includes('android.intent.action.MAIN')&&filter.includes('android.intent.category.LAUNCHER')){launcherFilter=filter;return ''}return filter;
}));
if(!manifest.includes('android:name=".MainActivity"')||!manifest.includes('</application>'))throw Error("Activity principal não encontrada");
const filter=launcherFilter||'<intent-filter><action android:name="android.intent.action.MAIN"/><category android:name="android.intent.category.LAUNCHER"/></intent-filter>';
const aliases=Object.keys(iconThemes).map(key=>'<activity-alias android:name=".Launcher_'+key+'" android:targetActivity=".MainActivity" android:exported="true" android:enabled="'+(key==='original')+'" android:icon="@mipmap/grimorio_'+key+'" android:label="@string/app_name">'+filter+'</activity-alias>').join('\n');
manifest=manifest.replace('</application>',aliases+'\n</application>');
writeFileSync(manifestFile,manifest);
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
for(const name of ["MainActivity.java","GrimorioPickerPlugin.java","GrimorioFilesPlugin.java","GrimorioDrivePlugin.java"])cpSync("native/android/"+name,nativeDir+"/"+name);
console.log("Android preparado: "+version+" ("+code+"). Ainda não assinado.");

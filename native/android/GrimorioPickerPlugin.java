package com.mxlfall.grimorio;

import android.app.Activity;
import android.content.*;
import android.database.Cursor;
import android.graphics.*;
import android.net.Uri;
import android.os.Build;
import android.provider.DocumentsContract;
import android.provider.DocumentsContract.Document;
import android.provider.MediaStore;
import android.util.Base64;
import android.util.Size;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.*;
import com.getcapacitor.annotation.*;
import java.io.*;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;

// Only opaque handles for files returned by MediaStore or an explicit SAF grant
// cross the bridge. The WebView may not supply arbitrary file paths or URIs.
@CapacitorPlugin(name="GrimorioPicker", permissions={
    @Permission(alias="images",strings={"android.permission.READ_MEDIA_IMAGES"}),
    @Permission(alias="legacy",strings={"android.permission.READ_EXTERNAL_STORAGE"})
})
public class GrimorioPickerPlugin extends Plugin {
    static final class Entry {
        final Uri uri, tree;
        final String name, mime;
        final boolean writable;
        Entry(Uri uri, Uri tree, String name, String mime, boolean writable) {
            this.uri=uri;this.tree=tree;this.name=name;this.mime=mime;this.writable=writable;
        }
        boolean folder(){return Document.MIME_TYPE_DIR.equals(mime);}
    }
    private final Map<String,Entry> entries=new ConcurrentHashMap<>();
    private final Map<Uri,String> handles=new ConcurrentHashMap<>();
    private ContentResolver resolver(){return getContext().getContentResolver();}
    Entry entry(String key) throws IOException {
        Entry e=key==null?null:entries.get(key);
        if(e==null)throw new IOException("Seleção expirada. Abra a pasta novamente.");
        return e;
    }
    private JSObject row(Entry e,long modified){
        String key=handles.get(e.uri);
        if(key==null){key=UUID.randomUUID().toString();handles.put(e.uri,key);}
        entries.put(key,e);
        JSObject r=new JSObject();r.put("key",key);r.put("name",e.name);
        r.put("folder",e.folder());r.put("modified",modified);r.put("writable",e.writable);
        return r;
    }
    private String permission(){return Build.VERSION.SDK_INT>=33?"images":"legacy";}
    @PluginMethod public void allowPhotos(PluginCall call){
        requestPermissionForAlias(permission(),call,"photosGranted");
    }
    @PermissionCallback private void photosGranted(PluginCall call){
        JSObject result=new JSObject();result.put("allowed",getPermissionState(permission())==PermissionState.GRANTED);call.resolve(result);
    }
    @PluginMethod public void allowFolder(PluginCall call){
        Intent intent=new Intent(Intent.ACTION_OPEN_DOCUMENT_TREE);
        intent.addFlags(Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION|Intent.FLAG_GRANT_READ_URI_PERMISSION|
            (call.getBoolean("write",false)?Intent.FLAG_GRANT_WRITE_URI_PERMISSION:0));
        startActivityForResult(call,intent,"folderResult");
    }
    @ActivityCallback private void folderResult(PluginCall call,ActivityResult result){
        if(call==null)return;
        Intent data=result.getData();
        if(result.getResultCode()!=Activity.RESULT_OK||data==null||data.getData()==null){call.reject("Seleção cancelada.","CANCELLED");return;}
        try{
            int flags=data.getFlags()&Intent.FLAG_GRANT_READ_URI_PERMISSION;
            if(call.getBoolean("write",false))flags|=data.getFlags()&Intent.FLAG_GRANT_WRITE_URI_PERMISSION;
            resolver().takePersistableUriPermission(data.getData(),flags);
            call.resolve();
        }catch(Exception e){call.reject("Não foi possível guardar o acesso à pasta.");}
    }
    @PluginMethod public void releaseEntries(PluginCall call){entries.clear();handles.clear();call.resolve();}
    @PluginMethod public void listFiles(PluginCall call){
        try{
            String mode=call.getString("mode","image"),parent=call.getString("parent","");
            boolean hidden=call.getBoolean("hidden",false);
            JSArray rows=new JSArray();JSObject result=new JSObject();
            if("photos".equals(mode)){
                result.put("allowed",getPermissionState(permission())==PermissionState.GRANTED);
                photos(rows,hidden);
            }else if(parent.isEmpty()){
                for(UriPermission p:resolver().getPersistedUriPermissions()){
                    Uri tree=p.getUri();
                    if(!p.isReadPermission()||!DocumentsContract.isTreeUri(tree)||("folder".equals(mode)&&!p.isWritePermission()))continue;
                    try{
                        String id=DocumentsContract.getTreeDocumentId(tree);
                        Uri uri=DocumentsContract.buildDocumentUriUsingTree(tree,id);
                        String label=id.substring(id.lastIndexOf('/')+1);
                        try(Cursor c=resolver().query(uri,new String[]{Document.COLUMN_DISPLAY_NAME},null,null,null)){
                            if(c!=null&&c.moveToFirst()&&c.getString(0)!=null)label=c.getString(0);
                        }
                        if(hidden||!label.startsWith("."))rows.put(row(new Entry(uri,tree,label,Document.MIME_TYPE_DIR,p.isWritePermission()),0));
                    }catch(Exception ignored){} // Disconnected volumes are not available.
                }
            }else children(rows,entry(parent),mode,hidden);
            result.put("items",rows);call.resolve(result);
        }catch(Exception e){call.reject("Não foi possível ler esta pasta. Confira a permissão.");}
    }
    private void photos(JSArray rows,boolean hidden){
        Uri base=MediaStore.Images.Media.EXTERNAL_CONTENT_URI;
        String path=Build.VERSION.SDK_INT>=29?"relative_path":"_data";
        String[] cols={"_id","_display_name","mime_type","date_modified","bucket_display_name","bucket_id",path};
        try(Cursor c=resolver().query(base,cols,null,null,"date_modified DESC")){
            if(c==null)return;
            while(c.moveToNext()){
                String name=c.getString(1),folder=c.getString(4),dir=c.getString(6),type=c.getString(2);
                if(name==null||type==null||!type.startsWith("image/"))continue;
                if(!hidden&&(name.startsWith(".")||("/"+dir).contains("/.")))continue;
                Uri uri=ContentUris.withAppendedId(base,c.getLong(0));
                JSObject r=row(new Entry(uri,null,name,type,false),1000L*c.getLong(3));
                r.put("album",folder==null?"Imagens":folder);r.put("bucket",c.getString(5));rows.put(r);
            }
        }catch(SecurityException ignored){} // A folder grant remains usable without media permission.
    }
    private void children(JSArray rows,Entry root,String mode,boolean hidden)throws IOException{
        if(!root.folder()||("folder".equals(mode)&&!root.writable))throw new IOException();
        String id=DocumentsContract.getDocumentId(root.uri);
        Uri children=DocumentsContract.buildChildDocumentsUriUsingTree(root.tree,id);
        String[] cols={Document.COLUMN_DOCUMENT_ID,Document.COLUMN_DISPLAY_NAME,Document.COLUMN_MIME_TYPE,Document.COLUMN_LAST_MODIFIED};
        try(Cursor c=resolver().query(children,cols,null,null,null)){
            if(c==null)throw new IOException();
            List<JSObject> visible=new ArrayList<>();
            while(c.moveToNext()){
                String name=c.getString(1),type=c.getString(2);
                if(name==null||type==null)continue;
                if(!hidden&&name.equals(".nomedia")&&mode.equals("image"))return;
                if(!hidden&&name.startsWith("."))continue;
                boolean folder=Document.MIME_TYPE_DIR.equals(type);
                if(!folder&&!(mode.equals("json")&&name.toLowerCase(Locale.ROOT).endsWith(".json"))&&
                    !(mode.equals("image")&&type.startsWith("image/")))continue;
                Uri uri=DocumentsContract.buildDocumentUriUsingTree(root.tree,c.getString(0));
                visible.add(row(new Entry(uri,root.tree,name,type,folder&&root.writable),c.getLong(3)));
            }
            for(JSObject r:visible)rows.put(r);
        }
    }
    @PluginMethod public void thumbnail(PluginCall call){
        Bitmap bitmap=null;
        try{
            Entry e=entry(call.getString("key"));
            if(!e.mime.startsWith("image/"))throw new IOException();
            if(Build.VERSION.SDK_INT>=29)try{bitmap=resolver().loadThumbnail(e.uri,new Size(208,208),null);}catch(Exception ignored){}
            if(bitmap==null){
                BitmapFactory.Options opt=new BitmapFactory.Options();opt.inJustDecodeBounds=true;
                try(InputStream in=resolver().openInputStream(e.uri)){BitmapFactory.decodeStream(in,null,opt);}
                opt.inSampleSize=1;while(Math.max(opt.outWidth,opt.outHeight)/opt.inSampleSize>384)opt.inSampleSize*=2;
                opt.inJustDecodeBounds=false;
                try(InputStream in=resolver().openInputStream(e.uri)){bitmap=BitmapFactory.decodeStream(in,null,opt);}
            }
            if(bitmap==null)throw new IOException();
            ByteArrayOutputStream out=new ByteArrayOutputStream();bitmap.compress(Bitmap.CompressFormat.JPEG,76,out);
            JSObject result=new JSObject();result.put("src","data:image/jpeg;base64,"+Base64.encodeToString(out.toByteArray(),Base64.NO_WRAP));call.resolve(result);
        }catch(Exception e){call.reject("Miniatura indisponível.");}
        finally{if(bitmap!=null)bitmap.recycle();}
    }
}

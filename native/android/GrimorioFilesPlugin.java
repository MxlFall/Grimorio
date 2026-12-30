package com.mxlfall.grimorio;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.ContentResolver;
import android.content.ComponentName;
import android.content.pm.PackageManager;
import android.content.Intent;
import android.content.UriPermission;
import android.database.Cursor;
import android.net.Uri;
import android.os.Build;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.RectF;
import android.graphics.Typeface;
import android.graphics.pdf.PdfDocument;
import org.json.JSONArray;
import org.json.JSONObject;
import android.provider.DocumentsContract;
import android.util.Base64;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.JSObject;
import com.getcapacitor.JSArray;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.*;
import java.security.MessageDigest;
import java.util.*;

@CapacitorPlugin(name = "GrimorioFiles")
public class GrimorioFilesPlugin extends Plugin {
    private static final String AUTHORITY = "com.android.externalstorage.documents";
    private static final String DOCUMENTS = "primary:Documents";
    private static final String DIRECTORY = DOCUMENTS + "/Grimório";
    private static final String PREF = "grimorio-local-backup";
    private static final int GRANT = Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION;
    private static final int CHUNK = 192 * 1024;
    private static final long LIMIT = 300L * 1024 * 1024;
    private String session, name;
    private boolean exporting;
    private Uri tree, exportDirectory;
    private String exportLabel;
    private GrimorioPickerPlugin.Entry picked(String key) throws IOException {
        return ((GrimorioPickerPlugin)getBridge().getPlugin("GrimorioPicker").getInstance()).entry(key);
    }
    @PluginMethod public void ready(PluginCall call){
        ((MainActivity)getActivity()).ready();call.resolve();
    }
    @PluginMethod public synchronized void openPicked(PluginCall call){
        if(!available(call))return;
        try{
            GrimorioPickerPlugin.Entry e=picked(call.getString("key"));
            boolean image=call.getBoolean("image",false);
            if(e.folder()||!(image?e.mime.startsWith("image/"):e.name.toLowerCase(Locale.ROOT).endsWith(".json")))throw new IOException("Formato inválido.");
            reader=resolver().openInputStream(e.uri);
            if(reader==null)throw new IOException("Não foi possível ler o arquivo.");
            name=e.name;count=0;session=UUID.randomUUID().toString();
            JSObject result=new JSObject();result.put("session",session);result.put("name",name);
            result.put("size",-1);result.put("mime",image?e.mime:"application/json");call.resolve(result);
        }catch(Exception e){clearSession();reject(call,e);}
    }
    private Uri outputFolder(PluginCall call,boolean export)throws IOException{
        String key=call.getString("destination");
        if(!export||key==null||key.isEmpty())return requireFolder();
        GrimorioPickerPlugin.Entry dir=picked(key);
        if(!dir.folder()||!dir.writable)throw new IOException("Autorize a pasta de destino.");
        exportDirectory=dir.uri;exportLabel=dir.name;return dir.tree;
    }
    private File temporary;
    private FileOutputStream writer;
    private InputStream reader;
    private long count, expected;
    private boolean pickerOpen;
    private PdfDocument pdf;
    private PdfDocument.Page pdfPage;
    private Canvas pdfCanvas;
    private int pdfPages;
    private final List<Bitmap> pdfBitmaps = new ArrayList<>();
    private final Map<String,Typeface> pdfFonts = new HashMap<>();
    private final List<File> pdfFontFiles = new ArrayList<>();
    private long pdfFontBytes;
    
    private ContentResolver resolver() { return getContext().getContentResolver(); }
    private boolean validFolder(Uri uri) {
        try {
            return uri != null && "content".equals(uri.getScheme()) && AUTHORITY.equals(uri.getAuthority())
                && DocumentsContract.isTreeUri(uri) && (DIRECTORY.equals(DocumentsContract.getTreeDocumentId(uri)) || DOCUMENTS.equals(DocumentsContract.getTreeDocumentId(uri)));
        } catch (Exception e) { return false; }
    }
    private Uri authorizedFolder() {
        String raw = getContext().getSharedPreferences(PREF, 0).getString("folder", "");
        if (raw.isEmpty()) return null;
        Uri uri = Uri.parse(raw);
        if (!validFolder(uri)) return null;
        for (UriPermission permission : resolver().getPersistedUriPermissions()) {
            if (uri.equals(permission.getUri()) && permission.isReadPermission() && permission.isWritePermission()) return uri;
        }
        return null;
    }
    private Uri requireFolder() throws IOException {
        Uri uri = authorizedFolder();
        if (uri == null) throw new IOException("Autorize Documents ou a pasta Documents/Grimório primeiro.");
        ensureDirectory(uri);
        return uri;
    }
    private boolean isDirectory(Uri uri) {
        try(Cursor c=resolver().query(uri,new String[]{DocumentsContract.Document.COLUMN_MIME_TYPE},null,null,null)){
            return c!=null&&c.moveToFirst()&&DocumentsContract.Document.MIME_TYPE_DIR.equals(c.getString(0));
        }catch(Exception e){return false;}
    }
    private void ensureDirectory(Uri treeUri) throws IOException {
        if(isDirectory(directoryDocument(treeUri)))return;
        if(!DOCUMENTS.equals(DocumentsContract.getTreeDocumentId(treeUri)))throw new IOException("A pasta Grimório não existe mais. Autorize Documents novamente.");
        Uri parent=DocumentsContract.buildDocumentUriUsingTree(treeUri,DOCUMENTS);
        Uri children=DocumentsContract.buildChildDocumentsUriUsingTree(treeUri,DOCUMENTS);
        try(Cursor c=resolver().query(children,new String[]{DocumentsContract.Document.COLUMN_DOCUMENT_ID,DocumentsContract.Document.COLUMN_DISPLAY_NAME,DocumentsContract.Document.COLUMN_MIME_TYPE},null,null,null)){
            if(c==null)throw new IOException("Não foi possível consultar Documents.");
            while(c.moveToNext())if("Grimório".equals(c.getString(1))){
                if(!DIRECTORY.equals(c.getString(0))||!DocumentsContract.Document.MIME_TYPE_DIR.equals(c.getString(2)))throw new IOException("Já existe um arquivo chamado Grimório em Documents.");
                return;
            }
        }
        Uri created=DocumentsContract.createDocument(resolver(),parent,DocumentsContract.Document.MIME_TYPE_DIR,"Grimório");
        if(created==null||!DIRECTORY.equals(DocumentsContract.getDocumentId(created))||!isDirectory(directoryDocument(treeUri)))throw new IOException("Não foi possível criar Documents/Grimório.");
    }
    private Uri directoryDocument(Uri uri) {
        return DocumentsContract.buildDocumentUriUsingTree(uri, DIRECTORY);
    }
    private void reject(PluginCall call, Exception e) {
        call.reject(e.getMessage() != null ? e.getMessage() : "Não foi possível acessar os arquivos.");
    }
    private synchronized boolean available(PluginCall call) {
        if (session != null || pickerOpen) { call.reject("Já há uma operação de backup em andamento.", "BUSY"); return false; }
        return true;
    }
    private synchronized void clearSession() {
        if(pdf!=null){try{if(pdfPage!=null)pdf.finishPage(pdfPage);}catch(Exception ignored){}try{pdf.close();}catch(Exception ignored){}}
        pdf=null;pdfPage=null;pdfCanvas=null;pdfPages=0;pdfBitmaps.clear();pdfFonts.clear();for(File font:pdfFontFiles)font.delete();pdfFontFiles.clear();pdfFontBytes=0;
        try { if (reader != null) reader.close(); } catch (IOException ignored) {}
        try { if (writer != null) writer.close(); } catch (IOException ignored) {}
        reader = null; writer = null;
        if (temporary != null) temporary.delete();
        temporary = null; session = null; tree = null; exportDirectory=null;exportLabel=null; name = null; count = 0; expected = 0; exporting=false;
    }
    private void requireSession(PluginCall call) throws IOException {
        if (session == null || !session.equals(call.getString("session"))) throw new IOException("Sessão de arquivo expirada.");
    }
    @PluginMethod
    public synchronized void setLauncherIcon(PluginCall call){
        String key=call.getString("theme","original");
        String[] keys={"original","light","dark","parchment","graphite","ocean","forest"};
        if(!Arrays.asList(keys).contains(key)){call.reject("Ícone inválido.");return;}
        PackageManager pm=getContext().getPackageManager();
        String pkg=getContext().getPackageName();
        try{
            ArrayList<PackageManager.ComponentEnabledSetting> changes=new ArrayList<>();
            ComponentName selected=new ComponentName(pkg,pkg+".Launcher_"+key);
            for(String item:keys){
                ComponentName component=new ComponentName(pkg,pkg+".Launcher_"+item);
                pm.getActivityInfo(component,PackageManager.MATCH_DISABLED_COMPONENTS);
                int state=pm.getComponentEnabledSetting(component);
                boolean enabled=state==PackageManager.COMPONENT_ENABLED_STATE_ENABLED||(state==PackageManager.COMPONENT_ENABLED_STATE_DEFAULT&&"original".equals(item));
                if(enabled!=item.equals(key)&&Build.VERSION.SDK_INT>=33)changes.add(new PackageManager.ComponentEnabledSetting(component,item.equals(key)?PackageManager.COMPONENT_ENABLED_STATE_ENABLED:PackageManager.COMPONENT_ENABLED_STATE_DISABLED,PackageManager.DONT_KILL_APP));
            }
            if(Build.VERSION.SDK_INT>=33){if(!changes.isEmpty())pm.setComponentEnabledSettings(changes);}
            else{
                // Enable the replacement before removing any old launcher entry.
                if(pm.getComponentEnabledSetting(selected)!=PackageManager.COMPONENT_ENABLED_STATE_ENABLED&&!("original".equals(key)&&pm.getComponentEnabledSetting(selected)==PackageManager.COMPONENT_ENABLED_STATE_DEFAULT))
                    pm.setComponentEnabledSetting(selected,PackageManager.COMPONENT_ENABLED_STATE_ENABLED,PackageManager.DONT_KILL_APP);
                for(String item:keys)if(!item.equals(key)){
                    ComponentName component=new ComponentName(pkg,pkg+".Launcher_"+item);int state=pm.getComponentEnabledSetting(component);
                    if(state==PackageManager.COMPONENT_ENABLED_STATE_ENABLED||(state==PackageManager.COMPONENT_ENABLED_STATE_DEFAULT&&"original".equals(item)))pm.setComponentEnabledSetting(component,PackageManager.COMPONENT_ENABLED_STATE_DISABLED,PackageManager.DONT_KILL_APP);
                }
            }
            JSObject result=new JSObject();result.put("theme",key);call.resolve(result);
        }catch(Exception e){call.reject("Não foi possível atualizar o ícone do Android.");}
    }
    @PluginMethod
    public void folderStatus(PluginCall call) {
        boolean authorized=false;
        Uri folder=authorizedFolder();if(folder!=null)try{ensureDirectory(folder);authorized=true;}catch(Exception ignored){}
        JSObject result = new JSObject(); result.put("authorized", authorized);
        result.put("path", "Documents/Grimório"); call.resolve(result);
    }
    @PluginMethod
    public synchronized void chooseFolder(PluginCall call) {
        if (!available(call)) return;
        pickerOpen = true;
        Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT_TREE);
        intent.addFlags(GRANT | Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION | Intent.FLAG_GRANT_PREFIX_URI_PERMISSION);
        if (Build.VERSION.SDK_INT >= 26) {
            intent.putExtra(DocumentsContract.EXTRA_INITIAL_URI, DocumentsContract.buildDocumentUri(AUTHORITY, "primary:Documents"));
        }
        try { startActivityForResult(call, intent, "folderChosen"); }
        catch (Exception e) { pickerOpen = false; reject(call, e); }
    }
    @ActivityCallback
    private synchronized void folderChosen(PluginCall call, ActivityResult result) {
        pickerOpen = false;
        if (call == null) return;
        if (result.getResultCode() != Activity.RESULT_OK || result.getData() == null) {
            call.reject("Seleção cancelada.", "CANCELLED"); return;
        }
        Uri uri = result.getData().getData();
        if (!validFolder(uri)) {
            call.reject("Selecione Documents ou Documents/Grimório no armazenamento interno.", "WRONG_FOLDER"); return;
        }
        try {
            int flags = result.getData().getFlags() & GRANT;
            if (flags != GRANT) throw new IOException("A pasta precisa permitir leitura e gravação.");
            resolver().takePersistableUriPermission(uri, flags);
            ensureDirectory(uri);
            if (!getContext().getSharedPreferences(PREF, 0).edit().putString("folder", uri.toString()).commit())
                throw new IOException("Não foi possível guardar a autorização da pasta.");
            folderStatus(call);
        } catch (Exception e) { reject(call, e); }
    }
    private static class Backup {
        final String id, name; final long size, modified;
        Backup(String id, String name, long size, long modified) { this.id=id; this.name=name; this.size=size; this.modified=modified; }
    }
    private List<Backup> backups(Uri folder) throws IOException {
        Uri children = DocumentsContract.buildChildDocumentsUriUsingTree(folder, DIRECTORY);
        List<Backup> files = new ArrayList<>();
        String[] columns = { DocumentsContract.Document.COLUMN_DOCUMENT_ID, DocumentsContract.Document.COLUMN_DISPLAY_NAME,
            DocumentsContract.Document.COLUMN_SIZE, DocumentsContract.Document.COLUMN_LAST_MODIFIED, DocumentsContract.Document.COLUMN_MIME_TYPE };
        try (Cursor c = resolver().query(children, columns, null, null, null)) {
            if (c == null) throw new IOException("Não foi possível abrir Documents/Grimório.");
            while (c.moveToNext()) {
                String id = c.getString(0), label = c.getString(1);
                if (id == null || label == null || !id.startsWith(DIRECTORY + "/") || id.substring(DIRECTORY.length()+1).contains("/")
                    || !label.toLowerCase(Locale.ROOT).endsWith(".json") || label.toLowerCase(Locale.ROOT).endsWith(".grimorio-nota.json") || label.toLowerCase(Locale.ROOT).contains(".grimorio-arvore") || label.toLowerCase(Locale.ROOT).contains(".grimorio-timeline") || label.toLowerCase(Locale.ROOT).matches(".* \\{(nota|matriz|ficha)\\} \\[.*\\] .*\\.json") || DocumentsContract.Document.MIME_TYPE_DIR.equals(c.getString(4))) continue;
                files.add(new Backup(id,label,c.isNull(2)?-1:c.getLong(2),c.isNull(3)?0:c.getLong(3)));
            }
        }
        files.sort((a,b) -> { int order=Long.compare(b.modified,a.modified); return order!=0?order:a.name.compareToIgnoreCase(b.name); });
        return files;
    }
    private Backup listedBackup(Uri folder, String id) throws IOException {
        for (Backup file : backups(folder)) if (file.id.equals(id)) return file;
        throw new IOException("O arquivo não está na pasta de backups autorizada.");
    }
    @PluginMethod
    public synchronized void listBackups(PluginCall call) {
        if(!available(call))return;
        try {
            JSArray rows=new JSArray();
            for(Backup file:backups(requireFolder())) {
                JSObject row=new JSObject();row.put("id",file.id);row.put("name",file.name);row.put("size",file.size);row.put("modified",file.modified);rows.put(row);
            }
            JSObject result=new JSObject();result.put("files",rows);call.resolve(result);
        }catch(Exception e){reject(call,e);}
    }
    @PluginMethod
    public synchronized void readBackup(PluginCall call) {
        if(!available(call))return;
        try {Uri folder=requireFolder();openBackup(call,folder,listedBackup(folder,call.getString("id")));}
        catch(Exception e){reject(call,e);}
    }
    @PluginMethod
    public synchronized void deleteBackup(PluginCall call) {
        if(!available(call))return;
        try {
            Uri folder=requireFolder();Backup file=listedBackup(folder,call.getString("id"));
            if(!file.name.equals(call.getString("name"))||!String.valueOf(file.modified).equals(call.getString("modified"))||!String.valueOf(file.size).equals(call.getString("size")))throw new IOException("O arquivo mudou. Atualize a lista antes de apagar.");
            if(!DocumentsContract.deleteDocument(resolver(),DocumentsContract.buildDocumentUriUsingTree(folder,file.id)))throw new IOException("Não foi possível apagar o arquivo.");
            call.resolve();
        }catch(Exception e){reject(call,e);}
    }
    @PluginMethod
    public synchronized void chooseBackup(PluginCall call) {
        if (!available(call)) return;
        try {
            Uri folder = requireFolder(); List<Backup> files = backups(folder);
            if (files.isEmpty()) { call.reject("Nenhum arquivo JSON encontrado em Documents/Grimório."); return; }
            String[] labels = new String[files.size()];
            for(int i=0;i<files.size();i++) labels[i]=files.get(i).name;
            pickerOpen=true;
            getActivity().runOnUiThread(() -> {
                try {
                    new AlertDialog.Builder(getActivity()).setTitle("Documents/Grimório")
                        .setItems(labels,(dialog,which)->openBackup(call,folder,files.get(which)))
                        .setNegativeButton("Cancelar",(dialog,which)->cancelPicker(call))
                        .setOnCancelListener(dialog->cancelPicker(call)).show();
                } catch(Exception e) { synchronized(this){pickerOpen=false;} reject(call,e); }
            });
        } catch(Exception e) { pickerOpen=false; reject(call,e); }
    }
    private synchronized void cancelPicker(PluginCall call) { pickerOpen=false; call.reject("Seleção cancelada.", "CANCELLED"); }
    private synchronized void openBackup(PluginCall call, Uri folder, Backup file) {
        pickerOpen=false;
        try {
            if (file.size > LIMIT) throw new IOException("O backup ultrapassa 300 MB.");
            reader=resolver().openInputStream(DocumentsContract.buildDocumentUriUsingTree(folder,file.id));
            if(reader==null) throw new IOException("Não foi possível abrir o backup.");
            session=UUID.randomUUID().toString(); name=file.name; tree=folder; count=0;
            JSObject data=new JSObject();data.put("session",session);data.put("name",name);data.put("size",file.size);call.resolve(data);
        } catch(Exception e) { clearSession(); reject(call,e); }
    }
    @PluginMethod
    public synchronized void chooseOnlineBackup(PluginCall call) {
        if(!available(call))return;
        pickerOpen=true;
        Intent intent=new Intent(Intent.ACTION_OPEN_DOCUMENT);
        intent.addCategory(Intent.CATEGORY_OPENABLE);
        intent.setType("*/*");
        intent.putExtra(Intent.EXTRA_MIME_TYPES,new String[]{"application/json","text/plain","application/octet-stream"});
        intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
        try{startActivityForResult(call,intent,"onlineBackupChosen");}
        catch(Exception e){pickerOpen=false;reject(call,e);}
    }
    @ActivityCallback
    private synchronized void onlineBackupChosen(PluginCall call,ActivityResult result){
        pickerOpen=false;
        if(call==null)return;
        if(result.getResultCode()!=Activity.RESULT_OK||result.getData()==null){call.reject("Seleção cancelada.","CANCELLED");return;}
        try{
            Uri uri=result.getData().getData();
            if(uri==null||!"content".equals(uri.getScheme()))throw new IOException("Arquivo inválido.");
            String label=null;long size=-1;
            try(Cursor c=resolver().query(uri,new String[]{android.provider.OpenableColumns.DISPLAY_NAME,android.provider.OpenableColumns.SIZE},null,null,null)){
                if(c!=null&&c.moveToFirst()){label=c.getString(0);if(!c.isNull(1))size=c.getLong(1);}
            }
            if(label==null||!label.toLowerCase(Locale.ROOT).endsWith(".json"))throw new IOException("Selecione um backup JSON do Grimório.");
            if(size>LIMIT)throw new IOException("O backup ultrapassa 300 MB.");
            reader=resolver().openInputStream(uri);if(reader==null)throw new IOException("Não foi possível abrir o backup.");
            session=UUID.randomUUID().toString();name=label;count=0;
            JSObject data=new JSObject();data.put("session",session);data.put("name",name);data.put("size",size);call.resolve(data);
        }catch(Exception e){clearSession();reject(call,e);}
    }
    @PluginMethod
    public synchronized void readNext(PluginCall call) {
        try { requireSession(call); } catch(Exception e) { reject(call,e);return; }
        try {
            if(reader==null) throw new IOException("Sessão não é de leitura.");
            byte[] bytes=new byte[CHUNK]; int n; do { n=reader.read(bytes); } while(n==0);
            JSObject result=new JSObject();
            if(n<0){result.put("done",true);clearSession();}
            else {
                count+=n;if(count>LIMIT)throw new IOException("O backup ultrapassa 300 MB.");
                result.put("done",false);result.put("data",Base64.encodeToString(bytes,0,n,Base64.NO_WRAP));
            }
            call.resolve(result);
        } catch(Exception e) { clearSession(); reject(call,e); }
    }
    @PluginMethod
    public synchronized void beginWrite(PluginCall call) {
        if(!available(call))return;
        try {
            Uri folder=outputFolder(call,call.getBoolean("export",false)); String requested=call.getString("name"); Integer size=call.getInt("size");
            boolean export=Boolean.TRUE.equals(call.getBoolean("export",false));
            if(requested==null || requested.length()>180 || !(export ? requested.toLowerCase(Locale.ROOT).matches(".+\\.(json|pdf|docx|txt|html|png|webp|svg|jpg|jpeg)") : requested.toLowerCase(Locale.ROOT).endsWith(".json"))
                || requested.contains("/") || requested.contains("\\") || requested.indexOf(0)>=0 || size==null || size<=0 || size>LIMIT)
                throw new IOException("Nome ou tamanho de backup inválido.");
            temporary=File.createTempFile("grimorio-backup-", ".part", getContext().getCacheDir());
            writer=new FileOutputStream(temporary);session=UUID.randomUUID().toString();tree=folder;name=requested;expected=size;count=0;exporting=export;
            JSObject result=new JSObject();result.put("session",session);call.resolve(result);
        } catch(Exception e){clearSession();reject(call,e);}
    }
    @PluginMethod
    public synchronized void writeNext(PluginCall call) {
        try { requireSession(call); } catch(Exception e) { reject(call,e);return; }
        try {
            String encoded=call.getString("data");
            if(pdf!=null||writer==null||encoded==null||encoded.length()>CHUNK*4/3+8)throw new IOException("Bloco inválido.");
            byte[] bytes=Base64.decode(encoded,Base64.DEFAULT);
            if(bytes.length==0||bytes.length>CHUNK||count+bytes.length>expected)throw new IOException("Tamanho de bloco inválido.");
            writer.write(bytes);count+=bytes.length;call.resolve();
        } catch(Exception e){clearSession();reject(call,e);}
    }
    private byte[] digest(InputStream source) throws Exception {
        if(source==null)throw new IOException("Arquivo não pôde ser conferido.");
        try(InputStream in=source){
            MessageDigest md=MessageDigest.getInstance("SHA-256");byte[] buffer=new byte[CHUNK];int n;long size=0;
            while((n=in.read(buffer))!=-1){if(n==0)continue;size+=n;if(size>LIMIT)throw new IOException("Arquivo excede o limite.");md.update(buffer,0,n);}
            if(size!=expected)throw new IOException("O arquivo gravado está incompleto.");
            return md.digest();
        }
    }
    private Set<String> namesIn(Uri folder,Uri directory) throws IOException {
        Set<String> result=new HashSet<>();
        Uri children=DocumentsContract.buildChildDocumentsUriUsingTree(folder,DocumentsContract.getDocumentId(directory));
        try(Cursor c=resolver().query(children,new String[]{DocumentsContract.Document.COLUMN_DISPLAY_NAME},null,null,null)){
            if(c==null)throw new IOException("Não foi possível consultar os nomes de arquivos.");
            while(c.moveToNext())if(c.getString(0)!=null)result.add(c.getString(0).toLowerCase(Locale.ROOT));
        }
        return result;
    }
    @PluginMethod
    public synchronized void finishWrite(PluginCall call) {
        try { requireSession(call); } catch(Exception e) { reject(call,e);return; }
        Uri partial=null;
        try {
            if(pdf!=null||writer==null||count!=expected)throw new IOException("Arquivo incompleto.");
            writer.flush();writer.getFD().sync();writer.close();writer=null;
            byte[] hash=digest(new FileInputStream(temporary));
            String finalName=name;
            Uri destination=exportDirectory!=null?exportDirectory:directoryDocument(tree);
            Set<String> existing=namesIn(tree,destination);
            if(existing.contains(finalName.toLowerCase(Locale.ROOT))){int dot=name.lastIndexOf('.');finalName=name.substring(0,dot)+" - "+UUID.randomUUID().toString().substring(0,8)+name.substring(dot);}
            partial=DocumentsContract.createDocument(resolver(),destination,"application/octet-stream","grimorio-"+UUID.randomUUID()+".part");
            if(partial==null)throw new IOException("Não foi possível criar o arquivo na pasta.");
            try(InputStream in=new FileInputStream(temporary);OutputStream out=resolver().openOutputStream(partial,"w")){
                if(out==null)throw new IOException("Não foi possível gravar na pasta.");
                byte[] bytes=new byte[CHUNK];int n;while((n=in.read(bytes))!=-1){if(n>0)out.write(bytes,0,n);}out.flush();
            }
            if(!MessageDigest.isEqual(hash,digest(resolver().openInputStream(partial))))throw new IOException("Falha na verificação da gravação.");
            Uri complete=DocumentsContract.renameDocument(resolver(),partial,finalName);
            if(complete==null)throw new IOException("Não foi possível finalizar o arquivo.");
            partial=null;
            String actual=finalName;
            try(Cursor c=resolver().query(complete,new String[]{DocumentsContract.Document.COLUMN_DISPLAY_NAME},null,null,null)){
                if(c!=null&&c.moveToFirst()&&c.getString(0)!=null)actual=c.getString(0);
            }catch(Exception ignored){}
            JSObject result=new JSObject();result.put("name",actual);result.put("path",(exportLabel==null?"Documents/Grimório":exportLabel)+"/"+actual);clearSession();call.resolve(result);
        } catch(Exception e){
            if(partial!=null)try{DocumentsContract.deleteDocument(resolver(),partial);}catch(Exception ignored){}
            clearSession();reject(call,e);
        }
    }
    // Standard Android PDF document: text and shapes are written directly, not as full-page JPEGs.
    @PluginMethod
    public synchronized void beginPdf(PluginCall call) {
        if(!available(call))return;
        try {
            Uri folder=outputFolder(call,true);String requested=call.getString("name");
            if(requested==null||requested.length()>180||!requested.toLowerCase(Locale.ROOT).endsWith(".pdf")||requested.contains("/")||requested.contains("\\")||requested.indexOf(0)>=0)throw new IOException("Nome de PDF inválido.");
            temporary=File.createTempFile("grimorio-pdf-", ".part",getContext().getCacheDir());
            writer=new FileOutputStream(temporary);session=UUID.randomUUID().toString();tree=folder;name=requested;exporting=true;pdf=new PdfDocument();pdfPages=0;
            JSObject result=new JSObject();result.put("session",session);call.resolve(result);
        }catch(Exception e){clearSession();reject(call,e);}
    }
    @PluginMethod
    public synchronized void addPdfFont(PluginCall call){
        try{requireSession(call);}catch(Exception e){reject(call,e);return;}
        try{
            String id=call.getString("id"),data=call.getString("data");
            if(pdf==null||pdfPage!=null||pdfPages!=0||id==null||!id.matches("GrimFont_[a-f0-9]{64}")||data==null||data.length()>6990510)throw new IOException("Fonte PDF inválida.");
            if(pdfFonts.containsKey(id)){call.resolve();return;}
            byte[] bytes=Base64.decode(data,Base64.DEFAULT);
            if(bytes.length<12||bytes.length>5*1024*1024||pdfFontBytes+bytes.length>30L*1024*1024)throw new IOException("Fonte PDF acima do limite.");
            StringBuilder digest=new StringBuilder("GrimFont_");for(byte b:MessageDigest.getInstance("SHA-256").digest(bytes))digest.append(String.format(Locale.ROOT,"%02x",b&255));
            if(!id.equals(digest.toString()))throw new IOException("Identificação da fonte inválida.");
            File font=File.createTempFile("grimorio-font-", ".sfnt",getContext().getCacheDir());pdfFontFiles.add(font);
            try(FileOutputStream stream=new FileOutputStream(font)){stream.write(bytes);}
            Typeface face=Typeface.createFromFile(font);pdfFonts.put(id,face);pdfFontBytes+=bytes.length;call.resolve();
        }catch(Exception e){clearSession();reject(call,e);}
    }
    @PluginMethod
    public synchronized void startPdfPage(PluginCall call) {
        try{requireSession(call);}catch(Exception e){reject(call,e);return;}
        try{
            if(pdf==null||pdfPage!=null||pdfPages>=180)throw new IOException("Página PDF inválida.");
            float w=call.getFloat("width",0f),h=call.getFloat("height",0f),m=call.getFloat("margin",0f),height=call.getFloat("contentHeight",0f);
            if(!Float.isFinite(w)||!Float.isFinite(h)||!Float.isFinite(m)||!Float.isFinite(height)||w<500||w>1600||h<500||h>1600||m<0||2*m>=Math.min(w,h)||height<=0||height>h-2*m+1)throw new IOException("Dimensões PDF inválidas.");
            pdfPage=pdf.startPage(new PdfDocument.PageInfo.Builder(Math.round(w*.75f),Math.round(h*.75f),++pdfPages).create());
            pdfCanvas=pdfPage.getCanvas();pdfCanvas.drawColor(Color.parseColor(call.getString("background","#FFFFFF")));pdfCanvas.scale(.75f,.75f);
            pdfCanvas.clipRect(m,m,w-m,m+height);pdfCanvas.translate(m,m);call.resolve();
        }catch(Exception e){clearSession();reject(call,e);}
    }
    private float number(JSONObject o,String key)throws Exception{double v=o.getDouble(key);if(!Double.isFinite(v)||Math.abs(v)>200000)throw new IOException("Coordenada inválida.");return (float)v;}
    @PluginMethod
    public synchronized void drawPdf(PluginCall call){
        try{requireSession(call);}catch(Exception e){reject(call,e);return;}
        try{
            JSONArray ops=call.getArray("ops");if(pdfCanvas==null||ops==null||ops.length()>300)throw new IOException("Conteúdo de página inválido.");
            for(int i=0;i<ops.length();i++){
                JSONObject o=ops.getJSONObject(i);String kind=o.getString("kind");float x=number(o,"x"),y=number(o,"y"),w=number(o,"w"),h=number(o,"h");
                Paint paint=new Paint(Paint.ANTI_ALIAS_FLAG|Paint.FILTER_BITMAP_FLAG);
                if("rect".equals(kind)){paint.setColor(Color.parseColor(o.getString("color")));pdfCanvas.drawRect(x,y,x+w,y+h,paint);}
                else if("text".equals(kind)){
                    String value=o.getString("text");if(value.length()>5000)throw new IOException("Texto de página inválido.");
                    String family=o.optString("family","sans-serif");int style=(o.optBoolean("bold")?Typeface.BOLD:0)|(o.optBoolean("italic")?Typeface.ITALIC:0);
                    Typeface custom=pdfFonts.get(o.optString("fontId",""));if(!o.optString("fontId","").isEmpty()&&custom==null)throw new IOException("Fonte personalizada indisponível no PDF.");paint.setTypeface(custom==null?Typeface.create(family,style):Typeface.create(custom,style));paint.setTextSize(Math.max(1,number(o,"size")));paint.setColor(Color.parseColor(o.getString("color")));
                    paint.setUnderlineText(o.optBoolean("underline"));paint.setStrikeThruText(o.optBoolean("strike"));
                    float measured=paint.measureText(value);if(measured>0&&w>0)paint.setTextScaleX(Math.max(.4f,Math.min(2.5f,w/measured)));
                    pdfCanvas.drawText(value,x,number(o,"baseline"),paint);
                }else if("image".equals(kind)){
                    String data=o.getString("data");if(data.length()>12*1024*1024)throw new IOException("Imagem muito grande para uma página PDF.");
                    byte[] bytes=Base64.decode(data,Base64.DEFAULT);Bitmap bitmap=BitmapFactory.decodeByteArray(bytes,0,bytes.length);
                    if(bitmap==null)throw new IOException("Não foi possível decodificar uma imagem do PDF.");
                    pdfBitmaps.add(bitmap);pdfCanvas.drawBitmap(bitmap,null,new RectF(x,y,x+w,y+h),paint);
                }else throw new IOException("Elemento PDF inválido.");
            }call.resolve();
        }catch(Exception e){clearSession();reject(call,e);}
    }
    @PluginMethod
    public synchronized void endPdfPage(PluginCall call){
        try{requireSession(call);}catch(Exception e){reject(call,e);return;}
        try{if(pdf==null||pdfPage==null)throw new IOException("Nenhuma página aberta.");pdf.finishPage(pdfPage);pdfPage=null;pdfCanvas=null;pdfBitmaps.clear();call.resolve();}
        catch(Exception e){clearSession();reject(call,e);}
    }
    @PluginMethod
    public synchronized void finishPdf(PluginCall call){
        try{requireSession(call);}catch(Exception e){reject(call,e);return;}
        try{
            if(pdf==null||pdfPage!=null||pdfPages<1)throw new IOException("PDF incompleto.");
            pdf.writeTo(writer);pdf.close();pdf=null;writer.flush();expected=count=temporary.length();
            if(expected<=0||expected>LIMIT)throw new IOException("PDF inválido ou acima de 300 MB.");
            finishWrite(call);
        }catch(Exception e){clearSession();reject(call,e);}
    }
    @PluginMethod
    public synchronized void cancel(PluginCall call) {
        if(session!=null && session.equals(call.getString("session")))clearSession();
        call.resolve();
    }
}

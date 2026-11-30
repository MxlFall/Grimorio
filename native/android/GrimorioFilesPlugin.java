package com.mxlfall.grimorio;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.ContentResolver;
import android.content.Intent;
import android.content.UriPermission;
import android.database.Cursor;
import android.net.Uri;
import android.os.Build;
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
    private static final String DIRECTORY = "primary:Documents/Grimório";
    private static final String PREF = "grimorio-local-backup";
    private static final int GRANT = Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION;
    private static final int CHUNK = 192 * 1024;
    private static final long LIMIT = 300L * 1024 * 1024;
    private String session, name;
    private boolean exporting;
    private Uri tree;
    private File temporary;
    private FileOutputStream writer;
    private InputStream reader;
    private long count, expected;
    private boolean pickerOpen;
    
    private ContentResolver resolver() { return getContext().getContentResolver(); }
    private boolean validFolder(Uri uri) {
        try {
            return uri != null && "content".equals(uri.getScheme()) && AUTHORITY.equals(uri.getAuthority())
                && DocumentsContract.isTreeUri(uri) && DIRECTORY.equals(DocumentsContract.getTreeDocumentId(uri));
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
        if (uri == null) throw new IOException("Autorize a pasta Documents/Grimório primeiro.");
        return uri;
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
        try { if (reader != null) reader.close(); } catch (IOException ignored) {}
        try { if (writer != null) writer.close(); } catch (IOException ignored) {}
        reader = null; writer = null;
        if (temporary != null) temporary.delete();
        temporary = null; session = null; tree = null; name = null; count = 0; expected = 0; exporting=false;
    }
    private void requireSession(PluginCall call) throws IOException {
        if (session == null || !session.equals(call.getString("session"))) throw new IOException("Sessão de arquivo expirada.");
    }
    @PluginMethod
    public void folderStatus(PluginCall call) {
        JSObject result = new JSObject(); result.put("authorized", authorizedFolder() != null);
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
            call.reject("Selecione a pasta Grimório dentro de Documents, no armazenamento interno. Crie-a no seletor se necessário.", "WRONG_FOLDER"); return;
        }
        try {
            int flags = result.getData().getFlags() & GRANT;
            if (flags != GRANT) throw new IOException("A pasta precisa permitir leitura e gravação.");
            resolver().takePersistableUriPermission(uri, flags);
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
                    || !label.toLowerCase(Locale.ROOT).endsWith(".json") || DocumentsContract.Document.MIME_TYPE_DIR.equals(c.getString(4))) continue;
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
            Uri folder=requireFolder(); String requested=call.getString("name"); Integer size=call.getInt("size");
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
            if(writer==null||encoded==null||encoded.length()>CHUNK*4/3+8)throw new IOException("Bloco inválido.");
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
    private Uri exportDirectory(Uri folder) throws IOException {
        Uri children=DocumentsContract.buildChildDocumentsUriUsingTree(folder,DIRECTORY);
        try(Cursor c=resolver().query(children,new String[]{DocumentsContract.Document.COLUMN_DOCUMENT_ID,DocumentsContract.Document.COLUMN_DISPLAY_NAME,DocumentsContract.Document.COLUMN_MIME_TYPE},null,null,null)){
            if(c==null)throw new IOException("Não foi possível consultar a pasta de exportações.");
            while(c.moveToNext()){
                if("Exportações".equals(c.getString(1))){
                    String id=c.getString(0);
                    if(!(DIRECTORY+"/Exportações").equals(id)||!DocumentsContract.Document.MIME_TYPE_DIR.equals(c.getString(2)))throw new IOException("Já existe um arquivo chamado Exportações.");
                    return DocumentsContract.buildDocumentUriUsingTree(folder,id);
                }
            }
        }
        Uri created=DocumentsContract.createDocument(resolver(),directoryDocument(folder),DocumentsContract.Document.MIME_TYPE_DIR,"Exportações");
        if(created==null||!(DIRECTORY+"/Exportações").equals(DocumentsContract.getDocumentId(created)))throw new IOException("Não foi possível criar a pasta Exportações.");
        return created;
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
            if(writer==null||count!=expected)throw new IOException("Backup incompleto.");
            writer.flush();writer.getFD().sync();writer.close();writer=null;
            byte[] hash=digest(new FileInputStream(temporary));
            String finalName=name;
            Uri destination=exporting?exportDirectory(tree):directoryDocument(tree);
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
            JSObject result=new JSObject();result.put("name",actual);result.put("path","Documents/Grimório/"+(exporting?"Exportações/":"")+actual);clearSession();call.resolve(result);
        } catch(Exception e){
            if(partial!=null)try{DocumentsContract.deleteDocument(resolver(),partial);}catch(Exception ignored){}
            clearSession();reject(call,e);
        }
    }
    @PluginMethod
    public synchronized void cancel(PluginCall call) {
        if(session!=null && session.equals(call.getString("session")))clearSession();
        call.resolve();
    }
}

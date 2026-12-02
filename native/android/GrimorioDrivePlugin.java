package com.mxlfall.grimorio;

import android.app.Activity;
import android.accounts.Account;
import android.content.Intent;
import android.content.Context;
import android.net.ConnectivityManager;
import android.net.Network;
import android.net.NetworkCapabilities;
import androidx.activity.result.ActivityResult;
import androidx.activity.result.IntentSenderRequest;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.android.gms.auth.api.identity.AuthorizationRequest;
import com.google.android.gms.auth.api.identity.AuthorizationResult;
import com.google.android.gms.auth.api.identity.Identity;
import com.google.android.gms.common.api.Scope;
import java.util.Collections;

@CapacitorPlugin(name = "GrimorioDrive")
public class GrimorioDrivePlugin extends Plugin {
    private PluginCall active;
    private static final String SCOPE = "https://www.googleapis.com/auth/drive.file";
    @PluginMethod
    public void networkStatus(PluginCall call) {
        try {
            ConnectivityManager manager = (ConnectivityManager)getContext().getSystemService(Context.CONNECTIVITY_SERVICE);
            Network activeNetwork = manager == null ? null : manager.getActiveNetwork();
            NetworkCapabilities caps = activeNetwork == null ? null : manager.getNetworkCapabilities(activeNetwork);
            JSObject result = new JSObject();
            result.put("wifi", caps != null && caps.hasTransport(NetworkCapabilities.TRANSPORT_WIFI));
            call.resolve(result);
        } catch (Exception e) { call.reject("Não foi possível verificar a conexão."); }
    }
    @PluginMethod
    public void authorize(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            if (active != null) { call.reject("Já existe uma autorização em andamento.", "BUSY"); return; }
            active = call;
            try {
                boolean interactive = Boolean.TRUE.equals(call.getBoolean("interactive", false));
                String accountName = call.getString("accountName");
                if (!interactive && (accountName == null || accountName.isEmpty())) {
                    active = null; call.reject("Conecte a conta Google primeiro.", "AUTH_REQUIRED"); return;
                }
                AuthorizationRequest.Builder builder = AuthorizationRequest.builder()
                    .setRequestedScopes(Collections.singletonList(new Scope(SCOPE)));
                if (accountName != null && !accountName.isEmpty()) builder.setAccount(new Account(accountName, "com.google"));
                AuthorizationRequest request = builder.build();
                Identity.getAuthorizationClient(getActivity()).authorize(request)
                    .addOnSuccessListener(result -> {
                        if (result.hasResolution()) {
                            if (!interactive) { PluginCall pending = active; active = null; if (pending != null) pending.reject("A conta Google precisa ser reconectada no Login.", "AUTH_REQUIRED"); return; }
                            try {
                                if (result.getPendingIntent() == null) throw new IllegalStateException("Autorização indisponível.");
                                ((MainActivity)getActivity()).launchDriveConsent(
                                    new IntentSenderRequest.Builder(result.getPendingIntent().getIntentSender()).build(), this::onConsent);
                            } catch (Exception e) { fail("Não foi possível abrir a autorização do Google."); }
                        } else finish(result);
                    }).addOnFailureListener(e -> fail("Não foi possível autorizar o Google Drive. Confira a conta, a conexão e a configuração OAuth Android."));
            } catch (Exception e) { fail("O serviço de autorização Google não está disponível neste aparelho."); }
        });
    }
    private void onConsent(ActivityResult response) {
        if (active == null) return;
        if (response.getResultCode() != Activity.RESULT_OK || response.getData() == null) {
            PluginCall call=active;active=null;call.reject("Autorização cancelada.", "CANCELLED");return;
        }
        try { finish(Identity.getAuthorizationClient(getActivity()).getAuthorizationResultFromIntent(response.getData())); }
        catch (Exception e) { fail("Não foi possível concluir a autorização do Google Drive."); }
    }
    private void finish(AuthorizationResult result) {
        PluginCall call = active; active = null;
        if (call == null) return;
        String token = result.getAccessToken();
        if (token == null || token.isEmpty()) { call.reject("O Google não forneceu acesso ao Drive."); return; }
        JSObject data = new JSObject();data.put("accessToken", token);call.resolve(data);
    }
    private void fail(String message) { PluginCall call=active;active=null;if(call!=null)call.reject(message); }
}

package com.mxlfall.grimorio;

import android.os.Bundle;
import androidx.activity.result.ActivityResult;
import androidx.activity.result.ActivityResultLauncher;
import androidx.activity.result.IntentSenderRequest;
import androidx.activity.result.contract.ActivityResultContracts;
import java.util.function.Consumer;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    private Consumer<ActivityResult> driveCallback;
    private final ActivityResultLauncher<IntentSenderRequest> driveLauncher = registerForActivityResult(new ActivityResultContracts.StartIntentSenderForResult(), result -> {
        Consumer<ActivityResult> callback = driveCallback; driveCallback = null; if(callback != null)callback.accept(result);
    });
    public void launchDriveConsent(IntentSenderRequest request, Consumer<ActivityResult> callback) {
        if(driveCallback!=null)throw new IllegalStateException("Consentimento em andamento");
        driveCallback=callback;try{driveLauncher.launch(request);}catch(RuntimeException e){driveCallback=null;throw e;}
    }
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(GrimorioFilesPlugin.class);
        registerPlugin(GrimorioDrivePlugin.class);
        super.onCreate(savedInstanceState);
    }
}

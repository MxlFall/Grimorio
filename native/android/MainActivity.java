package com.mxlfall.grimorio;

import android.os.Bundle;
import android.content.res.Configuration;
import android.graphics.Color;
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
    private volatile boolean starting = true;
    void ready(){starting=false;}
    @Override
    public void onCreate(Bundle savedInstanceState) {
        androidx.core.splashscreen.SplashScreen splash=androidx.core.splashscreen.SplashScreen.installSplashScreen(this);
        long deadline=android.os.SystemClock.uptimeMillis()+8000;
        registerPlugin(GrimorioPickerPlugin.class);
        registerPlugin(GrimorioFilesPlugin.class);
        registerPlugin(GrimorioDrivePlugin.class);
        super.onCreate(savedInstanceState);
        splash.setKeepOnScreenCondition(()->starting&&android.os.SystemClock.uptimeMillis()<deadline);
        // Avoid a pure white WebView surface while Android recreates the activity.
        boolean night = (getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES;
        if (getBridge() != null && getBridge().getWebView() != null) {
            getBridge().getWebView().setBackgroundColor(Color.parseColor(night ? "#292b2e" : "#f2ede4"));
        }
    }
}

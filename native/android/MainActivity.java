package com.mxlfall.grimorio;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(GrimorioFilesPlugin.class);
        super.onCreate(savedInstanceState);
    }
}

package com.karorpati.toytown;

import android.os.Bundle;
import android.os.SystemClock;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebView;
import androidx.activity.EdgeToEdge;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import androidx.lifecycle.Lifecycle;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.WebViewListener;

public class MainActivity extends BridgeActivity {

    private final long began = SystemClock.elapsedRealtime();
    private boolean lost;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        // A phone that is short of memory may close the web view, mostly while another app is in front. Android would then close this app
        // as well. Instead the game starts again and offers to go on, but not if it fails right at the start, or it would never end.
        bridgeBuilder.addWebViewListener(
            new WebViewListener() {
                @Override
                public boolean onRenderProcessGone(WebView webView, RenderProcessGoneDetail detail) {
                    if (SystemClock.elapsedRealtime() - began < 20000) return false;
                    lost = true;
                    if (getLifecycle().getCurrentState().isAtLeast(Lifecycle.State.STARTED)) recreate();
                    return true;
                }
            }
        );
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
        // Little hands often swipe in from the edge: clock and buttons then show for a moment and go away again.
        WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView()).setSystemBarsBehavior(
            WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
        );
    }

    @Override
    public void onStart() {
        super.onStart();
        if (lost) recreate();
    }
}

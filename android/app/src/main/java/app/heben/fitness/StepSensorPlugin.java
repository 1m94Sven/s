package app.heben.fitness;

import android.Manifest;
import android.content.Context;
import android.hardware.Sensor;
import android.hardware.SensorEvent;
import android.hardware.SensorEventListener;
import android.hardware.SensorManager;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;

import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

/**
 * Reads the phone's hardware step counter (TYPE_STEP_COUNTER): a running total of steps since the last reboot,
 * counted by the sensor hub all day even while the app is closed. The web app stores the readings and
 * spreads the differences over days and hours (src/health/stepSensor.ts). Nothing leaves the device.
 */
@CapacitorPlugin(
    name = "StepSensor",
    permissions = { @Permission(alias = "activity", strings = { Manifest.permission.ACTIVITY_RECOGNITION }) }
)
public class StepSensorPlugin extends Plugin {

    private static final long READ_TIMEOUT_MS = 4000;

    private SensorManager sensors() {
        return (SensorManager) getContext().getSystemService(Context.SENSOR_SERVICE);
    }

    private Sensor counter() {
        SensorManager sm = sensors();
        return sm == null ? null : sm.getDefaultSensor(Sensor.TYPE_STEP_COUNTER);
    }

    private boolean needsPermission() {
        return Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q;
    }

    @PluginMethod
    public void available(PluginCall call) {
        JSObject r = new JSObject();
        r.put("available", counter() != null);
        call.resolve(r);
    }

    @PluginMethod
    public void requestActivity(PluginCall call) {
        if (!needsPermission() || getPermissionState("activity") == PermissionState.GRANTED) {
            resolveGranted(call, true);
            return;
        }
        requestPermissionForAlias("activity", call, "activityPermissionCallback");
    }

    @PermissionCallback
    private void activityPermissionCallback(PluginCall call) {
        resolveGranted(call, getPermissionState("activity") == PermissionState.GRANTED);
    }

    private void resolveGranted(PluginCall call, boolean granted) {
        JSObject r = new JSObject();
        r.put("granted", granted);
        call.resolve(r);
    }

    @PluginMethod
    public void read(final PluginCall call) {
        final Sensor sensor = counter();
        if (sensor == null) {
            call.reject("Kein Schrittsensor vorhanden", "UNAVAILABLE");
            return;
        }
        if (needsPermission() && getPermissionState("activity") != PermissionState.GRANTED) {
            call.reject("Berechtigung „Körperliche Aktivität“ fehlt", "NOT_AUTHORIZED");
            return;
        }
        final SensorManager sm = sensors();
        final Handler handler = new Handler(Looper.getMainLooper());
        final boolean[] done = { false };
        final SensorEventListener listener = new SensorEventListener() {
            @Override
            public void onSensorChanged(SensorEvent event) {
                if (done[0]) return;
                done[0] = true;
                sm.unregisterListener(this);
                handler.removeCallbacksAndMessages(null);
                call.resolve(result((long) event.values[0]));
            }

            @Override
            public void onAccuracyChanged(Sensor s, int accuracy) {}
        };
        // some phones only report after the next step: give up quietly after a few seconds
        handler.postDelayed(() -> {
            if (done[0]) return;
            done[0] = true;
            sm.unregisterListener(listener);
            call.resolve(result(-1));
        }, READ_TIMEOUT_MS);
        sm.registerListener(listener, sensor, SensorManager.SENSOR_DELAY_NORMAL, 0);
    }

    private JSObject result(long steps) {
        long now = System.currentTimeMillis();
        JSObject r = new JSObject();
        if (steps >= 0) r.put("steps", steps); else r.put("steps", JSObject.NULL);
        r.put("at", now);
        r.put("bootAt", now - SystemClock.elapsedRealtime());
        return r;
    }
}

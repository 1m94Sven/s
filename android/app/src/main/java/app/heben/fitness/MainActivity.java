package app.heben.fitness;

import android.os.Bundle;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        // own plugin: the phone's step counter (src/health/stepSensor.ts)
        registerPlugin(StepSensorPlugin.class);
        super.onCreate(savedInstanceState);
    }
}

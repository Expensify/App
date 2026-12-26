import type GyroscopeSettings from './types';

// Android sends every listener all readings at the fastest rate any listener asked for, and each one wakes the UI thread, even if we skip it.
// Another listener in the app reads the gyroscope at full speed, so we read the rotation sensor, which nothing else in the app uses.
const gyroscopeSettings: GyroscopeSettings = {
    sensorConfig: {},
    shouldCountElapsedFrames: false,
    shouldPreferRotationSensor: true,
};

export default gyroscopeSettings;

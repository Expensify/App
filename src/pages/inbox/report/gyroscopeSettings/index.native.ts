import type GyroscopeSettings from './types';

// The native apps already get a gyroscope reading at least once per frame, so they keep the default rate and count each reading once
const gyroscopeSettings: GyroscopeSettings = {
    sensorConfig: {},
    shouldCountElapsedFrames: false,
    shouldPreferRotationSensor: false,
};

export default gyroscopeSettings;

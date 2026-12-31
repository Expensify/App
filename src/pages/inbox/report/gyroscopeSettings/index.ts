import type GyroscopeSettings from './types';

// Chrome reads the gyroscope only 5 times a second unless the page asks for more, and some phones give fewer readings than asked
// (about 40 a second for 60 on a mid-range Android phone). The welcome background moves by each reading, so it asks for a reading per frame
// and counts each reading for every frame since the previous one, to move as far as if a reading came on every frame.
const gyroscopeSettings: GyroscopeSettings = {
    sensorConfig: {interval: 1000 / 60},
    shouldCountElapsedFrames: true,
    shouldPreferRotationSensor: false,
};

export default gyroscopeSettings;

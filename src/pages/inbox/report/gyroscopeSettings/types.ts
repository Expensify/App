import type {SensorConfig} from 'react-native-reanimated';

type GyroscopeSettings = {
    /** How often the welcome background asks for a gyroscope reading */
    sensorConfig: Partial<SensorConfig>;

    /** Whether a reading also counts for the frames that passed since the previous one, where the gyroscope is read less often than once per frame */
    shouldCountElapsedFrames: boolean;
};

export default GyroscopeSettings;

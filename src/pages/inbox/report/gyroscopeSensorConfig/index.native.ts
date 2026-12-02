import type {SensorConfig} from 'react-native-reanimated';

// The native apps already get a gyroscope reading at least once per frame, so they keep the default rate
const gyroscopeSensorConfig: Partial<SensorConfig> = {};

export default gyroscopeSensorConfig;

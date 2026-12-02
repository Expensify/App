import type {SensorConfig} from 'react-native-reanimated';

// Chrome reads the gyroscope only 5 times a second unless the page asks for more. The welcome background moves once per reading,
// so at that rate it would follow the phone 12 times less than it should. Asking for a reading per frame keeps the movement the same.
const gyroscopeSensorConfig: Partial<SensorConfig> = {interval: 1000 / 60};

export default gyroscopeSensorConfig;

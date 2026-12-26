import {cubicBezier, Easing} from 'react-native-reanimated';

// Control points of the easing curve, shared by the worklet easing and the CSS animation easing so both stay in sync
const EASING_CONTROL_POINTS = [0.76, 0.0, 0.24, 1.0] as const;

const easing = Easing.bezier(...EASING_CONTROL_POINTS).factory();

const cssEasing = cubicBezier(...EASING_CONTROL_POINTS);

export {easing, cssEasing};

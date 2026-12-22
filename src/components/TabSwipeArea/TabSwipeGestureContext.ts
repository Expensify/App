// Gives content inside a swipe area the area's gesture, so a swipe on a single row can go first and hold the change of tab back.
import type {PanGesture} from 'react-native-gesture-handler';

import {createContext} from 'react';

const TabSwipeGestureContext = createContext<PanGesture | undefined>(undefined);

export default TabSwipeGestureContext;

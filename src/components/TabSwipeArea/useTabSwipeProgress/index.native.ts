// Holds how far a swipe between tabs has moved, so the tab row can follow the content. The screen that renders both creates it.
import type {TabSwipeProgress} from '@components/TabSwipeArea/types';

import {useSharedValue} from 'react-native-reanimated';

import type UseTabSwipeProgress from './types';

const useTabSwipeProgress: UseTabSwipeProgress = () => useSharedValue<TabSwipeProgress | null>(null);

export default useTabSwipeProgress;

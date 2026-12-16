import type {TabSwipeProgress} from '@components/TabSwipeArea/types';

import type {SharedValue} from 'react-native-reanimated';

type UseTabSwipeProgress = () => SharedValue<TabSwipeProgress | null> | undefined;

export default UseTabSwipeProgress;

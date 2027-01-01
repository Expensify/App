import type ScrollView from '@components/ScrollView';

import type {ComponentRef, RefObject} from 'react';

type UseRevealFocusedInputInScrollView = (scrollViewRef: RefObject<ComponentRef<typeof ScrollView> | null>) => void;

export default UseRevealFocusedInputInScrollView;

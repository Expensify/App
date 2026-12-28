import type {ComponentRef, RefObject} from 'react';
import type {View} from 'react-native';

type UsePinnedScrollVariables = (containerRef: RefObject<ComponentRef<typeof View> | null>, isListScrollingBothAxes: boolean, remeasureKey: unknown) => void;

export default UsePinnedScrollVariables;

import type {ComponentRef, RefObject} from 'react';
import type {View} from 'react-native';

type UseSyncFocus = (ref: RefObject<ComponentRef<typeof View> | HTMLElement | null>, isFocused: boolean, shouldSyncFocus?: boolean) => void;

export default UseSyncFocus;

import type {ComponentRef, RefObject} from 'react';
import type {View} from 'react-native';

type FocusableRef = RefObject<ComponentRef<typeof View> | HTMLElement | null>;

type UseSyncFocusOptions = {
    /** Whether the element takes browser focus when its item is focused */
    shouldSyncFocus?: boolean;

    /** Whether a recycled list cell hands browser focus to the cell now showing the focused item, or gives it up, when its item loses focus */
    shouldHandBackFocusOnRecycle?: boolean;
};

type UseSyncFocus = (ref: FocusableRef, isFocused: boolean, options?: UseSyncFocusOptions) => void;

export default UseSyncFocus;
export type {FocusableRef, UseSyncFocusOptions};

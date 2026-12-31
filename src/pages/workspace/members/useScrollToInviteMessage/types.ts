import type {KeyboardScrollable, ScrollWithKeyboardOptions} from '@hooks/useKeyboardDrivenScroll/types';

import type {ComponentRef, RefObject} from 'react';
import type {View} from 'react-native';
import type {AnimatedRef} from 'react-native-reanimated';

type ScrollToInviteMessage = {
    /** For the form's scroll view */
    scrollViewRef?: AnimatedRef<KeyboardScrollable>;

    /** For the view around the message */
    messageBoxRef?: RefObject<ComponentRef<typeof View> | null>;

    startScrolling: () => void;
    stopScrolling: () => void;

    /** Scrolls only while the message is focused */
    scrollToMessage: (options?: ScrollWithKeyboardOptions) => void;
};

type UseScrollToInviteMessage = () => ScrollToInviteMessage;

export default UseScrollToInviteMessage;

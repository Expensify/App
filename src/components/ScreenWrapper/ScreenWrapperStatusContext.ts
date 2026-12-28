import {createContext} from 'react';

type ScreenWrapperStatusContextType = {
    didScreenTransitionEnd: boolean;
    isSafeAreaTopPaddingApplied: boolean;
    isSafeAreaBottomPaddingApplied: boolean;
    shouldEnableMaxHeight?: boolean;

    /** Whether the screen's KeyboardAvoidingView leaves the bottom safe area padding to the content while the keyboard is open. */
    isKeyboardOffsettingBottomSafeAreaPadding?: boolean;
};

const ScreenWrapperStatusContext = createContext<ScreenWrapperStatusContextType | undefined>(undefined);

export default ScreenWrapperStatusContext;

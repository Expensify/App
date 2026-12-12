import type ChildrenProps from '@src/types/utils/ChildrenProps';

type ScreenSafeAreaInsetsProps = ChildrenProps & {
    /** Whether the screen is in the navigation stack, rather than presented over it as a native modal, like onboarding. Defaults to true. */
    isInNavigationStack?: boolean;
};

type WindowSafeAreaInsetsProps = ChildrenProps & {
    /** Keeps the screen's side insets, so the modal leaves room for its bar in the vertical bar, also in Split View */
    shouldKeepScreenSideInsets?: boolean;
};

export default WindowSafeAreaInsetsProps;
export type {ScreenSafeAreaInsetsProps};

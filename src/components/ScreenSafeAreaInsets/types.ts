import type ChildrenProps from '@src/types/utils/ChildrenProps';

type ScreenSafeAreaInsetsProps = ChildrenProps & {
    /** Whether the screen is in the navigation stack, not presented as a native modal. Defaults to true. */
    isInNavigationStack?: boolean;
};

type WindowSafeAreaInsetsProps = ChildrenProps & {
    /** Keeps the screen's side insets, so the modal leaves room for its bar in the vertical bar, also in Split View */
    shouldKeepScreenSideInsets?: boolean;
};

export default WindowSafeAreaInsetsProps;
export type {ScreenSafeAreaInsetsProps};

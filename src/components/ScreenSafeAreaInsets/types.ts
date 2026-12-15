import type ChildrenProps from '@src/types/utils/ChildrenProps';

type WindowSafeAreaInsetsProps = ChildrenProps & {
    /** Keeps the screen's side insets, so the modal leaves room for its bar in the vertical bar, also in Split View */
    shouldKeepScreenSideInsets?: boolean;
};

export default WindowSafeAreaInsetsProps;

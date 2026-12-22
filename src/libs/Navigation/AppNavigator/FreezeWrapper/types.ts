import type ChildrenProps from '@src/types/utils/ChildrenProps';

type FreezeWrapperProps = ChildrenProps & {
    /** When true, freeze when rendered as a tab in the background (not the active tab). Use for split navigators inside Tab.Navigator. */
    freezeWhenInTabBackground?: boolean;

    /** When true, keep rendering even while blurred, e.g. a tab preloaded at idle whose first content is not on screen yet, so its build finishes before the reveal. */
    shouldStayUnfrozen?: boolean;
};

export default FreezeWrapperProps;

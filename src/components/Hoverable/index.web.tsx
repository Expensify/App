import {hasHoverSupport} from '@libs/DeviceCapabilities';
import mergeRefs from '@libs/mergeRefs';

import callOrReturn from '@src/types/utils/callOrReturn';

import type HoverableProps from './types';

import ActiveHoverable from './ActiveHoverable';

/**
 * It is necessary to create a Hoverable component instead of relying solely on Pressable support for hover state,
 * because nesting Pressables causes issues where the hovered state of the child cannot be easily propagated to the
 * parent. https://github.com/necolas/react-native-web/issues/1875
 */
function Hoverable({isDisabled, ref, ...props}: HoverableProps) {
    // If Hoverable is disabled, just render the child without additional logic or event listeners.

    if (isDisabled || !hasHoverSupport()) {
        const child = callOrReturn(props.children, false);
        return (
            <child.type
                {...child.props}
                key={child.key}
                ref={mergeRefs(ref, child.props.ref)}
            />
        );
    }

    return (
        <ActiveHoverable
            {...props}
            ref={ref}
        />
    );
}

export default Hoverable;

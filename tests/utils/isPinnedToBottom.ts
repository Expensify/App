import type {screen} from '@testing-library/react-native';

import type {StyleProp, ViewStyle} from 'react-native';

import {StyleSheet} from 'react-native';

type TestNode = ReturnType<typeof screen.getByText>;

/** Whether the element, or a view around it, floats over the page instead of having its own space in it */
function isPinnedToBottom(node: TestNode | null): boolean {
    if (!node) {
        return false;
    }
    const {style} = node.props as {style?: StyleProp<ViewStyle>};
    return StyleSheet.flatten(style)?.position === 'absolute' || isPinnedToBottom(node.parent);
}

export default isPinnedToBottom;

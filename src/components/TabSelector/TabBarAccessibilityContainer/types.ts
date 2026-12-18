import type {ReactNode} from 'react';
import type {StyleProp, ViewStyle} from 'react-native';

type TabBarAccessibilityContainerProps = {
    /** The tabs of the row */
    children: ReactNode;

    /** Whether the row is a tab list. Rows of radio buttons get their group from the caller instead. */
    isTabList: boolean;

    /** The style of the row's content, which the container takes over from the ScrollView when it renders */
    style: StyleProp<ViewStyle>;
};

export default TabBarAccessibilityContainerProps;

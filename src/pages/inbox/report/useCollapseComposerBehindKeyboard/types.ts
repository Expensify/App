import type {LayoutChangeEvent, ViewStyle} from 'react-native';
import type {AnimatedStyle} from 'react-native-reanimated';

type UseCollapseComposerBehindKeyboard = () => {
    /** Slides the footer out of the report list's way while the keyboard opens for another input */
    collapseStyle: AnimatedStyle<ViewStyle> | undefined;

    /** Records the footer's height, which is how far it slides */
    onFooterLayout: ((event: LayoutChangeEvent) => void) | undefined;

    /** Whether the keyboard fully covers the composer, so screen readers skip it */
    isCollapsed: boolean;
};

export default UseCollapseComposerBehindKeyboard;

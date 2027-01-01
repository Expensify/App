import type {LayoutChangeEvent, ViewStyle} from 'react-native';
import type {AnimatedStyle} from 'react-native-reanimated';

type UseCollapseComposerBehindKeyboard = (
    bottomInsetBehindKeyboard: number,
    listOverlap: number,
) => {
    /** Slides the footer out of the report list's way while the keyboard opens for another input */
    collapseStyle: AnimatedStyle<ViewStyle> | undefined;

    /** For the footer's layout, whose height is how far the footer slides */
    storeFooterHeight: ((event: LayoutChangeEvent) => void) | undefined;

    /** Whether the keyboard fully covers the composer, so screen readers skip it */
    isCollapsed: boolean;
};

export default UseCollapseComposerBehindKeyboard;

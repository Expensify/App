import type {EdgeInsets} from 'react-native-safe-area-context';

/**
 * The suggestions are placed inside the screen, which keeps out of the left safe area, while x is measured in the
 * window, so the inset is taken off to place them under the composer. On Android devices, sometimes x already leaves
 * the inset out, so it is only taken off when x still includes it.
 */
function getLeftOffsetInScreen(x: number, insets: EdgeInsets): number {
    if (x - insets.left >= 0) {
        return x - insets.left;
    }

    return x;
}

function getLeftOffset(
    x: number,
    insets: EdgeInsets,
    bigScreenLeftOffset: number,
    shouldUseNarrowLayout: boolean,
    menuWidth: number,
    windowWidth: number,
    isInLandscapeMode: boolean,
): number {
    if (isInLandscapeMode || shouldUseNarrowLayout) {
        return getLeftOffsetInScreen(x, insets);
    }

    return bigScreenLeftOffset;
}

export default getLeftOffset;

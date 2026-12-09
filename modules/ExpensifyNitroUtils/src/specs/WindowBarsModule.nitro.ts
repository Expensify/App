import type {HybridObject} from 'react-native-nitro-modules';

// Nitrogen needs the union spelled out as a type, so the constants are derived from it rather than the other way round.
type VerticalBarEdge = 'unspecified' | 'leading' | 'trailing';

const VERTICAL_BAR_EDGE: Record<Uppercase<VerticalBarEdge>, VerticalBarEdge> = {
    UNSPECIFIED: 'unspecified',
    LEADING: 'leading',
    TRAILING: 'trailing',
};

type HorizontalSizeClass = 'unspecified' | 'compact' | 'regular';

const HORIZONTAL_SIZE_CLASS: Record<Uppercase<HorizontalSizeClass>, HorizontalSizeClass> = {
    UNSPECIFIED: 'unspecified',
    COMPACT: 'compact',
    REGULAR: 'regular',
};

/** Where UIKit lays out a bar along the top edge of the window, in points. */
type TopBarRegion = {
    /** From the top of the window to the top of the bar. */
    top: number;

    /** The height of the region for a standard navigation bar, which UIKit centers the bar's content in. */
    height: number;

    /** The room the bar leaves at its leading side, past what the screen's rounded corner already takes. */
    left: number;

    /** The room the bar leaves at its trailing side, past what the screen's rounded corner already takes. */
    right: number;
};

/**
 * Where UIKit lays out the bars of the app's window.
 *
 * On iPadOS 18 and later, a window of regular width gets the floating tab bar at the top, and a compact one, as narrow
 * Stage Manager and Split View windows are, gets the tab bar along the bottom.
 *
 * On a foldable iPhone, folded or open in landscape, the status bar, the tab bar and the navigation bar items go into the
 * vertical bar, a column along a side edge. Open in portrait, the status bar takes only the top-right corner of a tall top
 * inset, and bars along the top edge sit in the rest of it. UIKit reports both from iOS 27.1. Everywhere else, including
 * Android, there is no vertical bar edge and no top bar region.
 */
interface WindowBarsModule extends HybridObject<{ios: 'swift'; android: 'kotlin'}> {
    /** The side edge of the vertical bar, from the window's `UITraitCollection.verticalBarEdge`. */
    readonly verticalBarEdge: VerticalBarEdge;

    /** The region UIKit gives a bar along the top edge (`UIView.LayoutRegion.bar(onEdge: .top)`), only when it starts inside the top safe area inset. */
    readonly topBarRegion?: TopBarRegion;

    /** The window's `UITraitCollection.horizontalSizeClass`, from iOS 18. Earlier iOS versions and Android report it as unspecified. */
    readonly horizontalSizeClass: HorizontalSizeClass;

    /** Calls back whenever any of them changes, as they do when the phone folds or rotates, or the iPad window is resized. Returns the function that stops the calls. */
    addChangeListener(onChange: () => void): () => void;
}

export {HORIZONTAL_SIZE_CLASS, VERTICAL_BAR_EDGE};
export type {HorizontalSizeClass, TopBarRegion, VerticalBarEdge, WindowBarsModule};

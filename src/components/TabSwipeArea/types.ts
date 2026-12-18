import type {ReactNode} from 'react';
import type {SharedValue} from 'react-native-reanimated';

type TabSwipeDirection = 1 | -1;

/** Where the content is between two tabs */
type TabSwipeProgress = {
    /** The tab the content rests on when no swipe runs */
    from: string | undefined;

    /** The tab the swipe pulls in, or undefined when there is none on that side */
    to: string | undefined;

    /** How much of `to` is in view, from 0 to 1 */
    ratio: number;
};

type TabSwipeAreaProps<TTab extends string | undefined> = {
    activeTab: TTab;

    /** The tab before the active one, or undefined when the active one is the first */
    previousTab: TTab | undefined;

    /** The tab after the active one, or undefined when the active one is the last */
    nextTab: TTab | undefined;

    isEnabled: boolean;

    /** Height of a strip at the top of the content where no swipe starts, for content there that scrolls sideways itself */
    topInset?: SharedValue<number>;

    /**
     * Renders the content of a tab. `isActive` is false while the tab only shows next to the active one during a swipe,
     * and from the end of the swipe until `activeTab` changes to it.
     */
    renderTab: (tab: TTab, isActive: boolean) => ReactNode;

    /** Opens a tab the same way a tap on it would */
    openTab: (tab: TTab) => void;

    /** Runs when a swipe starts to move the content */
    onSwipeStart?: () => void;

    /** Kept up to date with the swipe, for a tab row that moves along with the content */
    swipeProgress?: SharedValue<TabSwipeProgress | null>;
};

export type {TabSwipeAreaProps, TabSwipeDirection, TabSwipeProgress};

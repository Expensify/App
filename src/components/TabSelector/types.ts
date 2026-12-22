import type {TabSwipeProgress} from '@components/TabSwipeArea/types';
import type {EducationalTooltipProps} from '@components/Tooltip/types';

import type {ThemeColors} from '@styles/theme/types';

import type CONST from '@src/CONST';
import type {PendingAction} from '@src/types/onyx/OnyxCommon';
import type IconAsset from '@src/types/utils/IconAsset';
import type {WebElement} from '@src/types/utils/PlatformTypes';
import type {WithRequiredSentryLabel} from '@src/types/utils/SentryLabel';

import type {MaterialTopTabBarProps} from '@react-navigation/material-top-tabs';
import type {ComponentRef, Ref} from 'react';
// eslint-disable-next-line no-restricted-imports
import type {Animated, LayoutChangeEvent, StyleProp, View, ViewStyle} from 'react-native';
import type {SharedValue} from 'react-native-reanimated';

type TabSelectorItemRole = typeof CONST.ROLE.TAB | typeof CONST.ROLE.RADIO;

/** Place of each tab in the row, by tab key */
type TabLayouts = Record<string, {x: number; width: number} | undefined>;

/** What a tab needs to follow a swipe over the content */
type TabSwipeState = {
    progress: SharedValue<TabSwipeProgress | null>;
    tabKey: string;
    isActive: boolean;
};

type TabSelectorProps = MaterialTopTabBarProps & {
    onTabPress?: (name: string) => void;
    onLongTabPress?: (key: string) => void;

    /** Callback to register focus trap container element */
    onFocusTrapContainerElementChanged?: (element: HTMLElement | null) => void;

    shouldShowLabelWhenInactive?: boolean;

    /** Whether tabs should have equal width */
    equalWidth?: boolean;
};

type TabSelectorBaseItem<K extends string = string> = WithRequiredSentryLabel & {
    /** Stable key for the tab. */
    key: K;

    /** Icon to display on the tab. */
    icon?: IconAsset;

    /** Localized title to display. */
    title: string;

    testID?: string;

    /** Text to display on the badge on the tab. */
    badgeText?: string;

    /** Whether the tab's badge should use the condensed (smaller) style. */
    isBadgeCondensed?: boolean;

    /** Additional styles for the tab's badge. */
    badgeStyles?: StyleProp<ViewStyle>;

    /** Whether the tab's badge should render in the error (red) style instead of success (green). */
    isBadgeError?: boolean;

    /** Renders a standalone error dot, independent of the badge styled by `isBadgeError`. */
    shouldShowRedDotIndicator?: boolean;

    /** Whether this tab is disabled */
    isDisabled?: boolean;

    /** Called instead of selecting the tab when it is disabled. Keeps the tab pressable so it can explain why it is locked. */
    disabledAction?: () => void | Promise<void>;

    pendingAction?: PendingAction;

    /** Optional ref forwarded to this tab's pressable element, e.g. to anchor a popover to this specific tab. */
    tabRef?: Ref<ComponentRef<typeof View> | WebElement<HTMLDivElement>>;

    /**
     * Whether this tab should respond to a long-press (touch) / right-click (web) via `onLongTabPress`.
     * Opt-in per tab so tabs that don't need it keep their native browser context menu on web
     * (a wired secondary interaction suppresses the native `contextmenu` event).
     */
    shouldEnableLongPress?: boolean;

    /**
     * Props for an educational tooltip anchored to this tab's badge. EducationalTooltip has to wrap the badge to
     * measure it, so the config is passed down here rather than applied around the whole tab row. Requires
     * `badgeText`, since the tooltip is rendered alongside the badge.
     */
    badgeEducationalTooltipProps?: Omit<EducationalTooltipProps, 'children'>;
};

type TabSelectorBaseProps<K extends string = string> = {
    tabs: Array<TabSelectorBaseItem<K>>;
    activeTabKey: K | undefined;
    onTabPress?: (key: K) => void | Promise<void>;
    onLongTabPress?: (key: K) => void;
    onActiveTabPress?: (key: K) => void;

    /** Animated position from a navigator (optional). */
    position?: Animated.AnimatedInterpolation<number>;

    /** Progress of a swipe over the content below the row. With it, the selected tab's background slides along with the content. */
    swipeProgress?: SharedValue<TabSwipeProgress | null>;

    shouldShowLabelWhenInactive?: boolean;

    /** Whether tabs should have equal width. */
    equalWidth?: boolean;

    /** Additional styles for the tabs' scroll content container. */
    contentContainerStyles?: StyleProp<ViewStyle>;

    /** Additional styles for each tab button. */
    tabButtonStyles?: StyleProp<ViewStyle>;

    /** Whether to fade the edges that have more tabs to scroll to. The fades are positioned against the parent view. */
    shouldShowScrollFade?: boolean;

    /** Role of each tab. `radio` suits tabs that answer a form question instead of switching views. Defaults to `tab`. */
    itemRole?: TabSelectorItemRole;

    /** The question the tabs answer, added to each tab's label on native, which does not read the name of the group around the tabs */
    itemGroupAccessibilityLabel?: string;
};

// A tab is always pressable, so it always needs a label.
type TabSelectorItemProps = WithRequiredSentryLabel & {
    tabKey: string;

    /** Function to call when onPress */
    onPress?: () => void;

    onLongPress?: () => void;

    onLayout?: (event: LayoutChangeEvent) => void;

    /** Progress of a swipe over the content below the row, which the icon and label fade along with */
    swipeProgress?: SharedValue<TabSwipeProgress | null>;

    /** Icon to display on tab */
    icon?: IconAsset;

    title?: string;

    /** Animated background color value for the tab button */
    backgroundColor?: string | Animated.AnimatedInterpolation<string>;

    /** Animated opacity value while the tab is in inactive state */
    inactiveOpacity?: number | Animated.AnimatedInterpolation<number>;

    /** Animated opacity value while the tab is in active state */
    activeOpacity?: number | Animated.AnimatedInterpolation<number>;

    /** Whether this tab is active */
    isActive?: boolean;

    shouldShowLabelWhenInactive?: boolean;
    testID?: string;

    /** Whether tabs should have equal width */
    equalWidth?: boolean;

    /** Additional styles for the tab button. */
    tabButtonStyles?: StyleProp<ViewStyle>;

    /** Role of the tab, `tab` unless it answers a form question */
    role?: TabSelectorItemRole;

    /** The question the tab answers, read after its title on native */
    groupAccessibilityLabel?: string;

    /** Text to display on the badge on the tab. */
    badgeText?: string;

    /** Whether the tab's badge should use the condensed (smaller) style. */
    isBadgeCondensed?: boolean;

    /** Additional styles for the tab's badge. */
    badgeStyles?: StyleProp<ViewStyle>;

    /** Whether the tab's badge should render in the error (red) style instead of success (green). */
    isBadgeError?: boolean;

    /** Renders a standalone error dot, independent of the badge styled by `isBadgeError`. */
    shouldShowRedDotIndicator?: boolean;

    /** Whether this tab is disabled */
    isDisabled?: boolean;

    /** Called instead of selecting the tab when it is disabled. Keeps the tab pressable so it can explain why it is locked. */
    disabledAction?: () => void | Promise<void>;

    pendingAction?: PendingAction;

    /** Optional ref forwarded to the tab's pressable element. */
    tabRef?: Ref<ComponentRef<typeof View> | WebElement<HTMLDivElement>>;

    /** Props for an educational tooltip wrapped around this tab's badge. */
    badgeEducationalTooltipProps?: Omit<EducationalTooltipProps, 'children'>;
};

type AnimationConfigBase = {
    routesLength: number;
    tabIndex: number;

    /**
     * The indices of the affected tabs.
     */
    affectedTabs: number[];

    position: Animated.AnimatedInterpolation<number> | undefined;
    isActive: boolean;
};

type GetBackgroundColorConfig = AnimationConfigBase & {
    theme: ThemeColors;
};

type GetOpacityConfig = AnimationConfigBase & {
    /**
     * Whether we are calculating the opacity for the active tab.
     */
    active: boolean;
};

type BackgroundColor = Animated.AnimatedInterpolation<string> | string;

type Opacity = 1 | 0 | Animated.AnimatedInterpolation<number>;

export type {
    TabLayouts,
    TabSwipeState,
    TabSelectorProps,
    BackgroundColor,
    GetBackgroundColorConfig,
    Opacity,
    GetOpacityConfig,
    TabSelectorBaseProps,
    TabSelectorBaseItem,
    TabSelectorItemProps,
};

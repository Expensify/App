/**
 * The native bar of a screen as the host of what the screen shows in the vertical bar of a foldable iPhone. UIKit lays
 * the items of a navigation bar out in that bar, next to the status items and the tab bar, and only does so for a bar
 * that is shown. The create and scan buttons and the back button share the bar of one screen, so the bar is shown for as
 * long as any of them is in it, and the back button stays the same item while one screen after another uses it.
 */
import {recordPress} from '@libs/telemetry/frameDrops/frameDropTimeline';

import CONST from '@src/CONST';

import type {NavigationProp, ParamListBase} from '@react-navigation/native';
import type {NativeStackHeaderItem, NativeStackHeaderItemButton} from '@react-navigation/native-stack';
import type {ColorValue} from 'react-native';
import type {PlatformIconIOSXcasset} from 'react-native-screens';

import * as Sentry from '@sentry/react-native';

import runAfterPredictedTransition from './runAfterPredictedTransition';

type ScreenNavigation = NavigationProp<ParamListBase>;

/** How the back button looks, which follows the theme and the language. */
type VerticalBarBackButtonAppearance = {
    /** What a screen reader says for the button. */
    accessibilityLabel: string;

    /** The name of the arrow's image in the app's asset catalog. */
    arrowImageName: string;

    /** The color UIKit fills the button's glass with. */
    tintColor: ColorValue;
};

/** A header that has a back button, on a screen that is mounted. */
type BackButtonOwner = {
    /** The navigation of the screen the header is on. */
    screenNavigation: ScreenNavigation;

    /** What a press on the button does while that screen is the one shown. */
    onPress: () => void;

    /** How the button looks while that screen is the one shown. */
    appearance: VerticalBarBackButtonAppearance;

    /** Whether that screen was the one shown in its root stack screen when that could last be told. */
    isShown: boolean;
};

type VerticalBar = {
    /** The headers that may have the back button, in the order they came. */
    backButtonOwners: BackButtonOwner[];

    /** The item of the back button, kept while its look stays the same, so the bar isn't set again between two screens. */
    backButtonItem?: NativeStackHeaderItem;

    /** The look the item of the back button was made with. */
    backButtonAppearance?: VerticalBarBackButtonAppearance;

    /** The create and scan buttons, while the screen has them. */
    actionItems?: NativeStackHeaderItem[];

    /** The item on the left of the bar now. */
    leftItem?: NativeStackHeaderItem;

    /** The items on the right of the bar now. */
    rightItems?: NativeStackHeaderItem[];
};

/** The vertical bar items of each bar, by the navigation of the screen the bar belongs to. */
const verticalBars = new WeakMap<ScreenNavigation, VerticalBar>();

/** The bars whose back button was pressed, until the transition the press started ends. */
const barsWithPendingBackPress = new WeakSet<VerticalBar>();

/**
 * The navigation of the screen of the root stack that a screen is part of, through any number of nested navigators.
 * UIKit moves the items of a bar into the vertical bar only when that bar reaches the edge the vertical bar is on.
 * Nested stacks are kept out of the horizontal safe area, so only the bar of the root stack's screen does.
 */
function getRootScreenNavigation(navigation: ScreenNavigation): ScreenNavigation {
    let rootScreenNavigation = navigation;
    for (let parent = navigation.getParent(); parent; parent = parent.getParent()) {
        rootScreenNavigation = parent;
    }
    return rootScreenNavigation;
}

/** The header whose screen is shown. A screen that is being closed can still be one of two, and the one that came last is on top. */
function getShownOwner(bar: VerticalBar): BackButtonOwner | undefined {
    return bar.backButtonOwners.findLast((owner) => owner.isShown);
}

function getVerticalBar(barNavigation: ScreenNavigation): VerticalBar {
    const existingBar = verticalBars.get(barNavigation);
    if (existingBar) {
        return existingBar;
    }
    const bar: VerticalBar = {backButtonOwners: []};
    verticalBars.set(barNavigation, bar);
    return bar;
}

/** Whether two looks of the back button are the same, so its item can stay. */
function isSameAppearance(appearance: VerticalBarBackButtonAppearance | undefined, otherAppearance: VerticalBarBackButtonAppearance): boolean {
    return (
        appearance?.accessibilityLabel === otherAppearance.accessibilityLabel &&
        appearance.arrowImageName === otherAppearance.arrowImageName &&
        appearance.tintColor === otherAppearance.tintColor
    );
}

/**
 * Makes the item of the back button. UIKit draws it, not React Native: every screen of the root stack has a bar of its
 * own, so a push or pop there swaps one item for another. UIKit cross-fades two items with a custom view, but leaves
 * two drawn items with the same image in place. The image comes from the asset catalog, as UIKit caches those and hands
 * each item the same image, while an image loaded by React Native is a new one each time.
 */
function createBackButtonItem(bar: VerticalBar, appearance: VerticalBarBackButtonAppearance): NativeStackHeaderItem {
    const arrowIcon: PlatformIconIOSXcasset = {type: 'xcasset', name: appearance.arrowImageName};
    return {
        type: 'button',
        label: '',
        accessibilityLabel: appearance.accessibilityLabel,
        // React Navigation hands this kind of icon to react-native-screens as it is, but leaves it out of its types.
        // The arrow keeps its own color, as UIKit draws a template image white on a prominent item.
        // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- See the comment above.
        icon: arrowIcon as unknown as NativeStackHeaderItemButton['icon'],
        // A plain item takes its glass from the system's appearance, not the app's theme, and a tint on it would also
        // color the arrow, so the item is prominent with the glass color as its tint.
        variant: 'prominent',
        tintColor: appearance.tintColor,
        onPress: () => pressBackButton(bar),
    };
}

/**
 * Reports a press on a back button UIKit draws under the label of a header's back button, as the press skips what a
 * pressable does.
 */
function reportBackButtonPress() {
    recordPress(CONST.SENTRY_LABEL.HEADER.BACK_BUTTON);
    // The same breadcrumb Sentry adds for a tap on a React Native view with a label.
    Sentry.addBreadcrumb({category: 'touch', type: 'user', level: 'info', message: `Touch event within element: ${CONST.SENTRY_LABEL.HEADER.BACK_BUTTON}`});
}

/**
 * Hands a press on the back button to the header whose screen is shown. A second press is ignored until the transition
 * of the first ends, as the screen of another header with a back button is shown before that.
 */
function pressBackButton(bar: VerticalBar) {
    if (barsWithPendingBackPress.has(bar)) {
        return;
    }
    barsWithPendingBackPress.add(bar);
    reportBackButtonPress();
    getShownOwner(bar)?.onPress();
    runAfterPredictedTransition(() => {
        barsWithPendingBackPress.delete(bar);
    });
}

/**
 * Applies what the bar should hold: the back button if a header's screen is shown, else the create and scan buttons,
 * and shows the bar only when it holds something. A screen counts as shown when it and every navigator up to the root
 * screen are focused. While the root screen is covered that can't be read, so the last answer is kept.
 */
function updateVerticalBar(barNavigation: ScreenNavigation) {
    const bar = getVerticalBar(barNavigation);
    if (barNavigation.isFocused()) {
        for (const owner of bar.backButtonOwners) {
            owner.isShown = owner.screenNavigation.isFocused();
        }
    }
    const shownOwner = getShownOwner(bar);
    if (shownOwner && !isSameAppearance(bar.backButtonAppearance, shownOwner.appearance)) {
        bar.backButtonAppearance = shownOwner.appearance;
        bar.backButtonItem = createBackButtonItem(bar, shownOwner.appearance);
    }
    const leftItem = shownOwner ? bar.backButtonItem : undefined;
    // The back button takes the place of the create and scan buttons, as a screen it is on has no use for them.
    const rightItems = leftItem ? undefined : bar.actionItems;
    // Items that are set again are laid out again, so the options only change with what the bar holds.
    if (leftItem === bar.leftItem && rightItems === bar.rightItems) {
        return;
    }
    bar.leftItem = leftItem;
    bar.rightItems = rightItems;
    const isBarShown = !!leftItem || !!rightItems;
    // With no title the bar has nothing to draw along the top, and a transparent one takes no room from the screen. The
    // title stays empty for a hidden bar too, as UIKit fades the bar out and would draw the name of the screen in it
    // meanwhile. The native back button would pop the screen itself and skip what a header does on a press.
    barNavigation.setOptions({
        headerShown: isBarShown,
        headerTransparent: isBarShown || undefined,
        headerBackVisible: isBarShown ? false : undefined,
        title: '',
        // eslint-disable-next-line @typescript-eslint/naming-convention -- React Navigation names the option this way.
        unstable_headerLeftItems: leftItem ? () => [leftItem] : undefined,
        // eslint-disable-next-line @typescript-eslint/naming-convention -- React Navigation names the option this way.
        unstable_headerRightItems: rightItems ? () => rightItems : undefined,
    });
}

/**
 * Gives the create and scan buttons to the bar of a screen, or takes them away with undefined. They are left out while
 * the bar has a back button.
 */
function setVerticalBarActionItems(barNavigation: ScreenNavigation, actionItems: NativeStackHeaderItem[] | undefined) {
    getVerticalBar(barNavigation).actionItems = actionItems;
    updateVerticalBar(barNavigation);
}

/**
 * Registers a header's back button with the bar of its root stack screen, while the header is mounted. Which header is
 * shown is read from focus events, not renders, because covered screens are frozen and would leave a gap.
 * Returns the cleanup.
 */
function addVerticalBarBackButton(screenNavigation: ScreenNavigation, onPress: () => void, appearance: VerticalBarBackButtonAppearance): () => void {
    const barNavigation = getRootScreenNavigation(screenNavigation);
    const bar = getVerticalBar(barNavigation);
    const owner: BackButtonOwner = {screenNavigation, onPress, appearance, isShown: false};
    const update = () => updateVerticalBar(barNavigation);
    // A navigator tells its own screens about focus, so a change further up is heard there.
    const unsubscribes: Array<() => void> = [];
    for (let current: ScreenNavigation | undefined = screenNavigation; current; current = current.getParent()) {
        unsubscribes.push(current.addListener('focus', update), current.addListener('blur', update));
    }
    bar.backButtonOwners.push(owner);
    update();
    return () => {
        for (const unsubscribe of unsubscribes) {
            unsubscribe();
        }
        bar.backButtonOwners.splice(bar.backButtonOwners.indexOf(owner), 1);
        update();
    };
}

export {setVerticalBarActionItems, addVerticalBarBackButton, reportBackButtonPress};
export type {VerticalBarBackButtonAppearance};

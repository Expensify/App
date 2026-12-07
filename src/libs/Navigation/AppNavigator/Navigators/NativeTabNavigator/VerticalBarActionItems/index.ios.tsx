import FloatingCameraButton from '@components/FloatingCameraButton';

import useThemeStyles from '@hooks/useThemeStyles';
import useWindowDimensions from '@hooks/useWindowDimensions';

import useNativeTabBarCreateMenuState from '@libs/Navigation/AppNavigator/Navigators/NativeTabNavigator/useNativeTabBarCreateMenuState';
import {setVerticalBarActionItems} from '@libs/Navigation/verticalBarHost';

import FABButtons from '@pages/inbox/sidebar/FABPopoverContent/FABButtons';

import variables from '@styles/variables';

import type {ParamListBase} from '@react-navigation/native';
import type {NativeStackHeaderItem, NativeStackNavigationProp} from '@react-navigation/native-stack';

import {WindowBarsNitroModule} from '@expensify/nitro-utils';
import {useNavigation} from '@react-navigation/native';
import React, {useEffectEvent, useLayoutEffect, useSyncExternalStore} from 'react';
import {View} from 'react-native';

import type VerticalBarActionItemsProps from './types';

/** Finds the view of the scan item where UIKit put it, to take the item out of the bar once a keyboard leaves no room for it. */
const SCAN_ITEM_NATIVE_ID = 'verticalBarScanItem';

/** Whether the native module has the scan item out of the bar, as it last said. */
let isScanItemRemoved = false;

/** Has the native module take the scan item out once UIKit folds the items for a keyboard, for as long as it is in the bar. */
function subscribeToScanItemRemoval(onChange: () => void) {
    const stopRemovingItem = WindowBarsNitroModule.removeBarItemWhileFoldedForKeyboard(SCAN_ITEM_NATIVE_ID, (isRemoved) => {
        isScanItemRemoved = isRemoved;
        onChange();
    });
    return () => {
        stopRemovingItem();
        isScanItemRemoved = false;
    };
}

/** Leaves the scan item in the bar, where a keyboard leaves room for it. */
function leaveScanItemInBar() {
    return () => {};
}

function getIsScanItemRemoved() {
    return isScanItemRemoved;
}

type VerticalBarCreateButtonProps = {
    /** Gets the button, which the create menu gives focus back to when it closes */
    buttonRef: VerticalBarActionItemsProps['createButtonRef'];

    /** Opens the create menu, or closes it while it is open */
    onPress: () => void;
};

/**
 * The create button as an item of the vertical bar. UIKit draws the item outside of the tabs, where the state of the
 * create menu can't be passed down to it, so the button reads it from where the tab bar keeps it.
 */
function VerticalBarCreateButton({buttonRef, onPress}: VerticalBarCreateButtonProps) {
    const styles = useThemeStyles();
    const [isCreateMenuActive] = useNativeTabBarCreateMenuState();

    return (
        <View style={[styles.verticalBarItem, styles.justifyContentCenter]}>
            <FABButtons
                isActive={isCreateMenuActive}
                fabRef={buttonRef}
                onPress={onPress}
                fabStyle={styles.verticalBarItemButton}
            />
        </View>
    );
}

/**
 * The create and scan buttons as bar items of the screen that holds the tabs. On a foldable iPhone UIKit lays the items of
 * a navigation bar out in the vertical bar, next to the status items and the tab bar. The floating buttons would cover
 * the content instead, so this component moves them there while the tab bar is a column.
 */
function VerticalBarActionItems({createButtonRef, onCreateButtonPress}: VerticalBarActionItemsProps) {
    // This renders inside the tab navigator, so it gets the navigation of the root stack screen that holds the tabs.
    // The bar items go on that screen's native bar, the one UIKit moves into the vertical bar.
    const navigation = useNavigation<NativeStackNavigationProp<ParamListBase>>();
    const styles = useThemeStyles();
    const {windowWidth, windowHeight} = useWindowDimensions();
    // UIKit never drops an item, so in a bar too short for all of them it draws the last over the tab bar. The bar of a
    // phone folded in landscape has room for one item above the tab bar. The create button is the one that stays.
    const hasRoomForScanItem = windowHeight >= variables.iosVerticalBarSeveralItemsMinHeight;
    // A keyboard takes the lower part of the bar. When the buttons no longer fit above it, UIKit puts a "more" button in
    // their place, which does nothing on a press, as its menu has no entry for a custom view. Only the bar of a phone folded
    // in portrait, the one tall window with a vertical bar, is short enough for that. There, once UIKit folds the buttons
    // for a keyboard, the native module takes the scan item out before UIKit draws its button, so the create button alone
    // fits again, and this keeps the scan item out of the items whenever they are set again before it puts it back.
    const isBarShortOfRoomForKeyboard = windowHeight > windowWidth;
    const isScanItemOutForKeyboard = useSyncExternalStore(isBarShortOfRoomForKeyboard ? subscribeToScanItemRemoval : leaveScanItemInBar, getIsScanItemRemoved);
    const shouldShowScanItem = hasRoomForScanItem && !(isBarShortOfRoomForKeyboard && isScanItemOutForKeyboard);
    // The handler gets a new identity on every render. Read through an effect event, a press runs the latest one without
    // the items being set again, which would make UIKit lay them out again.
    const pressCreateButton = useEffectEvent(onCreateButtonPress);

    useLayoutEffect(() => {
        // The items are the floating buttons themselves, so they look and react to a press as they do over the content.
        // The buttons bring their own glass, so UIKit adds none behind them.
        const createItem: NativeStackHeaderItem = {
            type: 'custom',
            element: (
                <VerticalBarCreateButton
                    buttonRef={createButtonRef}
                    onPress={() => pressCreateButton()}
                />
            ),
            hidesSharedBackground: true,
        };
        const scanItem: NativeStackHeaderItem = {
            type: 'custom',
            element: (
                <View
                    nativeID={SCAN_ITEM_NATIVE_ID}
                    style={styles.verticalBarItem}
                >
                    <FloatingCameraButton
                        style={styles.verticalBarItem}
                        buttonStyle={styles.verticalBarItemButton}
                    />
                </View>
            ),
            hidesSharedBackground: true,
        };
        // UIKit stacks the items from the top of the bar, so scan goes over create as it does when they float.
        setVerticalBarActionItems(navigation, shouldShowScanItem ? [scanItem, createItem] : [createItem]);
        // This unmounts when the tab bar stops being a column or hides, and the floating buttons take over then.
        return () => setVerticalBarActionItems(navigation, undefined);
    }, [navigation, createButtonRef, styles.verticalBarItem, styles.verticalBarItemButton, shouldShowScanItem]);

    return null;
}

export default VerticalBarActionItems;

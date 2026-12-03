import FloatingCameraButton from '@components/FloatingCameraButton';

import useLocalize from '@hooks/useLocalize';
import useThemeStyles from '@hooks/useThemeStyles';
import useWindowDimensions from '@hooks/useWindowDimensions';

import useNativeTabBarCreateMenuState from '@libs/Navigation/AppNavigator/Navigators/NativeTabNavigator/useNativeTabBarCreateMenuState';
import {setVerticalBarActionItems} from '@libs/Navigation/verticalBarHost';

import FABButtons from '@pages/inbox/sidebar/FABPopoverContent/FABButtons';
import useScanActions from '@pages/inbox/sidebar/FABPopoverContent/useScanActions';

import variables from '@styles/variables';

import type {ParamListBase} from '@react-navigation/native';
import type {NativeStackHeaderItem, NativeStackNavigationProp} from '@react-navigation/native-stack';

import {useIsFocused, useNavigation} from '@react-navigation/native';
import React, {useEffectEvent, useLayoutEffect} from 'react';
import {View} from 'react-native';

import type VerticalBarActionItemsProps from './types';

import useVerticalBarItemFitsAboveKeyboard from './useVerticalBarItemFitsAboveKeyboard';

/** Finds the view of the create item where UIKit put it, to tell whether it still fits above a keyboard. */
const CREATE_ITEM_NATIVE_ID = 'verticalBarCreateItem';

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
        <View
            nativeID={CREATE_ITEM_NATIVE_ID}
            style={[styles.verticalBarItem, styles.justifyContentCenter]}
        >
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
    // Whether the screen that holds the tabs is the one shown, so its bar is the one in the vertical bar.
    const isTabsScreenFocused = useIsFocused();
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const {windowHeight} = useWindowDimensions();
    const {startQuickScan} = useScanActions();
    // UIKit never drops an item, so in a bar too short for all of them it draws the last over the tab bar. The bar of a
    // phone folded in landscape has room for one item above the tab bar. The create button is the one that stays.
    const hasRoomForScanItem = windowHeight >= variables.iosVerticalBarSeveralItemsMinHeight;
    // A keyboard takes the lower part of the bar. When the buttons no longer fit above it, UIKit puts a "more" button in
    // their place, which does nothing on a press. Its menu has no entry for a custom view, and opening it takes the focus
    // from the field, so the keyboard drops its row of suggestions, the buttons fit again and UIKit takes the button away
    // with its menu. Then one item of UIKit's own takes their place, which looks like that button and opens a menu of both
    // actions, and it stays until the keyboard is gone. The create button is the lowest item, so it is the one that has to fit.
    const hasRoomForButtons = useVerticalBarItemFitsAboveKeyboard(CREATE_ITEM_NATIVE_ID, isTabsScreenFocused);
    const moreLabel = translate('common.more');
    const createLabel = translate('common.create');
    const scanLabel = translate('sidebarScreen.fabScanReceiptExplained');
    // The handlers get a new identity on every render. Read through an effect event, a press runs the latest one without
    // the items being set again, which would make UIKit lay them out again.
    const pressCreateButton = useEffectEvent(onCreateButtonPress);
    const startQuickScanFromMenu = useEffectEvent(startQuickScan);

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
                <FloatingCameraButton
                    style={styles.verticalBarItem}
                    buttonStyle={styles.verticalBarItemButton}
                />
            ),
            hidesSharedBackground: true,
        };
        // UIKit stacks the items from the top of the bar, so scan goes over create as it does when they float.
        const buttonItems = hasRoomForScanItem ? [scanItem, createItem] : [createItem];
        // UIKit opens the menu over the item, with the first action under the finger, so the action a tap on the create
        // button stands for comes first.
        const moreItem: NativeStackHeaderItem = {
            type: 'menu',
            label: moreLabel,
            icon: {type: 'sfSymbol', name: 'ellipsis'},
            menu: {
                items: [
                    {type: 'action', label: createLabel, icon: {type: 'sfSymbol', name: 'plus'}, onPress: () => pressCreateButton()},
                    {type: 'action', label: scanLabel, icon: {type: 'sfSymbol', name: 'camera'}, onPress: () => startQuickScanFromMenu()},
                ],
            },
        };
        setVerticalBarActionItems(navigation, hasRoomForButtons ? buttonItems : [moreItem]);
        // This unmounts when the tab bar stops being a column or hides, and the floating buttons take over then.
        return () => setVerticalBarActionItems(navigation, undefined);
    }, [navigation, createButtonRef, styles.verticalBarItem, styles.verticalBarItemButton, hasRoomForScanItem, hasRoomForButtons, moreLabel, createLabel, scanLabel]);

    return null;
}

export default VerticalBarActionItems;

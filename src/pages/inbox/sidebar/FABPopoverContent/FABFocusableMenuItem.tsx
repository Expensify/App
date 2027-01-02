import MenuItem from '@components/MenuItem';
import Text from '@components/Text';

import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useStyleUtils from '@hooks/useStyleUtils';
import useSyncFocus from '@hooks/useSyncFocus';
import useThemeStyles from '@hooks/useThemeStyles';

import variables from '@styles/variables';

import type {QuickActionName} from '@src/types/onyx/QuickAction';
import type {WithRequiredSentryLabel} from '@src/types/utils/SentryLabel';
import type WithTestID from '@src/types/utils/TestID';

import type {ComponentRef, PropsWithChildren} from 'react';

import React, {useRef} from 'react';
import {View} from 'react-native';

import FABMenuItemTileContext from './FABMenuItemTileContext';
import getFABMenuIconTile from './getFABMenuIconTile';
import useFABMenuItem from './useFABMenuItem';

type FABFocusableMenuItemProps = PropsWithChildren &
    WithRequiredSentryLabel &
    WithTestID & {
        itemId: string;
        isVisible?: boolean;
        onPress?: (menuHidden?: Promise<void>) => void | Promise<void>;

        /** Whether onPress runs at the press, so it reads Onyx there and not in the menu's hide callback. When the menu has to hide first, onPress gets menuHidden, which resolves once the menu has closed */
        shouldPassMenuHidden?: boolean;

        /** Text above the row naming the section it starts. It sits outside the row, so it isn't pressable and doesn't pick up the hover background */
        label?: string;

        /** Last create action of the user, which picks the tile color of the quick action row */
        quickActionName?: QuickActionName;
    };

/**
 * A create menu row. It registers with the menu for arrow key focus and runs its press through the menu, so the menu closes first.
 * The children are the row's cells, with `FABMenuItemIcon` as the icon so it turns into the colored tile when the menu shows tiles.
 */
function FABFocusableMenuItem({itemId, isVisible = true, onPress, shouldPassMenuHidden, label, sentryLabel, testID, quickActionName, children}: FABFocusableMenuItemProps) {
    const {itemIndex, isFocused, shouldShowIconTiles, setFocusedIndex, onItemPress} = useFABMenuItem(itemId, isVisible);
    const styles = useThemeStyles();
    const StyleUtils = useStyleUtils();
    const {shouldUseNarrowLayout} = useResponsiveLayout();
    const rowRef = useRef<ComponentRef<typeof View>>(null);

    // Keyboard focus follows the row the arrow keys highlight
    useSyncFocus(rowRef, isFocused);

    if (!isVisible) {
        return null;
    }

    const tile = shouldShowIconTiles ? getFABMenuIconTile(itemId, quickActionName) : undefined;

    return (
        <FABMenuItemTileContext.Provider value={tile}>
            {!!tile?.shouldShowDividerAbove && <View style={[styles.sectionDividerLine, styles.mh5, styles.mv2]} />}
            {!!label && (
                // The divider above the row already adds space, so with tiles the label sits closer to it.
                // Together with the 17px divider, 6px above and 2px below keep the label section 45px tall, as in the design
                // Plain text, since the label sits outside the row, where the MenuItem leaves have no row to read from
                <View style={[styles.ph5, tile ? [styles.pt1half, StyleUtils.getPaddingBottom(2)] : [styles.pt3, styles.pb2]]}>
                    <Text style={[styles.sidebarLinkText, styles.optionAlternateText, styles.textLabelSupporting, styles.pre]}>{label}</Text>
                </View>
            )}
            <MenuItem.Root
                ref={rowRef}
                onPress={onPress ? () => onItemPress(onPress, {shouldPassMenuHidden}) : undefined}
                sentryLabel={sentryLabel}
                testID={testID}
                isFocused={isFocused}
                onFocus={() => setFocusedIndex(itemIndex)}
                // A tile row has the design height on every layout, which goes after the compact popover styles.
                // Its content is centered in that height, since the compact popover only centers it on wide layouts
                style={tile && [StyleUtils.getMinimumHeight(shouldUseNarrowLayout ? variables.optionRowHeight : variables.optionRowHeightCompact), styles.pv0, styles.alignItemsCenter]}
            >
                <MenuItem.Row>{children}</MenuItem.Row>
            </MenuItem.Root>
        </FABMenuItemTileContext.Provider>
    );
}

export default FABFocusableMenuItem;

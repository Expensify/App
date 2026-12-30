import MenuItemRoot from '@components/MenuItem/layout/MenuItemRoot';
import type {MenuItemRootProps} from '@components/MenuItem/layout/MenuItemRoot';
import {MenuItemCardContext} from '@components/MenuItem/MenuItemContext';

import useLayoutSpacing from '@hooks/useLayoutSpacing';
import useThemeStyles from '@hooks/useThemeStyles';

import type {ComponentRef, Ref} from 'react';

import React from 'react';
import {View} from 'react-native';

type MenuItemSectionRootProps = MenuItemRootProps & {
    /** Ref to the bleed wrapper. Use it when a popover needs to anchor on the row. */
    ref?: Ref<ComponentRef<typeof View>>;
};

/** A `MenuItem.Root` that stretches across a `Section` almost to its edges, with its content aligned to the section's own horizontal padding */
function MenuItemSectionRoot({children, onPress, linkRoute, isDisabled = false, sentryLabel, testID, accessibilityLabel, shouldBeAccessible, style, ref}: MenuItemSectionRootProps) {
    const styles = useThemeStyles();
    const {cardMenuItemBleed, cardMenuItemPadding} = useLayoutSpacing();
    // Built in one object so TypeScript keeps sentryLabel tied to onPress, which MenuItemRoot requires together.
    const pressProps = onPress ? {onPress, sentryLabel} : {sentryLabel};

    return (
        <View
            ref={ref}
            style={cardMenuItemBleed}
        >
            <MenuItemCardContext.Provider value>
                <MenuItemRoot
                    {...pressProps}
                    linkRoute={linkRoute}
                    isDisabled={isDisabled}
                    testID={testID}
                    accessibilityLabel={accessibilityLabel}
                    shouldBeAccessible={shouldBeAccessible}
                    // The bleed stops short of the card edge and the padding keeps the content aligned with the section title, so the hover background is a rounded inset pill
                    style={[cardMenuItemPadding, styles.br2, style]}
                >
                    {children}
                </MenuItemRoot>
            </MenuItemCardContext.Provider>
        </View>
    );
}

export default MenuItemSectionRoot;

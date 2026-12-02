/** The narrow page title of an Accounting subtab, which opens a sheet to switch to another subtab. */
import Icon from '@components/Icon';
import PopoverMenu from '@components/PopoverMenu';
import type {PopoverMenuItem} from '@components/PopoverMenu';
import {PressableWithFeedback} from '@components/Pressable';
import {useSearchQueryContext} from '@components/Search/SearchContext';
import Text from '@components/Text';

import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';

import {ACCOUNTING_SUBTAB_DEFINITIONS} from '@libs/Navigation/FlatNav/FlatNavUtils';
import type {AccountingSubtabDefinition} from '@libs/Navigation/FlatNav/types';
import useAccountingSubtabs from '@libs/Navigation/FlatNav/useAccountingSubtabs';
import useFlatNavNavigation from '@libs/Navigation/FlatNav/useFlatNavNavigation';

import variables from '@styles/variables';

import CONST from '@src/CONST';
import type {AnchorPosition} from '@src/styles';

import type {ComponentRef} from 'react';

import React, {useRef, useState} from 'react';
import {View} from 'react-native';

type AccountingSubtabSwitcherProps = {
    subtabDefinition: AccountingSubtabDefinition;
};

// A bottom docked menu ignores its anchor.
const ANCHOR_POSITION: AnchorPosition = {horizontal: 0, vertical: 0};

const SUBTAB_ICON_NAMES = ACCOUNTING_SUBTAB_DEFINITIONS.map((definition) => definition.iconName);

function AccountingSubtabSwitcher({subtabDefinition}: AccountingSubtabSwitcherProps) {
    const styles = useThemeStyles();
    const theme = useTheme();
    const {translate} = useLocalize();
    const icons = useMemoizedLazyExpensifyIcons([...SUBTAB_ICON_NAMES, 'DownArrow', 'UpArrow', 'Checkmark']);
    const {navigateToItem} = useFlatNavNavigation();
    const {currentSearchKey} = useSearchQueryContext();
    const anchorRef = useRef<ComponentRef<typeof View>>(null);
    const [isMenuVisible, setIsMenuVisible] = useState(false);

    const subtabs = useAccountingSubtabs();
    const title = translate(subtabDefinition.translationPath);

    const closeMenu = () => setIsMenuVisible(false);

    const menuItems: PopoverMenuItem[] = subtabs.map(({definition, items}) => {
        const isSelected = definition.id === subtabDefinition.id;
        return {
            key: definition.id,
            text: translate(definition.translationPath),
            icon: icons[definition.iconName],
            isSelected,
            rightComponent: isSelected ? (
                <Icon
                    src={icons.Checkmark}
                    fill={theme.success}
                />
            ) : undefined,
            shouldShowRightComponent: isSelected,
            sentryLabel: CONST.SENTRY_LABEL.SEARCH.ACCOUNTING_SUBTAB_MENU_ITEM,
            // Navigating under the closing sheet would move the screens behind it, and can leave the modal marked as visible.
            shouldCallAfterModalHide: true,
            onSelected: () => {
                const firstItem = items.at(0);
                if (!firstItem || firstItem.key === currentSearchKey) {
                    return;
                }
                navigateToItem(firstItem);
            },
        };
    });

    return (
        <View
            ref={anchorRef}
            style={[styles.flexShrink1, styles.flexRow]}
        >
            <PressableWithFeedback
                onPress={() => setIsMenuVisible(true)}
                role={CONST.ROLE.BUTTON}
                accessibilityLabel={title}
                sentryLabel={CONST.SENTRY_LABEL.SEARCH.ACCOUNTING_SUBTAB_SWITCHER}
                style={[styles.flexShrink1, styles.flexRow, styles.alignItemsCenter, styles.gap1]}
            >
                <Text
                    numberOfLines={1}
                    style={[styles.flexShrink1, styles.topBarLabel]}
                    accessibilityRole={CONST.ROLE.HEADER}
                >
                    {title}
                </Text>
                <Icon
                    src={isMenuVisible ? icons.UpArrow : icons.DownArrow}
                    fill={theme.icon}
                    width={variables.iconSizeSmall}
                    height={variables.iconSizeSmall}
                />
            </PressableWithFeedback>
            <PopoverMenu
                isVisible={isMenuVisible}
                onClose={closeMenu}
                onItemSelected={closeMenu}
                headerText={translate('search.tabs.accounting')}
                menuItems={menuItems}
                anchorRef={anchorRef}
                anchorPosition={ANCHOR_POSITION}
            />
        </View>
    );
}

export default AccountingSubtabSwitcher;

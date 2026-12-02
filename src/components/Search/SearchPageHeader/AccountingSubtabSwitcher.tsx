/** The narrow page title of an Accounting subtab, which opens a sheet to switch to another subtab. */
import Icon from '@components/Icon';
import PopoverMenu from '@components/PopoverMenu';
import type {PopoverMenuItem} from '@components/PopoverMenu';
import {PressableWithFeedback} from '@components/Pressable';
import {useSearchQueryContext, useSearchSelectionActions} from '@components/Search/SearchContext';
import Text from '@components/Text';

import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import useStyleUtils from '@hooks/useStyleUtils';
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';

import {setSearchContext} from '@libs/actions/Search';
import getButtonState from '@libs/getButtonState';
import {ACCOUNTING_SUBTAB_DEFINITIONS, getActiveAccountingSubtab} from '@libs/Navigation/FlatNav/FlatNavUtils';
import useAccountingSubtabs from '@libs/Navigation/FlatNav/useAccountingSubtabs';
import {getValidLastQuery, normalizeDatePresetsInQuery} from '@libs/SearchQueryUtils';
import {getLastSearchQuery} from '@libs/SearchUIUtils';

import variables from '@styles/variables';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {AnchorPosition} from '@src/styles';

import type {ComponentRef} from 'react';

import {useNavigation} from '@react-navigation/native';
import React, {useRef, useState} from 'react';
import {View} from 'react-native';

type AccountingSubtabSwitcherProps = {
    /** Shown instead of the switcher when the current search belongs to no subtab the user can see */
    fallbackTitle: string;
};

// A bottom docked menu ignores its anchor.
const ANCHOR_POSITION: AnchorPosition = {horizontal: 0, vertical: 0};

const SUBTAB_ICON_NAMES = ACCOUNTING_SUBTAB_DEFINITIONS.map((definition) => definition.iconName);

function AccountingSubtabSwitcher({fallbackTitle}: AccountingSubtabSwitcherProps) {
    const styles = useThemeStyles();
    const theme = useTheme();
    const StyleUtils = useStyleUtils();
    const {translate} = useLocalize();
    const icons = useMemoizedLazyExpensifyIcons([...SUBTAB_ICON_NAMES, 'DownArrow', 'UpArrow', 'Checkmark']);
    const navigation = useNavigation();
    const [searchFilters] = useOnyx(ONYXKEYS.SEARCH_FILTERS);
    const {clearSelectedTransactions} = useSearchSelectionActions();
    const {currentSearchKey} = useSearchQueryContext();
    const anchorRef = useRef<ComponentRef<typeof View>>(null);
    const [isMenuVisible, setIsMenuVisible] = useState(false);

    const subtabs = useAccountingSubtabs();
    const activeSubtab = getActiveAccountingSubtab(subtabs, currentSearchKey);
    const title = activeSubtab ? translate(activeSubtab.definition.translationPath) : fallbackTitle;
    const titleText = (
        <Text
            numberOfLines={1}
            style={[styles.flexShrink1, styles.topBarLabel]}
            accessibilityRole={CONST.ROLE.HEADER}
        >
            {title}
        </Text>
    );

    // A link can open a search the user cannot see. It belongs to no subtab they can switch from, so the title stays plain.
    if (!activeSubtab) {
        return titleText;
    }

    const closeMenu = () => setIsMenuVisible(false);

    // `success` colors the checkmark of the current subtab, and would color the icon beside it too. The icon keeps its usual colors.
    const getSubtabIconFill = (isHovered: boolean) => StyleUtils.getIconFillColor({buttonState: getButtonState({isActive: isHovered}), isMenuIcon: true, isPane: true});

    const menuItems: PopoverMenuItem[] = subtabs.map(({definition, items}) => {
        const isSelected = definition.id === activeSubtab.definition.id;
        return {
            key: definition.id,
            text: translate(definition.translationPath),
            icon: icons[definition.iconName],
            rightIcon: isSelected ? icons.Checkmark : undefined,
            success: isSelected,
            iconFill: getSubtabIconFill,
            // The checkmark only shows the current subtab visually.
            accessibilityState: {selected: isSelected},
            sentryLabel: CONST.SENTRY_LABEL.SEARCH.ACCOUNTING_SUBTAB_MENU_ITEM,
            // Navigating under the closing sheet would move the screens behind it, and can leave the modal marked as visible.
            shouldCallAfterModalHide: true,
            onSelected: () => {
                const firstItem = items.at(0);
                if (!firstItem || firstItem.key === currentSearchKey) {
                    return;
                }
                clearSelectedTransactions();
                setSearchContext(false);
                const query = normalizeDatePresetsInQuery(getValidLastQuery(getLastSearchQuery(searchFilters, firstItem.key), firstItem.searchQuery, firstItem.key));
                // Like the pills under it, the switch keeps the mounted Search page instead of pushing a second one.
                navigation.dispatch({
                    type: CONST.NAVIGATION.ACTION_TYPE.PUSH_PARAMS,
                    payload: {params: {q: query, name: undefined, rawQuery: undefined, searchKey: firstItem.key}},
                });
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
                {titleText}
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

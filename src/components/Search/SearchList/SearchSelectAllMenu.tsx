import Checkbox from '@components/Checkbox';
import PopoverMenu from '@components/PopoverMenu';
import type {PopoverMenuItem} from '@components/PopoverMenu';
import {PressableWithFeedback} from '@components/Pressable';
import {useSearchResultsContext, useSearchSelectionActions} from '@components/Search/SearchContext';
import type {CheckboxProps} from '@components/SelectionButton';
import TableCheckbox from '@components/Table/TableCheckbox';
import Text from '@components/Text';

import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import usePopoverPosition from '@hooks/usePopoverPosition';
import useThemeStyles from '@hooks/useThemeStyles';

import CONST from '@src/CONST';

import type {ComponentRef} from 'react';
import type {View, ViewStyle} from 'react-native';

import React, {useRef, useState} from 'react';

type SearchSelectAllMenuProps = {
    isSelectAllChecked: boolean | undefined;
    isIndeterminate: boolean;
    selectedItemsLength: number;
    totalItems: number;
    shouldShowTextButton: boolean;
    onAllCheckboxPress: () => void;

    /** When the menu sits in a table header, the style that pads the header vertically. The checkbox then reacts across the header's full height */
    tableHeaderPaddingStyle?: ViewStyle;
};

function SearchSelectAllMenu({
    isSelectAllChecked,
    isIndeterminate,
    selectedItemsLength,
    totalItems,
    shouldShowTextButton,
    onAllCheckboxPress,
    tableHeaderPaddingStyle,
}: SearchSelectAllMenuProps) {
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const expensifyIcons = useMemoizedLazyExpensifyIcons(['Checkmark', 'CheckSquare']);
    const {currentSearchResults} = useSearchResultsContext();
    const {selectAllMatchingItems} = useSearchSelectionActions();
    const selectAllAnchorRef = useRef<ComponentRef<typeof View>>(null);
    const [isSelectAllMenuVisible, setIsSelectAllMenuVisible] = useState(false);
    const [selectAllMenuPosition, setSelectAllMenuPosition] = useState({horizontal: 0, vertical: 0});
    const {calculatePopoverPosition} = usePopoverPosition();

    const shouldOpenSelectAllMenu = selectedItemsLength === 0 && !!currentSearchResults?.search?.hasMoreResults;

    const closeSelectAllMenu = () => setIsSelectAllMenuVisible(false);

    const selectAllOnPage = () => {
        closeSelectAllMenu();
        onAllCheckboxPress();
    };

    const selectAllMatching = () => {
        closeSelectAllMenu();
        selectAllMatchingItems(true);
    };

    const selectAllMenuItems: PopoverMenuItem[] = [
        {
            icon: expensifyIcons.Checkmark,
            text: translate('search.exportAll.selectAllOnThisPage'),
            onSelected: selectAllOnPage,
            sentryLabel: CONST.SENTRY_LABEL.SEARCH.SELECT_ALL_MENU.SELECT_ALL_ON_PAGE,
        },
        {
            icon: expensifyIcons.CheckSquare,
            text: translate('workspace.people.selectAll'),
            onSelected: selectAllMatching,
            sentryLabel: CONST.SENTRY_LABEL.SEARCH.SELECT_ALL_MENU.SELECT_ALL_MATCHING,
        },
    ];

    const showSelectAllMenu = () => {
        if (!selectAllAnchorRef.current) {
            return;
        }

        calculatePopoverPosition(selectAllAnchorRef, {
            horizontal: CONST.MODAL.ANCHOR_ORIGIN_HORIZONTAL.LEFT,
            vertical: CONST.MODAL.ANCHOR_ORIGIN_VERTICAL.BOTTOM,
        }).then((position) => {
            setSelectAllMenuPosition(position);
            setIsSelectAllMenuVisible(true);
        });
    };

    const handleSelectAllPress = () => {
        if (shouldOpenSelectAllMenu) {
            showSelectAllMenu();
            return;
        }

        onAllCheckboxPress();
    };

    const selectAllCheckboxProps: CheckboxProps = {
        ref: selectAllAnchorRef,
        accessibilityLabel: translate('accessibilityHints.selectAllItems'),
        isChecked: isSelectAllChecked,
        isIndeterminate,
        onPress: handleSelectAllPress,
        disabled: totalItems === 0,
        style: styles.br1,
        sentryLabel: CONST.SENTRY_LABEL.SEARCH.SELECT_ALL_CHECKBOX,
    };

    return (
        <>
            <PopoverMenu
                isVisible={isSelectAllMenuVisible}
                onClose={closeSelectAllMenu}
                onItemSelected={closeSelectAllMenu}
                menuItems={selectAllMenuItems}
                anchorRef={selectAllAnchorRef}
                anchorPosition={selectAllMenuPosition}
                anchorAlignment={{
                    horizontal: CONST.MODAL.ANCHOR_ORIGIN_HORIZONTAL.LEFT,
                    vertical: CONST.MODAL.ANCHOR_ORIGIN_VERTICAL.TOP,
                }}
                enableEdgeToEdgeBottomSafeAreaPadding
            />
            {tableHeaderPaddingStyle ? (
                <TableCheckbox
                    {...selectAllCheckboxProps}
                    rowPaddingStyle={tableHeaderPaddingStyle}
                />
            ) : (
                <Checkbox
                    {...selectAllCheckboxProps}
                    containerStyle={styles.m0}
                />
            )}
            {shouldShowTextButton && (
                <PressableWithFeedback
                    style={[styles.userSelectNone, styles.alignItemsCenter]}
                    onPress={handleSelectAllPress}
                    accessibilityLabel={translate('accessibilityHints.selectAllItems')}
                    role="button"
                    accessibilityState={{checked: isSelectAllChecked}}
                    sentryLabel={CONST.SENTRY_LABEL.SEARCH.SELECT_ALL_BUTTON}
                    dataSet={{[CONST.SELECTION_SCRAPER_HIDDEN_ELEMENT]: true}}
                >
                    <Text style={[styles.textMicroSupporting, styles.ph3]}>{translate('workspace.people.selectAll')}</Text>
                </PressableWithFeedback>
            )}
        </>
    );
}

SearchSelectAllMenu.displayName = 'SearchSelectAllMenu';

export default SearchSelectAllMenu;

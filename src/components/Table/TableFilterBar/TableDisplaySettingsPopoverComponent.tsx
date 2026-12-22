import Button from '@components/Button';
import CompactMenuContext from '@components/CompactMenuContext';
import MenuItem from '@components/MenuItem';
import MenuItemField from '@components/MenuItem/presets/MenuItemField';
import ScrollView from '@components/ScrollView';
import ListFilterWrapper from '@components/Search/FilterComponents/ListFilterViewWrapper';
import BasePopup from '@components/Search/FilterDropdowns/BasePopup';
import SingleSelectPopup from '@components/Search/FilterDropdowns/SingleSelectPopup';
import SelectionList from '@components/SelectionList';
import SingleSelectListItem from '@components/SelectionList/ListItem/SingleSelectListItem';
import type {ListItem} from '@components/SelectionList/types';
import type {ActiveSorting} from '@components/Table/middlewares/sorting';
import {useTableContext} from '@components/Table/TableContext';

import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useThemeStyles from '@hooks/useThemeStyles';

import variables from '@styles/variables';

import CONST from '@src/CONST';

import React, {useState} from 'react';
import {View} from 'react-native';

const DIVIDER_HEIGHT = 25;

type TableDisplaySettingsPopoverComponentProps = {
    closeOverlay: () => void;
};

type TableDisplaySettingsSortByPopupProps = {
    columns: Array<{key: string; label: string}>;
    pendingSorting: ActiveSorting<string>;
    setPendingSorting: React.Dispatch<React.SetStateAction<ActiveSorting<string>>>;
    onSortOrderPress: () => void;
    onBackButtonPress: () => void;
    onApply: () => void;
    onReset: () => void;
};

function TableDisplaySettingsSortByPopup({columns, pendingSorting, setPendingSorting, onSortOrderPress, onBackButtonPress, onApply, onReset}: TableDisplaySettingsSortByPopupProps) {
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const selectedColumn = columns.find((column) => column.key === pendingSorting.columnKey) ?? columns.at(0);

    const options = columns.map((column) => ({
        text: column.label,
        keyForList: column.key,
        isSelected: column.key === selectedColumn?.key,
    }));

    const updateSelectedItem = (item: ListItem) => {
        setPendingSorting((previousSorting) => ({
            ...previousSorting,
            columnKey: item.keyForList,
        }));
    };

    return (
        <BasePopup
            label={translate('search.display.sortBy')}
            onReset={onReset}
            onApply={onApply}
            onBackButtonPress={onBackButtonPress}
            resetSentryLabel={CONST.SENTRY_LABEL.TABLE.DISPLAY_SETTINGS_POPUP_RESET.SORT_BY}
            applySentryLabel={CONST.SENTRY_LABEL.TABLE.DISPLAY_SETTINGS_POPUP_APPLY.SORT_BY}
        >
            <ListFilterWrapper
                itemCount={columns.length}
                itemHeight={variables.optionRowHeight}
                hasHeader
                extraHeight={variables.optionRowHeight + DIVIDER_HEIGHT}
            >
                <MenuItemField
                    sentryLabel={CONST.SENTRY_LABEL.TABLE.SORT_ORDER_FIELD}
                    name={translate('search.display.sortOrder')}
                    onPress={onSortOrderPress}
                    value={translate(`search.filters.sortOrder.${pendingSorting.order}`)}
                />
                <View style={styles.dividerLine} />
                <SelectionList
                    data={options}
                    shouldSingleExecuteRowSelect
                    ListItem={SingleSelectListItem}
                    onSelectRow={updateSelectedItem}
                    style={{contentContainerStyle: [styles.pb0]}}
                />
            </ListFilterWrapper>
        </BasePopup>
    );
}

export default function TableDisplaySettingsPopoverComponent({closeOverlay}: TableDisplaySettingsPopoverComponentProps) {
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const icons = useMemoizedLazyExpensifyIcons(['Columns']);
    const {
        columns,
        shouldUseNarrowTableLayout,
        activeSorting,
        initialSortColumn,
        initialSortOrder,
        isSortingChanged,
        hasActiveCustomizedColumns,
        onEditColumns,
        onResetColumns,
        tableMethods: {updateSorting},
    } = useTableContext();
    const [selectedSetting, setSelectedSetting] = useState<'sortBy' | 'sortOrder' | null>(null);

    const defaultSorting: ActiveSorting<string> = {
        columnKey: initialSortColumn,
        order: initialSortOrder,
    };
    const [pendingSorting, setPendingSorting] = useState<ActiveSorting<string>>(defaultSorting);

    const sortableColumns = columns
        .filter((column) => column.sortable)
        .map((column) => ({
            key: column.key,
            label: column.label,
        }));

    const activeColumn = sortableColumns.find((column) => column.key === activeSorting.columnKey) ?? sortableColumns.at(0);
    const activeOrder = activeSorting.order;
    const sortByTitle = activeColumn ? `${activeColumn.label} ${CONST.DOT_SEPARATOR} ${translate(`search.filters.sortOrder.${activeOrder}`)}` : undefined;

    const resetSorting = (closeSettingsMenu: () => void) => {
        setPendingSorting(defaultSorting);
        updateSorting(defaultSorting);
        setSelectedSetting(null);
        closeSettingsMenu();
    };

    const applySorting = (closeSettingsMenu: () => void) => {
        updateSorting(pendingSorting);
        setSelectedSetting(null);
        closeSettingsMenu();
    };

    const openSortBy = () => {
        setPendingSorting({
            columnKey: activeSorting.columnKey ?? defaultSorting.columnKey,
            order: activeSorting.order,
        });
        setSelectedSetting('sortBy');
    };

    const resetDisplaySettings = () => {
        if (hasActiveCustomizedColumns) {
            onResetColumns?.();
        }
        resetSorting(closeOverlay);
    };

    const closeSettingsOverlay = () => {
        setSelectedSetting(null);
        closeOverlay();
    };

    if (selectedSetting === 'sortBy') {
        return (
            <TableDisplaySettingsSortByPopup
                columns={sortableColumns}
                pendingSorting={pendingSorting}
                setPendingSorting={setPendingSorting}
                onSortOrderPress={() => setSelectedSetting('sortOrder')}
                onBackButtonPress={() => setSelectedSetting(null)}
                onApply={() => applySorting(closeSettingsOverlay)}
                onReset={() => resetSorting(closeSettingsOverlay)}
            />
        );
    }

    if (selectedSetting === 'sortOrder') {
        const selectedOrder = {
            text: translate(`search.filters.sortOrder.${pendingSorting.order}`),
            value: pendingSorting.order,
        };

        return (
            <SingleSelectPopup
                items={[
                    {text: translate(`search.filters.sortOrder.${CONST.SEARCH.SORT_ORDER.ASC}`), value: CONST.SEARCH.SORT_ORDER.ASC},
                    {text: translate(`search.filters.sortOrder.${CONST.SEARCH.SORT_ORDER.DESC}`), value: CONST.SEARCH.SORT_ORDER.DESC},
                ]}
                value={selectedOrder}
                label={translate('search.display.sortOrder')}
                defaultValue={defaultSorting.order}
                onBackButtonPress={() => setSelectedSetting('sortBy')}
                closeOverlay={closeSettingsOverlay}
                onChange={(item) => {
                    const order = item?.value ?? defaultSorting.order;
                    const newSorting = {...pendingSorting, order};
                    setPendingSorting(newSorting);
                    // Apply closes the whole overlay, so the pending column must be committed too.
                    updateSorting(newSorting);
                }}
                applySentryLabel={CONST.SENTRY_LABEL.TABLE.DISPLAY_SETTINGS_POPUP_APPLY.SORT_ORDER}
                resetSentryLabel={CONST.SENTRY_LABEL.TABLE.DISPLAY_SETTINGS_POPUP_RESET.SORT_ORDER}
            />
        );
    }

    return (
        <ScrollView contentContainerStyle={[styles.pv4]}>
            <MenuItemField
                name={translate('search.display.sortBy')}
                onPress={openSortBy}
                sentryLabel={CONST.SENTRY_LABEL.SEARCH.FILTER_SORT_BY}
                value={sortByTitle}
            />
            {!!onEditColumns && !shouldUseNarrowTableLayout && (
                <CompactMenuContext.Provider value>
                    <MenuItem.Root
                        onPress={() => {
                            closeOverlay();
                            onEditColumns();
                        }}
                        accessibilityLabel={translate('search.editColumns')}
                        sentryLabel={CONST.SENTRY_LABEL.TABLE.EDIT_COLUMNS}
                    >
                        <MenuItem.Row>
                            <MenuItem.Leading>
                                <MenuItem.IconNarrow src={icons.Columns} />
                            </MenuItem.Leading>
                            <MenuItem.Content>
                                <MenuItem.Title>{translate('search.editColumns')}</MenuItem.Title>
                            </MenuItem.Content>
                        </MenuItem.Row>
                    </MenuItem.Root>
                </CompactMenuContext.Provider>
            )}
            {(isSortingChanged || hasActiveCustomizedColumns) && (
                <View style={[styles.ph5, styles.mt2]}>
                    <Button
                        size={CONST.BUTTON_SIZE.MEDIUM}
                        onPress={resetDisplaySettings}
                        sentryLabel={CONST.SENTRY_LABEL.TABLE.RESET_DISPLAY_BUTTON}
                    >
                        <Button.Text>{translate('common.reset')}</Button.Text>
                    </Button>
                </View>
            )}
        </ScrollView>
    );
}

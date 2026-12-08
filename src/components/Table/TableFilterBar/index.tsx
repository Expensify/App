import DropdownButton from '@components/Search/FilterDropdowns/DropdownButton';
import SearchFiltersResetButton from '@components/Search/SearchPageHeader/SearchFiltersResetButton';
import {useTableContext} from '@components/Table/TableContext';

import useLayoutSpacing from '@hooks/useLayoutSpacing';
import useThemeStyles from '@hooks/useThemeStyles';

import type {ForwardedFSClassProps} from '@libs/Fullstory/types';

import CONST from '@src/CONST';

import type {PropsWithChildren} from 'react';

import React from 'react';
import {View} from 'react-native';

import TableDisplaySettingsTrigger, {shouldShowTableDisplaySettingsTrigger} from './TableDisplaySettingsTrigger';
import TableFilterPopoverComponent from './TableFilterPopoverComponent';
import TableFilterTrigger from './TableFilterTrigger';
import TableSearchBar from './TableSearchBar';

type TableFilterBarProps = PropsWithChildren<
    ForwardedFSClassProps & {
        /** Label and accessibility label for the search input. */
        label: string;

        /** Whether to show a "Reset" button that resets all active filters. */
        shouldShowResetFiltersButton?: boolean;

        /** Opens the table's columns settings page. When set, the Display popup offers "Edit columns" in the wide layout. */
        onEditColumns?: () => void;
    }
>;

export default function TableFilterBar({label, shouldShowResetFiltersButton, onEditColumns, forwardedFSClass, children}: TableFilterBarProps) {
    const styles = useThemeStyles();
    const {pageGutter} = useLayoutSpacing();
    const {filterConfig, tableMethods, activeFilters, onSearchStringChange, columns, originalDataLength, shouldUseNarrowTableLayout} = useTableContext();

    const hasFiltersAvailable = Object.keys(filterConfig ?? {}).length > 0;
    const showsDisplaySettingsTrigger = shouldShowTableDisplaySettingsTrigger({columns});
    const actionColumnVisible = hasFiltersAvailable || showsDisplaySettingsTrigger || !!children;

    const appliedFilters = Object.entries(activeFilters ?? {})
        .filter(([, value]) => !!value?.length)
        .map(([key, value]) => {
            const config = filterConfig?.[key];
            const selectedFilterOptions = config?.options.filter((option) => !!value?.includes(option.value)).map((option) => ({label: option.label, value: option.value})) ?? [];
            const filterValue = selectedFilterOptions.map((option) => option.label);

            return {
                key,
                config,
                value: filterValue,
                label: config?.label ?? key,
                onClosePress: () => {
                    tableMethods.updateFilter({key, value: []});
                },
            };
        });

    const resetFilters = () => {
        for (const filter of appliedFilters) {
            tableMethods.updateFilter({key: filter.key, value: []});
        }
        // Also clear the search input so the Reset button resets both the filters and the search text.
        tableMethods.updateSearchString('');
        onSearchStringChange?.('');
    };

    const ActiveFilterChipsComponent = !!appliedFilters.length && (
        <View style={[styles.flexRow, styles.gap2, styles.flexWrap, styles.alignItemsCenter]}>
            {appliedFilters.map((filter) => (
                <DropdownButton
                    sentryLabel={CONST.SENTRY_LABEL.TABLE.ACTIVE_FILTER_CHIP}
                    key={filter.key}
                    label={filter.label}
                    value={filter.value}
                    wrapperStyle={styles.flex1}
                    PopoverComponent={TableFilterPopoverComponent}
                    onClosePress={filter.onClosePress}
                />
            ))}
            {!!shouldShowResetFiltersButton && <SearchFiltersResetButton onPress={resetFilters} />}
        </View>
    );

    if (!originalDataLength) {
        return null;
    }

    return (
        <View style={[styles.w100, styles.gap3, styles.pb3, pageGutter]}>
            <View style={[styles.flexRow, styles.gap3, styles.justifyContentBetween, shouldUseNarrowTableLayout && styles.alignItemsCenter]}>
                <View style={[styles.flex1, styles.flexRow, styles.flexWrap, styles.gap2, styles.alignItemsCenter]}>
                    <TableSearchBar
                        label={label}
                        forwardedFSClass={forwardedFSClass}
                    />
                    {!shouldUseNarrowTableLayout && ActiveFilterChipsComponent}
                </View>

                {actionColumnVisible && (
                    <View style={[styles.flexRow, styles.gap1]}>
                        <TableFilterTrigger />
                        <TableDisplaySettingsTrigger onEditColumns={onEditColumns} />
                        {children}
                    </View>
                )}
            </View>

            {shouldUseNarrowTableLayout && ActiveFilterChipsComponent}
        </View>
    );
}

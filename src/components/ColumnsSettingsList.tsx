import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useListKeyboardNav from '@hooks/useListKeyboardNav';
import useLocalize from '@hooks/useLocalize';
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';

import getSearchTitleColumnTranslationKey from '@libs/getSearchTitleColumnTranslationKey';
import type {ReportFieldColumnNames} from '@libs/SearchColumnsUtils';
import {getSearchColumnLabel, isLabelMatchingSearchValue} from '@libs/SearchUIUtils';

import CONST from '@src/CONST';
import type {SearchDataTypes} from '@src/types/onyx/SearchResults';
import arraysEqual from '@src/utils/arraysEqual';

import type {ComponentRef} from 'react';

import React, {useRef, useState} from 'react';
import {View} from 'react-native';

import type {SearchCustomColumnIds} from './Search/types';

import Button from './Button';
import DraggableList from './DraggableList';
import HeaderWithBackButton from './HeaderWithBackButton';
import Icon from './Icon';
import ScreenWrapper from './ScreenWrapper';
import ScrollView from './ScrollView';
import ListSearchBar from './SearchBar/ListSearchBar';
import MultiSelectListItem from './SelectionList/ListItem/MultiSelectListItem';
import Text from './Text';
import TextLink from './TextLink';

type ColumnItem = {
    /** Display label for the column */
    text: string;

    value: SearchCustomColumnIds;
    keyForList: SearchCustomColumnIds;

    /** Whether the column is currently enabled/visible */
    isSelected: boolean;

    /** Whether the column toggle is disabled (e.g. for required columns) */
    isDisabled: boolean;

    /** Whether the column cannot be reordered via drag */
    isDragDisabled: boolean;

    /** Element rendered on the left side of the list item (e.g. drag handle) */
    leftElement?: React.JSX.Element;
};

type ColumnsSettingsListProps = {
    allColumns: SearchCustomColumnIds[];

    /** The default set of selected columns when no customization has been applied */
    defaultSelectedColumns: SearchCustomColumnIds[];

    /** The currently selected and ordered columns */
    currentColumns: SearchCustomColumnIds[];

    /** Columns that cannot be deselected by the user */
    requiredColumns: Set<SearchCustomColumnIds>;

    /** The active group-by field (e.g. category, tag) */
    groupBy?: string;

    /** The currently selected columns specific to the active group-by mode */
    groupColumns?: SearchCustomColumnIds[];

    /** The default columns for the active group-by mode when no customization has been applied */
    defaultGroupColumns?: SearchCustomColumnIds[];

    /** Callback fired with the updated column list when the user saves changes */
    onSave: (columns: SearchCustomColumnIds[]) => void;

    /** Callback fired when the user resets the columns. When provided, it replaces resetting the selection in place */
    onReset?: () => void;

    /** Whether to show the reset columns link */
    shouldShowResetColumns?: boolean;

    /** The active Search type, used to resolve type-specific column labels */
    type?: SearchDataTypes;

    /** Labels for the report field columns, which are named after workspace fields rather than translated */
    reportFieldColumnNames?: ReportFieldColumnNames;
};

function ColumnsSettingsList({
    allColumns,
    defaultSelectedColumns,
    currentColumns,
    requiredColumns,
    groupBy,
    groupColumns = [],
    defaultGroupColumns = [],
    onSave,
    onReset,
    shouldShowResetColumns,
    type,
    reportFieldColumnNames,
}: ColumnsSettingsListProps) {
    const theme = useTheme();
    const styles = useThemeStyles();
    const icons = useMemoizedLazyExpensifyIcons(['DragHandles']);
    const {translate, localeCompare} = useLocalize();
    const getColumnLabel = (columnId: SearchCustomColumnIds) =>
        columnId === CONST.SEARCH.TABLE_COLUMNS.TITLE ? translate(getSearchTitleColumnTranslationKey(type)) : getSearchColumnLabel(columnId, translate, reportFieldColumnNames, type);

    const isGrouped = !!groupBy;
    const [searchValue, setSearchValue] = useState('');
    const isSearching = !!searchValue.trim();

    const allCustomColumns = [...groupColumns, ...allColumns];

    const sortColumns = (columnsToSort: ColumnItem[]): ColumnItem[] => {
        const selected = columnsToSort.filter((col) => col.isSelected);
        const unselected = columnsToSort
            .filter((col) => !col.isSelected)
            .sort((a, b) => {
                const textA = getColumnLabel(a.value);
                const textB = getColumnLabel(b.value);
                return localeCompare(textA, textB);
            });
        return [...selected, ...unselected];
    };

    const getColumnsWithSelection = (selectedIds: SearchCustomColumnIds[]) => {
        const selected = selectedIds.map((columnId) => ({columnId, isSelected: true}));
        const unselected = allCustomColumns.filter((columnId) => !selectedIds.includes(columnId)).map((columnId) => ({columnId, isSelected: false}));
        return [...selected, ...unselected];
    };

    const defaultTypeColumns = defaultSelectedColumns.filter((columnId) => allColumns.includes(columnId));
    // The defaults keep their given order, so a page can pass the columns its table shows as the defaults.
    const defaultSelectedColumnIds = [...defaultGroupColumns, ...defaultTypeColumns];

    const [columns, setColumns] = useState(() => {
        const currentGroupColumns = currentColumns.filter((columnId) => groupColumns.includes(columnId));
        const currentTypeColumns = currentColumns.filter((columnId) => allColumns.includes(columnId));

        if (!currentGroupColumns.length && !currentTypeColumns.length) {
            return getColumnsWithSelection(defaultSelectedColumnIds);
        }

        // A search can save columns for only one of the sections, and the table shows the other section's defaults then.
        return getColumnsWithSelection([
            ...(currentGroupColumns.length ? currentGroupColumns : defaultGroupColumns),
            ...(currentTypeColumns.length ? currentTypeColumns : defaultTypeColumns),
        ]);
    });

    const selectedColumnIds = columns.filter((col) => col.isSelected).map((col) => col.columnId);

    const allColumnsList = sortColumns(
        columns.map(({columnId, isSelected}) => {
            const isRequired = requiredColumns.has(columnId);
            const isEffectivelySelected = isRequired || isSelected;
            // Reordering a filtered subset is ambiguous because the hidden columns keep their positions.
            const isDragDisabled = !isEffectivelySelected || isSearching;
            return {
                text: getColumnLabel(columnId),
                value: columnId,
                keyForList: columnId,
                isSelected: isEffectivelySelected,
                isDisabled: isRequired,
                isDragDisabled,
                leftElement: isSearching ? undefined : (
                    <View style={[styles.mr3, isDragDisabled ? styles.cursorDisabled : styles.cursorGrab]}>
                        <Icon
                            src={icons.DragHandles}
                            fill={theme.icon}
                            additionalStyles={isDragDisabled && styles.opacitySemiTransparent}
                        />
                    </View>
                ),
            };
        }),
    );

    const typeColumnsList = allColumnsList.filter((column) => allColumns.includes(column.keyForList));
    const groupColumnsList = allColumnsList.filter((column) => groupColumns.includes(column.keyForList));
    const visibleTypeColumnsList = typeColumnsList.filter((column) => isLabelMatchingSearchValue(column.text, searchValue));
    const visibleGroupColumnsList = groupColumnsList.filter((column) => isLabelMatchingSearchValue(column.text, searchValue));
    const shouldShowNoResultsFound = !visibleTypeColumnsList.length && !visibleGroupColumnsList.length;

    // Only the selected columns count, because the unselected ones are listed in alphabetical order whatever their position.
    const isDefaultState = arraysEqual(selectedColumnIds, defaultSelectedColumnIds);

    const onSelectItem = (item: ColumnItem) => {
        const updatedColumnId = item.keyForList;

        if (requiredColumns.has(updatedColumnId)) {
            return;
        }

        setColumns((prevColumns) => {
            const columnToUpdate = prevColumns.find((col) => col.columnId === updatedColumnId);

            if (!columnToUpdate) {
                return prevColumns;
            }

            const newIsSelected = !columnToUpdate.isSelected;

            if (newIsSelected) {
                const selectedCols = prevColumns.filter((col) => col.isSelected);
                const unselected = prevColumns.filter((col) => !col.isSelected && col.columnId !== updatedColumnId);
                const unselectedSorted = unselected.sort((a, b) => {
                    const textA = getColumnLabel(a.columnId);
                    const textB = getColumnLabel(b.columnId);
                    return localeCompare(textA, textB);
                });
                return [...selectedCols, {columnId: updatedColumnId, isSelected: true}, ...unselectedSorted];
            }

            const updatedColumns = prevColumns.map((col) => (col.columnId === updatedColumnId ? {...col, isSelected: false} : col));
            return updatedColumns;
        });
    };

    const combinedItems = isGrouped ? [...visibleGroupColumnsList, ...visibleTypeColumnsList] : [];
    const groupLength = visibleGroupColumnsList.length;
    const disabledIndexes = combinedItems.flatMap((item, index) => (item.isDisabled ? [index] : []));
    const containerRef = useRef<ComponentRef<typeof View>>(null);

    const {focusedIndex, setFocusedIndex} = useListKeyboardNav({
        containerRef,
        isActive: isGrouped,
        itemKeys: combinedItems.map((item) => item.value),
        disabledIndexes,
    });

    const groupFocusedIndex = focusedIndex >= 0 && focusedIndex < groupLength ? focusedIndex : -1;
    const typeFocusedIndex = focusedIndex >= groupLength ? focusedIndex - groupLength : -1;

    const onGroupDragEnd = ({data}: {data: typeof allColumnsList}) => {
        const newGroupColumns = data.map((item) => ({columnId: item.value, isSelected: item.isSelected}));
        const existingTypeColumns = typeColumnsList.map((item) => ({columnId: item.value, isSelected: item.isSelected}));
        const newColumns = [...existingTypeColumns, ...newGroupColumns];
        setColumns(newColumns);
        setFocusedIndex(-1);
    };

    const onTypeDragEnd = ({data}: {data: typeof allColumnsList}) => {
        const newTypeColumns = data.map((item) => ({columnId: item.value, isSelected: item.isSelected}));
        const existingGroupColumns = groupColumnsList.map((item) => ({columnId: item.value, isSelected: item.isSelected}));
        const newColumns = [...existingGroupColumns, ...newTypeColumns];
        setColumns(newColumns);
        setFocusedIndex(-1);
    };

    const resetColumns = () => {
        if (onReset) {
            onReset();
            return;
        }
        setColumns(getColumnsWithSelection(defaultSelectedColumnIds));
        setSearchValue('');
    };

    const handleSave = () => {
        onSave(selectedColumnIds);
    };

    const isResetColumnsVisible = shouldShowResetColumns ?? !isDefaultState;

    const renderItem = ({item, isFocused}: {item: ColumnItem; isFocused?: boolean}) => {
        return (
            <MultiSelectListItem
                item={item}
                isFocused={isFocused}
                showTooltip={false}
                onSelectRow={onSelectItem}
                isDisabled={item.isDisabled}
            />
        );
    };

    return (
        <ScreenWrapper
            testID="ColumnsSettingsList"
            shouldShowOfflineIndicatorInWideScreen
            offlineIndicatorStyle={styles.mtAuto}
            includeSafeAreaPaddingBottom
        >
            <HeaderWithBackButton title={translate('search.columns')}>
                {isResetColumnsVisible && (
                    <TextLink
                        onPress={resetColumns}
                        sentryLabel={CONST.SENTRY_LABEL.COLUMNS_SETTINGS_LIST.RESET_COLUMNS_LINK}
                    >
                        {translate('search.resetColumns')}
                    </TextLink>
                )}
            </HeaderWithBackButton>
            <ListSearchBar
                label={translate('common.search')}
                searchValue={searchValue}
                onChangeText={setSearchValue}
                shouldShowNoResultsFound={shouldShowNoResultsFound}
            />
            <View style={styles.flex1}>
                {/* The list stays mounted when nothing matches because useListKeyboardNav attaches its focus listeners to containerRef only once. */}
                <ScrollView
                    style={styles.flex1}
                    contentContainerStyle={styles.flex1}
                    keyboardShouldPersistTaps="handled"
                >
                    {isGrouped ? (
                        <View ref={containerRef}>
                            {visibleGroupColumnsList.length > 0 && (
                                <>
                                    <View style={[styles.ph5, styles.pb3]}>
                                        <Text style={styles.textLabelSupporting}>{translate('search.groupColumns')}</Text>
                                    </View>

                                    <DraggableList
                                        disableScroll
                                        data={visibleGroupColumnsList}
                                        keyExtractor={(item) => item.value}
                                        onDragEnd={onGroupDragEnd}
                                        onSelectRow={onSelectItem}
                                        isItemDragDisabled={(item) => item.isDragDisabled}
                                        isItemDisabled={(item) => item.isDisabled}
                                        renderItem={renderItem}
                                        focusedIndex={groupFocusedIndex}
                                    />
                                </>
                            )}

                            {visibleGroupColumnsList.length > 0 && visibleTypeColumnsList.length > 0 && <View style={styles.dividerLine} />}

                            {visibleTypeColumnsList.length > 0 && (
                                <>
                                    <View style={[styles.ph5, styles.pv3]}>
                                        <Text style={styles.textLabelSupporting}>{translate('search.expenseColumns')}</Text>
                                    </View>

                                    <DraggableList
                                        disableScroll
                                        data={visibleTypeColumnsList}
                                        keyExtractor={(item) => item.value}
                                        onDragEnd={onTypeDragEnd}
                                        onSelectRow={onSelectItem}
                                        isItemDragDisabled={(item) => item.isDragDisabled}
                                        isItemDisabled={(item) => item.isDisabled}
                                        renderItem={renderItem}
                                        focusedIndex={typeFocusedIndex}
                                    />
                                </>
                            )}
                        </View>
                    ) : (
                        <DraggableList
                            disableScroll
                            data={visibleTypeColumnsList}
                            keyExtractor={(item) => item.value}
                            onDragEnd={onTypeDragEnd}
                            onSelectRow={onSelectItem}
                            isItemDragDisabled={(item) => item.isDragDisabled}
                            isItemDisabled={(item) => item.isDisabled}
                            renderItem={renderItem}
                        />
                    )}
                </ScrollView>
            </View>
            <View style={[styles.ph5, styles.pb5]}>
                <Button
                    sentryLabel={CONST.SENTRY_LABEL.COLUMNS_SETTINGS_LIST.SAVE_BUTTON}
                    size={CONST.BUTTON_SIZE.LARGE}
                    variant={CONST.BUTTON_VARIANT.SUCCESS}
                    onPress={handleSave}
                >
                    <Button.KeyboardShortcut />
                    <Button.Text>{translate('common.save')}</Button.Text>
                </Button>
            </View>
        </ScreenWrapper>
    );
}

export default ColumnsSettingsList;

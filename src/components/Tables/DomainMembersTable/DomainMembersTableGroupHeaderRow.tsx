import Checkbox from '@components/Checkbox';
import Table from '@components/Table';
import {getCellAccessibilityProps, shouldUseTableSemantics} from '@components/Table/tableAccessibility';
import {useTableContext} from '@components/Table/TableContext';
import Text from '@components/Text';

import useLocalize from '@hooks/useLocalize';
import useThemeStyles from '@hooks/useThemeStyles';

import CONST from '@src/CONST';

import React from 'react';
import {View} from 'react-native';

import type {DomainMembersGroupHeaderRowData, DomainMembersTableRowData} from '.';

type DomainMembersTableGroupHeaderRowProps = {
    /** Data about the group header */
    item: DomainMembersGroupHeaderRowData;

    /** The index of the row relative to all other rows */
    rowIndex: number;

    /** Whether the table has selection enabled, so the group gets its own select-all checkbox */
    selectionEnabled?: boolean;

    /** The keys of the rows the selection currently covers */
    selectedKeys: string[];

    /** Updates the table's selection */
    onRowSelectionChange: (selectedRowKeys: string[]) => void;
};

export default function DomainMembersTableGroupHeaderRow({item, rowIndex, selectionEnabled, selectedKeys, onRowSelectionChange}: DomainMembersTableGroupHeaderRowProps) {
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const {shouldUseNarrowTableLayout, processedData} = useTableContext<DomainMembersTableRowData>();

    const isTableSemanticsEnabled = shouldUseTableSemantics(shouldUseNarrowTableLayout);

    // Only the group's currently visible, selectable rows can be toggled, so searching or filtering never selects hidden members
    const groupSelectableKeys = processedData
        .filter((row) => row.rowType !== CONST.DOMAIN.MEMBERS.ROW_TYPE.GROUP_HEADER && row.groupOrder === item.groupOrder && !row.disabled && !row.isSelectionDisabled)
        .map((row) => row.keyForList);
    const selectedKeySet = new Set(selectedKeys);
    const selectedInGroupCount = groupSelectableKeys.filter((key) => selectedKeySet.has(key)).length;
    const isGroupSelected = groupSelectableKeys.length > 0 && selectedInGroupCount === groupSelectableKeys.length;
    const isGroupIndeterminate = selectedInGroupCount > 0 && !isGroupSelected;

    const onToggleGroupSelection = () => {
        if (isGroupSelected) {
            const groupKeySet = new Set(groupSelectableKeys);
            onRowSelectionChange(selectedKeys.filter((key) => !groupKeySet.has(key)));
            return;
        }
        onRowSelectionChange([...selectedKeys, ...groupSelectableKeys.filter((key) => !selectedKeySet.has(key))]);
    };

    const groupCheckbox = selectionEnabled ? (
        <Checkbox
            isChecked={isGroupSelected}
            isIndeterminate={isGroupIndeterminate}
            disabled={groupSelectableKeys.length === 0}
            onPress={onToggleGroupSelection}
            sentryLabel={CONST.SENTRY_LABEL.DOMAIN.MEMBERS.GROUP_SELECT_ALL_CHECKBOX}
            accessibilityLabel={translate('workspace.common.selectAll')}
            containerStyle={styles.m0}
            style={styles.flex1}
        />
    ) : undefined;

    return (
        <Table.Row
            isGroupHeader
            interactive={false}
            rowIndex={rowIndex}
            accessibilityLabel={item.label}
            checkboxReplacementElement={groupCheckbox}
        >
            <View {...getCellAccessibilityProps(isTableSemanticsEnabled)}>
                <Text style={[styles.textMicroBoldSupporting, styles.lh14]}>{item.label}</Text>
            </View>
        </Table.Row>
    );
}

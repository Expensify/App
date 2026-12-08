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

import type {DomainMembersGroupHeaderRowData} from '.';

type DomainMembersTableGroupHeaderRowProps = {
    /** Data about the group header */
    item: DomainMembersGroupHeaderRowData;

    /** The index of the row relative to all other rows */
    rowIndex: number;

    /** Whether the table has selection enabled, so the group gets its own select-all checkbox */
    selectionEnabled?: boolean;

    /** Whether every row in this group is selected */
    isGroupSelected?: boolean;

    /** Whether some but not all rows in this group are selected */
    isGroupIndeterminate?: boolean;

    /** Selects or clears every row in this group */
    onToggleGroupSelection: () => void;
};

export default function DomainMembersTableGroupHeaderRow({
    item,
    rowIndex,
    selectionEnabled,
    isGroupSelected = false,
    isGroupIndeterminate = false,
    onToggleGroupSelection,
}: DomainMembersTableGroupHeaderRowProps) {
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const {shouldUseNarrowTableLayout} = useTableContext<DomainMembersGroupHeaderRowData>();

    const isTableSemanticsEnabled = shouldUseTableSemantics(shouldUseNarrowTableLayout);

    const groupCheckbox = selectionEnabled ? (
        <Checkbox
            isChecked={isGroupSelected}
            isIndeterminate={isGroupIndeterminate}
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

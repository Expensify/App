import type {DomainMemberBulkActionType, DropdownOption} from '@components/ButtonWithDropdownMenu/types';
import type {CompareItemsCallback, FilterConfig, IsItemInFilterCallback, IsItemInSearchCallback, TableColumn, TableData, TableHandle} from '@components/Table';
import Table, {composeTableListHeader} from '@components/Table';
import {useTableContext} from '@components/Table/TableContext';

import useDomainHighlightOnReturn from '@hooks/useDomainHighlightOnReturn';
import useLocalize from '@hooks/useLocalize';
import useResponsiveLayout from '@hooks/useResponsiveLayout';

import tokenizedSearch from '@libs/tokenizedSearch';

import {fontScale} from '@styles/typography';
import variables from '@styles/variables';

import CONST from '@src/CONST';
import type * as OnyxCommon from '@src/types/onyx/OnyxCommon';

import type {ListRenderItemInfo} from '@shopify/flash-list';

import React, {useEffect, useRef} from 'react';

import DomainMembersMergeRequestRow from './DomainMembersMergeRequestRow';
import DomainMembersTableGroupHeaderRow from './DomainMembersTableGroupHeaderRow';
import DomainMembersTableRow from './DomainMembersTableRow';

type DomainMembersTableColumnKey = 'member' | 'group' | 'actions';
type DomainMembersTableFilterKey = 'group';

type DomainMemberRowData = TableData & {
    accountID: number;
    login: string;
    name: string;
    email: string;
    groupName: string;
    errors?: OnyxCommon.Errors;
    pendingAction?: OnyxCommon.PendingAction;
    action: () => void;
    dismissError: () => void;
};

// The member rows are tagged with their row type and group order inside the table, so callers pass the plain member shape above.
type DomainMembersMemberRowData = DomainMemberRowData & {
    rowType: typeof CONST.DOMAIN.MEMBERS.ROW_TYPE.MEMBER;
    groupOrder: number;
};

type DomainMembersGroupHeaderRowData = TableData & {
    rowType: typeof CONST.DOMAIN.MEMBERS.ROW_TYPE.GROUP_HEADER;
    groupOrder: number;
    label: string;
};

type DomainMembersMergeRequestRowData = TableData & {
    rowType: typeof CONST.DOMAIN.MEMBERS.ROW_TYPE.MERGE_REQUEST;
    groupOrder: number;
    accountID: number;
    name: string;
    email: string;
    errors?: OnyxCommon.Errors;
    pendingAction?: OnyxCommon.PendingAction;
    approve: () => void;
    deny: () => void;
    dismissError: () => void;
};

type DomainMembersTableRowData = DomainMembersGroupHeaderRowData | DomainMembersMergeRequestRowData | DomainMembersMemberRowData;

type DomainMembersTableProps = {
    domainAccountID: number;
    members: DomainMemberRowData[];

    /** Pending account merge requests this admin may review, rendered above the member list. */
    mergeRequests?: DomainMembersMergeRequestRowData[];
    selectionEnabled: boolean;
    selectedKeys: string[];
    onRowSelectionChange: (selectedRowKeys: string[]) => void;
    shouldShowGroupColumn: boolean;
    filterConfig?: FilterConfig<DomainMembersTableFilterKey>;
    isItemInFilter?: IsItemInFilterCallback<DomainMemberRowData>;
    headerComponent?: React.ReactElement;

    /** The actions the selected members support, offered in the floating bar the wide layout shows while rows are selected. */
    bulkActionOptions?: Array<DropdownOption<DomainMemberBulkActionType>>;
};

/**
 * Clears stale group filter values when the filter is hidden or the selected group disappears from Onyx.
 */
function DomainMembersGroupFilterSync({shouldShowGroupFilter, groupOptionValuesKey}: {shouldShowGroupFilter: boolean; groupOptionValuesKey: string}) {
    const {activeFilters, tableMethods} = useTableContext<DomainMemberRowData, DomainMembersTableColumnKey>();
    const groupFilterValue = activeFilters.group;

    useEffect(() => {
        const activeGroupFilters = Array.isArray(groupFilterValue) ? groupFilterValue.filter((value): value is string => typeof value === 'string') : [];
        const groupOptionValues = groupOptionValuesKey ? groupOptionValuesKey.split(',') : [];

        if (!shouldShowGroupFilter) {
            if (activeGroupFilters.length > 0) {
                tableMethods.updateFilter({key: 'group', value: []});
            }
            return;
        }

        const validFilters = activeGroupFilters.filter((filter) => groupOptionValues.includes(filter));
        if (validFilters.length !== activeGroupFilters.length) {
            tableMethods.updateFilter({key: 'group', value: validFilters});
        }
    }, [shouldShowGroupFilter, groupOptionValuesKey, groupFilterValue, tableMethods]);

    return null;
}

export default function DomainMembersTable({
    domainAccountID,
    members,
    mergeRequests = [],
    selectionEnabled,
    selectedKeys,
    onRowSelectionChange,
    shouldShowGroupColumn,
    filterConfig,
    isItemInFilter,
    headerComponent,
    bulkActionOptions,
}: DomainMembersTableProps) {
    const {translate, localeCompare} = useLocalize();
    const {shouldUseNarrowLayout, isMediumScreenWidth} = useResponsiveLayout();
    const tableRef = useRef<TableHandle<DomainMembersTableRowData, DomainMembersTableColumnKey, DomainMembersTableFilterKey>>(null);
    useDomainHighlightOnReturn(domainAccountID, 'members', tableRef);

    const shouldUseNarrowTableLayout = shouldUseNarrowLayout || isMediumScreenWidth;
    const shouldShowGroupFilter = !!filterConfig;
    const groupOptionValuesKey = filterConfig?.group.options.map((option) => option.value).join(',') ?? '';
    const hasMergeRequests = mergeRequests.length > 0;
    const isEmpty = members.length === 0 && !hasMergeRequests;

    // The merge-request rows carry trailing Approve/Deny buttons, so the actions column must be wide enough to hold them.
    const actionsColumnWidth = hasMergeRequests ? variables.domainAdminsTableActionColumnWidth : variables.tableCaretColumnWidth;

    const domainMembersTableColumns: Array<TableColumn<DomainMembersTableColumnKey, DomainMembersTableRowData>> = [
        {
            key: 'member',
            label: translate('domain.members.title'),
            sortable: true,
            dynamicSizing: {
                // The cell stacks the member's name above their email, so whichever of the two renders wider decides the
                // column's width. Group headers span the row with their own label, so they don't size this column.
                getContentToMeasure: (item) =>
                    item.rowType === CONST.DOMAIN.MEMBERS.ROW_TYPE.GROUP_HEADER
                        ? []
                        : [
                              {text: item.name, fontSize: fontScale.text},
                              {text: item.email, fontSize: fontScale.label},
                          ],
                extraWidth: variables.tableMemberCellAvatarWidth,
                minWidth: variables.tableMemberColumnMinWidth,
            },
        },
        ...(shouldShowGroupColumn
            ? [
                  {
                      key: 'group' as const,
                      label: translate('common.group'),
                      sortable: true,
                      dynamicSizing: {
                          getContentToMeasure: (item: DomainMembersTableRowData) =>
                              item.rowType === CONST.DOMAIN.MEMBERS.ROW_TYPE.MEMBER && item.groupName ? [{text: item.groupName, fontSize: fontScale.text}] : [],
                      },
                  },
              ]
            : []),
        {
            key: 'actions',
            label: '',
            sortable: false,
            width: actionsColumnWidth,
        },
    ];

    const memberRows: DomainMembersMemberRowData[] = members.map((member) => ({
        ...member,
        rowType: CONST.DOMAIN.MEMBERS.ROW_TYPE.MEMBER,
        groupOrder: CONST.DOMAIN.MEMBERS.GROUP_ORDER.MEMBERS,
    }));

    const tableData: DomainMembersTableRowData[] = hasMergeRequests
        ? [
              {
                  keyForList: 'group-merge-requests',
                  rowType: CONST.DOMAIN.MEMBERS.ROW_TYPE.GROUP_HEADER,
                  groupOrder: CONST.DOMAIN.MEMBERS.GROUP_ORDER.MERGE_REQUESTS,
                  label: translate('domain.accountMergeRequests'),
                  isSelectionDisabled: true,
              },
              ...mergeRequests,
              {
                  keyForList: 'group-members',
                  rowType: CONST.DOMAIN.MEMBERS.ROW_TYPE.GROUP_HEADER,
                  groupOrder: CONST.DOMAIN.MEMBERS.GROUP_ORDER.MEMBERS,
                  label: translate('domain.members.title'),
                  isSelectionDisabled: true,
              },
              ...memberRows,
          ]
        : memberRows;

    const compareTableItems: CompareItemsCallback<DomainMembersTableRowData> = (item1, item2, activeSorting) => {
        if (item1.groupOrder !== item2.groupOrder) {
            return item1.groupOrder - item2.groupOrder;
        }
        if (item1.rowType === CONST.DOMAIN.MEMBERS.ROW_TYPE.GROUP_HEADER || item2.rowType === CONST.DOMAIN.MEMBERS.ROW_TYPE.GROUP_HEADER) {
            return 0;
        }

        const orderMultiplier = activeSorting.order === 'asc' ? 1 : -1;
        if (activeSorting.columnKey === 'group') {
            const groupName1 = item1.rowType === CONST.DOMAIN.MEMBERS.ROW_TYPE.MEMBER ? item1.groupName : '';
            const groupName2 = item2.rowType === CONST.DOMAIN.MEMBERS.ROW_TYPE.MEMBER ? item2.groupName : '';
            return localeCompare(groupName1, groupName2) * orderMultiplier;
        }

        return localeCompare(item1.name, item2.name) * orderMultiplier;
    };

    const isTableItemInSearch: IsItemInSearchCallback<DomainMembersTableRowData> = (item, searchValue) => {
        if (item.rowType === CONST.DOMAIN.MEMBERS.ROW_TYPE.GROUP_HEADER) {
            const groupRows = tableData.filter(
                (row): row is DomainMembersMergeRequestRowData | DomainMembersMemberRowData =>
                    row.rowType !== CONST.DOMAIN.MEMBERS.ROW_TYPE.GROUP_HEADER && row.groupOrder === item.groupOrder,
            );
            return tokenizedSearch(groupRows, searchValue, (option) => [option.name, option.email]).length > 0;
        }

        const results = tokenizedSearch([item], searchValue, (option) => [option.name, option.email]);
        return results.length > 0;
    };

    // The group filter targets members only, so headers and merge-request rows always pass.
    const isTableItemInFilter: IsItemInFilterCallback<DomainMembersTableRowData> | undefined = isItemInFilter
        ? (item, activeFilters) => (item.rowType === CONST.DOMAIN.MEMBERS.ROW_TYPE.MEMBER ? isItemInFilter(item, activeFilters) : true)
        : undefined;

    const selectedKeySet = new Set(selectedKeys);

    // Each group's own selectable rows, so a group header's checkbox can select or clear just that group, matching the master checkbox which skips disabled rows
    const getGroupRowKeys = (groupOrder: number) =>
        groupOrder === CONST.DOMAIN.MEMBERS.GROUP_ORDER.MERGE_REQUESTS
            ? mergeRequests.filter((request) => !request.disabled).map((request) => request.keyForList)
            : memberRows.filter((row) => !row.disabled).map((row) => row.keyForList);

    const toggleGroupSelection = (groupOrder: number) => {
        const groupRowKeys = getGroupRowKeys(groupOrder);
        const isGroupFullySelected = groupRowKeys.length > 0 && groupRowKeys.every((key) => selectedKeySet.has(key));
        if (isGroupFullySelected) {
            const groupKeySet = new Set(groupRowKeys);
            onRowSelectionChange(selectedKeys.filter((key) => !groupKeySet.has(key)));
            return;
        }
        onRowSelectionChange([...selectedKeys, ...groupRowKeys.filter((key) => !selectedKeySet.has(key))]);
    };

    const renderTableItem = ({item, index}: ListRenderItemInfo<DomainMembersTableRowData>) => {
        if (item.rowType === CONST.DOMAIN.MEMBERS.ROW_TYPE.GROUP_HEADER) {
            const groupRowKeys = getGroupRowKeys(item.groupOrder);
            const selectedInGroupCount = groupRowKeys.filter((key) => selectedKeySet.has(key)).length;
            const isGroupSelected = groupRowKeys.length > 0 && selectedInGroupCount === groupRowKeys.length;
            const isGroupIndeterminate = selectedInGroupCount > 0 && !isGroupSelected;
            return (
                <DomainMembersTableGroupHeaderRow
                    item={item}
                    rowIndex={index}
                    selectionEnabled={selectionEnabled}
                    isGroupSelected={isGroupSelected}
                    isGroupIndeterminate={isGroupIndeterminate}
                    onToggleGroupSelection={() => toggleGroupSelection(item.groupOrder)}
                />
            );
        }

        if (item.rowType === CONST.DOMAIN.MEMBERS.ROW_TYPE.MERGE_REQUEST) {
            return (
                <DomainMembersMergeRequestRow
                    item={item}
                    rowIndex={index}
                    shouldUseNarrowTableLayout={shouldUseNarrowTableLayout}
                    shouldShowGroupColumn={shouldShowGroupColumn}
                />
            );
        }

        return (
            <DomainMembersTableRow
                item={item}
                rowIndex={index}
                shouldUseNarrowTableLayout={shouldUseNarrowTableLayout}
                shouldShowGroupColumn={shouldShowGroupColumn}
            />
        );
    };

    const shouldShowTableControls = !isEmpty;
    const tableHeaderComponent = composeTableListHeader(headerComponent, shouldShowTableControls ? <Table.FilterBar label={translate('domain.members.findMember')} /> : undefined);

    return (
        <Table
            shouldUseDynamicColumns
            columnResizingID={CONST.TABLES.COLUMN_RESIZING_IDS.DOMAIN_MEMBERS}
            ref={tableRef}
            data={tableData}
            columns={domainMembersTableColumns}
            renderItem={renderTableItem}
            compareItems={compareTableItems}
            isItemInSearch={isTableItemInSearch}
            getItemType={(item) => item.rowType}
            initialSortColumn="member"
            title={translate('domain.members.title')}
            keyExtractor={(item) => item.keyForList}
            selectionEnabled={selectionEnabled}
            selectedKeys={selectedKeys}
            onRowSelectionChange={onRowSelectionChange}
            filters={filterConfig}
            isItemInFilter={isTableItemInFilter}
        >
            <Table.ListHeader>{tableHeaderComponent}</Table.ListHeader>
            {!isEmpty && (
                <DomainMembersGroupFilterSync
                    shouldShowGroupFilter={shouldShowGroupFilter}
                    groupOptionValuesKey={groupOptionValuesKey}
                />
            )}

            <Table.NoResultsState />
            <Table.Header />
            <Table.Body />
            {!!bulkActionOptions && <Table.BulkActionBar options={bulkActionOptions} />}
        </Table>
    );
}

export type {DomainMemberRowData, DomainMembersGroupHeaderRowData, DomainMembersMergeRequestRowData, DomainMembersTableColumnKey, DomainMembersTableFilterKey, DomainMembersTableRowData};

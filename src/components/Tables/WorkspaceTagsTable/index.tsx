import type {DropdownOption} from '@components/ButtonWithDropdownMenu/types';
import type {CompareItemsCallback, IsItemInSearchCallback, TableColumn, TableData} from '@components/Table';
import Table, {composeTableListHeader} from '@components/Table';
import type {TableEmptyStateProps} from '@components/Table/TableEmptyStates/TableEmptyState';

import useLocalize from '@hooks/useLocalize';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useThemeStyles from '@hooks/useThemeStyles';

import tokenizedSearch from '@libs/tokenizedSearch';
import type {AvatarSource} from '@libs/UserAvatarUtils';

import {fontScale} from '@styles/typography';
import variables from '@styles/variables';

import CONST from '@src/CONST';
import type * as OnyxCommon from '@src/types/onyx/OnyxCommon';
import type DeepValueOf from '@src/types/utils/DeepValueOf';

import type {ListRenderItemInfo} from '@shopify/flash-list';

import React from 'react';

import WorkspaceTagsTableRow from './WorkspaceTagsTableRow';

type WorkspaceTagTableColumnKey = 'name' | 'glCode' | 'approver' | 'tagCount' | 'enabled' | 'required' | 'actions';

type WorkspaceTagTableRowData = TableData & {
    value: string;
    name: string;
    orderWeight?: number;
    enabled: boolean;
    required?: boolean;
    glCode?: string;
    tagCount?: number;
    approverAvatar?: AvatarSource;
    approverAccountID?: number;
    approverDisplayName?: string;
    disabled?: boolean;
    errors?: OnyxCommon.Errors;
    pendingAction?: OnyxCommon.PendingAction;
    /** Whether the enabled toggle has an optimistic update in flight (shows a spinner on the Switch) */
    pending?: boolean;
    isLocked: boolean;
    isSwitchDisabled?: boolean;
    showEnabledSwitch: boolean;
    /** Only single-level tags opt in. */
    canEditName?: boolean;
    action: () => void;
    onToggleEnabled?: (enabled: boolean) => void;
    /** Provided only when `canEditName` is supported. */
    onRenameName?: (newName: string) => void;
    onClose: () => void;
};

type WorkspaceTagsTableProps = {
    tags: WorkspaceTagTableRowData[];
    selectionEnabled: boolean;
    selectedKeys: ReadonlySet<string>;
    onRowSelectionChange: (selectedRowKeys: ReadonlySet<string>) => void;
    isMultiLevelTags: boolean;
    hasDependentTags: boolean;
    shouldShowGLCodeColumn: boolean;
    shouldShowApproverColumn: boolean;
    emptyState: TableEmptyStateProps;
    headerComponent?: React.ReactElement;

    /** The actions the selected tags support, offered in the floating bar the wide layout shows while rows are selected. */
    bulkActionOptions?: Array<DropdownOption<DeepValueOf<typeof CONST.POLICY.BULK_ACTION_TYPES>>>;
};

export default function WorkspaceTagsTable({
    tags,
    emptyState,
    selectionEnabled,
    selectedKeys,
    onRowSelectionChange,
    isMultiLevelTags,
    hasDependentTags,
    shouldShowGLCodeColumn,
    shouldShowApproverColumn,
    headerComponent,
    bulkActionOptions,
}: WorkspaceTagsTableProps) {
    const styles = useThemeStyles();
    const {translate, localeCompare} = useLocalize();
    const {shouldUseNarrowLayout, isMediumScreenWidth} = useResponsiveLayout();

    const shouldUseNarrowTableLayout = shouldUseNarrowLayout || isMediumScreenWidth;
    const shouldShowTagCountColumn = isMultiLevelTags && !shouldUseNarrowTableLayout;
    const shouldShowEnabledColumn = !isMultiLevelTags;

    const tagTableColumns: Array<TableColumn<WorkspaceTagTableColumnKey, WorkspaceTagTableRowData>> = [
        {
            key: 'name',
            label: translate('common.name'),
            // Multi-level tag levels keep the order they were imported in, so they can't be re-sorted.
            sortable: !isMultiLevelTags,
            styling: {
                // editableCellHeader matches the padded name cell so the label and value share an edge.
                containerStyles: [styles.editableCellHeader],
            },
            dynamicSizing: {
                getContentToMeasure: (item) => [{text: item.name, fontSize: fontScale.text}],
                extraWidth: variables.editableCellChromeWidth,
            },
        },
        ...(shouldShowGLCodeColumn
            ? [
                  {
                      key: 'glCode' as const,
                      label: translate('workspace.tags.glCode'),
                      sortable: true,
                      dynamicSizing: {
                          getContentToMeasure: (item: WorkspaceTagTableRowData) => (item.glCode ? [{text: item.glCode, fontSize: fontScale.text}] : []),
                      },
                  },
              ]
            : []),
        ...(shouldShowApproverColumn
            ? [
                  {
                      key: 'approver' as const,
                      label: translate('common.approver'),
                      sortable: true,
                      dynamicSizing: {
                          getContentToMeasure: (item: WorkspaceTagTableRowData) => (item.approverDisplayName ? [{text: item.approverDisplayName, fontSize: fontScale.text}] : []),
                          extraWidth: variables.tableInlineAvatarCellWidth,
                      },
                  },
              ]
            : []),
        ...(shouldShowTagCountColumn
            ? [
                  {
                      key: 'tagCount' as const,
                      label: translate('common.count'),
                      sortable: false,
                      width: variables.workspaceTagsTableCountColumnWidth,
                  },
              ]
            : []),
        ...(shouldShowEnabledColumn
            ? [
                  {
                      key: 'enabled' as const,
                      label: translate('common.enabled'),
                      sortable: true,
                      width: variables.tableSwitchColumnWidth,
                      styling: {
                          alignment: CONST.SEARCH.TABLE_COLUMN_ALIGNMENT.END,
                      },
                  },
              ]
            : []),
        {
            key: 'actions',
            label: '',
            sortable: false,
            width: variables.tableCaretColumnWidth,
        },
    ];

    const compareItems: CompareItemsCallback<WorkspaceTagTableRowData> = (item1, item2, activeSorting) => {
        const orderMultiplier = activeSorting.order === 'asc' ? 1 : -1;

        if (activeSorting.columnKey === 'tagCount') {
            return ((item1.tagCount ?? 0) - (item2.tagCount ?? 0)) * orderMultiplier;
        }

        if (activeSorting.columnKey === 'approver') {
            const approver1 = item1.approverDisplayName ?? '';
            const approver2 = item2.approverDisplayName ?? '';
            return localeCompare(approver1, approver2) * orderMultiplier;
        }

        if (activeSorting.columnKey === 'enabled') {
            const enabled1 = item1.enabled ? 1 : 0;
            const enabled2 = item2.enabled ? 1 : 0;
            return (enabled1 - enabled2) * orderMultiplier;
        }

        if (activeSorting.columnKey === 'required') {
            const required1 = item1.required ? 1 : 0;
            const required2 = item2.required ? 1 : 0;
            return (required1 - required2) * orderMultiplier;
        }

        if (activeSorting.columnKey === 'glCode') {
            const glCode1 = item1.glCode ?? '';
            const glCode2 = item2.glCode ?? '';
            return localeCompare(glCode1, glCode2) * orderMultiplier;
        }

        if (hasDependentTags) {
            return ((item1.orderWeight ?? 0) - (item2.orderWeight ?? 0)) * orderMultiplier;
        }

        return localeCompare(item1.name, item2.name) * orderMultiplier;
    };

    const isItemInSearch: IsItemInSearchCallback<WorkspaceTagTableRowData> = (item, searchValue) => {
        const results = tokenizedSearch([item], searchValue, (option) => [option.name, option.value]);
        return results.length > 0;
    };

    const renderTagItem = ({item, index}: ListRenderItemInfo<WorkspaceTagTableRowData>) => (
        <WorkspaceTagsTableRow
            item={item}
            rowIndex={index}
            shouldUseNarrowTableLayout={shouldUseNarrowTableLayout}
            shouldShowGLCodeColumn={shouldShowGLCodeColumn}
            shouldShowApproverColumn={shouldShowApproverColumn}
            shouldShowTagCountColumn={shouldShowTagCountColumn}
        />
    );

    const searchBarComponent = <Table.FilterBar label={translate('workspace.tags.findTag')} />;
    const tableHeaderComponent = composeTableListHeader(headerComponent, searchBarComponent);

    return (
        <Table
            // useSorting reads initialSortColumn only on mount, so remount the table when switching between single- and multi-level tags.
            key={isMultiLevelTags ? 'multiLevelTags' : 'singleLevelTags'}
            shouldUseDynamicColumns
            columnResizingID={CONST.TABLES.COLUMN_RESIZING_IDS.WORKSPACE_TAGS}
            data={tags}
            // Without a sort column, multi-level tags keep their orderWeight (import) order from getTagLists.
            initialSortColumn={isMultiLevelTags ? undefined : 'name'}
            selectionEnabled={selectionEnabled}
            title={translate('workspace.common.tags')}
            columns={tagTableColumns}
            compareItems={compareItems}
            isItemInSearch={isItemInSearch}
            renderItem={renderTagItem}
            selectedKeys={selectedKeys}
            keyExtractor={(tag) => tag.keyForList}
            onRowSelectionChange={onRowSelectionChange}
        >
            <Table.ListHeader>{tableHeaderComponent}</Table.ListHeader>
            <Table.EmptyState {...emptyState} />
            <Table.NoResultsState />
            <Table.Header />
            <Table.Body />
            {!!bulkActionOptions && <Table.BulkActionBar options={bulkActionOptions} />}
        </Table>
    );
}

export type {WorkspaceTagTableRowData};

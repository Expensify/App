import type {DropdownOption} from '@components/ButtonWithDropdownMenu/types';
import type {EmptyStateButton} from '@components/EmptyStateComponent/types';
import type {CompareItemsCallback, IsItemInSearchCallback, TableColumn, TableData, TableHandle} from '@components/Table';
import Table, {composeTableListHeader} from '@components/Table';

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

import WorkspaceCategoriesTableRow from './WorkspaceCategoriesTableRow';

type WorkspaceCategoryTableColumnKey = 'name' | 'glCode' | 'payrollCode' | 'approver' | 'enabled' | 'actions';

type WorkspaceCategoryTableRowData = TableData & {
    name: string;
    glCode?: string;
    payrollCode?: string;
    enabled: boolean;
    approverAvatar?: AvatarSource;
    approverAccountID?: number;
    approverDisplayName?: string;
    disabled: boolean;
    errors?: OnyxCommon.Errors;
    pendingAction?: OnyxCommon.PendingAction;
    isLocked: boolean;
    canEditName: boolean;
    action: () => void;
    dismissError: () => void;
    onToggleEnabled: (enabled: boolean) => void;
    onRenameName: (newName: string) => void;
};

type WorkspaceCategoriesTableProps = {
    ref?: React.Ref<TableHandle<WorkspaceCategoryTableRowData, WorkspaceCategoryTableColumnKey, string>> | undefined;
    categories: WorkspaceCategoryTableRowData[];
    selectionEnabled: boolean;
    shouldShowGLCodeColumn: boolean;
    shouldShowPayrollCodeColumn: boolean;
    shouldShowApproverColumn: boolean;
    selectedKeys: ReadonlySet<string>;
    emptyStateSubtitleText: React.ReactNode;
    emptyStateButtons: EmptyStateButton[] | undefined;
    onRowSelectionChange: (selectedRowKeys: ReadonlySet<string>) => void;
    headerComponent?: React.ReactElement;

    /** The actions the selected categories support, offered in the floating bar the wide layout shows while rows are selected. */
    bulkActionOptions?: Array<DropdownOption<DeepValueOf<typeof CONST.POLICY.BULK_ACTION_TYPES>>>;
};

export default function WorkspaceCategoriesTable({
    ref,
    categories,
    selectedKeys,
    selectionEnabled,
    shouldShowGLCodeColumn,
    shouldShowPayrollCodeColumn,
    shouldShowApproverColumn,
    emptyStateSubtitleText,
    emptyStateButtons,
    onRowSelectionChange,
    headerComponent,
    bulkActionOptions,
}: WorkspaceCategoriesTableProps) {
    const styles = useThemeStyles();
    const {translate, localeCompare} = useLocalize();
    const {shouldUseNarrowLayout, isMediumScreenWidth} = useResponsiveLayout();

    const categoryTableColumns: Array<TableColumn<WorkspaceCategoryTableColumnKey, WorkspaceCategoryTableRowData>> = [
        {
            key: 'name',
            label: translate('common.name'),
            sortable: true,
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
                      label: translate('workspace.categories.glCode'),
                      sortable: true,
                      dynamicSizing: {
                          getContentToMeasure: (item: WorkspaceCategoryTableRowData) => (item.glCode ? [{text: item.glCode, fontSize: fontScale.text}] : []),
                      },
                  },
              ]
            : []),
        ...(shouldShowPayrollCodeColumn
            ? [
                  {
                      key: 'payrollCode' as const,
                      label: translate('workspace.categories.payrollCode'),
                      sortable: true,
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
                          // The row only renders the approver, avatar included, when it has both a name and an account.
                          getContentToMeasure: (item: WorkspaceCategoryTableRowData) =>
                              item.approverDisplayName && item.approverAccountID ? [{text: item.approverDisplayName, fontSize: fontScale.text}] : [],
                          extraWidth: variables.tableInlineAvatarCellWidth,
                      },
                  },
              ]
            : []),
        {
            key: 'enabled',
            label: translate('common.enabled'),
            sortable: true,
            width: variables.tableSwitchColumnWidth,
            styling: {
                alignment: CONST.SEARCH.TABLE_COLUMN_ALIGNMENT.END,
            },
        },
        {
            key: 'actions',
            label: '',
            sortable: false,
            width: variables.tableCaretColumnWidth,
        },
    ];

    const compareItems: CompareItemsCallback<WorkspaceCategoryTableRowData> = (item1, item2, activeSorting) => {
        const orderMultiplier = activeSorting.order === 'asc' ? 1 : -1;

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

        if (activeSorting.columnKey === 'glCode') {
            const glCode1 = item1.glCode ?? '';
            const glCode2 = item2.glCode ?? '';
            return localeCompare(glCode1, glCode2) * orderMultiplier;
        }

        if (activeSorting.columnKey === 'payrollCode') {
            const payrollCode1 = item1.payrollCode ?? '';
            const payrollCode2 = item2.payrollCode ?? '';
            return localeCompare(payrollCode1, payrollCode2) * orderMultiplier;
        }

        return localeCompare(item1.name, item2.name) * orderMultiplier;
    };

    const isItemInSearch: IsItemInSearchCallback<WorkspaceCategoryTableRowData> = (item, searchValue) => {
        const searchLower = searchValue.toLowerCase();
        const results = tokenizedSearch([item], searchLower, (option) => [option.name, option.glCode ?? '', option.payrollCode ?? '']);
        return results.length > 0;
    };

    const renderCategoryItem = ({item, index}: ListRenderItemInfo<WorkspaceCategoryTableRowData>) => (
        <WorkspaceCategoriesTableRow
            item={item}
            rowIndex={index}
            shouldShowGLCodeColumn={shouldShowGLCodeColumn}
            shouldShowPayrollCodeColumn={shouldShowPayrollCodeColumn}
            shouldShowApproverColumn={shouldShowApproverColumn}
            shouldUseNarrowTableLayout={shouldUseNarrowLayout || isMediumScreenWidth}
        />
    );

    const searchBarComponent = <Table.FilterBar label={translate('workspace.categories.findCategory')} />;
    const tableHeaderComponent = composeTableListHeader(headerComponent, searchBarComponent);

    return (
        <Table
            ref={ref}
            shouldUseDynamicColumns
            columnResizingID={CONST.TABLES.COLUMN_RESIZING_IDS.WORKSPACE_CATEGORIES}
            data={categories}
            initialSortColumn="name"
            selectionEnabled={selectionEnabled}
            title={translate('workspace.common.categories')}
            columns={categoryTableColumns}
            compareItems={compareItems}
            isItemInSearch={isItemInSearch}
            renderItem={renderCategoryItem}
            selectedKeys={selectedKeys}
            keyExtractor={(category) => category.keyForList}
            onRowSelectionChange={onRowSelectionChange}
        >
            <Table.ListHeader>{tableHeaderComponent}</Table.ListHeader>
            <Table.EmptyState
                title={translate('workspace.categories.emptyCategories.title')}
                subtitleText={emptyStateSubtitleText}
                headerStyles={styles.emptyStateCardIllustrationContainer}
                buttons={emptyStateButtons}
            />
            <Table.NoResultsState />
            <Table.Header />
            <Table.Body />
            {!!bulkActionOptions && <Table.BulkActionBar options={bulkActionOptions} />}
        </Table>
    );
}

export type {WorkspaceCategoryTableColumnKey, WorkspaceCategoryTableRowData};

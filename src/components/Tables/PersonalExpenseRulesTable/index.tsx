import type {DropdownOption} from '@components/ButtonWithDropdownMenu/types';
import type {CompareItemsCallback, IsItemInSearchCallback, TableColumn, TableData} from '@components/Table';
import Table, {composeTableListHeader} from '@components/Table';

import {useIsAppLoadPending} from '@hooks/useInFlightRequests';
import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useResponsiveLayout from '@hooks/useResponsiveLayout';

import {clearDraftRule} from '@libs/actions/User';
import Navigation from '@libs/Navigation/Navigation';
import tokenizedSearch from '@libs/tokenizedSearch';

import {fontScale} from '@styles/typography';
import variables from '@styles/variables';

import CONST from '@src/CONST';
import ROUTES from '@src/ROUTES';
import type {Errors, PendingAction} from '@src/types/onyx/OnyxCommon';
import type DeepValueOf from '@src/types/utils/DeepValueOf';

import type {ListRenderItemInfo} from '@shopify/flash-list';

import React from 'react';

import PersonalExpenseRulesTableRow from './PersonalExpenseRulesTableRow';

type PersonalExpenseRulesTableColumnKey = 'merchant' | 'changes' | 'actions';

type PersonalExpenseRuleRowData = TableData & {
    merchant: string;
    changes: string;
    pendingAction?: PendingAction;
    errors?: Errors;
    dismissError: () => void;
    action: () => void;
};

type PersonalExpenseRulesTableProps = {
    headerComponent?: React.ReactElement;
    personalExpenseRules: PersonalExpenseRuleRowData[];
    selectedKeys: ReadonlySet<string>;
    onRowSelectionChange: (selectedRowKeys: ReadonlySet<string>) => void;

    /** The actions the selected rules support, offered in the floating bar the wide layout shows while rows are selected. */
    bulkActionOptions?: Array<DropdownOption<DeepValueOf<typeof CONST.EXPENSE_RULES.BULK_ACTION_TYPES>>>;
};

export default function PersonalExpenseRulesTable({headerComponent, personalExpenseRules, selectedKeys, onRowSelectionChange, bulkActionOptions}: PersonalExpenseRulesTableProps) {
    const {translate, localeCompare} = useLocalize();
    const isAppLoadPending = useIsAppLoadPending();
    const icons = useMemoizedLazyExpensifyIcons(['Plus']);
    const {shouldUseNarrowLayout, isMediumScreenWidth} = useResponsiveLayout();

    const personalExpenseRulesTableColumns: Array<TableColumn<PersonalExpenseRulesTableColumnKey, PersonalExpenseRuleRowData>> = [
        {
            key: 'merchant',
            label: translate('common.merchant'),
            sortable: true,
            dynamicSizing: {
                getContentToMeasure: (item) => [{text: item.merchant, fontSize: fontScale.text}],
            },
        },
        {
            key: 'changes',
            label: translate('common.change'),
            sortable: true,
            dynamicSizing: {
                getContentToMeasure: (item) => [{text: item.changes, fontSize: fontScale.text}],
            },
        },
        {
            key: 'actions',
            label: '',
            sortable: false,
            width: variables.tableCaretColumnWidth,
        },
    ];

    const compareItems: CompareItemsCallback<PersonalExpenseRuleRowData> = (item1, item2, activeSorting) => {
        const orderMultiplier = activeSorting.order === 'asc' ? 1 : -1;

        if (activeSorting.columnKey === 'changes') {
            return localeCompare(item1.changes, item2.changes) * orderMultiplier;
        }

        if (activeSorting.columnKey === 'merchant') {
            return localeCompare(item1.merchant, item2.merchant) * orderMultiplier;
        }

        return localeCompare(item1.merchant, item2.merchant) * orderMultiplier;
    };

    const isItemInSearch: IsItemInSearchCallback<PersonalExpenseRuleRowData> = (item, searchValue) => {
        const searchLower = searchValue.toLowerCase();
        const results = tokenizedSearch([item], searchLower, (option) => [option.merchant, option.changes]);
        return results.length > 0;
    };

    const renderPersonalExpenseRuleItem = ({item, index}: ListRenderItemInfo<PersonalExpenseRuleRowData>) => (
        <PersonalExpenseRulesTableRow
            item={item}
            rowIndex={index}
            shouldUseNarrowTableLayout={shouldUseNarrowLayout || isMediumScreenWidth}
        />
    );

    const navigateToNewRulePage = () => {
        clearDraftRule();
        Navigation.navigate(ROUTES.SETTINGS_RULES_ADD.getRoute());
    };

    const searchBarComponent = <Table.FilterBar label={translate('expenseRulesPage.findRule')} />;
    const tableHeaderComponent = composeTableListHeader(headerComponent, searchBarComponent);

    return (
        <Table
            shouldUseDynamicColumns
            columnResizingID={CONST.TABLES.COLUMN_RESIZING_IDS.PERSONAL_EXPENSE_RULES}
            selectionEnabled
            title={translate('expenseRulesPage.title')}
            initialSortColumn="merchant"
            data={personalExpenseRules}
            selectedKeys={selectedKeys}
            columns={personalExpenseRulesTableColumns}
            compareItems={compareItems}
            isItemInSearch={isItemInSearch}
            renderItem={renderPersonalExpenseRuleItem}
            onRowSelectionChange={onRowSelectionChange}
            keyExtractor={(rule) => rule.keyForList}
        >
            <Table.ListHeader>{tableHeaderComponent}</Table.ListHeader>
            <Table.EmptyState
                title={translate('expenseRulesPage.emptyRules.title')}
                subtitle={translate('expenseRulesPage.emptyRules.subtitle')}
                buttons={[
                    {
                        buttonVariant: CONST.BUTTON_VARIANT.SUCCESS,
                        buttonAction: navigateToNewRulePage,
                        isDisabled: isAppLoadPending,
                        icon: icons.Plus,
                        buttonText: translate('expenseRulesPage.newRule'),
                        sentryLabel: CONST.SENTRY_LABEL.EXPENSE_RULES.EMPTY_STATE_NEW_RULE,
                    },
                ]}
            />
            <Table.NoResultsState />
            <Table.Header />
            <Table.Body />
            {!!bulkActionOptions && <Table.BulkActionBar options={bulkActionOptions} />}
        </Table>
    );
}

export type {PersonalExpenseRuleRowData};

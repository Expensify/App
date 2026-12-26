/** Covers section visibility and row order when domain member filters, sorting and table search are combined. */
import {act, render, renderHook} from '@testing-library/react-native';

import {LocaleContextProvider} from '@components/LocaleContextProvider';
import Table from '@components/Table';
import type * as TableModule from '@components/Table';
import useFiltering from '@components/Table/middlewares/filtering';
import useSearching from '@components/Table/middlewares/searching';
import type {TableHandle, TableProps} from '@components/Table/types';
import DomainMembersTable from '@components/Tables/DomainMembersTable';
import type {DomainMemberRowData, DomainMembersMergeRequestRowData, DomainMembersTableColumnKey, DomainMembersTableRowData} from '@components/Tables/DomainMembersTable';

import CONST from '@src/CONST';
import IntlStore from '@src/languages/IntlStore';
import ONYXKEYS from '@src/ONYXKEYS';

import type * as NativeNavigation from '@react-navigation/native';

import React from 'react';
import Onyx from 'react-native-onyx';

jest.mock('@hooks/useDomainHighlightOnReturn', () => ({__esModule: true, default: jest.fn()}));
jest.mock('@hooks/useMobileSelectionMode', () => ({__esModule: true, default: () => false}));
jest.mock('@react-navigation/native', () => ({...jest.requireActual<typeof NativeNavigation>('@react-navigation/native'), useIsFocused: () => true}));
jest.mock('@components/Table', () => {
    const actual = jest.requireActual<typeof TableModule>('@components/Table');
    return {
        ...actual,
        __esModule: true,
        default: Object.assign(
            jest.fn(() => null),
            actual.default,
        ),
    };
});

const MEMBERS: DomainMemberRowData[] = [
    {keyForList: '1', accountID: 1, login: 'alice@example.com', name: 'Alice', email: 'alice@example.com', groupName: 'Employees', action: jest.fn(), dismissError: jest.fn()},
    {keyForList: '2', accountID: 2, login: 'bob@example.com', name: 'Bob', email: 'bob@example.com', groupName: 'Contractors', action: jest.fn(), dismissError: jest.fn()},
];
const MERGE_REQUESTS: DomainMembersMergeRequestRowData[] = [
    {
        keyForList: 'merge-request-3',
        rowType: CONST.DOMAIN.MEMBERS.ROW_TYPE.MERGE_REQUEST,
        groupOrder: CONST.DOMAIN.MEMBERS.GROUP_ORDER.MERGE_REQUESTS,
        accountID: 3,
        name: 'Charlie',
        email: 'charlie@example.com',
        approve: jest.fn(),
        deny: jest.fn(),
        dismissError: jest.fn(),
    },
];

function isDomainMembersTableProps(value: unknown): value is TableProps<DomainMembersTableRowData> {
    return !!value && typeof value === 'object' && 'data' in value;
}

describe('DomainMembersTable section visibility', () => {
    beforeEach(async () => {
        jest.clearAllMocks();
        await act(async () => {
            await Onyx.set(ONYXKEYS.NVP_PREFERRED_LOCALE, CONST.LOCALES.EN);
            await IntlStore.load(CONST.LOCALES.EN);
        });
    });

    it.each([
        {searchString: 'Bob', group: 'Employees', expectedKeys: []},
        {searchString: 'Alice', group: 'Employees', expectedKeys: ['group-members', '1']},
        {searchString: 'Charlie', group: 'Employees', expectedKeys: ['group-merge-requests', 'merge-request-3']},
        {searchString: '', group: 'Empty group', expectedKeys: ['group-merge-requests', 'merge-request-3']},
    ])('keeps only sections with visible rows when searching "$searchString" in "$group"', ({searchString, group, expectedKeys}) => {
        // Given pending requests and members from different security groups
        render(
            <LocaleContextProvider>
                <DomainMembersTable
                    domainAccountID={123}
                    members={MEMBERS}
                    mergeRequests={MERGE_REQUESTS}
                    selectionEnabled
                    selectedKeys={[]}
                    onRowSelectionChange={jest.fn()}
                    shouldShowGroupColumn
                    filterConfig={{group: {label: 'Group', options: [{label: group, value: group}]}}}
                    isItemInFilter={(item, values) => values.length === 0 || values.includes(item.groupName)}
                />
            </LocaleContextProvider>,
        );
        const props = jest.mocked(Table).mock.lastCall?.[0];
        if (!isDomainMembersTableProps(props)) {
            throw new Error('The members table was not rendered');
        }
        const {result} = renderHook(() => ({
            filtering: useFiltering({filters: props.filters, isItemInFilter: props.isItemInFilter}),
            searching: useSearching({isItemInSearch: props.isItemInSearch}),
        }));

        // When Table applies its group filter before searching
        act(() => {
            result.current.filtering.methods.updateFilter({key: 'group', value: [group]});
            result.current.searching.methods.updateSearchString(searchString);
        });
        const filteredData = result.current.filtering.middleware(props.data ?? []);
        const searchedData = result.current.searching.middleware(filteredData);

        // Then no orphaned headers prevent the table from showing its no-results state
        expect(searchedData.map((row) => row.keyForList)).toEqual(expectedKeys);
    });

    it('keeps each header above its sorted matches and does not sort again while searching', () => {
        // Given enough rows in both sections, with Ann and Bob alternating in reverse number order, so the sort has to merge several runs
        const names = Array.from({length: 100}, (_, index) => `${index % 2 ? 'Bob' : 'Ann'} ${String(index).padStart(3, '0')}`).reverse();
        const members = names.map((name, index) => ({...MEMBERS[0], keyForList: `member ${name}`, accountID: index, name, email: 'member@example.com'}));
        const mergeRequests = names.map((name, index) => ({...MERGE_REQUESTS[0], keyForList: `request ${name}`, accountID: index, name, email: 'request@example.com'}));
        render(
            <LocaleContextProvider>
                <DomainMembersTable
                    domainAccountID={123}
                    members={members}
                    mergeRequests={mergeRequests}
                    selectionEnabled
                    selectedKeys={[]}
                    onRowSelectionChange={jest.fn()}
                    shouldShowGroupColumn
                />
            </LocaleContextProvider>,
        );
        const props = jest.mocked(Table).mock.lastCall?.[0];
        if (!isDomainMembersTableProps(props) || !props.compareItems) {
            throw new Error('The members table was not rendered');
        }
        const compareItems = jest.fn(props.compareItems);
        const {default: ActualTable} = jest.requireActual<typeof TableModule>('@components/Table');
        const tableRef = React.createRef<TableHandle<DomainMembersTableRowData, DomainMembersTableColumnKey>>();
        render(
            <ActualTable
                ref={tableRef}
                data={props.data}
                columns={props.columns}
                renderItem={props.renderItem}
                compareItems={compareItems}
                isItemInSearch={props.isItemInSearch}
                initialSortColumn="member"
            />,
        );
        const getRowKeys = () => tableRef.current?.getProcessedData().map((row) => row.keyForList);
        const annNames = names.filter((name) => name.startsWith('Ann')).reverse();
        compareItems.mockClear();

        // When the admin types one letter at a time, because each keystroke renders the table again and must not sort it again
        for (const searchString of ['a', 'an', 'ann']) {
            act(() => tableRef.current?.updateSearchString(searchString));
        }

        // Then search only narrows the sorted list: matches stay under their own header and no rows are compared again
        expect(getRowKeys()).toEqual(['group-merge-requests', ...annNames.map((name) => `request ${name}`), 'group-members', ...annNames.map((name) => `member ${name}`)]);
        expect(compareItems).not.toHaveBeenCalled();

        // When the sort order is reversed during the search, so sorting runs again while a search is active
        act(() => tableRef.current?.toggleColumnSorting('member'));

        // Then each header stays above its section, because search must take its order from the new sort
        const descendingNames = [...annNames].reverse();
        expect(getRowKeys()).toEqual(['group-merge-requests', ...descendingNames.map((name) => `request ${name}`), 'group-members', ...descendingNames.map((name) => `member ${name}`)]);
    });
});

/** Covers section visibility when domain member filters and table search are combined. */
import {act, render, renderHook} from '@testing-library/react-native';

import {LocaleContextProvider} from '@components/LocaleContextProvider';
import Table from '@components/Table';
import type * as TableModule from '@components/Table';
import useFiltering from '@components/Table/middlewares/filtering';
import useSearching from '@components/Table/middlewares/searching';
import type {TableProps} from '@components/Table/types';
import DomainMembersTable from '@components/Tables/DomainMembersTable';
import type {DomainMemberRowData, DomainMembersMergeRequestRowData, DomainMembersTableRowData} from '@components/Tables/DomainMembersTable';

import CONST from '@src/CONST';
import IntlStore from '@src/languages/IntlStore';
import ONYXKEYS from '@src/ONYXKEYS';

import React from 'react';
import Onyx from 'react-native-onyx';

jest.mock('@hooks/useDomainHighlightOnReturn', () => ({__esModule: true, default: jest.fn()}));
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
                    selectedKeys={new Set()}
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
});

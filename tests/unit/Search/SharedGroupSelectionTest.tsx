import {act, renderHook} from '@testing-library/react-native';

import {useSearchRowSelectionActions, useSearchSelectionActions, useSearchSelectionContext, useSearchShiftRangeGroups} from '@components/Search/SearchContext';
import {SearchContextProvider} from '@components/Search/SearchContextProvider';
import type {TransactionCategoryGroupListItemType, TransactionListItemType} from '@components/Search/SearchList/ListItem/types';
import SearchWriteActionsProvider from '@components/Search/SearchWriteActionsProvider';
import {
    getCheckedGroupCount,
    getExclusionsCountedOnce,
    getGroupCheckboxState,
    getGroupKeysSelectedViaGroup,
    mergeRowsIntoPartlyLoadedGroups,
    uncheckRowsInGroupEntries,
} from '@components/Search/selectionBuilders';
import type {SelectedTransactionInfo, SelectedTransactions} from '@components/Search/types';

import type {SearchGroupKey} from '@libs/SearchUIUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {SearchResults, Transaction} from '@src/types/onyx';

import type * as ReactNavigation from '@react-navigation/native';
import type {OnyxCollection} from 'react-native-onyx';

import React from 'react';
import Onyx from 'react-native-onyx';

import {buildCategoryGroup, buildTransactionRow} from '../../utils/collections/searchListItems';
import createMock from '../../utils/createMock';
import waitForBatchedUpdatesWithAct from '../../utils/waitForBatchedUpdatesWithAct';

jest.mock('@react-navigation/native', () => ({
    ...jest.requireActual<typeof ReactNavigation>('@react-navigation/native'),
    useIsFocused: () => true,
    useRoute: jest.fn(() => ({key: 'search-test-route'})),
    useRootNavigationState: jest.fn(() => undefined),
    useNavigation: jest.fn(() => ({
        getState: jest.fn(() => undefined),
        addListener: jest.fn(() => jest.fn()),
        navigate: jest.fn(),
    })),
}));

const MISSING_CATEGORY_KEY: SearchGroupKey = `${CONST.SEARCH.GROUP_PREFIX}${CONST.VIOLATIONS.MISSING_CATEGORY}`;
const RECEIPT_REQUIRED_KEY: SearchGroupKey = `${CONST.SEARCH.GROUP_PREFIX}${CONST.VIOLATIONS.RECEIPT_REQUIRED}`;

/** X has both violations, so both groups list it. Y has only Missing category. */
const X_VIOLATIONS = [CONST.VIOLATIONS.MISSING_CATEGORY, CONST.VIOLATIONS.RECEIPT_REQUIRED];
const Y_VIOLATIONS = [CONST.VIOLATIONS.MISSING_CATEGORY];

/** A row as a group lists it once loaded, carrying the violation names its report saved when submitted. Both groups list X under the same key, as violation groups do. */
const buildRow = (key: 'X' | 'Y', selectionGroupKey: string) =>
    buildTransactionRow(key === 'X' ? 1 : 2, key, {
        currency: 'USD',
        amount: key === 'X' ? -5000 : -1000,
        report: {reportID: '11'},
        selectionGroupKey,
        // The violations were saved at submit time and have since been resolved, so the live list is empty while the groups still hold the expense
        violations: [],
        violationNames: key === 'X' ? X_VIOLATIONS : Y_VIOLATIONS,
    });

/** Receipt required's count in the search results, which grows when a new expense joins it. */
let receiptRequiredCount = 1;
/** Missing category's count in the search results, which falls when an expense leaves it and rises when one joins. */
let missingCategoryCount = 2;
let missingCategoryGroup: TransactionCategoryGroupListItemType;
let receiptRequiredGroup: TransactionCategoryGroupListItemType;

/** Builds both groups, loaded or collapsed. A collapsed group carries no rows, since violation groups load theirs only once expanded. */
function buildGroups({isMissingCategoryLoaded, isReceiptRequiredLoaded}: {isMissingCategoryLoaded: boolean; isReceiptRequiredLoaded: boolean}) {
    missingCategoryGroup = {
        ...buildCategoryGroup(MISSING_CATEGORY_KEY, isMissingCategoryLoaded ? [buildRow('X', MISSING_CATEGORY_KEY), buildRow('Y', MISSING_CATEGORY_KEY)] : []),
        count: missingCategoryCount,
        hasMoreTransactions: isMissingCategoryLoaded ? false : undefined,
    };
    receiptRequiredGroup = {
        ...buildCategoryGroup(RECEIPT_REQUIRED_KEY, isReceiptRequiredLoaded ? [buildRow('X', RECEIPT_REQUIRED_KEY)] : []),
        count: receiptRequiredCount,
        hasMoreTransactions: isReceiptRequiredLoaded ? false : undefined,
    };
}

/** Whether the search still returns Receipt required, which a refresh drops once no expense carries the violation. */
let hasReceiptRequiredGroup = true;

/** The transactions in Onyx, where deleting an expense marks it pending and removes it once the delete goes through. */
let onyxTransactions: OnyxCollection<Transaction>;

/** The groups' own figures as the search returns them, which count every expense in each group, loaded or not. */
function buildSearchData(): SearchResults['data'] {
    const data: SearchResults['data'] = {};
    data[MISSING_CATEGORY_KEY] = {violation: CONST.VIOLATIONS.MISSING_CATEGORY, count: missingCategoryCount, total: -6000, currency: 'USD'};
    if (hasReceiptRequiredGroup) {
        data[RECEIPT_REQUIRED_KEY] = {violation: CONST.VIOLATIONS.RECEIPT_REQUIRED, count: receiptRequiredCount, total: -5000, currency: 'USD'};
    }
    return data;
}

function SharedGroupsWrapper({children}: {children: React.ReactNode}) {
    const groups = [missingCategoryGroup, ...(hasReceiptRequiredGroup ? [receiptRequiredGroup] : [])];
    const data = buildSearchData();
    return (
        <SearchContextProvider>
            <SearchWriteActionsProvider
                filteredData={groups}
                renderedData={groups}
                totalSelectableItemsCount={3}
                searchResults={createMock<SearchResults>({data, search: {isLoading: false}})}
                searchHash={1}
                transactions={onyxTransactions}
                isMobileSelectionModeEnabled={false}
                type={CONST.SEARCH.DATA_TYPES.EXPENSE}
                areItemsGrouped
                isExpenseReportType={false}
                doGroupsShareExpenses
                isSearchResultsEmpty={false}
            >
                {children}
            </SearchWriteActionsProvider>
        </SearchContextProvider>
    );
}

const renderSelection = () =>
    renderHook(
        () => ({
            ...useSearchSelectionContext(),
            ...useSearchSelectionActions(),
            ...useSearchRowSelectionActions(),
            ...useSearchShiftRangeGroups(),
        }),
        {wrapper: SharedGroupsWrapper},
    );

type RenderedSelection = ReturnType<typeof renderSelection>;

async function toggleGroup(result: RenderedSelection['result'], group: TransactionCategoryGroupListItemType) {
    await act(async () => {
        result.current.toggle(group, group.transactions);
        await waitForBatchedUpdatesWithAct();
    });
}

async function toggleRow(result: RenderedSelection['result'], row: TransactionListItemType | undefined, shiftKey?: boolean) {
    if (!row) {
        throw new Error('Expected the group to list the row');
    }
    await act(async () => {
        result.current.toggle(row, undefined, shiftKey);
        await waitForBatchedUpdatesWithAct();
    });
}

/** Loads or collapses the groups and lets the selection catch up, as a refresh does. */
async function refresh(rerender: RenderedSelection['rerender'], groups: {isMissingCategoryLoaded: boolean; isReceiptRequiredLoaded: boolean}) {
    buildGroups(groups);
    rerender({});
    await act(async () => waitForBatchedUpdatesWithAct());
}

/** Whether a group's header checkbox shows as checked for the given selection. */
function isGroupChecked(selectedTransactions: SelectedTransactions, group: TransactionCategoryGroupListItemType) {
    return getGroupCheckboxState({
        groupKey: group.keyForList,
        children: group.transactions,
        selectedTransactions,
        excludedTransactions: {},
        areAllMatchingItemsSelected: false,
        groupCount: group.count,
    }).isSelectAllChecked;
}

/** Missing category's header checkbox for the given selection, read from the rows it shows, which a collapsed group has none of. */
function getMissingCategoryCheckboxState(selectedTransactions: SelectedTransactions) {
    return getGroupCheckboxState({
        groupKey: MISSING_CATEGORY_KEY,
        children: missingCategoryGroup.transactions,
        selectedTransactions,
        excludedTransactions: {},
        areAllMatchingItemsSelected: false,
        groupCount: missingCategoryCount,
        violation: CONST.VIOLATIONS.MISSING_CATEGORY,
    });
}

/** Receipt required's header checkbox for the given selection. */
function getReceiptRequiredCheckboxState(selectedTransactions: SelectedTransactions) {
    return getGroupCheckboxState({
        groupKey: RECEIPT_REQUIRED_KEY,
        children: receiptRequiredGroup.transactions,
        selectedTransactions,
        excludedTransactions: {},
        areAllMatchingItemsSelected: false,
        groupCount: receiptRequiredCount,
        violation: CONST.VIOLATIONS.RECEIPT_REQUIRED,
    });
}

/**
 * Checks Missing category while both groups are collapsed, expands Receipt required, which shows X checked through Missing category's violation, and
 * unchecks X there.
 */
async function checkMissingCategoryAndUncheckX() {
    buildGroups({isMissingCategoryLoaded: false, isReceiptRequiredLoaded: false});
    const rendered = renderSelection();
    await toggleGroup(rendered.result, missingCategoryGroup);
    await refresh(rendered.rerender, {isMissingCategoryLoaded: false, isReceiptRequiredLoaded: true});
    expect(rendered.result.current.selectedTransactions.X?.isSelected).toBe(true);
    await toggleRow(rendered.result, receiptRequiredGroup.transactions.at(0));
    return rendered;
}

/**
 * Checks Missing category while both groups are collapsed, then loads Receipt required listing X and Y, so both are checked through Missing category's
 * claim, and unchecks X there.
 */
async function checkMissingCategoryAndUncheckXListedWithY() {
    receiptRequiredCount = 2;
    buildGroups({isMissingCategoryLoaded: false, isReceiptRequiredLoaded: false});
    const rendered = renderSelection();
    await toggleGroup(rendered.result, missingCategoryGroup);
    buildGroups({isMissingCategoryLoaded: false, isReceiptRequiredLoaded: true});
    receiptRequiredGroup = {...receiptRequiredGroup, transactions: [buildRow('X', RECEIPT_REQUIRED_KEY), buildRow('Y', RECEIPT_REQUIRED_KEY)]};
    rendered.rerender({});
    await act(async () => waitForBatchedUpdatesWithAct());
    expect(rendered.result.current.selectedTransactions.Y).toEqual(expect.objectContaining({isSelected: true, groupKey: MISSING_CATEGORY_KEY}));
    await toggleRow(rendered.result, receiptRequiredGroup.transactions.at(0));
    return rendered;
}

/**
 * Checks Missing category while collapsed, unchecks X under Receipt required and checks it again, so X is checked on its own and carries Missing
 * category's check.
 */
async function checkXOnItsOwnUnderCheckedMissingCategory() {
    const rendered = await checkMissingCategoryAndUncheckX();
    await toggleRow(rendered.result, receiptRequiredGroup.transactions.at(0));
    expect(rendered.result.current.selectedTransactions.X).toEqual(
        expect.objectContaining({groupKey: RECEIPT_REQUIRED_KEY, otherGroupChecks: {[MISSING_CATEGORY_KEY]: {claimedGroupCount: 2}}}),
    );
    expect(rendered.result.current.selectedTransactions.X?.isSelectedViaGroup).toBeFalsy();
    return rendered;
}

/**
 * Checks Missing category, which holds a third expense, while it's collapsed, unchecks X under Receipt required, then collapses Receipt required and starts
 * deleting X, which marks its Onyx copy pending.
 */
async function checkMissingCategoryUncheckXAndStartDeletingIt() {
    missingCategoryCount = 3;
    const rendered = await checkMissingCategoryAndUncheckX();
    const deletedTransaction = rendered.result.current.selectedTransactions[MISSING_CATEGORY_KEY]?.uncheckedRows?.X?.transaction;
    if (!deletedTransaction) {
        throw new Error('Expected Missing category to list X as unchecked');
    }
    onyxTransactions = {[`${ONYXKEYS.COLLECTION.TRANSACTION}${deletedTransaction.transactionID}`]: {...deletedTransaction, pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE}};
    await refresh(rendered.rerender, {isMissingCategoryLoaded: false, isReceiptRequiredLoaded: false});
    return {...rendered, deletedTransaction};
}

/** Checks both loaded groups whole through Select all. Checking one header already checks X in the other group, so a click on the other header would uncheck it. */
async function checkBothLoadedGroups(result: RenderedSelection['result']) {
    await act(async () => {
        result.current.toggleAll();
        await waitForBatchedUpdatesWithAct();
    });
}

/** Checks both groups while collapsed, when neither header can tell that they share X. */
async function checkBothCollapsedGroups() {
    buildGroups({isMissingCategoryLoaded: false, isReceiptRequiredLoaded: false});
    const rendered = renderSelection();
    await toggleGroup(rendered.result, missingCategoryGroup);
    await toggleGroup(rendered.result, receiptRequiredGroup);
    return rendered;
}

describe('Selecting violation groups that share an expense', () => {
    beforeAll(() => Onyx.init({keys: ONYXKEYS}));

    beforeEach(async () => {
        receiptRequiredCount = 1;
        missingCategoryCount = 2;
        buildGroups({isMissingCategoryLoaded: true, isReceiptRequiredLoaded: true});
        hasReceiptRequiredGroup = true;
        onyxTransactions = undefined;
        await act(async () => {
            await Onyx.clear();
            await waitForBatchedUpdatesWithAct();
        });
    });

    it('records every group checked through its header on the shared expense, each at its own count', async () => {
        // Given both groups loaded
        const {result} = renderSelection();

        // When both groups are checked whole
        await checkBothLoadedGroups(result);

        // Then X records both checks, each with its group's count since the groups' sizes differ, and the keys stay transaction IDs
        const entry = result.current.selectedTransactions.X;
        expect(entry).toEqual(expect.objectContaining({groupKey: RECEIPT_REQUIRED_KEY, isSelectedViaGroup: true, claimedGroupCount: 1}));
        expect(entry?.otherGroupChecks).toEqual({[MISSING_CATEGORY_KEY]: {claimedGroupCount: 2}});
        expect(Object.keys(result.current.selectedTransactions).sort()).toEqual(['X', 'Y']);
        expect(getGroupKeysSelectedViaGroup(result.current.selectedTransactions).sort()).toEqual([MISSING_CATEGORY_KEY, RECEIPT_REQUIRED_KEY].sort());
    });

    it('unchecks every expense in a group whose header is unchecked, keeping the other expenses of another checked group', async () => {
        // Given both groups checked whole
        const {result} = renderSelection();
        await checkBothLoadedGroups(result);

        // When Receipt required's header is unchecked
        await toggleGroup(result, receiptRequiredGroup);

        // Then X unchecks, since a header always matches its expenses, and Missing category reads partly checked through Y, which is checked on its own so
        // that an export doesn't take the whole group with X in it
        expect(result.current.selectedTransactions.X).toBeUndefined();
        expect(result.current.selectedTransactions.Y).toEqual(expect.objectContaining({isSelected: true, isSelectedViaGroup: false}));
        expect(getReceiptRequiredCheckboxState(result.current.selectedTransactions)).toEqual({isSelectAllChecked: false, isIndeterminate: false});
        expect(getMissingCategoryCheckboxState(result.current.selectedTransactions)).toEqual({isSelectAllChecked: false, isIndeterminate: true});
        expect(getGroupKeysSelectedViaGroup(result.current.selectedTransactions)).toEqual([]);
    });

    it('unchecks an expense out of a checked collapsed group when the header of another group that lists it is unchecked', async () => {
        // Given Missing category checked while collapsed, which checks X under Receipt required
        buildGroups({isMissingCategoryLoaded: false, isReceiptRequiredLoaded: true});
        const {result} = renderSelection();
        await toggleGroup(result, missingCategoryGroup);

        // Then Receipt required's header reads checked, since X is its only expense, though its own header was never clicked
        expect(getReceiptRequiredCheckboxState(result.current.selectedTransactions)).toEqual({isSelectAllChecked: true, isIndeterminate: false});

        // When Receipt required's header is unchecked
        await toggleGroup(result, receiptRequiredGroup);

        // Then X unchecks, and Missing category keeps its check on Y alone, so it reads partly checked and its counts and exports leave X out
        expect(result.current.selectedTransactions.X).toBeUndefined();
        expect(getReceiptRequiredCheckboxState(result.current.selectedTransactions)).toEqual({isSelectAllChecked: false, isIndeterminate: false});
        expect(Object.keys(result.current.selectedTransactions[MISSING_CATEGORY_KEY]?.uncheckedRows ?? {})).toEqual(['X']);
        expect(getMissingCategoryCheckboxState(result.current.selectedTransactions)).toEqual({isSelectAllChecked: false, isIndeterminate: true});
    });

    it('unchecks an expense another loaded group was checked with when a collapsed group that holds it is unchecked', async () => {
        // Given Receipt required expanded and checked through its header, listing X and W, which Missing category doesn't hold
        receiptRequiredCount = 2;
        buildGroups({isMissingCategoryLoaded: false, isReceiptRequiredLoaded: true});
        const rowW = {...buildRow('Y', RECEIPT_REQUIRED_KEY), keyForList: 'W', transactionID: 'W', violationNames: [CONST.VIOLATIONS.RECEIPT_REQUIRED]};
        receiptRequiredGroup = {...receiptRequiredGroup, transactions: [buildRow('X', RECEIPT_REQUIRED_KEY), rowW]};
        const {result} = renderSelection();
        await toggleGroup(result, receiptRequiredGroup);

        // Then the collapsed Missing category reads partly checked, since it holds X by its violation
        expect(getMissingCategoryCheckboxState(result.current.selectedTransactions)).toEqual({isSelectAllChecked: false, isIndeterminate: true});

        // When Missing category's header is clicked, which unchecks a partly checked group
        await toggleGroup(result, missingCategoryGroup);

        // Then X unchecks, and W stays checked on its own, so Receipt required reads partly checked
        expect(Object.keys(result.current.selectedTransactions)).toEqual(['W']);
        expect(getMissingCategoryCheckboxState(result.current.selectedTransactions)).toEqual({isSelectAllChecked: false, isIndeterminate: false});
        expect(getReceiptRequiredCheckboxState(result.current.selectedTransactions)).toEqual({isSelectAllChecked: false, isIndeterminate: true});

        // When Missing category's header is clicked again
        await toggleGroup(result, missingCategoryGroup);

        // Then X is checked through Missing category, so both of Receipt required's expenses are checked and its header reads checked
        expect(getReceiptRequiredCheckboxState(result.current.selectedTransactions)).toEqual({isSelectAllChecked: true, isIndeterminate: false});

        // When Receipt required's header is unchecked
        await toggleGroup(result, receiptRequiredGroup);

        // Then both of its expenses uncheck, and Missing category stays checked without X
        expect(Object.keys(result.current.selectedTransactions)).toEqual([MISSING_CATEGORY_KEY]);
        expect(getMissingCategoryCheckboxState(result.current.selectedTransactions)).toEqual({isSelectAllChecked: false, isIndeterminate: true});
    });

    it('keeps the expense a collapsed group holds checked once the group unchecked while collapsed loads', async () => {
        // Given both groups checked while collapsed, then Missing category unchecked
        const {result, rerender} = await checkBothCollapsedGroups();
        await toggleGroup(result, missingCategoryGroup);

        // When Missing category is expanded and loads X and Y
        await refresh(rerender, {isMissingCategoryLoaded: true, isReceiptRequiredLoaded: false});

        // Then X is checked through Receipt required, which holds it by its violation, and Y is not, so Missing category reads partly checked
        expect(result.current.selectedTransactions.X).toEqual(expect.objectContaining({groupKey: RECEIPT_REQUIRED_KEY, isSelectedViaGroup: true}));
        expect(result.current.selectedTransactions.Y).toBeUndefined();
        expect(result.current.selectedTransactions[RECEIPT_REQUIRED_KEY]).toEqual(expect.objectContaining({isSelected: true}));
        expect(getMissingCategoryCheckboxState(result.current.selectedTransactions)).toEqual({isSelectAllChecked: false, isIndeterminate: true});
    });

    it('ends the check of every group an unchecked expense sits in', async () => {
        // Given both groups checked whole
        const {result} = renderSelection();
        await checkBothLoadedGroups(result);

        // When X is unchecked under Receipt required
        await toggleRow(result, receiptRequiredGroup.transactions.at(0));

        // Then neither group stands for its whole contents any more, so an export of either leaves X out, and Y stays checked on its own
        expect(result.current.selectedTransactions.X).toBeUndefined();
        expect(result.current.selectedTransactions.Y).toEqual(expect.objectContaining({isSelected: true, isSelectedViaGroup: false}));
        expect(getGroupKeysSelectedViaGroup(result.current.selectedTransactions)).toEqual([]);
    });

    it('keeps the check of a collapsed group on its other expenses when an expense it holds by its violation is unchecked', async () => {
        // Given both groups checked while collapsed, and Receipt required then expanded
        const {result, rerender} = await checkBothCollapsedGroups();
        await refresh(rerender, {isMissingCategoryLoaded: false, isReceiptRequiredLoaded: true});

        // When X is unchecked under Receipt required
        await toggleRow(result, receiptRequiredGroup.transactions.at(0));

        // Then only X leaves Missing category, which stays checked for Y and shows partly checked, and Receipt required, which held only X, ends
        expect(result.current.selectedTransactions.X).toBeUndefined();
        expect(Object.keys(result.current.selectedTransactions[MISSING_CATEGORY_KEY]?.uncheckedRows ?? {})).toEqual(['X']);
        expect(getMissingCategoryCheckboxState(result.current.selectedTransactions)).toEqual({isSelectAllChecked: false, isIndeterminate: true});
        expect(getGroupKeysSelectedViaGroup(result.current.selectedTransactions)).toEqual([MISSING_CATEGORY_KEY]);
    });

    it('checks an expense already loaded under another group when a collapsed group that holds it is checked', async () => {
        // Given Receipt required expanded, so X is loaded but unchecked, and Missing category collapsed
        buildGroups({isMissingCategoryLoaded: false, isReceiptRequiredLoaded: true});
        const {result} = renderSelection();

        // When Missing category's header is checked
        await toggleGroup(result, missingCategoryGroup);

        // Then X, which Missing category holds by its violation, reads checked through Missing category, as it does when it loads after the check,
        // and the footer and the bar count Missing category alone
        expect(result.current.selectedTransactions.X).toEqual(expect.objectContaining({isSelected: true, groupKey: MISSING_CATEGORY_KEY, isSelectedViaGroup: true, claimedGroupCount: 2}));
        expect(Object.keys(mergeRowsIntoPartlyLoadedGroups(result.current.selectedTransactions, buildSearchData(), false))).toEqual([MISSING_CATEGORY_KEY]);

        // When X is clicked under Receipt required
        await toggleRow(result, receiptRequiredGroup.transactions.at(0));

        // Then X is unchecked out of Missing category, which stays checked for Y, rather than X being counted a second time on top of the group
        expect(result.current.selectedTransactions.X).toBeUndefined();
        expect(Object.keys(result.current.selectedTransactions[MISSING_CATEGORY_KEY]?.uncheckedRows ?? {})).toEqual(['X']);
        expect(getMissingCategoryCheckboxState(result.current.selectedTransactions)).toEqual({isSelectAllChecked: false, isIndeterminate: true});
    });

    it('keeps an expense unchecked out of a collapsed group unchecked when the group is expanded', async () => {
        // Given Missing category checked while collapsed and X then unchecked under Receipt required
        const {result, rerender} = await checkMissingCategoryAndUncheckX();

        // When Missing category is expanded and every one of its expenses loads
        await refresh(rerender, {isMissingCategoryLoaded: true, isReceiptRequiredLoaded: true});

        // Then Y shows checked and X unchecked, as when a loaded group has one of its expenses unchecked, so the group reads partly checked
        expect(result.current.selectedTransactions.Y).toEqual(expect.objectContaining({isSelected: true, groupKey: MISSING_CATEGORY_KEY}));
        expect(result.current.selectedTransactions.Y?.isSelectedViaGroup).toBeFalsy();
        expect(result.current.selectedTransactions.X).toBeUndefined();
        expect(result.current.selectedTransactions[MISSING_CATEGORY_KEY]).toBeUndefined();
        expect(getMissingCategoryCheckboxState(result.current.selectedTransactions)).toEqual({isSelectAllChecked: false, isIndeterminate: true});
    });

    it('keeps a partly loaded group checked through its entry, without the expenses unchecked out of it, once it is expanded', async () => {
        // Given Missing category checked while collapsed and X then unchecked under Receipt required, with a third expense on a page not loaded yet
        missingCategoryCount = 3;
        const {result, rerender} = await checkMissingCategoryAndUncheckX();

        // When Missing category is expanded and only its first page, X and Y, loads
        buildGroups({isMissingCategoryLoaded: true, isReceiptRequiredLoaded: true});
        missingCategoryGroup = {...missingCategoryGroup, hasMoreTransactions: true};
        rerender({});
        await act(async () => waitForBatchedUpdatesWithAct());

        // Then the group's entry stays, since it still stands for the expense not loaded, and still leaves X out
        expect(Object.keys(result.current.selectedTransactions[MISSING_CATEGORY_KEY]?.uncheckedRows ?? {})).toEqual(['X']);
        expect(result.current.selectedTransactions.X).toBeUndefined();

        // When Y is unchecked under Missing category
        await toggleRow(result, missingCategoryGroup.transactions.at(1));

        // Then Y leaves the group the same way, which keeps its check on the expense not loaded rather than dropping it with the loaded rows
        expect(Object.keys(result.current.selectedTransactions[MISSING_CATEGORY_KEY]?.uncheckedRows ?? {}).sort()).toEqual(['X', 'Y']);
        expect(getGroupKeysSelectedViaGroup(result.current.selectedTransactions)).toEqual([MISSING_CATEGORY_KEY]);
    });

    it('keeps a partly loaded group checked through its entry when an expense already checked under another group is unchecked in it', async () => {
        // Given Missing category checked while collapsed with a third expense on a page not loaded yet, and X unchecked under Receipt required, which also
        // lists Y, so Y has an entry of its own checked through Missing category
        missingCategoryCount = 3;
        const {result, rerender} = await checkMissingCategoryAndUncheckXListedWithY();

        // When Receipt required is collapsed, Missing category is expanded and only its first page, X and Y, loads, and Y is unchecked there
        buildGroups({isMissingCategoryLoaded: true, isReceiptRequiredLoaded: false});
        missingCategoryGroup = {...missingCategoryGroup, hasMoreTransactions: true};
        rerender({});
        await act(async () => {
            result.current.addGroupToRange(MISSING_CATEGORY_KEY);
            await waitForBatchedUpdatesWithAct();
        });
        expect(result.current.selectedTransactions.Y?.isSelected).toBe(true);
        await toggleRow(result, missingCategoryGroup.transactions.at(1));

        // Then Y leaves the group's entry, which stays for the expense not loaded rather than being written out into the loaded rows without it
        expect(result.current.selectedTransactions.Y).toBeUndefined();
        expect(Object.keys(result.current.selectedTransactions[MISSING_CATEGORY_KEY]?.uncheckedRows ?? {}).sort()).toEqual(['X', 'Y']);
        expect(getGroupKeysSelectedViaGroup(result.current.selectedTransactions)).toEqual([MISSING_CATEGORY_KEY]);
    });

    it('refreshes the figures of a partly loaded group kept checked through its entry', async () => {
        // Given Missing category checked while collapsed and X then unchecked under Receipt required, then expanded with a third expense not loaded yet
        missingCategoryCount = 3;
        const {result, rerender} = await checkMissingCategoryAndUncheckX();
        buildGroups({isMissingCategoryLoaded: true, isReceiptRequiredLoaded: true});
        missingCategoryGroup = {...missingCategoryGroup, hasMoreTransactions: true};
        rerender({});
        await act(async () => waitForBatchedUpdatesWithAct());
        expect(result.current.selectedTransactions[MISSING_CATEGORY_KEY]?.amount).toBe(0);

        // When an expense in it is edited, which changes the group's total
        missingCategoryGroup = {...missingCategoryGroup, total: -9000};
        rerender({});
        await act(async () => waitForBatchedUpdatesWithAct());

        // Then the entry takes the group's new total, so the footer doesn't keep showing the old one, and still leaves X out
        expect(result.current.selectedTransactions[MISSING_CATEGORY_KEY]?.amount).toBe(-9000);
        expect(Object.keys(result.current.selectedTransactions[MISSING_CATEGORY_KEY]?.uncheckedRows ?? {})).toEqual(['X']);
    });

    it('stops leaving an expense out of a collapsed group once the expense leaves the group', async () => {
        // Given Missing category checked while collapsed with a third expense, and X then unchecked under Receipt required
        missingCategoryCount = 3;
        const {result, rerender} = await checkMissingCategoryAndUncheckX();
        expect(Object.keys(result.current.selectedTransactions[MISSING_CATEGORY_KEY]?.uncheckedRows ?? {})).toEqual(['X']);

        // When X gets a category, so it loads under Receipt required alone and Missing category's count falls to the two expenses left in it
        missingCategoryCount = 2;
        buildGroups({isMissingCategoryLoaded: false, isReceiptRequiredLoaded: true});
        receiptRequiredGroup = {...receiptRequiredGroup, transactions: [{...buildRow('X', RECEIPT_REQUIRED_KEY), violationNames: [CONST.VIOLATIONS.RECEIPT_REQUIRED]}]};
        rerender({});
        await act(async () => waitForBatchedUpdatesWithAct());

        // Then Missing category no longer leaves X out, so it counts both of its expenses and reads fully checked, rather than taking X off a count that
        // no longer includes it, which would let unchecking its next expense uncheck the whole group
        expect(result.current.selectedTransactions[MISSING_CATEGORY_KEY]).toEqual(expect.objectContaining({isSelected: true}));
        expect(result.current.selectedTransactions[MISSING_CATEGORY_KEY]?.uncheckedRows).toBeUndefined();
        expect(getMissingCategoryCheckboxState(result.current.selectedTransactions)).toEqual({isSelectAllChecked: true, isIndeterminate: false});
    });

    it('stops leaving out an expense unchecked out of a collapsed group once its delete goes through', async () => {
        // Given Missing category checked while collapsed with a third expense, and X unchecked under Receipt required and then deleted, which is pending
        const {result, rerender} = await checkMissingCategoryUncheckXAndStartDeletingIt();

        // Then X stays left out while its delete is pending, since the group's count still includes it, so two of its three expenses are selected
        const pendingEntry = result.current.selectedTransactions[MISSING_CATEGORY_KEY];
        expect(Object.keys(pendingEntry?.uncheckedRows ?? {})).toEqual(['X']);
        expect(getCheckedGroupCount(missingCategoryCount, pendingEntry)).toBe(2);

        // When the delete goes through, which removes X from Onyx before the group's search runs again, so Missing category's count still includes X
        onyxTransactions = undefined;
        await refresh(rerender, {isMissingCategoryLoaded: false, isReceiptRequiredLoaded: false});

        // Then X stays left out, so the selection doesn't take X's place in a count and total that still include it
        const deletedEntry = result.current.selectedTransactions[MISSING_CATEGORY_KEY];
        expect(Object.keys(deletedEntry?.uncheckedRows ?? {})).toEqual(['X']);
        expect(getCheckedGroupCount(missingCategoryCount, deletedEntry)).toBe(2);

        // When the search runs again without X, so Receipt required goes and Missing category's count falls to 2
        missingCategoryCount = 2;
        hasReceiptRequiredGroup = false;
        await refresh(rerender, {isMissingCategoryLoaded: false, isReceiptRequiredLoaded: false});

        // Then Missing category no longer leaves X out, so both of its expenses stay selected and it reads fully checked, rather than taking X off a count
        // that no longer includes it
        const entry = result.current.selectedTransactions[MISSING_CATEGORY_KEY];
        expect(entry?.uncheckedRows).toBeUndefined();
        expect(getCheckedGroupCount(missingCategoryCount, entry)).toBe(2);
        expect(getMissingCategoryCheckboxState(result.current.selectedTransactions)).toEqual({isSelectAllChecked: true, isIndeterminate: false});

        // When Y is then unchecked while Missing category is still collapsed, as it is when Y shows under another expanded group
        const afterUncheckingY = uncheckRowsInGroupEntries(
            result.current.selectedTransactions,
            new Map([[MISSING_CATEGORY_KEY, {Y: createMock<SelectedTransactionInfo>({isSelected: false})}]]),
            () => missingCategoryCount,
        );

        // Then the group keeps its check on Z, which it would have ended had X still been listed against a count of 2
        expect(Object.keys(afterUncheckingY[MISSING_CATEGORY_KEY]?.uncheckedRows ?? {})).toEqual(['Y']);
    });

    it('stops leaving out an expense unchecked by another group header once its delete goes through', async () => {
        // Given Missing category checked while collapsed with a third expense, and X unchecked by Receipt required's header
        missingCategoryCount = 3;
        buildGroups({isMissingCategoryLoaded: false, isReceiptRequiredLoaded: true});
        const {result, rerender} = renderSelection();
        await toggleGroup(result, missingCategoryGroup);
        await toggleGroup(result, receiptRequiredGroup);
        expect(Object.keys(result.current.selectedTransactions[MISSING_CATEGORY_KEY]?.uncheckedRows ?? {})).toEqual(['X']);

        // When X is deleted and the search runs again, so Receipt required goes and Missing category's count falls to 2
        missingCategoryCount = 2;
        hasReceiptRequiredGroup = false;
        await refresh(rerender, {isMissingCategoryLoaded: false, isReceiptRequiredLoaded: false});

        // Then Missing category no longer leaves X out, so both of its expenses stay selected
        expect(result.current.selectedTransactions[MISSING_CATEGORY_KEY]?.uncheckedRows).toBeUndefined();
        expect(getMissingCategoryCheckboxState(result.current.selectedTransactions)).toEqual({isSelectAllChecked: true, isIndeterminate: false});
    });

    it('keeps an expense unchecked out of a collapsed group when its delete fails', async () => {
        // Given Missing category checked while collapsed with a third expense, and X unchecked under Receipt required and then deleted, which is pending
        const {result, rerender, deletedTransaction} = await checkMissingCategoryUncheckXAndStartDeletingIt();

        // When the delete fails, which clears the pending delete on X's Onyx copy, so X stays in the search and in both groups
        onyxTransactions = {[`${ONYXKEYS.COLLECTION.TRANSACTION}${deletedTransaction.transactionID}`]: {...deletedTransaction, pendingAction: null}};
        await refresh(rerender, {isMissingCategoryLoaded: false, isReceiptRequiredLoaded: false});
        onyxTransactions = undefined;
        await refresh(rerender, {isMissingCategoryLoaded: false, isReceiptRequiredLoaded: false});

        // Then X stays unchecked out of Missing category, even once its Onyx copy is gone, since the group's count still holds it
        const entry = result.current.selectedTransactions[MISSING_CATEGORY_KEY];
        expect(Object.keys(entry?.uncheckedRows ?? {})).toEqual(['X']);
        expect(getCheckedGroupCount(missingCategoryCount, entry)).toBe(2);
    });

    it('stops leaving out an expense unchecked out of a collapsed group once it leaves the search without a pending delete being seen', async () => {
        // Given Missing category checked while collapsed with a third expense, and X unchecked under Receipt required, which is collapsed again
        missingCategoryCount = 3;
        const {result, rerender} = await checkMissingCategoryAndUncheckX();
        await refresh(rerender, {isMissingCategoryLoaded: false, isReceiptRequiredLoaded: false});

        // When X leaves the search with no pending delete seen, as when it's merged into another expense, or deleted while Search isn't focused, so
        // Receipt required goes and Missing category's count falls to 2
        missingCategoryCount = 2;
        hasReceiptRequiredGroup = false;
        await refresh(rerender, {isMissingCategoryLoaded: false, isReceiptRequiredLoaded: false});

        // Then Missing category no longer leaves X out, so both of its expenses stay selected and it reads fully checked
        const entry = result.current.selectedTransactions[MISSING_CATEGORY_KEY];
        expect(entry?.uncheckedRows).toBeUndefined();
        expect(getCheckedGroupCount(missingCategoryCount, entry)).toBe(2);
        expect(getMissingCategoryCheckboxState(result.current.selectedTransactions)).toEqual({isSelectAllChecked: true, isIndeterminate: false});
    });

    it('stops leaving out an expense unchecked out of a collapsed group once it leaves the search after another expense joined', async () => {
        // Given Missing category checked while collapsed with a third expense, and X unchecked under Receipt required, which is collapsed again
        missingCategoryCount = 3;
        const {result, rerender} = await checkMissingCategoryAndUncheckX();
        await refresh(rerender, {isMissingCategoryLoaded: false, isReceiptRequiredLoaded: false});

        // When a fourth expense joins Missing category, so its count rises to 4 while X is still in it
        missingCategoryCount = 4;
        await refresh(rerender, {isMissingCategoryLoaded: false, isReceiptRequiredLoaded: false});

        // When X then leaves the search, so Receipt required goes and Missing category's count falls back to 3, the count X was unchecked at
        missingCategoryCount = 3;
        hasReceiptRequiredGroup = false;
        await refresh(rerender, {isMissingCategoryLoaded: false, isReceiptRequiredLoaded: false});

        // Then Missing category no longer leaves X out, since the count it compares with rose with the group, so all three of its expenses stay selected
        const entry = result.current.selectedTransactions[MISSING_CATEGORY_KEY];
        expect(entry).toEqual(expect.objectContaining({isSelected: true}));
        expect(entry?.uncheckedRows).toBeUndefined();
        expect(getCheckedGroupCount(missingCategoryCount, entry)).toBe(3);
    });

    it('puts an expense back into a collapsed group when it is checked again', async () => {
        // Given Missing category checked while collapsed and X then unchecked under Receipt required
        const {result} = await checkMissingCategoryAndUncheckX();

        // When X is checked again under Receipt required
        await toggleRow(result, receiptRequiredGroup.transactions.at(0));

        // Then Missing category holds X again and reads fully checked, and X lists its check, so the footer and the bar count X once, through the group
        expect(result.current.selectedTransactions[MISSING_CATEGORY_KEY]?.uncheckedRows).toBeUndefined();
        expect(getMissingCategoryCheckboxState(result.current.selectedTransactions)).toEqual({isSelectAllChecked: true, isIndeterminate: false});
        expect(result.current.selectedTransactions.X?.otherGroupChecks).toEqual({[MISSING_CATEGORY_KEY]: {claimedGroupCount: 2}});
        expect(Object.keys(mergeRowsIntoPartlyLoadedGroups(result.current.selectedTransactions, buildSearchData(), false))).toEqual([MISSING_CATEGORY_KEY]);
    });

    it('puts an expense back into a collapsed group when the header of another collapsed group that holds it is checked', async () => {
        // Given Missing category checked while collapsed and X then unchecked under Receipt required, which is collapsed again
        const {result, rerender} = await checkMissingCategoryAndUncheckX();
        await refresh(rerender, {isMissingCategoryLoaded: false, isReceiptRequiredLoaded: false});

        // When Receipt required's header is checked while collapsed
        await toggleGroup(result, receiptRequiredGroup);

        // Then X, which Receipt required holds by its violation, is selected again, so Missing category no longer leaves it out of counts, totals and exports
        expect(result.current.selectedTransactions[RECEIPT_REQUIRED_KEY]).toEqual(expect.objectContaining({isSelected: true}));
        expect(result.current.selectedTransactions[MISSING_CATEGORY_KEY]?.uncheckedRows).toBeUndefined();
        expect(getMissingCategoryCheckboxState(result.current.selectedTransactions)).toEqual({isSelectAllChecked: true, isIndeterminate: false});
    });

    it('puts an expense back into a collapsed group when the header of a loaded group that lists it is checked', async () => {
        // Given Missing category checked while collapsed and X then unchecked under Receipt required, which stays loaded
        const {result} = await checkMissingCategoryAndUncheckX();

        // When Receipt required's header is checked
        await toggleGroup(result, receiptRequiredGroup);

        // Then X is checked through Receipt required and lists Missing category's check again, so it's counted once, through Missing category
        expect(result.current.selectedTransactions[MISSING_CATEGORY_KEY]?.uncheckedRows).toBeUndefined();
        expect(result.current.selectedTransactions.X).toEqual(expect.objectContaining({isSelected: true, groupKey: RECEIPT_REQUIRED_KEY}));
        expect(result.current.selectedTransactions.X?.otherGroupChecks).toEqual({[MISSING_CATEGORY_KEY]: {claimedGroupCount: 2}});
        expect(getMissingCategoryCheckboxState(result.current.selectedTransactions)).toEqual({isSelectAllChecked: true, isIndeterminate: false});
    });

    it('keeps an expense unchecked out of a collapsed group unchecked while another expense loaded elsewhere still claims the group', async () => {
        // Given Missing category checked while collapsed, and X unchecked under Receipt required, which also lists Y, checked through Missing category's claim
        const {result, rerender} = await checkMissingCategoryAndUncheckXListedWithY();

        // When the results are read again
        rerender({});
        await act(async () => waitForBatchedUpdatesWithAct());

        // Then Y's claim on Missing category doesn't select X again, and the entry built from Y's claim for the bar, footer and export still leaves X out
        expect(result.current.selectedTransactions.X).toBeUndefined();
        expect(Object.keys(result.current.selectedTransactions[MISSING_CATEGORY_KEY]?.uncheckedRows ?? {})).toEqual(['X']);
        const merged = mergeRowsIntoPartlyLoadedGroups(result.current.selectedTransactions, buildSearchData(), false);
        expect(Object.keys(merged[MISSING_CATEGORY_KEY]?.uncheckedRows ?? {})).toEqual(['X']);
    });

    it('ends the claims on a collapsed group with an expense unchecked out of it once every row of the group loads', async () => {
        // Given Missing category checked while collapsed, and X unchecked under Receipt required, which also lists Y, checked through Missing category's claim
        const {result, rerender} = await checkMissingCategoryAndUncheckXListedWithY();
        const loadedReceiptRequiredGroup = receiptRequiredGroup;

        // When Missing category is expanded and every one of its expenses loads, and the results are then read again
        buildGroups({isMissingCategoryLoaded: true, isReceiptRequiredLoaded: true});
        receiptRequiredGroup = loadedReceiptRequiredGroup;
        rerender({});
        await act(async () => waitForBatchedUpdatesWithAct());
        const selectionAfterExpanding = result.current.selectedTransactions;
        rerender({});
        await act(async () => waitForBatchedUpdatesWithAct());

        // Then Y is checked on its own rather than through Missing category's check, so neither the bar, the footer and the export take the whole group
        // back in, nor a later refresh checks X again
        expect(selectionAfterExpanding.Y).toEqual(expect.objectContaining({isSelected: true, groupKey: MISSING_CATEGORY_KEY, isSelectedViaGroup: false}));
        expect(Object.keys(mergeRowsIntoPartlyLoadedGroups(selectionAfterExpanding, buildSearchData(), false))).toEqual(['Y']);
        expect(result.current.selectedTransactions.X).toBeUndefined();
        expect(getMissingCategoryCheckboxState(result.current.selectedTransactions)).toEqual({isSelectAllChecked: false, isIndeterminate: true});
    });

    it('puts an expense back into a collapsed group when a shift+click range checks it again', async () => {
        // Given Missing category checked while collapsed, and X unchecked under Receipt required, which also lists Y and is open for ranges. X is checked
        // and unchecked once more after the group opens, so the range starts from it
        const {result} = await checkMissingCategoryAndUncheckXListedWithY();
        await act(async () => {
            result.current.addGroupToRange(RECEIPT_REQUIRED_KEY);
            await waitForBatchedUpdatesWithAct();
        });
        await toggleRow(result, receiptRequiredGroup.transactions.at(0));
        await toggleRow(result, receiptRequiredGroup.transactions.at(0));
        expect(result.current.selectedTransactions.X).toBeUndefined();

        // When a shift+click on Y checks the range from X to Y
        await toggleRow(result, receiptRequiredGroup.transactions.at(1), true);

        // Then X is checked and Missing category no longer leaves it out, as when X itself is clicked, so the export takes X in
        expect(result.current.selectedTransactions.X?.isSelected).toBe(true);
        expect(result.current.selectedTransactions[MISSING_CATEGORY_KEY]?.uncheckedRows).toBeUndefined();
        expect(getMissingCategoryCheckboxState(result.current.selectedTransactions)).toEqual({isSelectAllChecked: true, isIndeterminate: false});
    });

    it('refreshes an expense unchecked out of a collapsed group when its amount changes', async () => {
        // Given Missing category checked while collapsed and X unchecked under Receipt required
        const {result, rerender} = await checkMissingCategoryAndUncheckX();
        expect(result.current.selectedTransactions[MISSING_CATEGORY_KEY]?.uncheckedRows?.X?.amount).toBe(-5000);

        // When X's amount is edited and the results refresh
        buildGroups({isMissingCategoryLoaded: false, isReceiptRequiredLoaded: true});
        const [editedX] = receiptRequiredGroup.transactions;
        receiptRequiredGroup = {...receiptRequiredGroup, transactions: [{...editedX, amount: -9000, convertedAmount: -9000, groupAmount: -9000}]};
        rerender({});
        await act(async () => waitForBatchedUpdatesWithAct());

        // Then Missing category leaves out X's new amount, which its refreshed total holds, rather than the old one
        expect(result.current.selectedTransactions[MISSING_CATEGORY_KEY]?.uncheckedRows?.X?.amount).toBe(-9000);
        expect(result.current.selectedTransactions.X).toBeUndefined();
    });

    it('ends the check of a collapsed group once every expense it holds is unchecked', async () => {
        // Given Missing category holding only X
        missingCategoryCount = 1;

        // When Missing category is checked while collapsed, and X is then unchecked under Receipt required
        const {result} = await checkMissingCategoryAndUncheckX();

        // Then Missing category's check ends, since none of its expenses is left checked
        expect(result.current.selectedTransactions[MISSING_CATEGORY_KEY]).toBeUndefined();
        expect(getGroupKeysSelectedViaGroup(result.current.selectedTransactions)).toEqual([]);
    });

    it('unchecks and checks again an expense listed under another group along with a collapsed group that holds it after Select all matching', async () => {
        // Given every matching expense selected, with Missing category collapsed and Receipt required listing X
        buildGroups({isMissingCategoryLoaded: false, isReceiptRequiredLoaded: true});
        const {result} = renderSelection();
        await act(async () => {
            result.current.toggleAll();
            result.current.selectAllMatchingItems(true);
            await waitForBatchedUpdatesWithAct();
        });

        // When Missing category's header is unchecked
        await toggleGroup(result, missingCategoryGroup);

        // Then X is excluded too, or its row would still read checked, while the count takes it off once, through Missing category's own figures
        expect(Object.keys(result.current.excludedTransactions).sort()).toEqual(['X', MISSING_CATEGORY_KEY].sort());
        expect(Object.keys(getExclusionsCountedOnce(result.current.excludedTransactions, true, buildSearchData()))).toEqual([MISSING_CATEGORY_KEY]);

        // When Missing category's header is checked again
        await toggleGroup(result, missingCategoryGroup);

        // Then nothing is excluded, so X is checked again with the rest
        expect(result.current.excludedTransactions).toEqual({});
        expect(result.current.selectedTransactions.X?.isSelected).toBe(true);
    });

    it('leaves an expense of a group excluded from Select all unchecked when it loads under another group', async () => {
        // Given every matching expense selected, then Missing category's header unchecked while both groups are collapsed
        buildGroups({isMissingCategoryLoaded: false, isReceiptRequiredLoaded: false});
        const {result, rerender} = renderSelection();
        await act(async () => {
            result.current.toggleAll();
            result.current.selectAllMatchingItems(true);
            await waitForBatchedUpdatesWithAct();
        });
        await toggleGroup(result, missingCategoryGroup);

        // When Receipt required is expanded, listing X, which Missing category holds too
        buildGroups({isMissingCategoryLoaded: false, isReceiptRequiredLoaded: true});
        rerender({});
        await act(async () => waitForBatchedUpdatesWithAct());

        // Then X stays unchecked, so expanding a group neither checks it nor adds it back to the count
        expect(result.current.selectedTransactions.X).toBeUndefined();
        expect(Object.keys(result.current.excludedTransactions).sort()).toEqual(['X', MISSING_CATEGORY_KEY].sort());

        // When the results are read again
        rerender({});
        await act(async () => waitForBatchedUpdatesWithAct());

        // Then it is still unchecked
        expect(result.current.selectedTransactions.X).toBeUndefined();
    });

    it('shows a collapsed group partly checked after Select all matching once an expense it holds is excluded under another group', async () => {
        // Given every matching expense selected, with Missing category collapsed and Receipt required listing X
        buildGroups({isMissingCategoryLoaded: false, isReceiptRequiredLoaded: true});
        const {result} = renderSelection();
        await act(async () => {
            result.current.toggleAll();
            result.current.selectAllMatchingItems(true);
            await waitForBatchedUpdatesWithAct();
        });

        // When Receipt required's header is unchecked, which excludes X
        await toggleGroup(result, receiptRequiredGroup);

        // Then Missing category reads partly checked, since only Y is left checked in it
        expect(Object.keys(result.current.excludedTransactions)).toEqual(['X']);
        const {selectedTransactions, excludedTransactions} = result.current;
        expect(
            getGroupCheckboxState({
                groupKey: MISSING_CATEGORY_KEY,
                children: [],
                selectedTransactions,
                excludedTransactions,
                areAllMatchingItemsSelected: true,
                groupCount: missingCategoryCount,
                violation: CONST.VIOLATIONS.MISSING_CATEGORY,
            }),
        ).toEqual({isSelectAllChecked: false, isIndeterminate: true});
    });

    it('excludes a shared expense on its own along with a partly loaded group unchecked after Select all matching', async () => {
        // Given every matching expense selected, with Receipt required listing X but not its second expense, and Missing category listing X too
        receiptRequiredCount = 2;
        buildGroups({isMissingCategoryLoaded: true, isReceiptRequiredLoaded: true});
        receiptRequiredGroup = {...receiptRequiredGroup, hasMoreTransactions: true};
        const {result} = renderSelection();
        await act(async () => {
            result.current.toggleAll();
            result.current.selectAllMatchingItems(true);
            await waitForBatchedUpdatesWithAct();
        });

        // When Receipt required's header is unchecked, which excludes the group whole
        await toggleGroup(result, receiptRequiredGroup);

        // Then X keeps an exclusion of its own, which is what unchecks its row under Missing category
        expect(Object.keys(result.current.excludedTransactions).sort()).toEqual(['X', RECEIPT_REQUIRED_KEY].sort());
        expect(result.current.selectedTransactions.X).toBeUndefined();
    });

    it('ends a group check on the shared expense once the group grows, even while the expense is stored under the other group', async () => {
        // Given both groups checked while collapsed and then expanded, with X stored under Missing category and also checked through Receipt required
        const {result, rerender} = await checkBothCollapsedGroups();
        await refresh(rerender, {isMissingCategoryLoaded: true, isReceiptRequiredLoaded: true});
        expect(result.current.selectedTransactions.X).toEqual(expect.objectContaining({groupKey: MISSING_CATEGORY_KEY}));

        // When a new expense joins Receipt required
        receiptRequiredCount = 2;
        await refresh(rerender, {isMissingCategoryLoaded: true, isReceiptRequiredLoaded: true});

        // Then Receipt required's check ends, so an export no longer takes the whole group with the new expense in it, while Missing category's stays
        expect(result.current.selectedTransactions.X?.otherGroupChecks).toBeUndefined();
        expect(getGroupKeysSelectedViaGroup(result.current.selectedTransactions)).toEqual([MISSING_CATEGORY_KEY]);
    });

    it('drops the check of a group a refresh no longer returns', async () => {
        // Given both groups checked whole
        const {result, rerender} = renderSelection();
        await checkBothLoadedGroups(result);

        // When a refresh no longer returns Receipt required
        hasReceiptRequiredGroup = false;
        await refresh(rerender, {isMissingCategoryLoaded: true, isReceiptRequiredLoaded: true});

        // Then X moves under Missing category's check, so an export of the selected groups doesn't look for a group that's gone
        expect(result.current.selectedTransactions.X).toEqual(expect.objectContaining({groupKey: MISSING_CATEGORY_KEY, isSelectedViaGroup: true}));
        expect(result.current.selectedTransactions.X?.otherGroupChecks).toBeUndefined();
        expect(getGroupKeysSelectedViaGroup(result.current.selectedTransactions)).toEqual([MISSING_CATEGORY_KEY]);
    });

    it('keeps the check of a collapsed group on an expense checked on its own when the group is expanded', async () => {
        // Given X checked on its own under Receipt required while carrying the check of the collapsed Missing category
        const {result, rerender} = await checkXOnItsOwnUnderCheckedMissingCategory();

        // When Missing category is expanded, loading its first page with Y, which was never selected on its own
        await refresh(rerender, {isMissingCategoryLoaded: true, isReceiptRequiredLoaded: true});

        // Then Y is part of the header check made while collapsed rather than an expense that joined afterwards, so the check holds on every row
        expect(result.current.selectedTransactions.Y).toEqual(expect.objectContaining({groupKey: MISSING_CATEGORY_KEY, isSelectedViaGroup: true}));
        expect(isGroupChecked(result.current.selectedTransactions, missingCategoryGroup)).toBe(true);
        expect(getGroupKeysSelectedViaGroup(result.current.selectedTransactions)).toEqual([MISSING_CATEGORY_KEY]);
    });

    it('unchecks an expense checked on its own out of the collapsed group that also covers it when its own group is unchecked', async () => {
        // Given X checked on its own under Receipt required while carrying the check of the collapsed Missing category
        const {result} = await checkXOnItsOwnUnderCheckedMissingCategory();

        // When Receipt required's header, which reads as checked through X, is unchecked
        await toggleGroup(result, receiptRequiredGroup);

        // Then X unchecks, and Missing category keeps its check on Y alone
        expect(result.current.selectedTransactions.X).toBeUndefined();
        expect(getReceiptRequiredCheckboxState(result.current.selectedTransactions)).toEqual({isSelectAllChecked: false, isIndeterminate: false});
        expect(Object.keys(result.current.selectedTransactions[MISSING_CATEGORY_KEY]?.uncheckedRows ?? {})).toEqual(['X']);

        // When Missing category's header is unchecked too
        await toggleGroup(result, missingCategoryGroup);

        // Then nothing is left selected
        expect(result.current.selectedTransactions).toEqual({});
    });

    it('ends the check of a collapsed group whose count fell and rose again before it was expanded', async () => {
        // Given X checked on its own under Receipt required while carrying the check of the collapsed Missing category, made at a count of 2
        const {result, rerender} = await checkXOnItsOwnUnderCheckedMissingCategory();

        // When an expense leaves the collapsed group and another joins it, bringing its count back to 2, and the group is then expanded
        missingCategoryCount = 1;
        await refresh(rerender, {isMissingCategoryLoaded: false, isReceiptRequiredLoaded: true});
        missingCategoryCount = 2;
        await refresh(rerender, {isMissingCategoryLoaded: false, isReceiptRequiredLoaded: true});
        await refresh(rerender, {isMissingCategoryLoaded: true, isReceiptRequiredLoaded: true});

        // Then the expense that joined after the check is seen from the lowered count, so the group's check ends rather than taking the group whole
        expect(getGroupKeysSelectedViaGroup(result.current.selectedTransactions)).toEqual([]);
    });

    it.each([
        {
            setup: 'loaded',
            countedKeys: ['X', 'Y'],
            // Missing category expanded with every expense loaded, X among them
            buildMissingCategory: () => buildGroups({isMissingCategoryLoaded: true, isReceiptRequiredLoaded: true}),
        },
        {
            setup: 'partly loaded',
            countedKeys: [MISSING_CATEGORY_KEY],
            // Missing category expanded with more expenses to load, whose first page shows only Y
            buildMissingCategory: () => {
                missingCategoryCount = 3;
                buildGroups({isMissingCategoryLoaded: false, isReceiptRequiredLoaded: true});
                missingCategoryGroup = {...missingCategoryGroup, transactions: [buildRow('Y', MISSING_CATEGORY_KEY)], hasMoreTransactions: true};
            },
        },
        {
            setup: 'collapsed',
            countedKeys: [MISSING_CATEGORY_KEY],
            // Missing category collapsed, so none of its expenses are loaded
            buildMissingCategory: () => buildGroups({isMissingCategoryLoaded: false, isReceiptRequiredLoaded: true}),
        },
    ])(
        'clears an expense checked on its own in another group when a $setup group holding it is unchecked, so its header can then be checked',
        async ({countedKeys, buildMissingCategory}) => {
            // Given Missing category in this setup and X checked on its own under Receipt required
            buildMissingCategory();
            const {result} = renderSelection();
            await toggleRow(result, receiptRequiredGroup.transactions.at(0));

            // Then Missing category, which holds X by its violation, shows partly checked through X whether or not it lists X
            expect(getMissingCategoryCheckboxState(result.current.selectedTransactions)).toEqual({isSelectAllChecked: false, isIndeterminate: true});

            // When Missing category's header is clicked, which unchecks a partly checked group
            await toggleGroup(result, missingCategoryGroup);

            // Then X unchecks with it, since Missing category's header counted X's check, so the next click checks the group rather than repeating the uncheck
            expect(result.current.selectedTransactions.X).toBeUndefined();
            expect(getMissingCategoryCheckboxState(result.current.selectedTransactions)).toEqual({isSelectAllChecked: false, isIndeterminate: false});

            // When Missing category's header is clicked again
            await toggleGroup(result, missingCategoryGroup);

            // Then every expense in Missing category is checked, and the footer and the bar count X once: as a loaded row, or within the figures of a group
            // that isn't fully loaded
            expect(getMissingCategoryCheckboxState(result.current.selectedTransactions)).toEqual({isSelectAllChecked: true, isIndeterminate: false});
            expect(Object.keys(mergeRowsIntoPartlyLoadedGroups(result.current.selectedTransactions, buildSearchData(), false)).sort()).toEqual(countedKeys);
        },
    );
});

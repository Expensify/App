import {render} from '@testing-library/react-native';

import type {PopoverMenuItem} from '@components/PopoverMenu';
import {getSharedGroupUnion} from '@components/Search/hooks/useSharedGroupUnion';
import SearchBulkActionsButton from '@components/Search/SearchBulkActionsButton';
import type {SearchQueryJSON, SelectedTransactions} from '@components/Search/types';

import {getFooterConvertedAmounts, handleBulkPayItemSelected} from '@libs/actions/Search';
import {buildSearchQueryJSON} from '@libs/SearchQueryUtils';
import type {SearchGroupKey} from '@libs/SearchUIUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {BankAccountList} from '@src/types/onyx';
import type {SearchResultDataType} from '@src/types/onyx/SearchResults';
import type {ViolationName} from '@src/types/onyx/TransactionViolation';

import React from 'react';

import {buildTransactionRow} from '../../utils/collections/searchListItems';
import createMock from '../../utils/createMock';

type MockBulkActionBarProps = {
    selectedCount: number;
    isSelectedCountLoading: boolean;
    onSubItemSelected?: (subItem: PopoverMenuItem) => void;
};

type MockButtonProps = {
    customText: string;
    isLoading: boolean;
};

const mockBulkActionBar = jest.fn<null, [MockBulkActionBarProps]>(() => null);
const mockButtonWithDropdownMenu = jest.fn<null, [MockButtonProps]>(() => null);
let mockExcludedTransactions: SelectedTransactions = {};
let mockSearchData: Record<string, unknown> = {};
let mockSearchQueryJSON: SearchQueryJSON | undefined;
let mockSearchCount: number | undefined;
let mockSearchReportCount: number | undefined;
let mockSearchIsLoading = false;
let mockIsOffline = false;
let mockSelectedTransactions: SelectedTransactions = {tx1: makeTransaction()};
let mockAreAllMatchingItemsSelected = true;
let mockShouldUseNarrowLayout = false;
// The converted figures the server answered, which the shared groups' union count is read from
let mockFooterConversion: unknown;
let mockSearchCurrency: string | undefined = 'USD';
let mockBulkPayData: Record<string, unknown> = {};

jest.mock('@components/BulkActionBar', () => ({
    __esModule: true,
    default: (props: MockBulkActionBarProps) => mockBulkActionBar(props),
}));
jest.mock('@components/ButtonWithDropdownMenu', () => ({
    __esModule: true,
    default: (props: MockButtonProps) => mockButtonWithDropdownMenu(props),
}));
jest.mock('@components/Modal/FileDownloadModal', () => () => null);
jest.mock('@components/KYCWall', () => ({
    __esModule: true,
    default: ({children}: {children: (triggerKYCFlow: jest.Mock, buttonRef: React.RefObject<null>) => React.ReactNode}) => children(jest.fn(), {current: null}),
}));
jest.mock('@components/LockedAccountModalProvider', () => ({
    useLockedAccountState: () => ({isAccountLocked: false}),
    useLockedAccountActions: () => ({showLockedAccountModal: jest.fn()}),
}));
jest.mock('@components/DelegateNoAccessModalProvider', () => ({
    useDelegateNoAccessState: () => ({isDelegateAccessRestricted: false}),
    useDelegateNoAccessActions: () => ({showDelegateNoAccessModal: jest.fn()}),
}));
jest.mock('@hooks/useThemeStyles', () => ({__esModule: true, default: () => ({flexRow: {}, alignItemsCenter: {}, gap3: {}})}));
jest.mock('@hooks/useLocalize', () => ({
    __esModule: true,
    default: () => ({translate: (key: string, params?: {count?: number}) => (params?.count === undefined ? key : `${key}:${params.count}`)}),
}));
jest.mock('@hooks/useNetwork', () => ({__esModule: true, default: () => ({isOffline: mockIsOffline})}));
jest.mock('@hooks/useResponsiveLayout', () => ({
    __esModule: true,
    default: () => ({shouldUseNarrowLayout: mockShouldUseNarrowLayout, isSmallScreenWidth: mockShouldUseNarrowLayout}),
}));
jest.mock('@hooks/useCurrentUserPersonalDetails', () => ({__esModule: true, default: () => ({accountID: 1})}));
jest.mock('@hooks/useOnyx', () => ({
    __esModule: true,
    default: (key: string, options?: {selector?: (value: unknown) => unknown}) =>
        key === 'searchFooterConversion' && options?.selector ? [options.selector(mockFooterConversion)] : [undefined],
}));
jest.mock('@libs/actions/Search', () => ({
    ...jest.requireActual<Record<string, unknown>>('@libs/actions/Search'),
    getFooterConvertedAmounts: jest.fn(),
    handleBulkPayItemSelected: jest.fn(),
}));
jest.mock('@hooks/usePolicy', () => ({__esModule: true, default: () => undefined}));
jest.mock('@hooks/useSortedActiveAdminPolicies', () => ({__esModule: true, default: () => []}));
jest.mock('@hooks/useSearchBulkActions', () => ({
    __esModule: true,
    default: () => ({
        headerButtonsOptions: [],
        dropdownButtonsOptions: [],
        selectedPolicyIDs: [],
        selectedTransactionReportIDs: [],
        selectedReportIDs: [],
        businessBankAccountOptions: [],
        isDuplicateOptionVisible: false,
        isDuplicateReportOptionVisible: false,
        allTransactions: {},
        allReports: {},
        searchData: mockSearchData,
        ...mockBulkPayData,
    }),
}));
jest.mock('@components/Search/SearchContext', () => ({
    useSearchSelectionContext: () => ({
        selectedTransactions: mockSelectedTransactions,
        excludedTransactions: mockExcludedTransactions,
        selectedReports: [],
        areAllMatchingItemsSelected: mockAreAllMatchingItemsSelected,
    }),
    useSearchSelectionActions: () => ({
        clearSelectedTransactions: jest.fn(),
    }),
    useSearchResultsContext: () => ({
        currentSearchResults: {
            search: {count: mockSearchCount, reportCount: mockSearchReportCount, isLoading: mockSearchIsLoading, currency: mockSearchCurrency},
            data: mockSearchData,
        },
    }),
    useSearchQueryContext: () => ({currentSearchKey: undefined, currentSearchQueryJSON: mockSearchQueryJSON}),
}));
jest.mock('@libs/ReportUtils', () => {
    const reportUtils: unknown = jest.requireActual('@libs/ReportUtils');
    if (!reportUtils || typeof reportUtils !== 'object') {
        throw new Error('Expected ReportUtils to export an object');
    }
    return {...reportUtils, isExpenseReport: () => false};
});
jest.mock('@libs/shouldPopoverUseScrollView', () => ({__esModule: true, default: () => false}));

const queryJSON = buildSearchQueryJSON('type:expense');
const reportQueryJSON = buildSearchQueryJSON('type:expense-report');
const billQueryJSON = buildSearchQueryJSON('type:bill');
if (!queryJSON || !reportQueryJSON || !billQueryJSON) {
    throw new Error('Expected the search queries to be valid');
}

function makeTransaction(reportID = 'report1'): SelectedTransactions[string] {
    return {
        isSelected: true,
        canReject: false,
        canHold: false,
        canSplit: false,
        hasBeenSplit: false,
        isHeld: false,
        canUnhold: false,
        isFromOneTransactionReport: false,
        action: CONST.SEARCH.ACTION_TYPES.VIEW,
        reportID,
        policyID: 'policy1',
        amount: 100,
        displayAmount: 100,
        currency: 'USD',
    };
}

/** The wide layout's floating bar, which labels the selection with a count of its own. */
function getBarProps(): {selectedCount: number; isSelectedCountLoading: boolean} {
    const props = mockBulkActionBar.mock.calls.at(-1)?.at(0);
    if (!props) {
        throw new Error('BulkActionBar was not rendered');
    }
    return {selectedCount: props.selectedCount, isSelectedCountLoading: props.isSelectedCountLoading};
}

/** The narrow layout's dropdown, which is the only place the selection label itself is rendered. */
function getButtonProps(): MockButtonProps {
    const props = mockButtonWithDropdownMenu.mock.calls.at(-1)?.at(0);
    if (!props) {
        throw new Error('ButtonWithDropdownMenu was not rendered');
    }
    return {customText: props.customText, isLoading: props.isLoading};
}

describe('SearchBulkActionsButton all-matching count', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        mockExcludedTransactions = {};
        mockSelectedTransactions = {tx1: makeTransaction()};
        mockSearchData = {};
        mockSearchCount = undefined;
        mockSearchReportCount = undefined;
        mockSearchIsLoading = false;
        mockIsOffline = false;
        mockSelectedTransactions = {tx1: makeTransaction()};
        mockAreAllMatchingItemsSelected = true;
        mockShouldUseNarrowLayout = false;
    });

    it('shows the all-matching label and keeps loading while the server count is missing', () => {
        mockShouldUseNarrowLayout = true;
        mockSearchIsLoading = true;

        render(<SearchBulkActionsButton queryJSON={queryJSON} />);

        expect(getButtonProps()).toEqual({customText: 'search.exportAll.allMatchingItemsSelected', isLoading: true});
    });

    it('keeps the all-matching label when the server count arrives and there are no exclusions', () => {
        mockShouldUseNarrowLayout = true;
        mockSearchCount = 172;

        render(<SearchBulkActionsButton queryJSON={queryJSON} />);

        expect(getButtonProps()).toEqual({customText: 'search.exportAll.allMatchingItemsSelected', isLoading: false});
    });

    it('counts the whole matching set on the bar, which has no room for the all-matching label', () => {
        mockSearchCount = 172;

        render(<SearchBulkActionsButton queryJSON={queryJSON} />);

        expect(getBarProps()).toEqual({selectedCount: 172, isSelectedCountLoading: false});
    });

    it('keeps the bar loading while the server count is missing, falling back to the loaded count', () => {
        mockSearchIsLoading = true;

        render(<SearchBulkActionsButton queryJSON={queryJSON} />);

        expect(getBarProps()).toEqual({selectedCount: 1, isSelectedCountLoading: true});
    });

    it('shows the exact count after an item is excluded', () => {
        mockSearchCount = 172;
        mockExcludedTransactions = {tx2: makeTransaction()};

        render(<SearchBulkActionsButton queryJSON={queryJSON} />);

        expect(getBarProps()).toEqual({selectedCount: 171, isSelectedCountLoading: false});
    });

    it('keeps the numeric label for page-only selection', () => {
        mockShouldUseNarrowLayout = true;
        mockAreAllMatchingItemsSelected = false;

        render(<SearchBulkActionsButton queryJSON={queryJSON} />);

        expect(getButtonProps()).toEqual({customText: 'workspace.common.selected:1', isLoading: false});
    });

    it('counts the rows of a group checked through its header as the whole group, including the rows not loaded', () => {
        // Given a 692-expense group checked through its header with two rows loaded, next to an expense of another group
        const groupKey = `${CONST.SEARCH.GROUP_PREFIX}2026_10_07`;
        mockAreAllMatchingItemsSelected = false;
        mockSearchData = {[groupKey]: {count: 692, total: 12990, currency: CONST.CURRENCY.USD}};
        mockSelectedTransactions = {
            tx1: {...makeTransaction(), groupKey, isSelectedViaGroup: true},
            tx2: {...makeTransaction(), groupKey, isSelectedViaGroup: true},
            tx3: {...makeTransaction(), groupKey: `${CONST.SEARCH.GROUP_PREFIX}2026_10_03`},
        };

        // When the bar shows that selection
        render(<SearchBulkActionsButton queryJSON={queryJSON} />);

        // Then it counts the whole group plus the other expense, as an export covers them
        expect(getBarProps()).toEqual({selectedCount: 693, isSelectedCountLoading: false});
    });

    it('takes a row unchecked from a header check that still stands for the rows not loaded off the whole group', () => {
        // Given a 692-expense group checked through its header with two rows loaded, then one of those rows unchecked
        const groupKey = `${CONST.SEARCH.GROUP_PREFIX}2026_10_07`;
        mockAreAllMatchingItemsSelected = false;
        mockSearchData = {[groupKey]: {count: 692, total: 12990, currency: CONST.CURRENCY.USD}};
        mockSelectedTransactions = {tx1: {...makeTransaction(), groupKey, isSelectedViaGroup: true}};
        mockExcludedTransactions = {tx2: {...makeTransaction(), groupKey, isSelectedViaGroup: true}};

        // When the bar shows that selection
        render(<SearchBulkActionsButton queryJSON={queryJSON} />);

        // Then it counts the whole group less that row, as an export sends it
        expect(getBarProps()).toEqual({selectedCount: 691, isSelectedCountLoading: false});
    });

    it('takes no more than a group holds off the count when its unchecked rows outnumber it', () => {
        // Given two checked groups, where three rows were unchecked from the first before its count fell to two, and the second holds ten
        const groupKey = `${CONST.SEARCH.GROUP_PREFIX}2026_10_07`;
        const otherGroupKey = `${CONST.SEARCH.GROUP_PREFIX}2026_10_08`;
        mockAreAllMatchingItemsSelected = false;
        mockSearchData = {[groupKey]: {count: 2, total: 200, currency: CONST.CURRENCY.USD}, [otherGroupKey]: {count: 10, total: 1000, currency: CONST.CURRENCY.USD}};
        mockSelectedTransactions = {[groupKey]: makeTransaction(), [otherGroupKey]: makeTransaction()};
        const uncheckedRow = {...makeTransaction(), groupKey, isSelectedViaGroup: true};
        mockExcludedTransactions = {tx1: uncheckedRow, tx2: uncheckedRow, tx3: uncheckedRow};

        // When the bar shows that selection
        render(<SearchBulkActionsButton queryJSON={queryJSON} />);

        // Then the first group counts as zero, so the count is never negative and the second group keeps all ten of its expenses
        expect(getBarProps()).toEqual({selectedCount: 10, isSelectedCountLoading: false});
    });

    it('subtracts one expense for a row excluded from Select all after its group was checked through the header', () => {
        // Given Select all with one row unchecked, which still carries the claim of the header that checked it
        const groupKey = `${CONST.SEARCH.GROUP_PREFIX}2026_10_07`;
        mockSearchCount = 694;
        mockSearchData = {[groupKey]: {count: 692, total: 12990, currency: CONST.CURRENCY.USD}};
        mockExcludedTransactions = {tx2: {...makeTransaction(), groupKey, isSelectedViaGroup: true}};

        // When the bar shows the selection
        render(<SearchBulkActionsButton queryJSON={queryJSON} />);

        // Then only that row leaves the count, since the rest of its group stays selected
        expect(getBarProps()).toEqual({selectedCount: 693, isSelectedCountLoading: false});
    });

    it('counts a row checked again inside a group excluded whole from Select all', () => {
        // Given Select all over ten expenses, a five-expense group excluded whole, and one of its rows checked again
        const groupKey = `${CONST.SEARCH.GROUP_PREFIX}2026_10_07`;
        mockSearchCount = 10;
        mockSearchData = {[groupKey]: {count: 5, total: 500, currency: CONST.CURRENCY.USD}};
        mockExcludedTransactions = {[groupKey]: makeTransaction()};
        mockSelectedTransactions = {tx1: {...makeTransaction(), groupKey}};

        // When the bar shows the selection
        render(<SearchBulkActionsButton queryJSON={queryJSON} />);

        // Then the row counts alongside the five expenses still selected, as its checkbox shows
        expect(getBarProps()).toEqual({selectedCount: 6, isSelectedCountLoading: false});
    });

    it('keeps loading when an exclusion exists before the count arrives', () => {
        mockSearchIsLoading = true;
        mockExcludedTransactions = {tx2: makeTransaction()};

        render(<SearchBulkActionsButton queryJSON={queryJSON} />);

        expect(getBarProps()).toEqual({selectedCount: 1, isSelectedCountLoading: true});
    });

    it('shows the loaded selected count when an expense is excluded offline before the server count is available', () => {
        mockIsOffline = true;
        mockExcludedTransactions = {tx2: makeTransaction()};

        render(<SearchBulkActionsButton queryJSON={queryJSON} />);

        expect(getBarProps()).toEqual({selectedCount: 1, isSelectedCountLoading: false});
    });

    it('keeps loading for expense reports while the server report count is missing, falling back to the loaded report count', () => {
        mockSearchIsLoading = true;

        render(<SearchBulkActionsButton queryJSON={reportQueryJSON} />);

        expect(getBarProps()).toEqual({selectedCount: 1, isSelectedCountLoading: true});
    });

    it('labels expense reports with the server report count, not the expense count', () => {
        // `count` is the expense total; `reportCount` is the matching-report total the Reports tab must show.
        mockSearchCount = 320;
        mockSearchReportCount = 50;

        render(<SearchBulkActionsButton queryJSON={reportQueryJSON} />);

        expect(getBarProps()).toEqual({selectedCount: 50, isSelectedCountLoading: false});
    });

    it('labels bill reports with the server report count, not the expense count', () => {
        // Given a bill search with more line items than bills
        mockSearchCount = 12;
        mockSearchReportCount = 4;

        // When every matching bill is selected
        render(<SearchBulkActionsButton queryJSON={billQueryJSON} />);

        // Then the bar labels the selection with the report count
        expect(getBarProps()).toEqual({selectedCount: 4, isSelectedCountLoading: false});
    });

    it('subtracts excluded reports from the server report count', () => {
        mockSearchCount = 320;
        mockSearchReportCount = 50;
        mockSelectedTransactions = {tx1: makeTransaction('report1'), tx2: makeTransaction('report2')};
        mockExcludedTransactions = {tx3: makeTransaction('report3'), tx4: makeTransaction('report3')};

        render(<SearchBulkActionsButton queryJSON={reportQueryJSON} />);

        expect(getBarProps()).toEqual({selectedCount: 49, isSelectedCountLoading: false});
    });

    it('falls back to the loaded report count for expense reports offline before the report count arrives', () => {
        mockIsOffline = true;

        render(<SearchBulkActionsButton queryJSON={reportQueryJSON} />);

        expect(getBarProps()).toEqual({selectedCount: 1, isSelectedCountLoading: false});
    });
});

describe('SearchBulkActionsButton group selection label', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        mockExcludedTransactions = {};
        mockSelectedTransactions = {};
        mockSearchData = {};
        mockSearchCount = undefined;
        mockSearchIsLoading = false;
        mockIsOffline = false;
        mockAreAllMatchingItemsSelected = false;
        mockShouldUseNarrowLayout = false;
    });

    const selectGroups = (...keys: string[]) => {
        mockSelectedTransactions = Object.fromEntries(keys.map((key) => [key, makeTransaction()]));
    };

    it('counts the expenses a selected settlement group holds', () => {
        // Given a selected settlement that holds 12 expenses
        mockSearchData = {[`${CONST.SEARCH.GROUP_PREFIX}cleared`]: {count: 12}};
        selectGroups(`${CONST.SEARCH.GROUP_PREFIX}cleared`);

        // When the selection count renders
        render(<SearchBulkActionsButton queryJSON={queryJSON} />);

        // Then the count reflects the expenses inside the settlement
        expect(getBarProps().selectedCount).toBe(12);
    });

    it('leaves out the expenses unchecked out of a group checked while collapsed', () => {
        // Given a group of 12 expenses checked while collapsed, two of which were then unchecked under other groups
        mockSearchData = {[`${CONST.SEARCH.GROUP_PREFIX}cleared`]: {count: 12}};
        mockSelectedTransactions = {[`${CONST.SEARCH.GROUP_PREFIX}cleared`]: {...makeTransaction(), uncheckedRows: {X: makeTransaction(), Y: makeTransaction()}}};

        // When the selection count renders
        render(<SearchBulkActionsButton queryJSON={queryJSON} />);

        // Then the count is the group's expenses still checked
        expect(getBarProps().selectedCount).toBe(10);
    });

    it('counts a selected cash back group as one item even though it holds no expenses', () => {
        // Given a selected cash back row, which holds no expenses
        mockSearchData = {[`${CONST.SEARCH.GROUP_PREFIX}cashBack`]: {count: 0, isCashBack: true}};
        selectGroups(`${CONST.SEARCH.GROUP_PREFIX}cashBack`);

        // When the selection count renders
        render(<SearchBulkActionsButton queryJSON={queryJSON} />);

        // Then it still counts as one selected item, so the header never says 0 selected
        expect(getBarProps().selectedCount).toBe(1);
    });

    it('keeps the all-matching count when the cash back row is unchecked after selecting all', () => {
        // Given every match is selected and the cash back row is then unchecked
        mockAreAllMatchingItemsSelected = true;
        mockSearchCount = 50;
        mockSearchData = {[`${CONST.SEARCH.GROUP_PREFIX}cashBack`]: {count: 0, isCashBack: true}};
        mockExcludedTransactions = {[`${CONST.SEARCH.GROUP_PREFIX}cashBack`]: makeTransaction()};

        // When the selection count renders
        render(<SearchBulkActionsButton queryJSON={queryJSON} />);

        // Then nothing is taken off the server count, because that count only sums expenses and the credit holds none
        expect(getBarProps().selectedCount).toBe(50);
    });

    it('adds the cash back row to the expenses of the settlements selected alongside it', () => {
        // Given a cash back row selected alongside a settlement of 12 expenses
        mockSearchData = {
            [`${CONST.SEARCH.GROUP_PREFIX}cashBack`]: {count: 0, isCashBack: true},
            [`${CONST.SEARCH.GROUP_PREFIX}cleared`]: {count: 12},
        };
        selectGroups(`${CONST.SEARCH.GROUP_PREFIX}cashBack`, `${CONST.SEARCH.GROUP_PREFIX}cleared`);

        // When the selection count renders
        render(<SearchBulkActionsButton queryJSON={queryJSON} />);

        // Then the cash back row adds one to the settlement's expenses
        expect(getBarProps().selectedCount).toBe(13);
    });
});

describe('SearchBulkActionsButton with violation groups that share an expense', () => {
    const missingCategoryKey: SearchGroupKey = `${CONST.SEARCH.GROUP_PREFIX}${CONST.VIOLATIONS.MISSING_CATEGORY}`;
    const receiptRequiredKey: SearchGroupKey = `${CONST.SEARCH.GROUP_PREFIX}${CONST.VIOLATIONS.RECEIPT_REQUIRED}`;
    const violationQueryJSON = buildSearchQueryJSON(`type:expense group-by:${CONST.SEARCH.GROUP_BY.VIOLATION}`);
    if (!violationQueryJSON) {
        throw new Error('Expected the violation query to be valid');
    }

    const renderButton = () => render(<SearchBulkActionsButton queryJSON={violationQueryJSON} />);

    /** The search data the bar reads, typed so the test can build the same union the footer asks for. */
    let unionSearchData: SearchResultDataType = {};

    /** The hash the footer asks the union under, which the bar reads the answer by. */
    const getUnionHash = () => {
        const union = getSharedGroupUnion(violationQueryJSON, mockSelectedTransactions, unionSearchData, false);
        if (!union) {
            throw new Error('Expected a union for the selected groups');
        }
        return union.unionQueryJSON.hash;
    };

    /** An expense checked on its own, carrying the violation it is grouped by. */
    const makeLooseExpense = (key: string, violationName: ViolationName): SelectedTransactions[string] => ({
        ...makeTransaction(),
        transaction: buildTransactionRow(3, key, {violationNames: [violationName]}),
    });

    beforeEach(() => {
        jest.clearAllMocks();
        mockExcludedTransactions = {};
        mockSearchCount = 3;
        mockSearchIsLoading = false;
        mockIsOffline = false;
        mockAreAllMatchingItemsSelected = false;
        mockShouldUseNarrowLayout = false;
        mockFooterConversion = undefined;
        mockSearchCurrency = 'USD';
        mockSearchQueryJSON = violationQueryJSON;
        // Missing category holds X and Y, and Receipt required holds X as well
        unionSearchData = {};
        unionSearchData[missingCategoryKey] = {violation: CONST.VIOLATIONS.MISSING_CATEGORY, count: 2, total: 6000, currency: 'USD'};
        unionSearchData[receiptRequiredKey] = {violation: CONST.VIOLATIONS.RECEIPT_REQUIRED, count: 1, total: 5000, currency: 'USD'};
        mockSearchData = unionSearchData;
        mockSelectedTransactions = {[missingCategoryKey]: makeTransaction(), [receiptRequiredKey]: makeTransaction()};
    });

    afterAll(() => {
        mockSearchQueryJSON = undefined;
    });

    it('waits for the union of the groups rather than showing their counts added up, and leaves asking for it to the footer', () => {
        // Given both groups checked while collapsed, and no answer yet for their union

        // When the selection count renders
        renderButton();

        // Then the bar loads instead of showing 3 for the shared expense counted twice, and sends no request of its own
        expect(getBarProps().isSelectedCountLoading).toBe(true);
        expect(getFooterConvertedAmounts).not.toHaveBeenCalled();
    });

    it('counts the shared expense once once the union is answered', () => {
        // Given the server's answer for the union of the two groups
        mockFooterConversion = {searchTotals: {[getUnionHash()]: {USD: {count: 2, total: 6000}}}};

        // When the selection count renders
        renderButton();

        // Then it counts the two expenses the groups hold between them
        expect(getBarProps()).toEqual({selectedCount: 2, isSelectedCountLoading: false});
    });

    it('adds an expense checked on its own only when none of the checked groups holds it', () => {
        // Given the union answered, with one expense checked on its own that no checked group holds and one that Receipt required holds by its violation
        mockSelectedTransactions = {
            ...mockSelectedTransactions,
            loose: makeLooseExpense('loose', CONST.VIOLATIONS.OVER_LIMIT),
            held: makeLooseExpense('held', CONST.VIOLATIONS.RECEIPT_REQUIRED),
        };
        mockFooterConversion = {searchTotals: {[getUnionHash()]: {USD: {count: 2, total: 6000}}}};

        // When the selection count renders
        renderButton();

        // Then only the expense outside the groups is added, since the union already counts the other one
        expect(getBarProps()).toEqual({selectedCount: 3, isSelectedCountLoading: false});
    });

    it('takes an expense unchecked out of a group checked while collapsed off the union', () => {
        // Given Y unchecked out of Missing category, which the union the server answered still counts
        mockSelectedTransactions = {...mockSelectedTransactions, [missingCategoryKey]: {...makeTransaction(), uncheckedRows: {Y: makeTransaction()}}};
        mockFooterConversion = {searchTotals: {[getUnionHash()]: {USD: {count: 2, total: 6000}}}};

        // When the selection count renders
        renderButton();

        // Then the bar counts only X
        expect(getBarProps()).toEqual({selectedCount: 1, isSelectedCountLoading: false});
    });

    it('says how many groups are selected offline, when no answer can arrive', () => {
        // Given both groups checked while offline, with no answer for their union
        mockIsOffline = true;
        mockShouldUseNarrowLayout = true;

        // When the selection count renders
        renderButton();

        // Then it names the selected groups rather than a count it can't know
        expect(getButtonProps()).toEqual({customText: 'search.groupsSelected:2', isLoading: false});
    });

    it('says how many groups are selected once the request has failed', () => {
        // Given both groups checked and the union request failed
        mockShouldUseNarrowLayout = true;
        mockFooterConversion = {failedSearchTotals: {[getUnionHash()]: {USD: true}}};

        // When the selection count renders
        renderButton();

        // Then it names the selected groups rather than loading for an answer that isn't coming
        expect(getButtonProps()).toEqual({customText: 'search.groupsSelected:2', isLoading: false});
    });
});

describe('SearchBulkActionsButton bulk pay', () => {
    const USER_BILLING_GRACE_PERIOD_END_KEY = `${ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_USER_BILLING_GRACE_PERIOD_END}1`;
    const BANK_ACCOUNT_ID = 5;
    const bankAccountList = createMock<BankAccountList>({[BANK_ACCOUNT_ID]: {accountData: {bankAccountID: BANK_ACCOUNT_ID}}});
    const userBillingGracePeriodEnds = {[USER_BILLING_GRACE_PERIOD_END_KEY]: {value: 1700000001}};

    beforeEach(() => {
        jest.clearAllMocks();
        mockShouldUseNarrowLayout = false;
        mockBulkPayData = {bankAccountList, userBillingGracePeriodEnds, amountOwed: 1500, ownerBillingGracePeriodEnd: 1700000000};
    });

    afterAll(() => {
        mockBulkPayData = {};
    });

    it('pays in the same tick as the press, with the bank accounts and billing state from useSearchBulkActions', () => {
        // Given the bulk actions bar is shown with the bank accounts and billing state useSearchBulkActions already subscribes to
        render(<SearchBulkActionsButton queryJSON={queryJSON} />);

        // When the user picks a payment option from the bar
        const payOption = createMock<PopoverMenuItem>({text: 'Pay elsewhere', key: CONST.IOU.PAYMENT_TYPE.ELSEWHERE});
        mockBulkActionBar.mock.calls.at(-1)?.at(0)?.onSubItemSelected?.(payOption);

        // Then the payment runs before the pay menu starts closing, so on iOS a blocking modal can wait for that close instead of a 1s timeout
        expect(handleBulkPayItemSelected).toHaveBeenCalledWith(
            expect.objectContaining({
                item: payOption,
                bankAccountList,
                userBillingGracePeriodEnds,
                amountOwed: 1500,
                ownerBillingGracePeriodEnd: 1700000000,
            }),
        );
    });
});

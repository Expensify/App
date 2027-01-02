import {fireEvent, render, screen} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';
import type {SplitListItemType} from '@components/SelectionList/ListItem/types';

import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import type {MoneyRequestNavigatorParamList} from '@libs/Navigation/types';

import DynamicSplitExpensePage from '@pages/iou/DynamicSplitExpensePage';
import updateSplitTransactionsFromSplitExpensesFlow from '@pages/iou/updateSplitTransactionsFromSplitExpensesFlow';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import SCREENS from '@src/SCREENS';
import type {Report, ReportAction, Transaction} from '@src/types/onyx';
import type {SearchResultDataType} from '@src/types/onyx/SearchResults';

import React from 'react';
import Onyx from 'react-native-onyx';

import createRandomTransaction from '../utils/collections/transaction';
import createMock from '../utils/createMock';
import * as TestHelper from '../utils/TestHelper';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

const CURRENT_USER_ACCOUNT_ID = 1;
const CURRENT_USER_LOGIN = 'current-user@example.com';
const SELF_DM_REPORT_ID = 'selfDM';
const APPROVED_REPORT_ID = 'approvedReport';
const ORIGINAL_TRANSACTION_ID = 'original';
const OPEN_SPLIT_TRANSACTION_ID = 'openSplit';
const FROZEN_SPLIT_TRANSACTION_ID = 'frozenSplit';
const MENTIONED_ACCOUNT_ID = 42;
const MENTIONED_LOGIN = 'mentioned@test.com';
const SPLIT_DRAFT_KEY = `${ONYXKEYS.COLLECTION.SPLIT_TRANSACTION_DRAFT}${ORIGINAL_TRANSACTION_ID}` as const;

let capturedSplitListData: SplitListItemType[] = [];
let mockSearchResultsData: SearchResultDataType | undefined;

jest.mock('@components/Search/SearchContext', () => ({
    useSearchResultsContext: jest.fn(() => ({
        currentSearchResults: mockSearchResultsData ? {data: mockSearchResultsData} : undefined,
    })),
    useSearchQueryContext: jest.fn(() => ({
        currentSearchHash: 0,
        currentSearchQueryJSON: undefined,
    })),
    useSearchSelectionActions: jest.fn(() => ({
        clearSelectedTransactions: jest.fn(),
    })),
}));

jest.mock('@hooks/useCurrentUserPersonalDetails', () =>
    jest.fn(() => ({
        accountID: 1,
        login: 'current-user@example.com',
        email: 'current-user@example.com',
    })),
);

jest.mock('@hooks/useDynamicBackPath', () => jest.fn(() => 'search'));

jest.mock('@libs/Navigation/Navigation', () => ({
    goBack: jest.fn(),
    navigate: jest.fn(),
    dismissModal: jest.fn(),
}));

jest.mock('@components/ScreenWrapper', () => {
    function MockScreenWrapper({children}: {children: React.ReactNode}) {
        return children;
    }
    return MockScreenWrapper;
});

jest.mock('@components/CollapsibleHeaderOnKeyboard', () => {
    function MockCollapsibleHeaderOnKeyboard({children}: {children: React.ReactNode}) {
        return children;
    }
    return MockCollapsibleHeaderOnKeyboard;
});

// Render only the amount tab synchronously - the real material top tab navigator needs a navigation container.
jest.mock('@libs/Navigation/OnyxTabNavigator', () => {
    function MockOnyxTabNavigator({children}: {children: React.ReactNode}) {
        return children;
    }
    function MockScreen({name, children}: {name: string; children: () => React.ReactNode}) {
        return name === 'amount' ? children() : null;
    }
    function MockTabScreenWithFocusTrapWrapper({children}: {children: React.ReactNode}) {
        return children;
    }
    return {
        __esModule: true,
        default: MockOnyxTabNavigator,
        TopTab: {Screen: MockScreen},
        TabScreenWithFocusTrapWrapper: MockTabScreenWithFocusTrapWrapper,
    };
});

// Saving is only checked for what the page hands to the flow, so the flow itself is not run
jest.mock('@pages/iou/updateSplitTransactionsFromSplitExpensesFlow', () => jest.fn());

jest.mock('@pages/iou/SplitList', () => {
    function MockSplitList({data}: {data: SplitListItemType[]}) {
        capturedSplitListData = data;
        return null;
    }
    return MockSplitList;
});

type DynamicSplitExpensePageProps = PlatformStackScreenProps<MoneyRequestNavigatorParamList, typeof SCREENS.MONEY_REQUEST.DYNAMIC_SPLIT_EXPENSE_SEARCH>;

function makeTransaction(transactionID: string, reportID: string, amount: number): Transaction {
    // Pin status - createRandomTransaction randomizes it, and isSplitAction treats PENDING as non-editable.
    return {
        ...createRandomTransaction(0),
        transactionID,
        reportID,
        amount,
        currency: CONST.CURRENCY.USD,
        status: CONST.TRANSACTION.STATUS.POSTED,
    };
}

function renderPage() {
    const route = createMock<DynamicSplitExpensePageProps['route']>({
        key: 'DynamicSplitExpenseSearch',
        name: SCREENS.MONEY_REQUEST.DYNAMIC_SPLIT_EXPENSE_SEARCH,
        params: {
            splitReportID: SELF_DM_REPORT_ID,
            originalTransactionID: ORIGINAL_TRANSACTION_ID,
            splitExpenseTransactionID: OPEN_SPLIT_TRANSACTION_ID,
        },
    });
    return render(
        <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider]}>
            <DynamicSplitExpensePage
                route={route}
                navigation={createMock<DynamicSplitExpensePageProps['navigation']>({})}
            />
        </ComposeProviders>,
    );
}

describe('DynamicSplitExpensePage', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        jest.clearAllMocks();
        capturedSplitListData = [];
        mockSearchResultsData = undefined;
        await Onyx.clear();

        const selfDMReport: Report = {
            reportID: SELF_DM_REPORT_ID,
            chatType: CONST.REPORT.CHAT_TYPE.SELF_DM,
            ownerAccountID: CURRENT_USER_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.OPEN,
            statusNum: CONST.REPORT.STATUS_NUM.OPEN,
        };
        await Promise.all([
            Onyx.set(ONYXKEYS.SESSION, {
                accountID: CURRENT_USER_ACCOUNT_ID,
                email: CURRENT_USER_LOGIN,
            }),
            Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${SELF_DM_REPORT_ID}`, selfDMReport),
            Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${ORIGINAL_TRANSACTION_ID}`, {
                ...makeTransaction(ORIGINAL_TRANSACTION_ID, SELF_DM_REPORT_ID, 300),
                comment: {comment: `<mention-user accountID="${MENTIONED_ACCOUNT_ID}"/>`},
            }),
            Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${OPEN_SPLIT_TRANSACTION_ID}`, makeTransaction(OPEN_SPLIT_TRANSACTION_ID, SELF_DM_REPORT_ID, 100)),
            Onyx.set(`${ONYXKEYS.COLLECTION.SPLIT_TRANSACTION_DRAFT}${ORIGINAL_TRANSACTION_ID}`, {
                ...makeTransaction(ORIGINAL_TRANSACTION_ID, SELF_DM_REPORT_ID, 300),
                comment: {
                    originalTransactionID: ORIGINAL_TRANSACTION_ID,
                    splitExpenses: [
                        {
                            transactionID: OPEN_SPLIT_TRANSACTION_ID,
                            amount: 100,
                            created: '2024-01-01',
                        },
                        {
                            transactionID: FROZEN_SPLIT_TRANSACTION_ID,
                            amount: 200,
                            created: '2024-01-01',
                        },
                    ],
                },
            }),
        ]);
        await waitForBatchedUpdatesWithAct();
    });

    it('renders and saves existing splits when the original, siblings and report exist only in search', async () => {
        // Given an existing split on a fresh device with only its draft stored outside the search snapshot.
        const original = makeTransaction(ORIGINAL_TRANSACTION_ID, CONST.REPORT.SPLIT_REPORT_ID, 300);
        const openSplit: Transaction = {
            ...makeTransaction(OPEN_SPLIT_TRANSACTION_ID, SELF_DM_REPORT_ID, 100),
            comment: {originalTransactionID: ORIGINAL_TRANSACTION_ID, source: CONST.IOU.TYPE.SPLIT},
        };
        const sibling: Transaction = {...openSplit, transactionID: FROZEN_SPLIT_TRANSACTION_ID, amount: 200};
        const searchResultsData: SearchResultDataType = {};
        searchResultsData[`${ONYXKEYS.COLLECTION.TRANSACTION}${ORIGINAL_TRANSACTION_ID}`] = original;
        searchResultsData[`${ONYXKEYS.COLLECTION.TRANSACTION}${OPEN_SPLIT_TRANSACTION_ID}`] = openSplit;
        searchResultsData[`${ONYXKEYS.COLLECTION.TRANSACTION}${FROZEN_SPLIT_TRANSACTION_ID}`] = sibling;
        searchResultsData[`${ONYXKEYS.COLLECTION.REPORT}${SELF_DM_REPORT_ID}`] = {
            reportID: SELF_DM_REPORT_ID,
            chatType: CONST.REPORT.CHAT_TYPE.SELF_DM,
            ownerAccountID: CURRENT_USER_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.OPEN,
            statusNum: CONST.REPORT.STATUS_NUM.OPEN,
        };
        const snapshotAction: ReportAction = {
            reportActionID: 'snapshotAction1',
            actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
            created: '2024-01-01',
            originalMessage: {type: CONST.IOU.REPORT_ACTION_TYPE.CREATE, IOUTransactionID: ORIGINAL_TRANSACTION_ID, amount: 300, currency: CONST.CURRENCY.USD},
        };
        const overriddenSnapshotAction: ReportAction = {
            reportActionID: 'sharedAction1',
            actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
            created: '2024-01-01',
            message: [{type: 'COMMENT', html: 'stale snapshot', text: 'stale snapshot'}],
        };
        const liveAction: ReportAction = {
            reportActionID: 'sharedAction1',
            actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
            created: '2024-01-02',
            message: [{type: 'COMMENT', html: 'live update', text: 'live update'}],
        };
        searchResultsData[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${SELF_DM_REPORT_ID}`] = {
            snapshotAction1: snapshotAction,
            sharedAction1: overriddenSnapshotAction,
        };
        mockSearchResultsData = searchResultsData;
        await Onyx.multiSet({
            [`${ONYXKEYS.COLLECTION.TRANSACTION}${ORIGINAL_TRANSACTION_ID}` as const]: null,
            [`${ONYXKEYS.COLLECTION.TRANSACTION}${OPEN_SPLIT_TRANSACTION_ID}` as const]: null,
            [`${ONYXKEYS.COLLECTION.REPORT}${SELF_DM_REPORT_ID}` as const]: null,
            [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${SELF_DM_REPORT_ID}` as const]: {
                sharedAction1: liveAction,
            },
            [SPLIT_DRAFT_KEY]: {
                ...original,
                reportID: SELF_DM_REPORT_ID,
                comment: {
                    originalTransactionID: ORIGINAL_TRANSACTION_ID,
                    splitExpenses: [
                        {transactionID: OPEN_SPLIT_TRANSACTION_ID, amount: -150, created: '2024-01-01'},
                        {transactionID: FROZEN_SPLIT_TRANSACTION_ID, amount: -150, created: '2024-01-01'},
                    ],
                },
            },
        });
        await waitForBatchedUpdatesWithAct();

        // When the search split overview is opened and the edited amounts are saved.
        renderPage();
        await waitForBatchedUpdatesWithAct();
        expect(capturedSplitListData.map((item) => item.transactionID)).toEqual([OPEN_SPLIT_TRANSACTION_ID, FROZEN_SPLIT_TRANSACTION_ID]);
        fireEvent.press(screen.getByText(TestHelper.translateLocal('common.save')));
        await waitForBatchedUpdatesWithAct();

        // Then the page remains available and sends the original, both existing siblings, and merged report actions (live winning) to the save flow.
        expect(updateSplitTransactionsFromSplitExpensesFlow).toHaveBeenCalledWith(
            expect.objectContaining({
                allTransactionsList: expect.objectContaining({
                    [`${ONYXKEYS.COLLECTION.TRANSACTION}${ORIGINAL_TRANSACTION_ID}`]: original,
                    [`${ONYXKEYS.COLLECTION.TRANSACTION}${OPEN_SPLIT_TRANSACTION_ID}`]: openSplit,
                    [`${ONYXKEYS.COLLECTION.TRANSACTION}${FROZEN_SPLIT_TRANSACTION_ID}`]: sibling,
                }),
                transactionData: expect.objectContaining({originalTransactionID: ORIGINAL_TRANSACTION_ID}),
                // The report only the search snapshot has must reach the save flow as well, or it saves as if the report were missing.
                transactionReport: expect.objectContaining({reportID: SELF_DM_REPORT_ID}),
                allReportsList: expect.objectContaining({[`${ONYXKEYS.COLLECTION.REPORT}${SELF_DM_REPORT_ID}`]: expect.objectContaining({reportID: SELF_DM_REPORT_ID})}),
                allReportActionsList: expect.objectContaining({
                    [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${SELF_DM_REPORT_ID}`]: {
                        snapshotAction1: snapshotAction,
                        sharedAction1: liveAction,
                    },
                }),
            }),
        );
    });

    it('marks a split whose approved report is only in search results data as non-editable', async () => {
        // Given a split opened from Spend whose transaction and approved report are only in the search snapshot, not in Onyx
        const searchResultsData: SearchResultDataType = {};
        searchResultsData[`${ONYXKEYS.COLLECTION.TRANSACTION}${FROZEN_SPLIT_TRANSACTION_ID}`] = makeTransaction(FROZEN_SPLIT_TRANSACTION_ID, APPROVED_REPORT_ID, 200);
        searchResultsData[`${ONYXKEYS.COLLECTION.REPORT}${APPROVED_REPORT_ID}`] = {
            reportID: APPROVED_REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            stateNum: CONST.REPORT.STATE_NUM.APPROVED,
            statusNum: CONST.REPORT.STATUS_NUM.APPROVED,
        };
        mockSearchResultsData = searchResultsData;

        // When the split page renders its rows
        renderPage();
        await waitForBatchedUpdatesWithAct();

        // Then the frozen split's row is read-only, matching the actions that ignore edits to it, while the open split stays editable
        const openRow = capturedSplitListData.find((item) => item.transactionID === OPEN_SPLIT_TRANSACTION_ID);
        const frozenRow = capturedSplitListData.find((item) => item.transactionID === FROZEN_SPLIT_TRANSACTION_ID);
        expect(openRow?.isEditable).toBe(true);
        expect(frozenRow?.isEditable).toBe(false);
    });

    it('keeps a split editable when its report in search results data is still open', async () => {
        // Given the same split from Spend, but its report is still open, so its amount may absorb changes
        const searchResultsData: SearchResultDataType = {};
        searchResultsData[`${ONYXKEYS.COLLECTION.TRANSACTION}${FROZEN_SPLIT_TRANSACTION_ID}`] = makeTransaction(FROZEN_SPLIT_TRANSACTION_ID, APPROVED_REPORT_ID, 200);
        searchResultsData[`${ONYXKEYS.COLLECTION.REPORT}${APPROVED_REPORT_ID}`] = {
            reportID: APPROVED_REPORT_ID,
            chatType: CONST.REPORT.CHAT_TYPE.SELF_DM,
            stateNum: CONST.REPORT.STATE_NUM.OPEN,
            statusNum: CONST.REPORT.STATUS_NUM.OPEN,
        };
        mockSearchResultsData = searchResultsData;

        // When the split page renders its rows
        renderPage();
        await waitForBatchedUpdatesWithAct();

        // Then both rows stay editable - only frozen splits are locked
        expect(capturedSplitListData).toHaveLength(2);
        expect(capturedSplitListData.every((item) => item.isEditable)).toBe(true);
    });

    it.each([
        {
            description: 'a name for each known user',
            personalDetailsList: {[MENTIONED_ACCOUNT_ID]: {accountID: MENTIONED_ACCOUNT_ID, login: MENTIONED_LOGIN}},
            expectedAccountIDToName: {[MENTIONED_ACCOUNT_ID]: MENTIONED_LOGIN},
        },
        {
            description: 'an empty name map when no personal details are loaded',
            personalDetailsList: undefined,
            expectedAccountIDToName: {},
        },
    ])('saves the splits with $description', async ({personalDetailsList, expectedAccountIDToName}) => {
        // Given splits that add up to the expense total (a self-DM expense total is negative), with or without personal details loaded
        await Onyx.multiSet({
            [SPLIT_DRAFT_KEY]: {
                ...makeTransaction(ORIGINAL_TRANSACTION_ID, SELF_DM_REPORT_ID, 300),
                comment: {
                    originalTransactionID: ORIGINAL_TRANSACTION_ID,
                    splitExpenses: [
                        {transactionID: OPEN_SPLIT_TRANSACTION_ID, amount: -100, created: '2024-01-01'},
                        {transactionID: FROZEN_SPLIT_TRANSACTION_ID, amount: -200, created: '2024-01-01'},
                    ],
                },
            },
            [ONYXKEYS.PERSONAL_DETAILS_LIST]: personalDetailsList,
        });
        renderPage();
        await waitForBatchedUpdatesWithAct();

        // When the splits are saved
        fireEvent.press(screen.getByText(TestHelper.translateLocal('common.save')));
        await waitForBatchedUpdatesWithAct();

        // Then the splits are saved with the names of the known users, so mentions in their descriptions stay readable
        expect(updateSplitTransactionsFromSplitExpensesFlow).toHaveBeenCalledWith(expect.objectContaining({accountIDToName: expectedAccountIDToName}));
    });

    it('blocks Save for a $0-rate split with an amount but no distance of its own, and allows it once a distance is set', async () => {
        // Given a $0-rate distance expense, with a policy that owns that rate
        const customUnitRateID = 'zeroRate';
        const distanceCustomUnit = {customUnitID: 'unit1', customUnitRateID, quantity: 5};
        const zeroRateSplitTransactionID = 'zeroRateSplit';
        const otherSplitTransactionID = 'otherSplit';

        await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}policy1`, {
            id: 'policy1',
            customUnits: {
                unit1: {
                    customUnitID: 'unit1',
                    name: CONST.CUSTOM_UNITS.NAME_DISTANCE,
                    attributes: {unit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES},
                    rates: {
                        [customUnitRateID]: {customUnitRateID, name: 'Zero rate', rate: 0, currency: CONST.CURRENCY.USD, enabled: true},
                    },
                },
            },
        });

        await Promise.all([
            Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${ORIGINAL_TRANSACTION_ID}`, {iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE, comment: {customUnit: distanceCustomUnit}}),
            Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${zeroRateSplitTransactionID}`, {
                ...makeTransaction(zeroRateSplitTransactionID, SELF_DM_REPORT_ID, 100),
                iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE,
                comment: {customUnit: {...distanceCustomUnit, quantity: 0}},
            }),
            Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${otherSplitTransactionID}`, {
                ...makeTransaction(otherSplitTransactionID, SELF_DM_REPORT_ID, 200),
                iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE,
                comment: {customUnit: distanceCustomUnit},
            }),
            Onyx.merge(`${ONYXKEYS.COLLECTION.SPLIT_TRANSACTION_DRAFT}${ORIGINAL_TRANSACTION_ID}`, {
                comment: {
                    splitExpenses: [
                        {transactionID: zeroRateSplitTransactionID, amount: 100, created: '2024-01-01', customUnit: {...distanceCustomUnit, quantity: 0}},
                        {transactionID: otherSplitTransactionID, amount: 200, created: '2024-01-01', customUnit: distanceCustomUnit},
                    ],
                },
            }),
        ]);
        await waitForBatchedUpdatesWithAct();

        // When the split page renders and Save is pressed while the $0-rate split still has no distance of its own
        renderPage();
        await waitForBatchedUpdatesWithAct();
        fireEvent.press(screen.getByText('Save'));
        await waitForBatchedUpdatesWithAct();

        // Then the quantity-required error blocks the save
        expect(screen.getByText('Please enter a valid distance before continuing.')).toBeOnTheScreen();

        // When the split's own distance is filled in and Save is pressed again
        await Onyx.merge(`${ONYXKEYS.COLLECTION.SPLIT_TRANSACTION_DRAFT}${ORIGINAL_TRANSACTION_ID}`, {
            comment: {
                splitExpenses: [
                    {transactionID: zeroRateSplitTransactionID, amount: 100, created: '2024-01-01', customUnit: {...distanceCustomUnit, quantity: 2}},
                    {transactionID: otherSplitTransactionID, amount: 200, created: '2024-01-01', customUnit: distanceCustomUnit},
                ],
            },
        });
        await waitForBatchedUpdatesWithAct();
        fireEvent.press(screen.getByText('Save'));
        await waitForBatchedUpdatesWithAct();

        // Then the error no longer blocks the save
        expect(screen.queryByText('Please enter a valid distance before continuing.')).not.toBeOnTheScreen();
    });
});

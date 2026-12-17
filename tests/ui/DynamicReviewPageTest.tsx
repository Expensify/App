import {act, fireEvent, render, screen} from '@testing-library/react-native';

import ActivityIndicator from '@components/ActivityIndicator';
import ComposeProviders from '@components/ComposeProviders';
import {CurrentUserPersonalDetailsContext} from '@components/CurrentUserPersonalDetailsProvider';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';

import useNetwork from '@hooks/useNetwork';

import {openReport} from '@libs/actions/Report';
import {getDuplicateTransactionDetails} from '@libs/actions/Transaction';
import navigationRef from '@libs/Navigation/navigationRef';
import createPlatformStackNavigator from '@libs/Navigation/PlatformStackNavigation/createPlatformStackNavigator';

import DynamicReviewPage from '@pages/TransactionDuplicate/DynamicReviewPage';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import SCREENS from '@src/SCREENS';
import type {Report, Transaction} from '@src/types/onyx';

import type {PressableProps, ViewProps} from 'react-native';

import {NavigationContainer} from '@react-navigation/native';
import React from 'react';
import Onyx from 'react-native-onyx';

import * as LHNTestUtils from '../utils/LHNTestUtils';
import * as TestHelper from '../utils/TestHelper';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

const ACCOUNT_ID = 1;
const THREAD_REPORT_ID = 'threadOfDraftExpense';
const DRAFT_REPORT_ID = 'draftReport';
const OTHER_REPORT_ID = 'otherReport';
const IOU_ACTION_ID = 'iouActionOfDraftExpense';
const DRAFT_TRANSACTION_ID = 'draftTransaction';
const OTHER_TRANSACTION_ID = 'otherTransaction';

const LOADING_FLAG_KEY = `${ONYXKEYS.COLLECTION.RAM_ONLY_IS_LOADING_DUPLICATE_TRANSACTION_DETAILS}${DRAFT_TRANSACTION_ID}` as const;
const THREAD_LOADING_STATE_KEY = `${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}${THREAD_REPORT_ID}` as const;

const OPEN_REPORT_STATE = {stateNum: CONST.REPORT.STATE_NUM.OPEN, statusNum: CONST.REPORT.STATUS_NUM.OPEN};
const PAID_REPORT_STATE = {stateNum: CONST.REPORT.STATE_NUM.APPROVED, statusNum: CONST.REPORT.STATUS_NUM.REIMBURSED};

jest.mock('@hooks/useDynamicBackPath', () => jest.fn(() => ''));
jest.mock('@hooks/useNetwork', () => jest.fn(() => ({isOffline: false})));

// The thread's OpenReport response is written to Onyx by the tests, so the request itself isn't sent
jest.mock('@libs/actions/Report', () => ({
    ...jest.requireActual<Record<string, unknown>>('@libs/actions/Report'),
    openReport: jest.fn(),
}));

// The page's loading state is driven from Onyx below, so the request itself isn't sent
jest.mock('@libs/actions/Transaction', () => ({
    ...jest.requireActual<Record<string, unknown>>('@libs/actions/Transaction'),
    getDuplicateTransactionDetails: jest.fn(),
}));

type MockDuplicateTransactionsListProps = {
    transactions: Transaction[];
    selectedTransactionID?: string;
    onSelectTransaction: (transactionID: string) => void;
};

// The tests only check which row is selected and which buttons show, so each row is a plain pressable
jest.mock('@pages/TransactionDuplicate/DuplicateTransactionsList', () => {
    const RN = jest.requireActual<{View: React.ComponentType<ViewProps>; Pressable: React.ComponentType<PressableProps>}>('react-native');
    return ({transactions, selectedTransactionID, onSelectTransaction}: MockDuplicateTransactionsListProps) => (
        <RN.View testID="duplicate-transactions-list">
            {transactions.map((transaction) => (
                <RN.Pressable
                    key={transaction.transactionID}
                    testID={`duplicate-row-${transaction.transactionID}`}
                    accessibilityState={{selected: transaction.transactionID === selectedTransactionID}}
                    onPress={() => onSelectTransaction(transaction.transactionID)}
                />
            ))}
        </RN.View>
    );
});

const Stack = createPlatformStackNavigator<Record<string, {reportID: string}>>();

TestHelper.setupGlobalFetchMock();

const OTHER_ACCOUNT_ID = 2;
const CARD_FIELDS: Partial<Transaction> = {managedCard: true, bank: 'vcf', cardName: 'Visa'};

const buildExpense = (transactionID: string, reportID: string, overrides: Partial<Transaction> = {}) => ({
    transactionID,
    reportID,
    amount: -1000,
    currency: CONST.CURRENCY.USD,
    created: '2026-10-01',
    merchant: 'Ramen',
    comment: {},
    ...overrides,
});

const buildExpenseReport = (reportID: string, reportState: Pick<Report, 'stateNum' | 'statusNum'>) => ({
    reportID,
    type: CONST.REPORT.TYPE.EXPENSE,
    ownerAccountID: ACCOUNT_ID,
    ...reportState,
});

// What GetDuplicateTransactionDetails writes when it responds: the other duplicate, its report, and the finished flag
const finishLoadingOtherDuplicate = async (reportState: Pick<Report, 'stateNum' | 'statusNum'>) => {
    await act(async () => {
        await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${OTHER_TRANSACTION_ID}`, buildExpense(OTHER_TRANSACTION_ID, OTHER_REPORT_ID));
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${OTHER_REPORT_ID}`, buildExpenseReport(OTHER_REPORT_ID, reportState));
        await Onyx.set(LOADING_FLAG_KEY, false);
    });
    await waitForBatchedUpdatesWithAct();
};

const renderPage = async () => {
    render(
        <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider]}>
            <CurrentUserPersonalDetailsContext.Provider value={{accountID: ACCOUNT_ID}}>
                <NavigationContainer ref={navigationRef}>
                    <Stack.Navigator>
                        <Stack.Screen
                            name={SCREENS.TRANSACTION_DUPLICATE.DYNAMIC_REVIEW}
                            component={DynamicReviewPage}
                            initialParams={{reportID: THREAD_REPORT_ID}}
                        />
                    </Stack.Navigator>
                </NavigationContainer>
            </CurrentUserPersonalDetailsContext.Provider>
        </ComposeProviders>,
    );
    await waitForBatchedUpdatesWithAct();
};

const keepAllLabel = () => TestHelper.translateLocal('iou.keepAll');
const keepSelectedLabel = () => TestHelper.translateLocal('iou.keepSelected');
const unavailableMessage = () => TestHelper.translateLocal('iou.someDuplicatesAreUnavailable');
const cardDuplicatesMessage = () => TestHelper.translateLocal('iou.cardDuplicatesCannotBeMerged');
const keepCardMessage = () => TestHelper.translateLocal('iou.keepCardDuplicate');
const notFoundMessage = () => TestHelper.translateLocal('notFound.notHere');

// What the server can leave in Onyx for a thread that was never opened: the report without its parent link
const setThreadWithoutParentLink = async () => {
    await act(async () => {
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${THREAD_REPORT_ID}`, {...LHNTestUtils.getFakeReport(), reportID: THREAD_REPORT_ID});
    });
    await waitForBatchedUpdatesWithAct();
};

// Loads both duplicates on open reports, so the card rule is the only thing that can hide Keep selected
const loadDuplicatePair = async ({
    draftExpense,
    otherExpense,
    ownerAccountID = ACCOUNT_ID,
}: {
    draftExpense: Partial<Transaction>;
    otherExpense: Partial<Transaction>;
    ownerAccountID?: number;
}) => {
    await act(async () => {
        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${DRAFT_TRANSACTION_ID}`, draftExpense);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${DRAFT_REPORT_ID}`, {ownerAccountID});
        await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${OTHER_TRANSACTION_ID}`, buildExpense(OTHER_TRANSACTION_ID, OTHER_REPORT_ID, otherExpense));
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${OTHER_REPORT_ID}`, {...buildExpenseReport(OTHER_REPORT_ID, OPEN_REPORT_STATE), ownerAccountID});
        await Onyx.set(LOADING_FLAG_KEY, false);
    });
    await waitForBatchedUpdatesWithAct();
};

describe('Reviewing duplicates that load late', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        jest.mocked(useNetwork).mockReturnValue({isOffline: false});
        jest.mocked(getDuplicateTransactionDetails).mockClear();
        jest.mocked(openReport).mockClear();
        await act(async () => {
            await Onyx.clear();
            await Onyx.set(ONYXKEYS.NVP_PREFERRED_LOCALE, CONST.LOCALES.EN);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${DRAFT_REPORT_ID}`, buildExpenseReport(DRAFT_REPORT_ID, OPEN_REPORT_STATE));
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${THREAD_REPORT_ID}`, {
                ...LHNTestUtils.getFakeReport(),
                reportID: THREAD_REPORT_ID,
                parentReportID: DRAFT_REPORT_ID,
                parentReportActionID: IOU_ACTION_ID,
            });
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${DRAFT_REPORT_ID}`, {
                [IOU_ACTION_ID]: {
                    ...LHNTestUtils.getFakeReportAction(),
                    reportActionID: IOU_ACTION_ID,
                    reportID: DRAFT_REPORT_ID,
                    actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                    actorAccountID: ACCOUNT_ID,
                    childReportID: THREAD_REPORT_ID,
                    message: {
                        type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
                        IOUTransactionID: DRAFT_TRANSACTION_ID,
                        IOUReportID: DRAFT_REPORT_ID,
                        amount: 1000,
                        currency: CONST.CURRENCY.USD,
                        text: '',
                    },
                },
            });
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${DRAFT_TRANSACTION_ID}`, buildExpense(DRAFT_TRANSACTION_ID, DRAFT_REPORT_ID));
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${DRAFT_TRANSACTION_ID}`, [
                {name: CONST.VIOLATIONS.DUPLICATED_TRANSACTION, type: CONST.VIOLATION_TYPES.WARNING, data: {duplicates: [OTHER_TRANSACTION_ID]}},
            ]);
        });
        await waitForBatchedUpdatesWithAct();
    });

    it('shows a loader instead of a partial list while the other duplicate is loading', async () => {
        // Given the request for the other duplicate is in flight and only this expense is in Onyx
        await act(async () => {
            await Onyx.set(LOADING_FLAG_KEY, true);
        });

        // When the review opens
        await renderPage();

        // Then only the loader shows, because neither action is safe to offer on a partial list
        expect(screen.UNSAFE_queryByType(ActivityIndicator)).not.toBeNull();
        expect(screen.queryByTestId('duplicate-transactions-list')).not.toBeOnTheScreen();
        expect(screen.queryByText(keepAllLabel())).not.toBeOnTheScreen();
        expect(screen.queryByText(keepSelectedLabel())).not.toBeOnTheScreen();
    });

    it('shows a loader on the first render, before the request has set the flag', async () => {
        // Given the flag has never been set, which is the state before the page's effect sends the request

        // When the review opens
        await renderPage();

        // Then the loader shows, so Keep selected doesn't appear for the frames before the request starts
        expect(screen.UNSAFE_queryByType(ActivityIndicator)).not.toBeNull();
        expect(screen.queryByText(keepSelectedLabel())).not.toBeOnTheScreen();
    });

    it('offers only Keep all once the other duplicate turns out to be paid', async () => {
        // Given the review is waiting on the other duplicate
        await act(async () => {
            await Onyx.set(LOADING_FLAG_KEY, true);
        });
        await renderPage();

        // When the response brings a duplicate on a paid report
        await finishLoadingOtherDuplicate(PAID_REPORT_STATE);

        // Then Keep selected stays hidden, because merging into a paid report fails server-side
        expect(screen.UNSAFE_queryByType(ActivityIndicator)).toBeNull();
        expect(screen.getByText(keepAllLabel())).toBeOnTheScreen();
        expect(screen.getByText(TestHelper.translateLocal('iou.someDuplicatesArePaid'))).toBeOnTheScreen();
        expect(screen.queryByText(unavailableMessage())).not.toBeOnTheScreen();
        expect(screen.queryByText(keepSelectedLabel())).not.toBeOnTheScreen();
    });

    it('offers Keep selected once the other duplicate turns out to be on an open report', async () => {
        // Given the review is waiting on the other duplicate
        await act(async () => {
            await Onyx.set(LOADING_FLAG_KEY, true);
        });
        await renderPage();

        // When the response brings a duplicate on an open report
        await finishLoadingOtherDuplicate(OPEN_REPORT_STATE);

        // Then both actions show, because every duplicate is known to be mergeable
        expect(screen.UNSAFE_queryByType(ActivityIndicator)).toBeNull();
        expect(screen.getByText(keepAllLabel())).toBeOnTheScreen();
        expect(screen.getByText(keepSelectedLabel())).toBeOnTheScreen();
        expect(screen.queryByText(unavailableMessage())).not.toBeOnTheScreen();
    });

    it('stops loading but hides Keep selected when the request finishes without the other duplicate', async () => {
        // Given the request has finished and the other duplicate never arrived
        await act(async () => {
            await Onyx.set(LOADING_FLAG_KEY, false);
        });

        // When the review opens
        await renderPage();

        // Then the user isn't stuck on the loader, and Keep selected stays hidden because the duplicate could be paid, and the user is told why
        expect(screen.UNSAFE_queryByType(ActivityIndicator)).toBeNull();
        expect(screen.getByText(keepAllLabel())).toBeOnTheScreen();
        expect(screen.queryByText(keepSelectedLabel())).not.toBeOnTheScreen();
        expect(screen.getByText(unavailableMessage())).toBeOnTheScreen();
    });

    it('hides Keep selected when the other duplicate is loaded but its report is not', async () => {
        // Given the other duplicate is cached without its report, as happens after the report is evicted from Onyx
        await act(async () => {
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${OTHER_TRANSACTION_ID}`, buildExpense(OTHER_TRANSACTION_ID, OTHER_REPORT_ID));
            await Onyx.set(LOADING_FLAG_KEY, false);
        });

        // When the review opens
        await renderPage();

        // Then Keep selected stays hidden, because the missing report could be approved or paid
        expect(screen.getByText(keepAllLabel())).toBeOnTheScreen();
        expect(screen.queryByText(keepSelectedLabel())).not.toBeOnTheScreen();
        expect(screen.getByText(unavailableMessage())).toBeOnTheScreen();
    });

    it('skips the loader offline, because the request cannot finish', async () => {
        // Given the user is offline and the other duplicate isn't in Onyx
        jest.mocked(useNetwork).mockReturnValue({isOffline: true});

        // When the review opens
        await renderPage();

        // Then what's available is shown, with Keep selected hidden because the other duplicate's state is unknown
        expect(screen.UNSAFE_queryByType(ActivityIndicator)).toBeNull();
        expect(screen.getByText(keepAllLabel())).toBeOnTheScreen();
        expect(screen.queryByText(keepSelectedLabel())).not.toBeOnTheScreen();
        expect(screen.getByText(unavailableMessage())).toBeOnTheScreen();
    });

    it('fetches the duplicates when the app reconnects after opening offline', async () => {
        // Given the review was opened offline, where the fetch is skipped because it couldn't set the loading flag
        jest.mocked(useNetwork).mockReturnValue({isOffline: true});
        await renderPage();
        expect(getDuplicateTransactionDetails).not.toHaveBeenCalled();

        // When the app comes back online and the page renders again
        jest.mocked(useNetwork).mockReturnValue({isOffline: false});
        await act(async () => {
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}unrelated`, []);
        });
        await waitForBatchedUpdatesWithAct();

        // Then the duplicates are fetched, so the loader that now shows has a request that will end it
        expect(getDuplicateTransactionDetails).toHaveBeenCalledWith(DRAFT_TRANSACTION_ID);
    });

    it('hides Keep selected when the owner reviews two card duplicates', async () => {
        // Given the owner's two duplicates were both imported from a card
        await loadDuplicatePair({draftExpense: CARD_FIELDS, otherExpense: CARD_FIELDS});

        // When the review opens
        await renderPage();

        // Then only Keep all is offered with the card reason, because Auth rejects merging two card expenses. The
        // unloaded-duplicates message stays hidden because both duplicates did load.
        expect(screen.getByText(keepAllLabel())).toBeOnTheScreen();
        expect(screen.queryByText(keepSelectedLabel())).not.toBeOnTheScreen();
        expect(screen.getByText(cardDuplicatesMessage())).toBeOnTheScreen();
        expect(screen.queryByText(unavailableMessage())).not.toBeOnTheScreen();
    });

    it('offers Keep selected to a non-owner reviewing two card duplicates', async () => {
        // Given two card duplicates on reports owned by someone else, as an approver or admin sees them
        await loadDuplicatePair({draftExpense: CARD_FIELDS, otherExpense: CARD_FIELDS, ownerAccountID: OTHER_ACCOUNT_ID});

        // When the review opens
        await renderPage();

        // Then Keep selected is offered, because for a non-owner it holds the other expenses instead of merging them
        expect(screen.getByText(keepSelectedLabel())).toBeOnTheScreen();
        expect(screen.queryByText(cardDuplicatesMessage())).not.toBeOnTheScreen();
    });

    it('selects the card expense by default for the owner of a cash and card pair', async () => {
        // Given the owner reviews a cash expense whose duplicate is a card expense
        await loadDuplicatePair({draftExpense: {}, otherExpense: CARD_FIELDS});

        // When the review opens
        await renderPage();

        // Then the card expense is selected and can be kept, since it's the only one Auth lets the owner keep
        expect(screen.getByTestId(`duplicate-row-${OTHER_TRANSACTION_ID}`)).toBeSelected();
        expect(screen.getByText(keepSelectedLabel())).toBeEnabled();
    });

    it('disables Keep selected when the owner selects the cash expense of a cash and card pair', async () => {
        // Given the owner reviews a cash expense whose duplicate is a card expense
        await loadDuplicatePair({draftExpense: {}, otherExpense: CARD_FIELDS});
        await renderPage();

        // When the owner selects the cash expense
        fireEvent.press(screen.getByTestId(`duplicate-row-${DRAFT_TRANSACTION_ID}`));
        await waitForBatchedUpdatesWithAct();

        // Then Keep selected is disabled and the page says to keep the card expense, since keeping the cash one would delete the card expense
        expect(screen.getByText(keepSelectedLabel())).toBeDisabled();
        expect(screen.getByText(keepCardMessage())).toBeOnTheScreen();
    });

    it('opens the thread when only a stub without a parent report is in Onyx', async () => {
        // Given the thread is only a stub, as when an admin opens the review without having opened the expense
        await act(async () => {
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${THREAD_REPORT_ID}`, {reportID: THREAD_REPORT_ID});
        });
        await waitForBatchedUpdatesWithAct();

        // When the review opens
        await renderPage();

        // Then the thread is fetched, so its parent report and expense can load
        expect(openReport).toHaveBeenCalledWith(expect.objectContaining({reportID: THREAD_REPORT_ID}));
    });

    it('does not show the not found view while only the thread stub is in Onyx', async () => {
        // Given the thread is only a stub, so its parent report and expense are not known yet
        await act(async () => {
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${THREAD_REPORT_ID}`, {reportID: THREAD_REPORT_ID});
        });
        await waitForBatchedUpdatesWithAct();

        // When the review opens and the fetch of the thread is still pending
        await renderPage();

        // Then the page waits for the fetch and does not tell the admin that the page is not here
        expect(screen.queryByTestId('FullPageNotFoundView')).not.toBeOnTheScreen();
    });

    it('does not open the thread when it is already loaded with its parent report', async () => {
        // Given the thread is loaded with its parent report (the default setup)

        // When the review opens
        await renderPage();

        // Then no extra fetch is sent
        expect(openReport).not.toHaveBeenCalled();
    });

    it('lists the duplicates once OpenReport fills in the parent link', async () => {
        // Given the review opened on a thread without its parent link
        await setThreadWithoutParentLink();
        await renderPage();

        // When OpenReport responds with the full thread
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${THREAD_REPORT_ID}`, {parentReportID: DRAFT_REPORT_ID, parentReportActionID: IOU_ACTION_ID});
            await Onyx.set(THREAD_LOADING_STATE_KEY, {hasOnceLoadedReportActions: true, isLoadingInitialReportActions: false});
        });
        await waitForBatchedUpdatesWithAct();
        await finishLoadingOtherDuplicate(OPEN_REPORT_STATE);

        // Then the duplicates are listed, since the expense is resolved through the parent link
        expect(screen.getByTestId('duplicate-transactions-list')).toBeOnTheScreen();
        expect(screen.queryByText(notFoundMessage())).not.toBeOnTheScreen();
    });

    it('shows not found when the thread still has no parent link after OpenReport', async () => {
        // Given OpenReport for the thread finished and the thread still has no parent link
        await setThreadWithoutParentLink();
        await act(async () => {
            await Onyx.set(THREAD_LOADING_STATE_KEY, {hasOnceLoadedReportActions: true, isLoadingInitialReportActions: false});
        });

        // When the review opens
        await renderPage();

        // Then not found shows, because there is no expense left to review
        expect(screen.getByText(notFoundMessage())).toBeOnTheScreen();
    });
});

import {act, fireEvent, render, screen, waitFor} from '@testing-library/react-native';

import {CurrentUserPersonalDetailsProvider} from '@components/CurrentUserPersonalDetailsProvider';
import HTMLEngineProvider from '@components/HTMLEngineProvider';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';
import {SearchResultsContext} from '@components/Search/SearchContext';

import type {SuggestMergeReportsParams} from '@hooks/useMergeReportsSuggestion';

import initOnyxDerivedValues from '@libs/actions/OnyxDerived';
import {fetchOutstandingReports} from '@libs/actions/OutstandingReports';
import {changeTransactionsReport, setTransactionReport} from '@libs/actions/Transaction';
import Navigation from '@libs/Navigation/Navigation';
import {getIsOffline} from '@libs/NetworkState';

import DynamicIOURequestEditReportWithWritableReportOrNotFound from '@pages/iou/request/step/DynamicIOURequestEditReport';
import DynamicIOURequestStepReportWithWritableReportOrNotFound from '@pages/iou/request/step/DynamicIOURequestStepReport';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {SearchResults} from '@src/types/onyx';
import type Transaction from '@src/types/onyx/Transaction';

import type {NavigationState} from '@react-navigation/native';

import {useNavigationState} from '@react-navigation/native';
import React from 'react';
import Onyx from 'react-native-onyx';

import createRandomPolicy from '../../utils/collections/policies';
import {createPolicyExpenseChat, createRandomReport} from '../../utils/collections/reports';
import getOnyxValue from '../../utils/getOnyxValue';
import {signInWithTestUser} from '../../utils/TestHelper';
import waitForBatchedUpdates from '../../utils/waitForBatchedUpdates';
import waitForBatchedUpdatesWithAct from '../../utils/waitForBatchedUpdatesWithAct';

const mockSuggestMergeReports = jest.fn<Promise<boolean>, [SuggestMergeReportsParams]>();
type GoBackOptions = {afterTransition?: () => void};

type DismissToSuperWideRHPOptions = {afterTransition?: () => void};

const mockShowMoveReportUnavailableModal = jest.fn();
const mockChangeTransactionsReport = jest.mocked(changeTransactionsReport);
const mockGoBack = jest.fn<void, [route: unknown, options: GoBackOptions | undefined]>();
const mockDismissToSuperWideRHP = jest.fn<void, [options: DismissToSuperWideRHPOptions | undefined]>();
let mockFocusedReportID: string | undefined;
let mockIsSearchTopmostFullScreenRoute = false;
let mockDynamicBackPath = '';

jest.mock('@expensify/react-native-hybrid-app', () => ({
    __esModule: true,
    default: {isHybridApp: () => false},
}));

jest.mock('@components/ProductTrainingContext', () => ({
    useProductTrainingContext: () => [false],
}));
jest.mock('@src/hooks/useResponsiveLayout');
jest.mock('@hooks/useAlertModals', () => ({__esModule: true, default: () => ({showMoveReportUnavailableModal: mockShowMoveReportUnavailableModal})}));
jest.mock('@hooks/useDynamicBackPath', () => ({__esModule: true, default: () => mockDynamicBackPath}));
jest.mock('@hooks/useMergeReportsSuggestion', () => ({__esModule: true, default: () => ({suggestMergeReports: mockSuggestMergeReports})}));
jest.mock('@libs/Navigation/helpers/isSearchTopmostFullScreenRoute', () => ({__esModule: true, default: () => mockIsSearchTopmostFullScreenRoute}));

jest.mock('@libs/Navigation/navigationRef', () => ({
    getCurrentRoute: jest.fn(() => ({
        name: 'Dynamic_Money_Request_Report',
        params: {},
    })),
    getState: jest.fn(() => ({})),
    getRootState: jest.fn(() => ({routes: []})),
    isReady: jest.fn(() => false),
    addListener: jest.fn(() => jest.fn()),
}));

jest.mock('@libs/Navigation/Navigation', () => {
    const mockRef = {
        getCurrentRoute: jest.fn(() => ({
            name: 'Dynamic_Money_Request_Report',
            params: {},
        })),
        getState: jest.fn(() => ({})),
        getRootState: jest.fn(() => ({routes: []})),
        isReady: jest.fn(() => true),
    };
    return {
        navigate: jest.fn(),
        goBack: (route?: unknown, options?: GoBackOptions) => mockGoBack(route, options),
        setParams: jest.fn(),
        navigationRef: mockRef,
        getActiveRoute: () => '',
        getActiveRouteWithoutParams: jest.fn(() => ''),
        getFocusedReportId: jest.fn(() => mockFocusedReportID),
        isNavigationReady: jest.fn(() => Promise.resolve()),
        dismissToSuperWideRHP: (options?: DismissToSuperWideRHPOptions) => mockDismissToSuperWideRHP(options),
        dismissModalWithReport: jest.fn(),
    };
});

jest.mock('@react-navigation/native', () => {
    const mockRef = {
        getCurrentRoute: jest.fn(() => ({
            name: 'Dynamic_Money_Request_Report',
            params: {},
        })),
        getState: jest.fn(() => ({})),
    };
    return {
        ...jest.requireActual<Record<string, unknown>>('@react-navigation/native'),
        createNavigationContainerRef: jest.fn(() => mockRef),
        useIsFocused: () => true,
        useNavigation: () => ({navigate: jest.fn(), addListener: jest.fn()}),
        useFocusEffect: jest.fn(),
        usePreventRemove: jest.fn(),
        useNavigationState: jest.fn(),
    };
});

jest.mock('@libs/actions/Transaction', () => ({
    setTransactionReport: jest.fn(),
    changeTransactionsReport: jest.fn(),
}));

jest.mock('@libs/actions/OutstandingReports', () => ({
    fetchOutstandingReports: jest.fn(),
}));

const ACCOUNT_ID = 1;
const ACCOUNT_LOGIN = 'test@user.com';
const REPORT_ID_1 = '1';
const REPORT_ID_2 = '2';
const PARENT_REPORT_ID = '3';
const PARTICIPANT_ACCOUNT_ID = 2;
const TRANSACTION_ID = '1';
const POLICY_ID_1 = '1';
const POLICY_ID_2 = '2';

const DEFAULT_SPLIT_TRANSACTION: Transaction = {
    amount: 0,
    billable: false,
    comment: {
        attendees: [
            {
                avatarUrl: '',
                displayName: '',
                email: ACCOUNT_LOGIN,
            },
        ],
    },
    created: '2025-08-29',
    currency: 'USD',
    isFromGlobalCreate: false,
    merchant: '(none)',
    participants: [{accountID: PARTICIPANT_ACCOUNT_ID, selected: true}],
    participantsAutoAssigned: true,
    reimbursable: true,
    reportID: REPORT_ID_1,
    transactionID: TRANSACTION_ID,
};

function HTMLProviderWrapper({children}: {children: React.ReactNode}) {
    return <HTMLEngineProvider>{children}</HTMLEngineProvider>;
}

describe('IOURequestStepReport', () => {
    beforeAll(() => {
        Onyx.init({
            keys: ONYXKEYS,
            evictableKeys: [ONYXKEYS.COLLECTION.REPORT_ACTIONS],
        });
        initOnyxDerivedValues();
        return waitForBatchedUpdates();
    });

    beforeEach(() => {
        jest.clearAllTimers();
        mockSuggestMergeReports.mockReset().mockResolvedValue(false);
        mockChangeTransactionsReport.mockClear();
        mockGoBack.mockClear();
        mockDismissToSuperWideRHP.mockClear();
        mockFocusedReportID = undefined;
        mockIsSearchTopmostFullScreenRoute = false;
        mockDynamicBackPath = '';
        return Onyx.clear().then(waitForBatchedUpdates);
    });

    afterEach(() => {
        jest.clearAllMocks();
    });

    it('should set the reportID for all transactions when changing the report by the report field.', async () => {
        await signInWithTestUser(ACCOUNT_ID, ACCOUNT_LOGIN);
        const fakePolicy1 = {...createRandomPolicy(Number(POLICY_ID_1)), role: CONST.POLICY.ROLE.ADMIN, type: CONST.POLICY.TYPE.TEAM};
        const fakePolicy2 = {...createRandomPolicy(Number(POLICY_ID_2)), role: CONST.POLICY.ROLE.ADMIN, type: CONST.POLICY.TYPE.TEAM};
        const fakePolicyExpenseChat1 = {...createPolicyExpenseChat(3, true), policyName: fakePolicy1.name, policyID: fakePolicy1.id};
        const fakePolicyExpenseChat2 = {...createPolicyExpenseChat(4, true), policyName: fakePolicy1.name, policyID: fakePolicy1.id};
        const fakeReport1 = {
            ...createRandomReport(Number(REPORT_ID_1), undefined),
            stateNum: CONST.REPORT.STATE_NUM.OPEN,
            statusNum: CONST.REPORT.STATUS_NUM.OPEN,
            type: CONST.REPORT.TYPE.EXPENSE,
            policyName: fakePolicy1.name,
            policyID: fakePolicy1.id,
            chatReportID: fakePolicyExpenseChat1.reportID,
            ownerAccountID: ACCOUNT_ID,
        };
        const fakeReport2 = {
            ...createRandomReport(Number(REPORT_ID_2), undefined),
            stateNum: CONST.REPORT.STATE_NUM.OPEN,
            statusNum: CONST.REPORT.STATUS_NUM.OPEN,
            type: CONST.REPORT.TYPE.EXPENSE,
            policyName: fakePolicy2.name,
            policyID: fakePolicy2.id,
            chatReportID: fakePolicyExpenseChat2.reportID,
            ownerAccountID: ACCOUNT_ID,
        };

        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}1`, {
            ...DEFAULT_SPLIT_TRANSACTION,
            iouRequestType: 'scan',
            receipt: {filename: 'receipt1.jpg', source: 'path/to/receipt1.jpg', type: ''},
            transactionID: '1',
            isFromGlobalCreate: true,
        });
        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}2`, {
            ...DEFAULT_SPLIT_TRANSACTION,
            iouRequestType: 'scan',
            receipt: {filename: 'receipt2.jpg', source: 'path/to/receipt2.jpg', type: ''},
            transactionID: '2',
            isFromGlobalCreate: true,
        });
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy1.id}`, fakePolicy1);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy2.id}`, fakePolicy2);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${fakeReport1.reportID}`, fakeReport1);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${fakeReport2.reportID}`, fakeReport2);

        render(
            <OnyxListItemProvider>
                <HTMLProviderWrapper>
                    <CurrentUserPersonalDetailsProvider>
                        <LocaleContextProvider>
                            <DynamicIOURequestStepReportWithWritableReportOrNotFound
                                route={{
                                    key: 'Dynamic_Money_Request_Report--30aPPAdjWan56sE5OpcG',
                                    name: 'Dynamic_Money_Request_Report',
                                    params: {
                                        action: 'create',
                                        iouType: 'submit',
                                        transactionID: TRANSACTION_ID,
                                        reportID: REPORT_ID_1,
                                    },
                                }}
                                // @ts-expect-error we don't need navigation param here.
                                navigation={undefined}
                            />
                        </LocaleContextProvider>
                    </CurrentUserPersonalDetailsProvider>
                </HTMLProviderWrapper>
            </OnyxListItemProvider>,
        );

        const testID = `${CONST.BASE_LIST_ITEM_TEST_ID}${REPORT_ID_2}`;
        const item = await screen.findByTestId(testID);
        expect(item).toBeTruthy();

        fireEvent.press(item);
        // Selecting a report reads Onyx before it moves the transactions, so wait for that read before asserting
        await waitForBatchedUpdatesWithAct();

        expect(setTransactionReport).toHaveBeenCalledTimes(2);
        const [[, {reportID: reportID1}], [, {reportID: reportID2}]] = jest.mocked(setTransactionReport).mock.calls;
        expect(reportID1).toEqual(REPORT_ID_2);
        expect(reportID2).toEqual(REPORT_ID_2);
    });

    it('switches the form the picker was opened from to a track expense when None is picked', async () => {
        // Given a new expense in a workspace chat whose report is picked on the full-page picker, opened from the form below it
        await signInWithTestUser(ACCOUNT_ID, ACCOUNT_LOGIN);
        const fakePolicy = {...createRandomPolicy(Number(POLICY_ID_1)), role: CONST.POLICY.ROLE.ADMIN, type: CONST.POLICY.TYPE.TEAM};
        const fakePolicyExpenseChat = {...createPolicyExpenseChat(3, true), policyName: fakePolicy.name, policyID: fakePolicy.id};
        const fakeReport = {
            ...createRandomReport(Number(REPORT_ID_1), undefined),
            stateNum: CONST.REPORT.STATE_NUM.OPEN,
            statusNum: CONST.REPORT.STATUS_NUM.OPEN,
            type: CONST.REPORT.TYPE.EXPENSE,
            policyName: fakePolicy.name,
            policyID: fakePolicy.id,
            chatReportID: fakePolicyExpenseChat.reportID,
            ownerAccountID: ACCOUNT_ID,
        };
        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${TRANSACTION_ID}`, DEFAULT_SPLIT_TRANSACTION);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`, fakePolicy);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${fakePolicyExpenseChat.reportID}`, fakePolicyExpenseChat);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${fakeReport.reportID}`, fakeReport);

        const formRouteKey = 'Money_Request_Step_Confirmation--form';
        const pageRouteKey = 'Dynamic_Money_Request_Report--picker';
        const stackState: NavigationState = {
            key: 'stack',
            index: 1,
            routeNames: ['Money_Request_Step_Confirmation', 'Dynamic_Money_Request_Report'],
            routes: [
                {key: formRouteKey, name: 'Money_Request_Step_Confirmation'},
                {key: pageRouteKey, name: 'Dynamic_Money_Request_Report'},
            ],
            type: 'stack',
            stale: false,
        };
        jest.mocked(useNavigationState).mockImplementation((selector: (state: NavigationState) => unknown) => selector(stackState));

        render(
            <OnyxListItemProvider>
                <HTMLProviderWrapper>
                    <CurrentUserPersonalDetailsProvider>
                        <LocaleContextProvider>
                            <DynamicIOURequestStepReportWithWritableReportOrNotFound
                                route={{
                                    key: pageRouteKey,
                                    name: 'Dynamic_Money_Request_Report',
                                    params: {
                                        action: 'create',
                                        iouType: 'submit',
                                        transactionID: TRANSACTION_ID,
                                        reportID: REPORT_ID_1,
                                    },
                                }}
                                // @ts-expect-error we don't need navigation param here.
                                navigation={undefined}
                            />
                        </LocaleContextProvider>
                    </CurrentUserPersonalDetailsProvider>
                </HTMLProviderWrapper>
            </OnyxListItemProvider>,
        );

        // When the user picks None, which goes back before it switches the form's type
        fireEvent.press(await screen.findByText('None'), {});
        await waitForBatchedUpdatesWithAct();

        // Then the form below the picker, not the picker itself, becomes a track expense, so its category and tax fields match
        expect(mockGoBack).toHaveBeenCalled();
        expect(Navigation.setParams).toHaveBeenCalledWith({iouType: CONST.IOU.TYPE.TRACK}, formRouteKey);
    });

    it('should list a report that is only in the search results when changing the report by the report field', async () => {
        await signInWithTestUser(ACCOUNT_ID, ACCOUNT_LOGIN);
        const fakePolicy = {...createRandomPolicy(Number(POLICY_ID_1)), role: CONST.POLICY.ROLE.ADMIN, type: CONST.POLICY.TYPE.TEAM};
        const buildReport = (reportID: string) => ({
            ...createRandomReport(Number(reportID), undefined),
            stateNum: CONST.REPORT.STATE_NUM.OPEN,
            statusNum: CONST.REPORT.STATUS_NUM.OPEN,
            type: CONST.REPORT.TYPE.EXPENSE,
            policyName: fakePolicy.name,
            policyID: fakePolicy.id,
            ownerAccountID: ACCOUNT_ID,
        });

        // Given a report the user has opened, and another one that is only in the search results
        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${TRANSACTION_ID}`, {...DEFAULT_SPLIT_TRANSACTION, isFromGlobalCreate: true});
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`, fakePolicy);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID_1}`, buildReport(REPORT_ID_1));
        const searchResults: SearchResults = {
            search: {
                offset: 0,
                hash: 1,
                type: CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT,
                sortBy: CONST.SEARCH.TABLE_COLUMNS.DATE,
                sortOrder: CONST.SEARCH.SORT_ORDER.DESC,
                hasMoreResults: false,
                hasResults: true,
                isLoading: false,
            },
            data: {[`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID_2}` as const]: buildReport(REPORT_ID_2)},
        };

        // When the report field list is opened
        render(
            <OnyxListItemProvider>
                <HTMLProviderWrapper>
                    <CurrentUserPersonalDetailsProvider>
                        <LocaleContextProvider>
                            <SearchResultsContext
                                value={{
                                    currentSearchResults: searchResults,
                                    currentSearchTransactionsByReportID: new Map(),
                                    currentSearchViolations: {},
                                    shouldUseLiveData: false,
                                    sortedReportIDs: [],
                                    sortedReportIDsAnsweredOffset: 0,
                                    nextPageState: {
                                        canLoadNextPage: false,
                                        isLoadingNextPage: false,
                                        didLastPageFail: false,
                                        loadedOffset: 0,
                                        answeredOffset: 0,
                                        liveRowLimit: CONST.SEARCH.RESULTS_PAGE_SIZE,
                                    },
                                    shouldShowFiltersBarLoading: false,
                                    lastSearchType: undefined,
                                }}
                            >
                                <DynamicIOURequestStepReportWithWritableReportOrNotFound
                                    route={{
                                        key: 'Dynamic_Money_Request_Report--30aPPAdjWan56sE5OpcG',
                                        name: 'Dynamic_Money_Request_Report',
                                        params: {
                                            action: 'create',
                                            iouType: 'submit',
                                            transactionID: TRANSACTION_ID,
                                            reportID: REPORT_ID_1,
                                        },
                                    }}
                                    // @ts-expect-error we don't need navigation param here.
                                    navigation={undefined}
                                />
                            </SearchResultsContext>
                        </LocaleContextProvider>
                    </CurrentUserPersonalDetailsProvider>
                </HTMLProviderWrapper>
            </OnyxListItemProvider>,
        );

        // Then the report from the search results is listed
        expect(await screen.findByTestId(`${CONST.BASE_LIST_ITEM_TEST_ID}${REPORT_ID_2}`)).toBeTruthy();
    });

    it('should load the outstanding reports from the server when the report field list is opened', async () => {
        await signInWithTestUser(ACCOUNT_ID, ACCOUNT_LOGIN);
        const fakePolicy = {...createRandomPolicy(Number(POLICY_ID_1)), role: CONST.POLICY.ROLE.ADMIN, type: CONST.POLICY.TYPE.TEAM};

        // Given a report the user owns on a workspace
        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${TRANSACTION_ID}`, {...DEFAULT_SPLIT_TRANSACTION, isFromGlobalCreate: true});
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`, fakePolicy);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID_1}`, {
            ...createRandomReport(Number(REPORT_ID_1), undefined),
            stateNum: CONST.REPORT.STATE_NUM.OPEN,
            statusNum: CONST.REPORT.STATUS_NUM.OPEN,
            type: CONST.REPORT.TYPE.EXPENSE,
            policyID: fakePolicy.id,
            ownerAccountID: ACCOUNT_ID,
        });

        // When the report field list is opened
        render(
            <OnyxListItemProvider>
                <HTMLProviderWrapper>
                    <CurrentUserPersonalDetailsProvider>
                        <LocaleContextProvider>
                            <DynamicIOURequestStepReportWithWritableReportOrNotFound
                                route={{
                                    key: 'Dynamic_Money_Request_Report--30aPPAdjWan56sE5OpcG',
                                    name: 'Dynamic_Money_Request_Report',
                                    params: {
                                        action: 'create',
                                        iouType: 'submit',
                                        transactionID: TRANSACTION_ID,
                                        reportID: REPORT_ID_1,
                                    },
                                }}
                                // @ts-expect-error we don't need navigation param here.
                                navigation={undefined}
                            />
                        </LocaleContextProvider>
                    </CurrentUserPersonalDetailsProvider>
                </HTMLProviderWrapper>
            </OnyxListItemProvider>,
        );
        await waitForBatchedUpdates();

        // Then the first page of the user's outstanding reports is requested from the server
        expect(fetchOutstandingReports).toHaveBeenCalledWith(ACCOUNT_ID, undefined, 0);
    });

    it("should list a member's report that is only in the search results when an admin moves the member's expense", async () => {
        await signInWithTestUser(ACCOUNT_ID, ACCOUNT_LOGIN);
        const fakePolicy = {...createRandomPolicy(Number(POLICY_ID_1)), role: CONST.POLICY.ROLE.ADMIN, type: CONST.POLICY.TYPE.TEAM};
        const buildMemberReport = (reportID: string) => ({
            ...createRandomReport(Number(reportID), undefined),
            stateNum: CONST.REPORT.STATE_NUM.OPEN,
            statusNum: CONST.REPORT.STATUS_NUM.OPEN,
            type: CONST.REPORT.TYPE.EXPENSE,
            policyName: fakePolicy.name,
            policyID: fakePolicy.id,
            ownerAccountID: PARTICIPANT_ACCOUNT_ID,
        });

        // Given the admin opened one of a member's reports, and the member's other report is only in the search results
        await Onyx.merge(ONYXKEYS.IS_LOADING_APP, false);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`, fakePolicy);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID_1}`, buildMemberReport(REPORT_ID_1));
        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${TRANSACTION_ID}`, {...DEFAULT_SPLIT_TRANSACTION, reportID: REPORT_ID_1});
        const searchResults: SearchResults = {
            search: {
                offset: 0,
                hash: 1,
                type: CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT,
                sortBy: CONST.SEARCH.TABLE_COLUMNS.DATE,
                sortOrder: CONST.SEARCH.SORT_ORDER.DESC,
                hasMoreResults: false,
                hasResults: true,
                isLoading: false,
            },
            data: {[`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID_2}` as const]: buildMemberReport(REPORT_ID_2)},
        };

        // When the admin opens Move to report for the expense
        render(
            <OnyxListItemProvider>
                <HTMLProviderWrapper>
                    <CurrentUserPersonalDetailsProvider>
                        <LocaleContextProvider>
                            <SearchResultsContext
                                value={{
                                    currentSearchResults: searchResults,
                                    currentSearchTransactionsByReportID: new Map(),
                                    currentSearchViolations: {},
                                    shouldUseLiveData: false,
                                    sortedReportIDs: [],
                                    sortedReportIDsAnsweredOffset: 0,
                                    nextPageState: {
                                        canLoadNextPage: false,
                                        isLoadingNextPage: false,
                                        didLastPageFail: false,
                                        loadedOffset: 0,
                                        answeredOffset: 0,
                                        liveRowLimit: CONST.SEARCH.RESULTS_PAGE_SIZE,
                                    },
                                    shouldShowFiltersBarLoading: false,
                                    lastSearchType: undefined,
                                }}
                            >
                                <DynamicIOURequestEditReportWithWritableReportOrNotFound
                                    route={{
                                        key: 'Dynamic_Money_Request_Edit_Report--30aPPAdjWan56sE5OpcG',
                                        name: 'Dynamic_Money_Request_Edit_Report',
                                        params: {
                                            action: 'edit',
                                            iouType: 'submit',
                                            reportID: REPORT_ID_1,
                                            transactionID: TRANSACTION_ID,
                                        },
                                    }}
                                    // @ts-expect-error we don't need navigation param here.
                                    navigation={undefined}
                                />
                            </SearchResultsContext>
                        </LocaleContextProvider>
                    </CurrentUserPersonalDetailsProvider>
                </HTMLProviderWrapper>
            </OnyxListItemProvider>,
        );

        // Then the member's report from the search results is listed
        expect(await screen.findByTestId(`${CONST.BASE_LIST_ITEM_TEST_ID}${REPORT_ID_2}`)).toBeTruthy();
    });

    async function renderEditReportPicker() {
        await signInWithTestUser(ACCOUNT_ID, ACCOUNT_LOGIN);
        const fakePolicy = {...createRandomPolicy(Number(POLICY_ID_1)), role: CONST.POLICY.ROLE.ADMIN, type: CONST.POLICY.TYPE.TEAM};
        const buildReport = (reportID: string) => ({
            ...createRandomReport(Number(reportID), undefined),
            stateNum: CONST.REPORT.STATE_NUM.OPEN,
            statusNum: CONST.REPORT.STATUS_NUM.OPEN,
            type: CONST.REPORT.TYPE.EXPENSE,
            policyID: fakePolicy.id,
            ownerAccountID: ACCOUNT_ID,
            transactionCount: reportID === REPORT_ID_1 ? 1 : 0,
        });
        const sourceReport = {...buildReport(REPORT_ID_1), parentReportID: PARENT_REPORT_ID};
        const destinationReport = buildReport(REPORT_ID_2);
        const transaction = {...DEFAULT_SPLIT_TRANSACTION, reportID: REPORT_ID_1};
        await Onyx.merge(ONYXKEYS.IS_LOADING_APP, false);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`, fakePolicy);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${sourceReport.reportID}`, sourceReport);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${destinationReport.reportID}`, destinationReport);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`, transaction);

        render(
            <OnyxListItemProvider>
                <HTMLProviderWrapper>
                    <CurrentUserPersonalDetailsProvider>
                        <LocaleContextProvider>
                            <DynamicIOURequestEditReportWithWritableReportOrNotFound
                                route={{
                                    key: 'Dynamic_Money_Request_Edit_Report--30aPPAdjWan56sE5OpcG',
                                    name: 'Dynamic_Money_Request_Edit_Report',
                                    params: {
                                        action: 'edit',
                                        iouType: 'submit',
                                        reportID: REPORT_ID_1,
                                        transactionID: TRANSACTION_ID,
                                    },
                                }}
                                // @ts-expect-error we don't need navigation param here.
                                navigation={undefined}
                            />
                        </LocaleContextProvider>
                    </CurrentUserPersonalDetailsProvider>
                </HTMLProviderWrapper>
            </OnyxListItemProvider>,
        );
    }

    it('dismisses the picker before moving an expense to a report created offline', async () => {
        // Given a user who can only create the destination optimistically
        await renderEditReportPicker();
        await act(async () => {
            await Onyx.merge(ONYXKEYS.NETWORK, {shouldForceOffline: true});
        });
        await waitFor(() => expect(getIsOffline()).toBe(true));
        const transactionActions = jest.requireActual<{changeTransactionsReport: typeof changeTransactionsReport}>('@libs/actions/Transaction');
        mockChangeTransactionsReport.mockImplementationOnce(transactionActions.changeTransactionsReport);

        // When the user creates a new report from the picker
        fireEvent.press(await screen.findByText('Create report'), {});
        await waitFor(() => expect(mockChangeTransactionsReport).toHaveBeenCalledTimes(1));

        // Then navigation starts before the optimistic move and the new report needs no merge suggestion
        expect(mockSuggestMergeReports).not.toHaveBeenCalled();
        expect(mockDismissToSuperWideRHP).toHaveBeenCalledTimes(1);
        expect(mockDismissToSuperWideRHP.mock.invocationCallOrder.at(0)).toBeLessThan(mockChangeTransactionsReport.mock.invocationCallOrder.at(0) ?? 0);
        await waitForBatchedUpdatesWithAct();
        const destinationID = mockChangeTransactionsReport.mock.calls.at(0)?.[0].newReport?.reportID;
        expect(destinationID).toBeTruthy();
        const expense = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${TRANSACTION_ID}`);
        const newReport = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${destinationID}`);
        expect(expense?.reportID).toBe(destinationID);
        expect(newReport).toMatchObject({transactionCount: 1, pendingFields: {createReport: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD}});
    });

    it.each(['merge', 'move', 'pending deletion', 'pending preview deletion', 'deleted'])('handles a suggested report move with %s', async (choice) => {
        // Given an existing destination and a move that the suggestion intercepts
        mockSuggestMergeReports.mockResolvedValue(true);
        if (choice === 'merge') {
            mockDynamicBackPath = `r/${REPORT_ID_1}`;
        }
        await renderEditReportPicker();

        // When the user selects that destination
        fireEvent.press(await screen.findByTestId(`${CONST.BASE_LIST_ITEM_TEST_ID}${REPORT_ID_2}`));
        await waitForBatchedUpdatesWithAct();

        // Then suggestion receives the explicit source set and no normal move runs behind it
        expect(mockSuggestMergeReports).toHaveBeenCalledWith(
            expect.objectContaining({
                sourceReport: expect.objectContaining({reportID: REPORT_ID_1}),
                destinationReport: expect.objectContaining({reportID: REPORT_ID_2}),
                selectedTransactionIDs: [TRANSACTION_ID],
                selectedTransactions: [expect.objectContaining({transactionID: TRANSACTION_ID})],
                hash: undefined,
            }),
        );
        expect(mockChangeTransactionsReport).not.toHaveBeenCalled();

        if (choice === 'pending deletion' || choice === 'pending preview deletion' || choice === 'deleted') {
            // When the destination disappears before the delayed move runs
            const pendingDelete =
                choice === 'pending preview deletion' ? {pendingFields: {preview: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE}} : {pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE};
            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID_2}`, choice === 'deleted' ? null : pendingDelete);
            });
            await waitForBatchedUpdatesWithAct();
            await act(async () => {
                expect(await mockSuggestMergeReports.mock.calls.at(0)?.at(0)?.onMove()).toBe(false);
            });

            // Then the user can choose another destination without reopening the picker
            expect(mockShowMoveReportUnavailableModal).toHaveBeenCalledTimes(1);
            expect(mockChangeTransactionsReport).not.toHaveBeenCalled();
            expect(mockDismissToSuperWideRHP).not.toHaveBeenCalled();
            return;
        }

        if (choice === 'move') {
            // When report and expense updates arrive before the original Just move callback runs
            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID_1}`, {transactionCount: 2, total: -400});
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID_2}`, {transactionCount: 2, total: -500});
                await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${TRANSACTION_ID}`, {amount: 150});
            });
            await waitForBatchedUpdatesWithAct();
            await act(async () => {
                expect(await mockSuggestMergeReports.mock.calls.at(0)?.at(0)?.onMove()).toBe(true);

                // Then the picker closes without waiting for the next frame
                expect(mockDismissToSuperWideRHP).toHaveBeenCalledTimes(1);
                expect(mockChangeTransactionsReport).not.toHaveBeenCalled();
            });

            // The queued move still uses the updated reports and expense
            await waitFor(() => expect(mockChangeTransactionsReport).toHaveBeenCalledTimes(1));
            expect(mockChangeTransactionsReport).toHaveBeenCalledWith(
                expect.objectContaining({
                    reports: expect.objectContaining({[`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID_1}`]: expect.objectContaining({transactionCount: 2, total: -400})}),
                    newReport: expect.objectContaining({reportID: REPORT_ID_2, transactionCount: 2, total: -500}),
                    transactions: [expect.objectContaining({transactionID: TRANSACTION_ID, amount: 150})],
                }),
            );
            return;
        }

        // When the user confirms merging
        mockFocusedReportID = REPORT_ID_1;
        const performMerge = jest.fn();
        act(() => mockSuggestMergeReports.mock.calls.at(0)?.at(0)?.navigateBeforeMerge?.(performMerge));
        await waitForBatchedUpdatesWithAct();

        // Then the report picker is dismissed before the optimistic merge removes the source report
        expect(mockDismissToSuperWideRHP).toHaveBeenCalledTimes(1);
        const dismissTransitionCallback = mockDismissToSuperWideRHP.mock.calls[0]?.[0]?.afterTransition;
        expect(typeof dismissTransitionCallback).toBe('function');
        expect(mockGoBack).not.toHaveBeenCalled();
        expect(performMerge).not.toHaveBeenCalled();

        // When dismissing the picker exposes the source report, navigate back once more to the screen before it
        act(() => dismissTransitionCallback?.());
        expect(mockGoBack).toHaveBeenCalledWith(`r/${PARENT_REPORT_ID}`, {afterTransition: performMerge});
        expect(performMerge).not.toHaveBeenCalled();
        expect(Navigation.dismissModalWithReport).not.toHaveBeenCalled();

        // When that second navigation finishes, the source can be merged away safely
        const goBackTransitionCallback = mockGoBack.mock.calls[0]?.[1]?.afterTransition;
        act(() => goBackTransitionCallback?.());
        expect(performMerge).toHaveBeenCalledTimes(1);
    });
});

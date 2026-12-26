/* eslint-disable @typescript-eslint/no-unsafe-assignment */
/* eslint-disable @typescript-eslint/no-unsafe-member-access */
/* eslint-disable @typescript-eslint/no-unsafe-call */
/* eslint-disable @typescript-eslint/no-unsafe-return */
import {act, fireEvent, render, screen} from '@testing-library/react-native';

import usePolicyForTransaction from '@hooks/usePolicyForTransaction';
import useReportOrReportDraft from '@hooks/useReportOrReportDraft';

import {readFileAsync} from '@libs/fileDownload/FileUtils';
import getCurrentPosition from '@libs/getCurrentPosition';
import getIsNarrowLayout from '@libs/getIsNarrowLayout';
import Log from '@libs/Log';
import isSearchTopmostFullScreenRoute from '@libs/Navigation/helpers/isSearchTopmostFullScreenRoute';
import Navigation from '@libs/Navigation/Navigation';
import ReceiptStorage from '@libs/ReceiptStorage';
import {canAddTransaction} from '@libs/ReportUtils';
import {Scheduler} from '@libs/Scheduler';
import {getSearchKeyForDataType, savedSearchIDToSearchKey} from '@libs/SearchKeyUtils';
import {buildCannedSearchQuery, getSearchRootParamsFromRootState} from '@libs/SearchQueryUtils';

import SubmitDetailsPage from '@pages/Share/SubmitDetailsPage';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import SCREENS from '@src/SCREENS';
import type {Policy, Report, Transaction} from '@src/types/onyx';

import React from 'react';
import Onyx from 'react-native-onyx';
import {check} from 'react-native-permissions';

import type * as FileUtilsModule from '../../src/libs/fileDownload/FileUtils';
import type * as SearchQueryUtilsModule from '../../src/libs/SearchQueryUtils';
import type * as MockUseConfirmModalUtil from '../utils/mockUseConfirmModal';

import * as MoneyRequest from '../../src/libs/actions/IOU/MoneyRequest';
import * as TrackExpense from '../../src/libs/actions/IOU/TrackExpense';
import cleanupAndNavigateAfterExpenseCreate from '../../src/libs/Navigation/helpers/cleanupAndNavigateAfterExpenseCreate';
import createRandomPolicy from '../utils/collections/policies';
import createMock from '../utils/createMock';
import getOnyxValue from '../utils/getOnyxValue';
import {getShowConfirmModalOption, mockShowConfirmModal, resetMockConfirmModal, resolveShowConfirmModal} from '../utils/mockUseConfirmModal';
import {getGlobalFetchMock} from '../utils/TestHelper';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

type ReportUtilsActual = Record<string, unknown> & {canAddTransaction: typeof canAddTransaction};

jest.mock('@libs/actions/IOU/TrackExpense', () => {
    const actual = jest.requireActual<typeof TrackExpense>('@libs/actions/IOU/TrackExpense');
    return {
        ...actual,
        requestMoney: jest.fn(() => ({iouReport: undefined})),
        trackExpense: jest.fn(),
    };
});

// Pass-through spies so a test can stop the page from re-seeding the draft transaction.
jest.mock('@libs/actions/IOU/MoneyRequest', () => {
    const actual = jest.requireActual<typeof MoneyRequest>('@libs/actions/IOU/MoneyRequest');
    return {
        ...actual,
        initMoneyRequest: jest.fn(actual.initMoneyRequest),
        setMoneyRequestParticipantsFromReport: jest.fn(actual.setMoneyRequestParticipantsFromReport),
    };
});

jest.mock('@libs/ReportUtils', () => {
    const actual = jest.requireActual<ReportUtilsActual>('@libs/ReportUtils');
    return {
        ...actual,
        canAddTransaction: jest.fn(actual.canAddTransaction),
    };
});

jest.mock('@libs/SearchQueryUtils', () => {
    const actual = jest.requireActual<typeof SearchQueryUtilsModule>('@libs/SearchQueryUtils');
    return {...actual, getSearchRootParamsFromRootState: jest.fn()};
});

// Guards against error #1: cleanup navigation targeting a different transaction than requestMoney created.
jest.mock('@libs/Navigation/helpers/cleanupAndNavigateAfterExpenseCreate', () => jest.fn());

jest.mock('@libs/fileDownload/FileUtils', () => {
    const actual = jest.requireActual<typeof FileUtilsModule>('@libs/fileDownload/FileUtils');
    return {
        ...actual,
        // Drives confirm → performUpload → finishRequestAndNavigate for tests #1, #2, #3, and #4.
        readFileAsync: jest.fn((_uri: string, name: string, onSuccess: (file: {name: string; uri: string}) => void) => {
            onSuccess({name, uri: 'file://test-receipt.jpg'});
        }),
    };
});

// Jest resolves the bare specifier to the web no-op, so mock the shape and let each test opt into the native move.
jest.mock('@libs/ReceiptStorage', () => ({
    __esModule: true,
    default: {
        adopt: jest.fn((uriOrPath: string) => Promise.resolve(uriOrPath)),
        toLocalUri: jest.fn((durableName: string) => durableName),
        retain: jest.fn(),
        resolve: jest.fn((source: string) => source),
    },
}));

jest.mock('@libs/getCurrentPosition', () => jest.fn());

// Lets tests answer the location permission prompt the way a user would, instead of showing a real modal.
jest.mock('@hooks/useConfirmModal', () => {
    const {default: mockUseConfirmModal} = jest.requireActual<typeof MockUseConfirmModalUtil>('../utils/mockUseConfirmModal');
    return mockUseConfirmModal;
});

jest.mock('@hooks/useNetwork', () => jest.fn(() => ({isOffline: false})));

jest.mock('@hooks/useCurrentUserPersonalDetails', () => jest.fn(() => ({accountID: 1, login: 'tester@example.com', displayName: 'Tester'})));

jest.mock('@hooks/usePolicyForTransaction', () => jest.fn(() => ({policy: undefined})));

jest.mock('@hooks/usePersonalPolicy', () => jest.fn(() => undefined));

jest.mock('@hooks/usePrivateIsArchivedMap', () => jest.fn(() => ({})));

jest.mock('@hooks/useReportAttributes', () => jest.fn(() => ({})));

jest.mock('@hooks/useReportIsArchived', () => jest.fn(() => false));

// `type: 'chat'` is the CONST.REPORT.TYPE.CHAT literal — inlined because jest.mock factories can't reference imports.
// eslint-disable-next-line @typescript-eslint/naming-convention -- numeric account IDs are the Onyx participants key shape
jest.mock('@hooks/useReportOrReportDraft', () => jest.fn((reportID?: string) => (reportID ? {reportID, participants: {1: {}, 2: {}}, type: 'chat'} : undefined)));

jest.mock('@libs/getIsNarrowLayout', () => jest.fn(() => true));

jest.mock('@libs/Navigation/TransitionTracker', () => ({
    runAfterTransitions: jest.fn(({callback}: {callback: () => void}) => {
        callback();
        return {cancel: jest.fn()};
    }),
}));

jest.mock('@libs/Navigation/helpers/isSearchTopmostFullScreenRoute', () => jest.fn(() => false));

jest.mock('@libs/Navigation/helpers/isReportTopmostSplitNavigator', () => jest.fn(() => false));

jest.mock('@libs/Navigation/helpers/isReportOpenInRHP', () => jest.fn(() => false));

jest.mock('@libs/Scheduler', () => ({
    Scheduler: {
        scheduleWhenIdle: jest.fn((callback: () => void) => {
            callback();
            return {cancel: jest.fn()};
        }),
    },
}));

// Infrastructure for usePreMountDestination (added to SubmitDetailsPage): without these, render throws
// "getTopmostReportId is not a function" and tests never reach their assertions.
jest.mock('@libs/Navigation/Navigation', () => ({
    __esModule: true,
    default: {
        navigate: jest.fn(),
        goBack: jest.fn(),
        isNavigationReady: jest.fn(() => Promise.resolve()),
        getReportRouteByID: jest.fn(() => undefined),
        removeScreenByKey: jest.fn(),
        setNavigationActionToMicrotaskQueue: jest.fn((cb: () => void) => cb()),
        dismissModal: jest.fn((options?: {afterTransition?: () => void}) => {
            options?.afterTransition?.();
        }),
        dismissModalWithReport: jest.fn(),
        getActiveRouteWithoutParams: jest.fn(() => ''),
        getActiveRoute: jest.fn(() => ''),
        getTopmostReportId: jest.fn(() => 'report-share-1'),
        getIsFullscreenPreInsertedUnderRHP: jest.fn(() => false),
        getPreMountedFullscreenRouteKey: jest.fn(() => undefined),
        getPreInsertedFullscreenRouteName: jest.fn(() => undefined),
        clearFullscreenPreInsertedFlag: jest.fn(),
        revealRouteBeforeDismissingModal: jest.fn((_route: unknown, options?: {afterTransition?: () => void}) => {
            options?.afterTransition?.();
        }),
        preInsertFullscreenUnderRHP: jest.fn(),
        removePreInsertedFullscreenIfNeeded: jest.fn(),
    },
    navigationRef: {
        getCurrentRoute: jest.fn(() => ({name: 'Share', key: 'Share'})),
        getState: jest.fn(() => ({routes: [{name: 'Share', key: 'Share'}]})),
        getRootState: jest.fn(() => ({routes: [{name: 'Share', key: 'Share'}], stale: false})),
    },
}));

jest.mock('@pages/Share/ShareRootPage', () => ({showErrorAlert: jest.fn()}));

jest.mock('@pages/Share/useShareFileSizeValidation', () => jest.fn());

jest.mock('@components/Header/composed/HeaderWithBackButtonAndTitle', () => {
    const React2 = require('react');
    const {Pressable, Text} = require('react-native');
    return {
        __esModule: true,
        default: ({onBackButtonPress}: {onBackButtonPress?: () => void}) =>
            React2.createElement(Pressable, {testID: 'mock-back-button', onPress: onBackButtonPress}, React2.createElement(Text, null, 'back')),
    };
});

// The props the mocked confirmation list was last rendered with, so tests can assert what the page hands it without
// pulling in the real form. The `mock` prefix is what lets the hoisted jest.mock factory reference it.
let mockConfirmationListProps: Record<string, unknown> = {};

// Mock the confirmation list down to a button that fires onConfirm — isolates the test from the form internals.
jest.mock('@components/MoneyRequestConfirmationList/variants/ScanConfirmationList', () => {
    const React2 = require('react');
    const {Pressable, Text} = require('react-native');
    return {
        __esModule: true,
        default: (props: {onConfirm: (participants?: Array<{accountID: number; login: string}>) => void}) => {
            mockConfirmationListProps = props;
            return React2.createElement(
                Pressable,
                {testID: 'mock-confirm-button', onPress: () => props.onConfirm([{accountID: 2, login: 'participant@example.com'}])},
                React2.createElement(Text, null, 'confirm'),
            );
        },
    };
});

const SHARED_REPORT_ID = 'report-share-1';
const ACCOUNT_ID = 1;
const PARTICIPANT_ACCOUNT_ID = 2;
const EXPENSES_QUERY = buildCannedSearchQuery({type: CONST.SEARCH.DATA_TYPES.EXPENSE});
const EXPENSES_SEARCH_KEY = getSearchKeyForDataType(CONST.SEARCH.DATA_TYPES.EXPENSE);
const EXPENSES_ROUTE = ROUTES.SEARCH_ROOT.getRoute({query: EXPENSES_QUERY, searchKey: EXPENSES_SEARCH_KEY});

function createTestReport(): Report {
    return {
        reportID: SHARED_REPORT_ID,
        chatType: CONST.REPORT.CHAT_TYPE.DOMAIN_ALL,
        ownerAccountID: 1,
        type: CONST.REPORT.TYPE.CHAT,
        stateNum: CONST.REPORT.STATE_NUM.OPEN,
        statusNum: CONST.REPORT.STATUS_NUM.OPEN,
        isPinned: false,
        lastVisibleActionCreated: '',
        lastReadTime: '',
        participants: {
            [ACCOUNT_ID]: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS, role: CONST.REPORT.ROLE.MEMBER},
            [PARTICIPANT_ACCOUNT_ID]: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS, role: CONST.REPORT.ROLE.MEMBER},
        },
    };
}

function createDraftTransaction(): Transaction {
    return {
        transactionID: CONST.IOU.OPTIMISTIC_TRANSACTION_ID,
        amount: 1000,
        currency: 'USD',
        merchant: 'Test Merchant',
        created: '2026-05-21',
        reportID: SHARED_REPORT_ID,
        comment: {comment: ''},
        category: '',
        tag: '',
    } as Transaction;
}

// Seed the shared Onyx state all tests drive: a chat report, a draft transaction, and the shared file.
async function seedShareState() {
    await act(async () => {
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${SHARED_REPORT_ID}`, createTestReport());
        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${CONST.IOU.OPTIMISTIC_TRANSACTION_ID}`, createDraftTransaction());
        await Onyx.merge(ONYXKEYS.SHARE_TEMP_FILE, {content: 'file://shared.jpg', mimeType: 'image/jpeg'});
        // Recent prompt timestamp skips the location-permission modal so onConfirm goes straight to performUpload → finishRequestAndNavigate.
        await Onyx.merge(ONYXKEYS.NVP_LAST_LOCATION_PERMISSION_PROMPT, new Date().toISOString());
        await Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, {
            [PARTICIPANT_ACCOUNT_ID]: {accountID: PARTICIPANT_ACCOUNT_ID, login: 'participant@example.com', displayName: 'Participant'},
        });
    });
}

// Render the page and press the mocked confirm button — the single entry point submit tests exercise.
async function renderAndConfirm() {
    renderSubmitDetailsPage();
    await waitForBatchedUpdatesWithAct();
    fireEvent.press(screen.getByTestId('mock-confirm-button'));
    await waitForBatchedUpdatesWithAct();
}

function mockPositionAnswer() {
    jest.mocked(getCurrentPosition).mockImplementation(async (success) => {
        success({
            coords: {
                latitude: 40.7128,
                longitude: -74.006,
                altitude: null,
                accuracy: null,
                altitudeAccuracy: null,
                heading: null,
                speed: null,
            },
            timestamp: 0,
        });
    });
}

function getUserLocationFromOnyx(): Promise<unknown> {
    return new Promise((resolve) => {
        const connection = Onyx.connect({
            key: ONYXKEYS.USER_LOCATION,
            callback: (val) => {
                resolve(val);
                connection.unsubscribe();
            },
        });
    });
}

function renderSubmitDetailsPage() {
    return render(
        <SubmitDetailsPage
            route={{key: 'submit-test', name: SCREENS.SHARE.SUBMIT_DETAILS, params: {reportOrAccountID: SHARED_REPORT_ID}}}
            navigation={createMock<React.ComponentProps<typeof SubmitDetailsPage>['navigation']>({})}
        />,
    );
}

function resetNavigationMocksForSubmitDetailsPageTests() {
    jest.mocked(Navigation.getTopmostReportId).mockReturnValue('report-share-1');
    jest.mocked(getIsNarrowLayout).mockReturnValue(true);
    jest.mocked(Navigation.getIsFullscreenPreInsertedUnderRHP).mockReturnValue(false);
    jest.mocked(isSearchTopmostFullScreenRoute).mockReturnValue(false);
    jest.mocked(getSearchRootParamsFromRootState).mockReturnValue(undefined);
    jest.mocked(Scheduler.scheduleWhenIdle).mockImplementation((callback) => {
        callback();
        return {cancel: jest.fn()};
    });
    jest.mocked(useReportOrReportDraft).mockImplementation((reportID) => (reportID ? {...createTestReport(), reportID} : undefined));
    jest.mocked(Navigation.preInsertFullscreenUnderRHP).mockImplementation(() => {
        jest.mocked(Navigation.getIsFullscreenPreInsertedUnderRHP).mockReturnValue(true);
        jest.mocked(Navigation.getTopmostReportId).mockReturnValue(SHARED_REPORT_ID);
    });
    jest.mocked(Navigation.revealRouteBeforeDismissingModal).mockImplementation((_route: unknown, options?: {afterTransition?: () => void}) => {
        options?.afterTransition?.();
    });
    jest.mocked(Navigation.dismissModal).mockImplementation((options?: {afterTransition?: () => void}) => {
        options?.afterTransition?.();
    });
}

describe('SubmitDetailsPage', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS, evictableKeys: [ONYXKEYS.COLLECTION.REPORT_ACTIONS]});
    });

    beforeEach(async () => {
        jest.clearAllMocks();
        jest.mocked(Navigation.getPreMountedFullscreenRouteKey).mockReturnValue(undefined);
        mockConfirmationListProps = {};
        resetMockConfirmModal();
        jest.mocked(check).mockResolvedValue('granted');
        jest.mocked(canAddTransaction).mockImplementation(jest.requireActual<ReportUtilsActual>('@libs/ReportUtils').canAddTransaction);
        const actualMoneyRequest = jest.requireActual<typeof MoneyRequest>('@libs/actions/IOU/MoneyRequest');
        jest.mocked(MoneyRequest.initMoneyRequest).mockImplementation(actualMoneyRequest.initMoneyRequest);
        jest.mocked(MoneyRequest.setMoneyRequestParticipantsFromReport).mockImplementation(actualMoneyRequest.setMoneyRequestParticipantsFromReport);
        resetNavigationMocksForSubmitDetailsPageTests();
        await Onyx.clear();
        await waitForBatchedUpdates();
        await seedShareState();
    });

    // Error #1 — requestMoney and cleanupAndNavigateAfterExpenseCreate must share one optimisticTransactionID
    // (not the draft placeholder), or post-submit navigation can miss the created expense.
    it('threads the same optimisticTransactionID into requestMoney AND cleanupAndNavigateAfterExpenseCreate (V8 contract)', async () => {
        await renderAndConfirm();

        // A regular chat (not self-DM) routes to requestMoney.
        const requestMoneyArg = jest.mocked(TrackExpense.requestMoney).mock.calls.at(0)?.[0];
        const cleanupArg = jest.mocked(cleanupAndNavigateAfterExpenseCreate).mock.calls.at(0)?.[0];

        expect(requestMoneyArg).toBeDefined();
        expect(cleanupArg).toBeDefined();

        expect(typeof requestMoneyArg?.optimisticTransactionID).toBe('string');
        expect(requestMoneyArg?.optimisticTransactionID).not.toBe(CONST.IOU.OPTIMISTIC_TRANSACTION_ID);
        expect(cleanupArg?.transactionID).toBe(requestMoneyArg?.optimisticTransactionID);
    });

    it('tracks the expense on the self DM once Report > None moved the draft there, and keeps it there', async () => {
        // Given a receipt shared to a chat, whose Report row was set to None, which moves the draft to the self DM
        const selfDMReportID = 'self-dm-1';
        const defaultReportLookup = jest.mocked(useReportOrReportDraft).getMockImplementation();
        jest.mocked(useReportOrReportDraft).mockImplementation((reportID?: string) =>
            reportID === selfDMReportID ? {reportID, chatType: CONST.REPORT.CHAT_TYPE.SELF_DM, type: CONST.REPORT.TYPE.CHAT} : defaultReportLookup?.(reportID),
        );
        renderSubmitDetailsPage();
        await waitForBatchedUpdatesWithAct();
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${CONST.IOU.OPTIMISTIC_TRANSACTION_ID}`, {
                reportID: CONST.REPORT.UNREPORTED_REPORT_ID,
                participants: [{reportID: selfDMReportID, isSelfDM: true, selected: true}],
            });
            // Typing an amount re-runs the draft setup, which used to put the draft back on the chat
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${CONST.IOU.OPTIMISTIC_TRANSACTION_ID}`, {isAmountSet: true, amount: 1000, currency: CONST.CURRENCY.USD});
        });
        await waitForBatchedUpdatesWithAct();

        // When the user confirms
        fireEvent.press(screen.getByTestId('mock-confirm-button'));
        await waitForBatchedUpdatesWithAct();
        jest.mocked(useReportOrReportDraft).mockImplementation(defaultReportLookup);

        // Then it's tracked on the self DM instead of submitted to the chat, and the user lands on the self DM
        expect(TrackExpense.trackExpense).toHaveBeenCalledWith(expect.objectContaining({report: expect.objectContaining({reportID: selfDMReportID})}));
        expect(TrackExpense.requestMoney).not.toHaveBeenCalled();
        expect(cleanupAndNavigateAfterExpenseCreate).toHaveBeenCalledWith(expect.objectContaining({isSelfDMDestination: true, navigationReportID: selfDMReportID}));
    });

    it('keeps the Report row once Report > None moved a receipt shared to a workspace chat to the self DM', async () => {
        // Given a receipt shared to a workspace chat, on a page with no recipient row to pick the workspace again
        const selfDMReportID = 'self-dm-1';
        const defaultReportLookup = jest.mocked(useReportOrReportDraft).getMockImplementation();
        jest.mocked(useReportOrReportDraft).mockImplementation((reportID?: string) => {
            if (reportID === selfDMReportID) {
                return {reportID, chatType: CONST.REPORT.CHAT_TYPE.SELF_DM, type: CONST.REPORT.TYPE.CHAT};
            }
            return reportID ? {reportID, chatType: CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT, type: CONST.REPORT.TYPE.CHAT, policyID: 'policy-1'} : undefined;
        });
        renderSubmitDetailsPage();
        await waitForBatchedUpdatesWithAct();
        expect(mockConfirmationListProps.shouldShowReportField).toBe(true);

        // When the Report row is set to None, which moves the draft to the self DM
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${CONST.IOU.OPTIMISTIC_TRANSACTION_ID}`, {
                reportID: CONST.REPORT.UNREPORTED_REPORT_ID,
                participants: [{reportID: selfDMReportID, isSelfDM: true, selected: true}],
            });
        });
        await waitForBatchedUpdatesWithAct();
        jest.mocked(useReportOrReportDraft).mockImplementation(defaultReportLookup);

        // Then the form is a self DM one, but the Report row stays, since it is the only way back to a report
        expect(mockConfirmationListProps.isPolicyExpenseChat).toBe(false);
        expect(mockConfirmationListProps.shouldShowReportField).toBe(true);
    });

    it('submits to the report the user picks after Report > None, when the pick changes the workspace the form resolves', async () => {
        // Given a receipt shared to a workspace chat, on a form that resolves the default workspace while the draft is off
        // any report and the chat's workspace once it is on a report again
        const selfDMReportID = 'self-dm-1';
        const pickedReportID = 'report-picked';
        const defaultWorkspace: Policy = {...createRandomPolicy(1), id: 'policy-default'};
        const chatWorkspace: Policy = {...createRandomPolicy(2), id: 'policy-1'};
        const defaultReportLookup = jest.mocked(useReportOrReportDraft).getMockImplementation();
        jest.mocked(useReportOrReportDraft).mockImplementation((reportID?: string) => {
            if (reportID === selfDMReportID) {
                return {reportID, chatType: CONST.REPORT.CHAT_TYPE.SELF_DM, type: CONST.REPORT.TYPE.CHAT};
            }
            if (reportID === pickedReportID) {
                return {
                    reportID,
                    type: CONST.REPORT.TYPE.EXPENSE,
                    stateNum: CONST.REPORT.STATE_NUM.OPEN,
                    statusNum: CONST.REPORT.STATUS_NUM.OPEN,
                    policyID: chatWorkspace.id,
                    ownerAccountID: 1,
                    chatReportID: SHARED_REPORT_ID,
                };
            }
            return reportID ? {reportID, chatType: CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT, type: CONST.REPORT.TYPE.CHAT, policyID: chatWorkspace.id} : undefined;
        });
        jest.mocked(usePolicyForTransaction).mockImplementation(({transaction}) => ({
            policy: transaction?.reportID === CONST.REPORT.UNREPORTED_REPORT_ID ? defaultWorkspace : chatWorkspace,
        }));
        // A form that resolves a workspace asks the server for its data, which has nothing to answer it here
        const originalFetch = global.fetch;
        global.fetch = getGlobalFetchMock();
        // The picked report is one the user can add an expense to, as every report the Report row lists is
        jest.mocked(canAddTransaction).mockImplementation((moneyRequestReport) => moneyRequestReport?.reportID === pickedReportID);
        renderSubmitDetailsPage();
        await waitForBatchedUpdatesWithAct();
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${CONST.IOU.OPTIMISTIC_TRANSACTION_ID}`, {
                reportID: CONST.REPORT.UNREPORTED_REPORT_ID,
                participants: [{reportID: selfDMReportID, isSelfDM: true, selected: true}],
            });
        });
        await waitForBatchedUpdatesWithAct();

        // When the user picks a report that is not the chat's default one
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${CONST.IOU.OPTIMISTIC_TRANSACTION_ID}`, {
                reportID: pickedReportID,
                participants: [{reportID: SHARED_REPORT_ID, isPolicyExpenseChat: true, policyID: chatWorkspace.id, selected: true}],
            });
        });
        await waitForBatchedUpdatesWithAct();

        // Then the draft stays on the picked report, because setting it up again would put it back on the chat and the
        // Report row would fall back to the chat's default report
        const draft = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${CONST.IOU.OPTIMISTIC_TRANSACTION_ID}`);
        expect(draft?.reportID).toBe(pickedReportID);

        // When the user confirms
        fireEvent.press(screen.getByTestId('mock-confirm-button'));
        await waitForBatchedUpdatesWithAct();
        jest.mocked(useReportOrReportDraft).mockImplementation(defaultReportLookup);
        jest.mocked(usePolicyForTransaction).mockImplementation(() => ({policy: undefined}));
        global.fetch = originalFetch;

        // Then the expense is submitted to the picked report rather than tracked or sent to the default one
        expect(TrackExpense.requestMoney).toHaveBeenCalledWith(expect.objectContaining({report: expect.objectContaining({reportID: pickedReportID})}));
        expect(TrackExpense.trackExpense).not.toHaveBeenCalled();
    });

    it('creates the self DM when Report > None moved the draft to one the account does not have yet', async () => {
        // Given an account with no self DM stored, so None moved the draft to the one the Report picker built under a new ID
        const selfDMReportID = 'unsaved-self-dm';
        const defaultReportLookup = jest.mocked(useReportOrReportDraft).getMockImplementation();
        jest.mocked(useReportOrReportDraft).mockImplementation((reportID?: string) => (reportID === selfDMReportID ? undefined : defaultReportLookup?.(reportID)));
        renderSubmitDetailsPage();
        await waitForBatchedUpdatesWithAct();
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${CONST.IOU.OPTIMISTIC_TRANSACTION_ID}`, {
                reportID: CONST.REPORT.UNREPORTED_REPORT_ID,
                participants: [{reportID: selfDMReportID, isSelfDM: true, selected: true}],
            });
        });
        await waitForBatchedUpdatesWithAct();

        // When the user confirms
        fireEvent.press(screen.getByTestId('mock-confirm-button'));
        await waitForBatchedUpdatesWithAct();
        jest.mocked(useReportOrReportDraft).mockImplementation(defaultReportLookup);

        // Then it's tracked with no report, which makes trackExpense create the self DM under that ID, and the user lands there
        expect(TrackExpense.trackExpense).toHaveBeenCalledWith(expect.objectContaining({report: undefined, optimisticChatReportID: selfDMReportID}));
        expect(TrackExpense.requestMoney).not.toHaveBeenCalled();
        expect(cleanupAndNavigateAfterExpenseCreate).toHaveBeenCalledWith(expect.objectContaining({isSelfDMDestination: true, navigationReportID: selfDMReportID}));
    });

    it('submits to the shared-to chat when another create flow left the draft on the self DM', async () => {
        // Given the draft, which other create flows share, still on the self DM from a track expense the user abandoned
        const selfDMReportID = 'self-dm-1';
        const defaultReportLookup = jest.mocked(useReportOrReportDraft).getMockImplementation();
        jest.mocked(useReportOrReportDraft).mockImplementation((reportID?: string) =>
            reportID === selfDMReportID ? {reportID, chatType: CONST.REPORT.CHAT_TYPE.SELF_DM, type: CONST.REPORT.TYPE.CHAT} : defaultReportLookup?.(reportID),
        );
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${CONST.IOU.OPTIMISTIC_TRANSACTION_ID}`, {
                participants: [{reportID: selfDMReportID, isSelfDM: true, selected: true}],
            });
        });

        // When a receipt is shared to a chat and confirmed
        await renderAndConfirm();
        jest.mocked(useReportOrReportDraft).mockImplementation(defaultReportLookup);

        // Then the page sets the draft up for that chat first, so the expense is submitted there and not tracked
        expect(TrackExpense.requestMoney).toHaveBeenCalled();
        expect(TrackExpense.trackExpense).not.toHaveBeenCalled();
    });

    it('submits the shared expense with the current user details', async () => {
        // Given the current user is Tester with account 1
        // When the shared expense is confirmed
        await renderAndConfirm();

        // Then the expense is requested with Tester's details
        expect(TrackExpense.requestMoney).toHaveBeenCalledWith(
            expect.objectContaining({currentUserPersonalDetails: {accountID: ACCOUNT_ID, login: 'tester@example.com', displayName: 'Tester'}}),
        );
    });

    it('submits the shared expense with the stored RNVPs', async () => {
        // Given an RNVP stored in Onyx
        const reportNameValuePairsKey = `${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}shared-rnvp` as const;
        // eslint-disable-next-line @typescript-eslint/naming-convention
        const reportNameValuePairs = {private_isArchived: ''};
        await Onyx.merge(reportNameValuePairsKey, reportNameValuePairs);
        await waitForBatchedUpdates();

        // When the shared expense is confirmed
        await renderAndConfirm();

        // Then the expense is requested with the RNVP collection, so requestMoney doesn't have to read it from the Onyx cache
        expect(TrackExpense.requestMoney).toHaveBeenCalledWith(
            expect.objectContaining({allReportNameValuePairs: expect.objectContaining({[reportNameValuePairsKey]: reportNameValuePairs})}),
        );
    });

    // Error #2 — share receipts must carry a trace id and log captured/submitted milestones so receipt
    // upload issues can be correlated end-to-end in production logs.
    it('stamps the shared receipt with a trace id and logs the capture and submit milestones with source share', async () => {
        const logInfoSpy = jest.spyOn(Log, 'info').mockImplementation(() => {});

        await renderAndConfirm();

        // The trace id minted at capture travels into the request receipt, so the enqueued and snapshot logs can join back to the capture log.
        const requestMoneyArg = jest.mocked(TrackExpense.requestMoney).mock.calls.at(0)?.[0];
        const receiptTraceId = requestMoneyArg?.transactionParams?.receipt?.receiptTraceId;
        expect(typeof receiptTraceId).toBe('string');
        expect(receiptTraceId).toBeTruthy();

        // Each [Receipt] milestone carries its `event` in the params (Log.info's 3rd arg), so find by event.
        const receiptMilestone = (event: string) =>
            logInfoSpy.mock.calls.map((call) => call[2]).find((params) => typeof params === 'object' && params !== null && 'event' in params && params.event === event);

        // The capture milestone fires for the share entry point.
        expect(receiptMilestone('captured')).toMatchObject({captureSource: 'share', receiptTraceId});

        // The submit milestone maps the fixed draft id to the final transaction id.
        expect(receiptMilestone('submitted')).toMatchObject({
            receiptTraceId,
            draftTransactionID: CONST.IOU.OPTIMISTIC_TRANSACTION_ID,
            transactionID: requestMoneyArg?.optimisticTransactionID,
        });

        logInfoSpy.mockRestore();
    });

    // Error #3 — HEIC shares must upload the converted JPEG from VALIDATED_FILE_OBJECT, not the raw .heic
    // the backend rejects.
    it('uploads the converted JPEG (not the raw HEIC) when the shared file needed validation', async () => {
        // A HEIC share: SHARE_TEMP_FILE holds the raw .heic file, VALIDATED_FILE_OBJECT holds the converted JPEG.
        await act(async () => {
            await Onyx.merge(ONYXKEYS.SHARE_TEMP_FILE, {content: 'file://shared.heic', mimeType: CONST.SHARE_FILE_MIMETYPE.HEIC});
            await Onyx.merge(ONYXKEYS.VALIDATED_FILE_OBJECT, {uri: 'file://converted.jpg', type: CONST.RECEIPT_ALLOWED_FILE_TYPES.JPEG});
        });

        await renderAndConfirm();

        // The upload must read the converted JPEG, never the raw .heic the backend rejects.
        const readFileArg = jest.mocked(readFileAsync).mock.calls.at(0);
        expect(readFileArg?.[0]).toBe('file://converted.jpg');
        expect(readFileArg?.[4]).toBe(CONST.RECEIPT_ALLOWED_FILE_TYPES.JPEG);
    });

    // Error #4 — confirm must wait for HEIC→JPEG conversion; a fast tap must not upload raw HEIC early.
    it('does not upload while a share that needs validation is still awaiting its converted file', async () => {
        // A HEIC share whose conversion has not landed yet: VALIDATED_FILE_OBJECT is empty.
        await act(async () => {
            await Onyx.merge(ONYXKEYS.SHARE_TEMP_FILE, {content: 'file://shared.heic', mimeType: CONST.SHARE_FILE_MIMETYPE.HEIC});
            await Onyx.set(ONYXKEYS.VALIDATED_FILE_OBJECT, undefined);
        });

        await renderAndConfirm();

        // Confirm must bail out (no raw HEIC uploaded) until the converted file is ready.
        expect(jest.mocked(readFileAsync)).not.toHaveBeenCalled();
    });

    // Error #12 — the share extension wipes its folder on the next share, so the read must come from the receipts folder.
    it('adopts the shared file into the receipts folder and uploads from there', async () => {
        // Given a share whose file adopt moves into the receipts folder
        const durableUri = 'file:///Documents/Receipts-Upload/shared_1234.jpg';
        jest.mocked(ReceiptStorage.adopt).mockResolvedValueOnce('shared_1234.jpg');
        jest.mocked(ReceiptStorage.toLocalUri).mockReturnValueOnce(durableUri);

        // When the user confirms the submit
        await renderAndConfirm();

        // Then the upload reads the durable copy, never the app-group path
        expect(ReceiptStorage.adopt).toHaveBeenCalledWith('file://shared.jpg', expect.any(String));
        expect(jest.mocked(readFileAsync).mock.calls.at(0)?.[0]).toBe(durableUri);
    });

    // Error #12b — a failed move must not block the submit: the shared path still works for this session.
    it('submits with the shared path when adopting the file fails', async () => {
        // Given adopt rejects
        const logAlertSpy = jest.spyOn(Log, 'alert').mockImplementation(() => {});
        jest.mocked(ReceiptStorage.adopt).mockRejectedValueOnce(new Error('move failed'));

        // When the user confirms the submit
        await renderAndConfirm();

        // Then the upload falls back to the shared path, logs the failure, and the expense is still created
        expect(jest.mocked(readFileAsync).mock.calls.at(0)?.[0]).toBe('file://shared.jpg');
        expect(logAlertSpy).toHaveBeenCalledWith(expect.stringContaining('adopt failed'), expect.objectContaining({captureSource: 'share'}));
        expect(TrackExpense.requestMoney).toHaveBeenCalled();

        logAlertSpy.mockRestore();
    });

    // Error #12c — adopt is a move, so a retry after a read failure has to work off the durable copy.
    it('retries from the durable copy after a file-read failure', async () => {
        // Given a share that adopts fine but fails its first read
        const durableUri = 'file:///Documents/Receipts-Upload/shared_1234.jpg';
        jest.mocked(ReceiptStorage.adopt).mockResolvedValueOnce('shared_1234.jpg');
        jest.mocked(ReceiptStorage.toLocalUri).mockReturnValueOnce(durableUri);
        jest.mocked(readFileAsync).mockImplementationOnce((_path, _fileName, _onSuccess, onFailure) => {
            onFailure?.('[FileUtils] Could not read uploaded file');
            return Promise.resolve();
        });

        // When the user confirms, the read fails, and the user confirms again
        await renderAndConfirm();
        fireEvent.press(screen.getByTestId('mock-confirm-button'));
        await waitForBatchedUpdatesWithAct();

        // Then the second attempt works off the durable copy, not the shared path the move emptied
        expect(jest.mocked(readFileAsync).mock.calls.at(0)?.[0]).toBe(durableUri);
        expect(jest.mocked(ReceiptStorage.adopt).mock.calls.at(1)?.[0]).toBe(durableUri);
        expect(jest.mocked(readFileAsync).mock.calls.at(1)?.[0]).toBe(durableUri);
        expect(TrackExpense.requestMoney).toHaveBeenCalled();
    });

    it('wide layout: reveals Expenses instead of the destination chat', async () => {
        // Given a wide layout where another report is topmost
        jest.mocked(Navigation.getTopmostReportId).mockReturnValue(undefined);
        jest.mocked(getIsNarrowLayout).mockReturnValue(false);
        jest.mocked(Navigation.getPreMountedFullscreenRouteKey).mockReturnValue('Search-wide-pre-mount-1');

        // When the share is confirmed
        await renderAndConfirm();

        // Then Expenses is revealed and cleanup cannot navigate back to Inbox
        expect(Navigation.preInsertFullscreenUnderRHP).toHaveBeenCalledWith(EXPENSES_ROUTE);
        expect(Navigation.revealRouteBeforeDismissingModal).toHaveBeenCalledWith(EXPENSES_ROUTE, expect.objectContaining({afterTransition: expect.any(Function)}));
        expect(jest.mocked(cleanupAndNavigateAfterExpenseCreate).mock.calls.at(0)?.[0]?.shouldNavigate).toBe(false);
        expect(TrackExpense.requestMoney).toHaveBeenCalled();
    });

    it.each([CONST.REPORT.CHAT_TYPE.SELF_DM, CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT])('narrow layout: reveals Expenses for a %s submission', async (chatType) => {
        // Given a personal or workspace destination behind the modal
        jest.mocked(useReportOrReportDraft).mockImplementation((reportID) => (reportID ? {...createTestReport(), reportID, chatType} : undefined));

        // When the share is confirmed
        await renderAndConfirm();

        // Then Expenses is pre-inserted and cleanup does not navigate to the chat
        expect(Navigation.preInsertFullscreenUnderRHP).toHaveBeenCalledWith(EXPENSES_ROUTE);
        expect(Navigation.dismissModal).toHaveBeenCalledWith(expect.objectContaining({afterTransition: expect.any(Function)}));
        expect(jest.mocked(cleanupAndNavigateAfterExpenseCreate).mock.calls.at(0)?.[0]?.shouldNavigate).toBe(false);
        expect(chatType === CONST.REPORT.CHAT_TYPE.SELF_DM ? TrackExpense.trackExpense : TrackExpense.requestMoney).toHaveBeenCalledTimes(1);
    });

    it('only dismisses when canonical Expenses is already active', async () => {
        // Given unfiltered Expenses behind the share modal
        jest.mocked(isSearchTopmostFullScreenRoute).mockReturnValue(true);
        jest.mocked(getSearchRootParamsFromRootState).mockReturnValue({q: EXPENSES_QUERY, searchKey: EXPENSES_SEARCH_KEY});

        // When the user confirms the share
        await renderAndConfirm();

        // Then no duplicate destination is inserted and cleanup cannot navigate back to Inbox
        expect(Navigation.preInsertFullscreenUnderRHP).not.toHaveBeenCalled();
        expect(Navigation.revealRouteBeforeDismissingModal).not.toHaveBeenCalled();
        expect(Navigation.dismissModal).toHaveBeenCalledTimes(1);
        expect(jest.mocked(cleanupAndNavigateAfterExpenseCreate).mock.calls.at(0)?.[0]?.shouldNavigate).toBe(false);
        expect(TrackExpense.requestMoney).toHaveBeenCalled();
    });

    it('reveals Expenses without waiting for a missing destination report', async () => {
        // Given a destination chat that has not been created yet
        jest.mocked(Navigation.getTopmostReportId).mockReturnValue(undefined);
        await act(async () => {
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${SHARED_REPORT_ID}`, null);
        });

        // When the share is confirmed
        await renderAndConfirm();

        // Then navigation completes without waiting for the optimistic chat write
        expect(Navigation.preInsertFullscreenUnderRHP).toHaveBeenCalledWith(EXPENSES_ROUTE);
        expect(Navigation.dismissModal).toHaveBeenCalledTimes(1);
        expect(Navigation.revealRouteBeforeDismissingModal).not.toHaveBeenCalled();
        expect(jest.mocked(cleanupAndNavigateAfterExpenseCreate).mock.calls.at(0)?.[0]?.shouldNavigate).toBe(false);
    });

    it('does not navigate a second time when the optimistic destination report arrives', async () => {
        // Given a share submitted before its destination chat exists
        jest.mocked(Navigation.getTopmostReportId).mockReturnValue(undefined);
        await act(async () => {
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${SHARED_REPORT_ID}`, null);
        });

        await renderAndConfirm();

        expect(Navigation.preInsertFullscreenUnderRHP).toHaveBeenCalledTimes(1);
        expect(jest.mocked(cleanupAndNavigateAfterExpenseCreate).mock.calls.at(0)?.[0]?.shouldNavigate).toBe(false);

        // When the expense create writes the destination chat optimistically
        const landedReport = createTestReport();
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${SHARED_REPORT_ID}`, landedReport);
        });
        await waitForBatchedUpdatesWithAct();

        // Then the already-completed Expenses navigation is not repeated
        expect(Navigation.preInsertFullscreenUnderRHP).toHaveBeenCalledTimes(1);
        expect(Navigation.dismissModal).toHaveBeenCalledTimes(1);
        expect(Navigation.revealRouteBeforeDismissingModal).not.toHaveBeenCalled();
        expect(cleanupAndNavigateAfterExpenseCreate).toHaveBeenCalledTimes(1);
    });

    // Error #8 — backing out before submit must tear down any pre-inserted destination route before goBack,
    // or the stale route can flash behind the next modal dismiss.
    it('cleans up a pre-inserted destination route before goBack when the user backs out without submitting', async () => {
        // Given Expenses pre-inserted behind the share modal
        jest.mocked(Navigation.getTopmostReportId).mockReturnValue(undefined);

        renderSubmitDetailsPage();
        await waitForBatchedUpdatesWithAct();

        expect(Navigation.preInsertFullscreenUnderRHP).toHaveBeenCalledWith(EXPENSES_ROUTE);

        // When the user backs out without submitting
        fireEvent.press(screen.getByTestId('mock-back-button'));
        await waitForBatchedUpdatesWithAct();

        // Then the pre-inserted screen is removed before returning
        expect(Navigation.removePreInsertedFullscreenIfNeeded).toHaveBeenCalled();
        expect(Navigation.goBack).toHaveBeenCalled();
    });

    // Error #9 — unmounting between formHasBeenSubmitted and reveal() must not crash or leak stale callbacks.
    it('handles unmount between submit and reveal without crashing', async () => {
        // Given a confirm before pre-insertion with an asynchronous reveal
        jest.mocked(Scheduler.scheduleWhenIdle).mockImplementation(() => ({cancel: jest.fn()}));
        jest.mocked(Navigation.getTopmostReportId).mockReturnValue(undefined);

        let pendingRevealCallback: (() => void) | undefined;
        jest.mocked(Navigation.revealRouteBeforeDismissingModal).mockImplementation((_route: unknown, options?: {afterTransition?: () => void}) => {
            // Simulate reveal being async—store callback but don't call it yet.
            pendingRevealCallback = options?.afterTransition;
        });

        const {unmount} = renderSubmitDetailsPage();
        await waitForBatchedUpdatesWithAct();

        // When the user submits and the component unmounts during the transition
        fireEvent.press(screen.getByTestId('mock-confirm-button'));
        await waitForBatchedUpdatesWithAct();

        // Component unmounts before reveal callback fires.
        unmount();

        // Then the transition callback still completes safely
        expect(pendingRevealCallback).toEqual(expect.any(Function));
        expect(() => pendingRevealCallback?.()).not.toThrow();
    });

    it.each(['policyID:123', 'merchant:Coffee', 'date:2026-01-01', 'status:approved'])('replaces filtered Expenses (%s) with canonical Expenses', async (filter) => {
        // Given an Expenses query whose filters could hide the newly created expense
        jest.mocked(isSearchTopmostFullScreenRoute).mockReturnValue(true);
        jest.mocked(getSearchRootParamsFromRootState).mockReturnValue({q: `type:expense ${filter}`, searchKey: EXPENSES_SEARCH_KEY});

        // When the share is confirmed
        await renderAndConfirm();

        // Then Search receives the unfiltered Expenses destination
        expect(Navigation.preInsertFullscreenUnderRHP).toHaveBeenCalledWith(EXPENSES_ROUTE);
        expect(cleanupAndNavigateAfterExpenseCreate).toHaveBeenCalledWith(expect.objectContaining({shouldNavigate: false}));
    });

    it('selects Expenses when a saved search has the canonical expense query', async () => {
        // Given an unfiltered expense query that still belongs to a saved search
        jest.mocked(isSearchTopmostFullScreenRoute).mockReturnValue(true);
        jest.mocked(getSearchRootParamsFromRootState).mockReturnValue({q: EXPENSES_QUERY, searchKey: savedSearchIDToSearchKey('123')});

        // When the share is confirmed
        await renderAndConfirm();

        // Then the Expenses navigation item is selected instead of the saved search
        expect(Navigation.preInsertFullscreenUnderRHP).toHaveBeenCalledWith(EXPENSES_ROUTE);
    });

    it('keeps the original destination when pre-inserting Search changes the underlying screen', async () => {
        // Given a pre-insert that makes canonical Expenses the topmost screen
        jest.mocked(Navigation.preInsertFullscreenUnderRHP).mockImplementation(() => {
            jest.mocked(Navigation.getIsFullscreenPreInsertedUnderRHP).mockReturnValue(true);
            jest.mocked(isSearchTopmostFullScreenRoute).mockReturnValue(true);
            jest.mocked(getSearchRootParamsFromRootState).mockReturnValue({q: EXPENSES_QUERY, searchKey: EXPENSES_SEARCH_KEY});
        });

        // When submission causes further renders after that pre-insert
        await renderAndConfirm();

        // Then the hook retains ownership and only one dismissal occurs
        expect(Navigation.preInsertFullscreenUnderRHP).toHaveBeenCalledTimes(1);
        expect(Navigation.removePreInsertedFullscreenIfNeeded).not.toHaveBeenCalled();
        expect(Navigation.dismissModal).toHaveBeenCalledTimes(1);
        expect(cleanupAndNavigateAfterExpenseCreate).toHaveBeenCalledTimes(1);
    });

    it('runs cleanup only after the reveal transition completes', async () => {
        // Given confirmation before pre-insert and a deferred reveal transition
        jest.mocked(Scheduler.scheduleWhenIdle).mockImplementation(() => ({cancel: jest.fn()}));
        let afterTransition: (() => void) | undefined;
        jest.mocked(Navigation.revealRouteBeforeDismissingModal).mockImplementation((_route, options) => {
            afterTransition = options?.afterTransition;
        });

        // When the expense is created but the transition has not finished
        await renderAndConfirm();

        // Then cleanup is deferred and the confirm button stays loading until the reveal completes
        expect(TrackExpense.requestMoney).toHaveBeenCalledTimes(1);
        expect(cleanupAndNavigateAfterExpenseCreate).not.toHaveBeenCalled();
        expect(mockConfirmationListProps.isConfirming).toBe(true);
        expect(afterTransition).toEqual(expect.any(Function));
        act(() => afterTransition?.());
        await waitForBatchedUpdatesWithAct();
        expect(cleanupAndNavigateAfterExpenseCreate).toHaveBeenCalledTimes(1);
        expect(cleanupAndNavigateAfterExpenseCreate).toHaveBeenCalledWith(expect.objectContaining({shouldNavigate: false}));
        expect(mockConfirmationListProps.isConfirming).toBe(false);
    });

    it('creates the shared expense with the position the share screen cached, without reading the device at submit', async () => {
        // Given a shared receipt, location permission granted when the user confirms, and a position the share screen cached when it opened
        mockPositionAnswer();
        await act(async () => {
            await Onyx.merge(ONYXKEYS.NVP_LAST_LOCATION_PERMISSION_PROMPT, null);
        });
        renderSubmitDetailsPage();
        await waitForBatchedUpdatesWithAct();

        expect(await getUserLocationFromOnyx()).toEqual({latitude: 40.7128, longitude: -74.006});

        // When the user confirms the share
        fireEvent.press(screen.getByTestId('mock-confirm-button'));
        await waitForBatchedUpdatesWithAct();

        // Then the expense carries the cached position and confirming read the device no further
        expect(TrackExpense.requestMoney).toHaveBeenCalledTimes(1);
        expect(jest.mocked(TrackExpense.requestMoney).mock.calls.at(0)?.[0].gpsPoint).toEqual({lat: 40.7128, long: -74.006});
        expect(getCurrentPosition).toHaveBeenCalledTimes(1);
    });

    it('keeps the confirm button loading after the location permission check until the upload settles', async () => {
        // Given a share that needs GPS (no manually entered scan fields), no earlier permission prompt, granted location permission and a file read that never settles
        await act(async () => {
            await Onyx.merge(ONYXKEYS.NVP_LAST_LOCATION_PERMISSION_PROMPT, null);
        });
        jest.mocked(check).mockResolvedValue('granted');
        jest.mocked(readFileAsync).mockImplementationOnce(() => new Promise<void>(() => {}));
        renderSubmitDetailsPage();
        await waitForBatchedUpdatesWithAct();
        expect(mockConfirmationListProps.isConfirming).toBe(false);

        // When the user confirms the share
        fireEvent.press(screen.getByTestId('mock-confirm-button'));
        await waitForBatchedUpdatesWithAct();

        // Then the permission check has already handed off to the upload, yet the button stays loading because the expense is not created yet
        expect(readFileAsync).toHaveBeenCalledTimes(1);
        expect(TrackExpense.requestMoney).not.toHaveBeenCalled();
        expect(mockConfirmationListProps.isConfirming).toBe(true);
    });

    describe('when the location permission prompt is shown', () => {
        // Renders a share that needs GPS with an undecided permission, presses confirm and waits for the prompt to appear.
        async function confirmAndWaitForPermissionPrompt() {
            await act(async () => {
                await Onyx.merge(ONYXKEYS.NVP_LAST_LOCATION_PERMISSION_PROMPT, null);
            });
            jest.mocked(check).mockResolvedValue('denied');
            renderSubmitDetailsPage();
            await waitForBatchedUpdatesWithAct();
            fireEvent.press(screen.getByTestId('mock-confirm-button'));
            await waitForBatchedUpdatesWithAct();
            expect(mockShowConfirmModal).toHaveBeenCalledTimes(1);
            expect(mockConfirmationListProps.isConfirming).toBe(true);
        }

        it('keeps the confirm button loading until the upload settles after the user taps Not now', async () => {
            // Given a share that needs GPS, an undecided permission, and a file read that never settles
            jest.mocked(readFileAsync).mockImplementationOnce(() => new Promise<void>(() => {}));
            await confirmAndWaitForPermissionPrompt();

            // When the user taps Not now on the prompt
            await act(async () => {
                resolveShowConfirmModal({action: 'CLOSE'});
            });
            await waitForBatchedUpdatesWithAct();

            // Then the share is still submitted without location, and the button stays loading because the expense is not created yet
            expect(readFileAsync).toHaveBeenCalledTimes(1);
            expect(TrackExpense.requestMoney).not.toHaveBeenCalled();
            expect(mockConfirmationListProps.isConfirming).toBe(true);
        });

        it('releases the confirm button without uploading when the user dismisses the prompt by tapping the backdrop', async () => {
            // Given a share that needs GPS and an undecided permission
            await confirmAndWaitForPermissionPrompt();

            // When the user taps the backdrop, which ends the flow without a decision
            await act(async () => {
                getShowConfirmModalOption('onBackdropPress')?.();
                resolveShowConfirmModal({action: 'CLOSE'});
            });
            await waitForBatchedUpdatesWithAct();

            // Then nothing is uploaded and the user can press confirm again
            expect(readFileAsync).not.toHaveBeenCalled();
            expect(TrackExpense.requestMoney).not.toHaveBeenCalled();
            expect(mockConfirmationListProps.isConfirming).toBe(false);
        });
    });

    it('releases the confirm button and allows a retry when the draft transaction is missing once the receipt is read', async () => {
        // Given the draft transaction is gone at confirm time and the page does not re-seed it, so onConfirm lets the upload
        // start but finishRequestAndNavigate has nothing to submit
        renderSubmitDetailsPage();
        await waitForBatchedUpdatesWithAct();
        jest.mocked(MoneyRequest.initMoneyRequest).mockImplementation(() => {});
        jest.mocked(MoneyRequest.setMoneyRequestParticipantsFromReport).mockImplementation(() => Promise.resolve());
        await act(async () => {
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${CONST.IOU.OPTIMISTIC_TRANSACTION_ID}`, null);
        });
        await waitForBatchedUpdatesWithAct();

        // When the user confirms and the receipt read reaches finishRequestAndNavigate
        fireEvent.press(screen.getByTestId('mock-confirm-button'));
        await waitForBatchedUpdatesWithAct();

        // Then the early return skips the submission and releases the button instead of leaving it spinning
        expect(readFileAsync).toHaveBeenCalledTimes(1);
        expect(TrackExpense.requestMoney).not.toHaveBeenCalled();
        expect(mockConfirmationListProps.isConfirming).toBe(false);

        // When the draft transaction is back and the user confirms again
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${CONST.IOU.OPTIMISTIC_TRANSACTION_ID}`, createDraftTransaction());
        });
        await waitForBatchedUpdatesWithAct();
        fireEvent.press(screen.getByTestId('mock-confirm-button'));
        await waitForBatchedUpdatesWithAct();

        // Then the retry is not blocked by the first attempt and the expense is submitted
        expect(TrackExpense.requestMoney).toHaveBeenCalledTimes(1);
    });

    it('caches nothing and raises nothing when the permission check fails on open', async () => {
        // Given a device whose location permission check fails outright
        jest.mocked(check).mockRejectedValueOnce(new Error('permission check failed'));
        const unhandledRejection = jest.fn();
        process.on('unhandledRejection', unhandledRejection);

        // When the share screen opens
        renderSubmitDetailsPage();
        await waitForBatchedUpdatesWithAct();
        process.off('unhandledRejection', unhandledRejection);

        // Then the screen cached no position, and the failed check never surfaced as an unhandled rejection
        expect(await getUserLocationFromOnyx()).toBeUndefined();
        expect(unhandledRejection).not.toHaveBeenCalled();
    });

    it('narrow layout: handles confirm before scheduleWhenIdle fires pre-insert setup', async () => {
        // Given confirmation before the idle task has pre-inserted Expenses
        jest.mocked(Scheduler.scheduleWhenIdle).mockImplementation(() => ({cancel: jest.fn()}));

        // When the share is confirmed immediately
        await renderAndConfirm();

        // Then reveal inserts Expenses before dismissing, without cleanup redirecting to Inbox
        expect(Navigation.preInsertFullscreenUnderRHP).not.toHaveBeenCalled();
        expect(Navigation.revealRouteBeforeDismissingModal).toHaveBeenCalledWith(EXPENSES_ROUTE, expect.objectContaining({afterTransition: expect.any(Function)}));
        expect(TrackExpense.requestMoney).toHaveBeenCalled();
        expect(cleanupAndNavigateAfterExpenseCreate).toHaveBeenCalledTimes(1);
        expect(cleanupAndNavigateAfterExpenseCreate).toHaveBeenCalledWith(expect.objectContaining({shouldNavigate: false}));
    });

    // The share flow always creates a Scan expense, so it must offer the same manually entered amount / merchant /
    // date the in-app Scan confirmation does. Hardcoding `shouldShowSmartScanFields={false}` hid all three (#101168).
    it('reveals the amount, merchant and date fields on the shared Scan confirmation', async () => {
        // Given a shared file seeded into the Submit flow
        // When the confirmation list renders
        renderSubmitDetailsPage();
        await waitForBatchedUpdatesWithAct();

        // Then it is told to show the three smart-scan fields and to allow entering them by hand
        expect(mockConfirmationListProps.shouldShowSmartScanFields).toBe(true);
        expect(mockConfirmationListProps.canEnterScanFieldsManually).toBe(true);
    });

    // The share flow builds its receipt by hand, so it has to derive the receipt state the way ReceiptFileValidator
    // does. Without this, SmartScan would re-read the receipt and overwrite whatever the user typed.
    it('submits a receipt in the open state when the user filled in amount, merchant and date themselves', async () => {
        // Given a Scan draft whose three fields the user has all filled in
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${CONST.IOU.OPTIMISTIC_TRANSACTION_ID}`, {
                iouRequestType: CONST.IOU.REQUEST_TYPE.SCAN,
                isAmountSet: true,
                isMerchantSet: true,
                isCreatedSet: true,
            });
        });

        // When the expense is confirmed
        await renderAndConfirm();

        // Then the receipt is submitted as `open`, which keeps SmartScan from scanning over the entered values
        const requestMoneyArg = jest.mocked(TrackExpense.requestMoney).mock.calls.at(0)?.[0];
        expect(requestMoneyArg?.transactionParams?.receipt?.state).toBe(CONST.IOU.RECEIPT_STATE.OPEN);
    });

    it('submits a receipt in the scanready state when the user left one of the three fields to SmartScan', async () => {
        // Given a Scan draft where only the amount and merchant were entered, so the date is still SmartScan's to read
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${CONST.IOU.OPTIMISTIC_TRANSACTION_ID}`, {
                iouRequestType: CONST.IOU.REQUEST_TYPE.SCAN,
                isAmountSet: true,
                isMerchantSet: true,
            });
        });

        // When the expense is confirmed
        await renderAndConfirm();

        // Then the receipt is still submitted for scanning
        const requestMoneyArg = jest.mocked(TrackExpense.requestMoney).mock.calls.at(0)?.[0];
        expect(requestMoneyArg?.transactionParams?.receipt?.state).toBe(CONST.IOU.RECEIPT_STATE.SCAN_READY);
    });
});

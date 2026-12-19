import {beforeAll, beforeEach, describe, expect, it} from '@jest/globals';

import * as API from '@libs/API';
import {WRITE_COMMANDS} from '@libs/API/types';
import {getMicroSecondOnyxErrorWithMessage} from '@libs/ErrorUtils';
import type * as NavigationModule from '@libs/Navigation/Navigation';

import CONST from '@src/CONST';
import {replaceOptimisticReportWithActualReport} from '@src/libs/actions/replaceOptimisticReportWithActualReport';
import type * as ReportActions from '@src/libs/actions/Report';
import ONYXKEYS from '@src/ONYXKEYS';
import SCREENS from '@src/SCREENS';

import {DeviceEventEmitter} from 'react-native';
import Onyx from 'react-native-onyx';

import createRandomReportAction from '../utils/collections/reportActions';
import {createRandomReport} from '../utils/collections/reports';
import getOnyxValue from '../utils/getOnyxValue';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

type Navigation = typeof NavigationModule.default;

type SwitchReportEventData = {
    preexistingReportID: string;
    reportToCopyDraftTo: string;
    isSharedWithOtherComposer: boolean;
    callback: () => void;
};

const mockNavigate = jest.fn<ReturnType<Navigation['navigate']>, Parameters<Navigation['navigate']>>();
const mockSetParams = jest.fn<ReturnType<Navigation['setParams']>, Parameters<Navigation['setParams']>>();
const mockIsReady = jest.fn(() => false);
const mockGetActiveRoute = jest.fn(() => '');
const mockGetCurrentRoute = jest.fn(() => undefined as {name: string; params: Record<string, unknown>} | undefined);

jest.mock('@libs/Navigation/Navigation', () => {
    const mockNavigation = {
        navigate: (...args: Parameters<Navigation['navigate']>): ReturnType<Navigation['navigate']> => mockNavigate(...args),
        setParams: (...args: Parameters<Navigation['setParams']>): ReturnType<Navigation['setParams']> => mockSetParams(...args),
        getActiveRoute: () => mockGetActiveRoute(),
        navigationRef: {
            isReady: () => mockIsReady(),
            getCurrentRoute: () => mockGetCurrentRoute(),
        },
    };

    return {
        __esModule: true,
        ...mockNavigation,
        default: mockNavigation,
    };
});

const mockOpenReport = jest.fn<ReturnType<typeof ReportActions.openReport>, Parameters<typeof ReportActions.openReport>>();
jest.mock('@src/libs/actions/Report', () => {
    const originalModule = jest.requireActual<typeof ReportActions>('@src/libs/actions/Report');
    return {
        ...originalModule,
        openReport: (...args: Parameters<typeof ReportActions.openReport>): ReturnType<typeof ReportActions.openReport> => mockOpenReport(...args),
    };
});

describe('replaceOptimisticReportWithActualReport', () => {
    beforeAll(() => {
        Onyx.init({
            keys: ONYXKEYS,
        });
    });

    beforeEach(async () => {
        await Onyx.clear();
        await waitForBatchedUpdates();
        await Onyx.set(ONYXKEYS.SESSION, {accountID: 1});
        // Reset navigation mocks to default values
        mockIsReady.mockReturnValue(false);
        mockGetActiveRoute.mockReturnValue('');
        mockGetCurrentRoute.mockReturnValue(undefined);
        mockNavigate.mockClear();
        mockSetParams.mockClear();
        mockOpenReport.mockClear();
    });

    it('should do nothing if reportID is missing', async () => {
        const report = createRandomReport(1, undefined);
        report.reportID = '';
        report.preexistingReportID = '2';

        replaceOptimisticReportWithActualReport(report, undefined, 1);

        await waitForBatchedUpdates();

        const updatedReport = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}1`);
        expect(updatedReport).toBeUndefined();
    });

    it('should do nothing if preexistingReportID is missing', async () => {
        const report = createRandomReport(1, undefined);
        report.reportID = '1';
        report.preexistingReportID = undefined;

        replaceOptimisticReportWithActualReport(report, undefined, 1);

        await waitForBatchedUpdates();

        const updatedReport = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}1`);
        expect(updatedReport).toBeUndefined();
    });

    it('should be triggered automatically when report with preexistingReportID is set in Onyx', async () => {
        // Given a preexisting report already in Onyx
        const reportID = '1';
        const preexistingReportID = '2';

        const existingReport = createRandomReport(Number(preexistingReportID), undefined);
        existingReport.reportID = preexistingReportID;

        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${preexistingReportID}`, existingReport);
        await waitForBatchedUpdates();

        // When an optimistic report with preexistingReportID is set in Onyx
        const optimisticReport = createRandomReport(Number(reportID), undefined);
        optimisticReport.reportID = reportID;
        optimisticReport.preexistingReportID = preexistingReportID;

        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`, optimisticReport);
        await waitForBatchedUpdates();

        // Then the replacement should happen automatically via Onyx callback
        const deletedReport = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`);
        expect(deletedReport).toBeFalsy();

        // And the preexisting report should be updated with cleared preexistingReportID
        const updatedReport = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${preexistingReportID}`);
        expect(updatedReport).toBeDefined();
        expect(updatedReport?.reportID).toBe(preexistingReportID);
        expect(updatedReport?.preexistingReportID).toBeFalsy();
    });

    it('should clean up stale optimistic IOU report and its report preview', async () => {
        // Given an optimistic IOU report with parent report info
        const parentReportID = '10';
        const parentReportActionID = 'action123';
        const reportID = '1';
        const preexistingReportID = '2';

        const report = createRandomReport(1, undefined);
        report.reportID = reportID;
        report.preexistingReportID = preexistingReportID;
        report.parentReportID = parentReportID;
        report.parentReportActionID = parentReportActionID;
        report.type = CONST.REPORT.TYPE.IOU;

        const parentAction = createRandomReportAction(1);
        parentAction.childReportID = reportID;

        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${parentReportID}`, {
            [parentReportActionID]: parentAction,
        });
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`, report);
        await waitForBatchedUpdates();

        // When replaceOptimisticReportWithActualReport is called
        replaceOptimisticReportWithActualReport(report, undefined, 1);

        await waitForBatchedUpdates();

        // Then the parent report action should be deleted
        const parentActions = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${parentReportID}`);
        expect(parentActions?.[parentReportActionID]).toBeFalsy();

        // And the optimistic report should be deleted
        const deletedReport = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`);
        expect(deletedReport).toBeFalsy();
    });

    it('should merge optimistic DM report into preexisting report without draft comment', async () => {
        // Given an optimistic report and a preexisting report in Onyx
        const reportID = '1';
        const preexistingReportID = '2';
        const optimisticAccountID = 1;
        const existingAccountID = 2;

        const optimisticReport = createRandomReport(Number(reportID), undefined);
        optimisticReport.reportID = reportID;
        optimisticReport.preexistingReportID = preexistingReportID;
        optimisticReport.reportName = 'Optimistic Report';
        optimisticReport.participants = {[optimisticAccountID]: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS}};

        const existingReport = createRandomReport(Number(preexistingReportID), undefined);
        existingReport.reportID = preexistingReportID;
        existingReport.reportName = 'Existing Report';
        existingReport.participants = {[existingAccountID]: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS}};

        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`, optimisticReport);
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${preexistingReportID}`, existingReport);
        await waitForBatchedUpdates();

        // When replaceOptimisticReportWithActualReport is called
        replaceOptimisticReportWithActualReport(optimisticReport, undefined, 1);

        await waitForBatchedUpdates();

        // Then the optimistic report should be deleted
        const deletedReport = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`);
        expect(deletedReport).toBeFalsy();

        // And the preexisting report should be updated with optimistic data but keep existing participants
        const updatedReport = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${preexistingReportID}`);
        expect(updatedReport).toBeDefined();
        expect(updatedReport?.reportID).toBe(preexistingReportID);
        expect(updatedReport?.preexistingReportID).toBeFalsy();
        expect(updatedReport?.participants).toEqual(existingReport.participants);
    });

    it.each([
        {name: 'should point the stored self DM ID to the preexisting self DM', chatType: CONST.REPORT.CHAT_TYPE.SELF_DM, expectedSelfDMReportID: '2'},
        {name: 'should leave the stored self DM ID alone when another kind of chat is replaced', chatType: undefined, expectedSelfDMReportID: '1'},
    ])('$name', async ({chatType, expectedSelfDMReportID}) => {
        // Given an optimistic chat that the server answered already exists, while the stored self DM ID points to it
        const reportID = '1';
        const preexistingReportID = '2';
        const optimisticReport = {...createRandomReport(Number(reportID), chatType), reportID, preexistingReportID, parentReportID: undefined, parentReportActionID: undefined};
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`, optimisticReport);
        await Onyx.set(ONYXKEYS.SELF_DM_REPORT_ID, reportID);
        await waitForBatchedUpdates();

        // When the optimistic chat is replaced with the preexisting one
        replaceOptimisticReportWithActualReport(optimisticReport, undefined, 1);
        await waitForBatchedUpdates();

        // Then only a replaced self DM moves the stored ID, so later writes don't create another optimistic self DM
        expect(await getOnyxValue(ONYXKEYS.SELF_DM_REPORT_ID)).toBe(expectedSelfDMReportID);
    });

    it('should leave the child reports to the browser tab that moves the messages', async () => {
        // Given a tab that learns about the replacement from Onyx, because another tab sent the requests
        const reportID = '1';
        const preexistingReportID = '2';
        const childReportID = '3';
        const optimisticReport = {...createRandomReport(Number(reportID), undefined), reportID, preexistingReportID, parentReportID: undefined, parentReportActionID: undefined};
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${childReportID}`, {...createRandomReport(Number(childReportID), undefined), reportID: childReportID, parentReportID: reportID});

        // When the optimistic chat is replaced in this tab
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`, optimisticReport);
        await waitForBatchedUpdates();

        // Then the child isn't saved from here, because that would write this tab's older copy over the newer one in every tab
        expect(await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`)).toBeUndefined();
        expect((await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${childReportID}`))?.parentReportID).toBe(reportID);
    });

    it('should keep the report, its preview and its draft when the server answers with the ID the report already has', async () => {
        // Given an expense report with a preview and a draft comment
        const reportID = '2';
        const parentReportID = '3';
        const preview = {...createRandomReportAction(1), actionName: CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW, childReportID: reportID};
        const report = {...createRandomReport(Number(reportID), undefined), reportID, type: CONST.REPORT.TYPE.EXPENSE, parentReportID, parentReportActionID: preview.reportActionID};
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`, report);
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${parentReportID}`, {[preview.reportActionID]: preview});
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_DRAFT_COMMENT}${reportID}`, 'Draft');
        await waitForBatchedUpdates();

        // When a request that was already sent with the preexisting ID is answered with that same ID
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`, {preexistingReportID: reportID});
        await waitForBatchedUpdates();

        // Then nothing is removed, because the report is the preexisting one
        const updatedReport = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`);
        expect(updatedReport?.reportID).toBe(reportID);
        expect(updatedReport?.preexistingReportID).toBeUndefined();
        expect((await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${parentReportID}`))?.[preview.reportActionID]).toBeDefined();
        expect(await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_DRAFT_COMMENT}${reportID}`)).toBe('Draft');
    });

    it('should keep the preexisting report fields and errors when the optimistic report is sparse and has its own errors', async () => {
        // Given a preexisting Concierge chat loaded from the server
        const reportID = '1';
        const preexistingReportID = '2';

        const existingErrors = getMicroSecondOnyxErrorWithMessage('Comment failed');
        const existingErrorFields = {createChat: getMicroSecondOnyxErrorWithMessage('Create chat failed')};
        const existingReport = createRandomReport(Number(preexistingReportID), undefined);
        existingReport.reportID = preexistingReportID;
        existingReport.type = CONST.REPORT.TYPE.CHAT;
        existingReport.reportName = 'Concierge';
        existingReport.errors = existingErrors;
        existingReport.errorFields = existingErrorFields;
        existingReport.pendingFields = undefined;

        // And a leftover optimistic report that only carries a "Report not found" error, as a cache clear can leave behind
        const optimisticReport = {
            reportID,
            preexistingReportID,
            participants: existingReport.participants,
            errors: getMicroSecondOnyxErrorWithMessage('Optimistic error'),
            errorFields: {notFound: getMicroSecondOnyxErrorWithMessage('Report not found')},
            pendingFields: {createChat: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD},
        };

        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${preexistingReportID}`, existingReport);
        await waitForBatchedUpdates();

        // When replaceOptimisticReportWithActualReport is called
        replaceOptimisticReportWithActualReport(optimisticReport, undefined, 1);
        await waitForBatchedUpdates();

        // Then the preexisting report keeps the server fields the optimistic report did not have
        const updatedReport = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${preexistingReportID}`);
        expect(updatedReport?.type).toBe(CONST.REPORT.TYPE.CHAT);
        expect(updatedReport?.reportName).toBe('Concierge');

        // And it keeps its own errors and doesn't pick up the optimistic ones, so it shows no Fix badge
        expect(updatedReport?.errors).toEqual(existingErrors);
        expect(updatedReport?.errorFields).toEqual(existingErrorFields);
        expect(updatedReport?.pendingFields).toBeUndefined();
    });

    it('should handle preexisting report when participants is undefined in existing report', async () => {
        // Given an optimistic report with participants and an existing report without participants
        const reportID = '1';
        const preexistingReportID = '2';
        const accountID = 1;

        const optimisticReport = createRandomReport(Number(reportID), undefined);
        optimisticReport.reportID = reportID;
        optimisticReport.preexistingReportID = preexistingReportID;
        optimisticReport.participants = {[accountID]: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS}};

        const existingReport = createRandomReport(Number(preexistingReportID), undefined);
        existingReport.reportID = preexistingReportID;
        existingReport.participants = undefined;

        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`, optimisticReport);
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${preexistingReportID}`, existingReport);
        await waitForBatchedUpdates();

        // When replaceOptimisticReportWithActualReport is called
        replaceOptimisticReportWithActualReport(optimisticReport, undefined, 1);

        await waitForBatchedUpdates();

        // Then the preexisting report should use the optimistic report's participants
        const updatedReport = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${preexistingReportID}`);
        expect(updatedReport?.participants).toEqual(optimisticReport.participants);
    });

    it('should handle preexistingReportID for DM/group-DM and preserve participants', async () => {
        // Given an optimistic DM report without parent action
        const reportID = '1';
        const preexistingReportID = '2';
        const user1AccountID = 100;
        const user2AccountID = 200;

        const optimisticReport = createRandomReport(Number(reportID), undefined);
        optimisticReport.reportID = reportID;
        optimisticReport.preexistingReportID = preexistingReportID;
        optimisticReport.type = CONST.REPORT.TYPE.CHAT;
        optimisticReport.participants = {
            [user1AccountID]: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS},
            [user2AccountID]: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS},
        };

        optimisticReport.parentReportActionID = undefined;

        const existingReport = createRandomReport(Number(preexistingReportID), undefined);
        existingReport.reportID = preexistingReportID;
        existingReport.type = CONST.REPORT.TYPE.CHAT;
        existingReport.participants = {
            [user1AccountID]: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.DAILY},
            [user2AccountID]: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.MUTE},
        };

        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`, optimisticReport);
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${preexistingReportID}`, existingReport);
        await waitForBatchedUpdates();

        // When replaceOptimisticReportWithActualReport is called
        replaceOptimisticReportWithActualReport(optimisticReport, undefined, 1);

        await waitForBatchedUpdates();

        // Then the optimistic report should be cleared
        const deletedReport = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`);
        expect(deletedReport).toBeFalsy();

        // And the preexisting report should preserve existing participants
        const updatedReport = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${preexistingReportID}`);
        expect(updatedReport?.participants).toEqual(existingReport.participants);
        expect(updatedReport?.preexistingReportID).toBeFalsy();
    });

    it('should merge preexisting report data correctly', async () => {
        // Given an optimistic report and a preexisting report with different data
        const reportID = '1';
        const preexistingReportID = '2';
        const accountID = 100;

        const optimisticReport = createRandomReport(Number(reportID), undefined);
        optimisticReport.reportID = reportID;
        optimisticReport.preexistingReportID = preexistingReportID;
        optimisticReport.reportName = 'Optimistic Chat';
        optimisticReport.lastReadTime = '2026-01-27T10:00:00Z';
        optimisticReport.lastVisibleActionCreated = '2026-01-27T10:00:00Z';

        const existingReport = createRandomReport(Number(preexistingReportID), undefined);
        existingReport.reportID = preexistingReportID;
        existingReport.reportName = 'Original Chat';
        existingReport.lastReadTime = '2026-01-20T10:00:00Z';
        existingReport.lastVisibleActionCreated = '2026-01-20T10:00:00Z';
        existingReport.participants = {[accountID]: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS}};

        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`, optimisticReport);
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${preexistingReportID}`, existingReport);
        await waitForBatchedUpdates();

        // When replaceOptimisticReportWithActualReport is called
        replaceOptimisticReportWithActualReport(optimisticReport, undefined, 1);

        await waitForBatchedUpdates();

        // Then the preexisting report should be updated with optimistic report data
        const updatedReport = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${preexistingReportID}`);

        // Report ID should be the preexisting one
        expect(updatedReport?.reportID).toBe(preexistingReportID);

        // preexistingReportID should be cleared
        expect(updatedReport?.preexistingReportID).toBeFalsy();

        // Participants should be preserved from the existing report
        expect(updatedReport?.participants).toEqual(existingReport.participants);

        // Other data from the optimistic report should be merged
        expect(updatedReport?.reportName).toBe(optimisticReport.reportName);
    });

    it('should handle preexistingReportID for one-transaction report', async () => {
        // Given an IOU report with one transaction and an optimistic transaction thread report
        const iouReportID = '9999';
        const chatReportID = '8888';
        const optimisticReportID = '1234';
        const preexistingReportID = '5555';
        const iouReportAction = {
            reportActionID: '1',
            actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
            originalMessage: {
                type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
                IOUTransactionID: 'trans123',
            },
            childReportID: preexistingReportID,
        };

        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${iouReportID}`, {
            reportID: iouReportID,
            type: CONST.REPORT.TYPE.IOU,
            chatReportID,
        });
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${chatReportID}`, {
            reportID: chatReportID,
            type: CONST.REPORT.TYPE.CHAT,
        });
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${iouReportID}`, {
            [iouReportAction.reportActionID]: iouReportAction,
        });

        // Create the optimistic report
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${optimisticReportID}`, {
            reportID: optimisticReportID,
            type: CONST.REPORT.TYPE.CHAT,
            parentReportID: iouReportID,
            parentReportActionID: '1',
        });
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${iouReportID}`, {
            [iouReportAction.reportActionID]: {
                childReportID: optimisticReportID,
            },
        });

        // When OpenReport API is called, it returns preexistingReportID and reportID
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${optimisticReportID}`, {
            reportID: optimisticReportID,
            preexistingReportID,
        });

        await waitForBatchedUpdates();

        // When replaceOptimisticReportWithActualReport is called
        const report = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${optimisticReportID}`);
        if (report) {
            replaceOptimisticReportWithActualReport(report, undefined, 1);
        }

        await waitForBatchedUpdates();

        // Then the optimistic report should be cleared
        const optimisticReport = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${optimisticReportID}`);
        expect(optimisticReport).toBeFalsy();

        // And the childReportID of the IOU action should be updated to the preexisting report
        const iouReportActions = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${iouReportID}`);
        expect(iouReportActions?.['1']?.childReportID).toBe(preexistingReportID);
    });

    it('should handle preexistingReportID for multi-transaction report', async () => {
        // Given an IOU report with multiple transactions and an optimistic transaction thread report
        const iouReportID = '9999';
        const chatReportID = '8888';
        const optimisticReportID = '1234';
        const preexistingReportID = '5555';
        const iouReportAction1 = {
            reportActionID: '1',
            actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
            originalMessage: {
                type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
                IOUTransactionID: 'trans123',
            },
            childReportID: preexistingReportID,
        };
        const iouReportAction2 = {
            reportActionID: '2',
            actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
            originalMessage: {
                type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
                IOUTransactionID: 'trans456',
            },
            childReportID: '6666',
        };

        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${iouReportID}`, {
            reportID: iouReportID,
            type: CONST.REPORT.TYPE.IOU,
            chatReportID,
        });
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${chatReportID}`, {
            reportID: chatReportID,
            type: CONST.REPORT.TYPE.CHAT,
        });
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${iouReportID}`, {
            [iouReportAction1.reportActionID]: iouReportAction1,
            [iouReportAction2.reportActionID]: iouReportAction2,
        });

        // Given that we create an optimistic transaction thread report
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${optimisticReportID}`, {
            reportID: optimisticReportID,
            type: CONST.REPORT.TYPE.CHAT,
            parentReportID: iouReportID,
            parentReportActionID: '1',
        });

        // Given that we update the childReportID of the first IOU action points to the optimistic report
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${iouReportID}`, {
            [iouReportAction1.reportActionID]: {
                childReportID: optimisticReportID,
            },
        });

        // When OpenReport API is called, it returns preexistingReportID and reportID
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${optimisticReportID}`, {
            reportID: optimisticReportID,
            preexistingReportID,
        });

        await waitForBatchedUpdates();

        // When replaceOptimisticReportWithActualReport is called
        const report = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${optimisticReportID}`);
        if (report) {
            replaceOptimisticReportWithActualReport(report, undefined, 1);
        }

        await waitForBatchedUpdates();

        // Then the optimistic report should be cleared
        const optimisticReport = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${optimisticReportID}`);
        expect(optimisticReport).toBeFalsy();

        // And the childReportID of the IOU action should be updated to the preexisting report
        const iouReportActions = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${iouReportID}`);
        expect(iouReportActions?.[iouReportAction1.reportActionID]?.childReportID).toBe(preexistingReportID);
    });

    it('should handle preexistingReportID for thread under comment', async () => {
        // Given a parent chat report with a comment and an optimistic thread report
        const chatReportID = '9999';
        const optimisticReportID = '1234';
        const preexistingReportID = '5555';
        const commentReportAction = {
            reportActionID: '1',
            actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
            message: [{type: 'TEXT', text: 'Test comment'}],
            childReportID: preexistingReportID,
        };

        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${chatReportID}`, {
            reportID: chatReportID,
            type: CONST.REPORT.TYPE.CHAT,
        });
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${chatReportID}`, {
            [commentReportAction.reportActionID]: commentReportAction,
        });

        // Given that we create an optimistic thread report
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${optimisticReportID}`, {
            reportID: optimisticReportID,
            type: CONST.REPORT.TYPE.CHAT,
            parentReportID: chatReportID,
            parentReportActionID: '1',
        });

        // Given that we update the childReportID of the comment action points to the optimistic report
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${chatReportID}`, {
            [commentReportAction.reportActionID]: {
                childReportID: optimisticReportID,
            },
        });

        // When OpenReport API is called, it returns preexistingReportID and reportID
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${optimisticReportID}`, {
            reportID: optimisticReportID,
            preexistingReportID,
        });

        await waitForBatchedUpdates();

        // When replaceOptimisticReportWithActualReport is called
        const report = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${optimisticReportID}`);
        if (report) {
            replaceOptimisticReportWithActualReport(report, undefined, 1);
        }

        await waitForBatchedUpdates();

        // Then the optimistic report should be cleared
        const optimisticReport = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${optimisticReportID}`);
        expect(optimisticReport).toBeFalsy();

        // And the parent report action should be updated to point to the preexisting thread
        const parentChatReportActions = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${chatReportID}`);
        expect(parentChatReportActions?.['1']?.childReportID).toBe(preexistingReportID);
    });

    it('should let a composer outside the main pane save its live draft before the optimistic report is removed', async () => {
        // Given an optimistic thread open in Help while the main pane shows another report
        const optimisticReportID = '1234';
        const preexistingReportID = '5555';
        mockIsReady.mockReturnValue(true);
        mockGetActiveRoute.mockReturnValue('/r/7777');
        mockGetCurrentRoute.mockReturnValue({name: SCREENS.REPORT, params: {}});
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${optimisticReportID}`, {reportID: optimisticReportID, type: CONST.REPORT.TYPE.CHAT});

        // And the Help composer listening, as it does while it shows the report
        let capturedEventData: SwitchReportEventData | undefined;
        const subscription = DeviceEventEmitter.addListener(`switchToPreExistingReport_${optimisticReportID}`, (data: SwitchReportEventData) => {
            capturedEventData = data;
        });

        // When OpenReport says the thread already exists under another ID
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${optimisticReportID}`, {preexistingReportID});
        await waitForBatchedUpdates();

        // Then the composer is asked for its live text before anything is removed, because the saved draft can lag behind the typing
        expect(capturedEventData).toMatchObject({preexistingReportID, reportToCopyDraftTo: preexistingReportID, isSharedWithOtherComposer: false});
        expect(await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${optimisticReportID}`)).toBeTruthy();

        // When the composer has saved its draft and runs the callback
        capturedEventData?.callback();
        await waitForBatchedUpdates();

        // Then the optimistic report is removed and the main pane stays where it was
        expect(await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${optimisticReportID}`)).toBeFalsy();
        expect(mockSetParams).not.toHaveBeenCalled();
        subscription.remove();
    });

    it('should switch once, after every composer showing the optimistic report has saved its draft', async () => {
        // Given an optimistic thread open in both the main pane and Help
        const optimisticReportID = '1234';
        const preexistingReportID = '5555';
        mockIsReady.mockReturnValue(true);
        mockGetActiveRoute.mockReturnValue(`/r/${optimisticReportID}`);
        mockGetCurrentRoute.mockReturnValue({name: SCREENS.REPORT, params: {}});
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${optimisticReportID}`, {reportID: optimisticReportID, type: CONST.REPORT.TYPE.CHAT});
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_DRAFT_COMMENT}${optimisticReportID}`, 'Saved draft');

        // And both composers listening, as they do while they show the report
        const capturedEventData: SwitchReportEventData[] = [];
        const subscriptions = [1, 2].map(() =>
            DeviceEventEmitter.addListener(`switchToPreExistingReport_${optimisticReportID}`, (data: SwitchReportEventData) => {
                capturedEventData.push(data);
            }),
        );

        // When OpenReport says the thread already exists under another ID, and only the first composer has saved its draft
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${optimisticReportID}`, {preexistingReportID});
        await waitForBatchedUpdates();
        capturedEventData.at(0)?.callback();
        await waitForBatchedUpdates();

        // Then the saved draft is copied first, so it survives when no composer is focused to save newer text
        expect(capturedEventData.every((data) => data.isSharedWithOtherComposer)).toBe(true);
        expect(await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_DRAFT_COMMENT}${preexistingReportID}`)).toBe('Saved draft');

        // And nothing moves yet, so the report isn't removed under the composer that is still saving
        expect(capturedEventData).toHaveLength(2);
        expect(await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${optimisticReportID}`)).toBeTruthy();
        expect(mockSetParams).not.toHaveBeenCalled();

        // When the second composer has saved its draft too
        capturedEventData.at(1)?.callback();
        await waitForBatchedUpdates();

        // Then the main pane switches once and the optimistic report is removed
        expect(mockSetParams).toHaveBeenCalledTimes(1);
        expect(await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${optimisticReportID}`)).toBeFalsy();
        for (const subscription of subscriptions) {
            subscription.remove();
        }
    });

    it('should transfer draft comment to preexisting report when the user is not on the report', async () => {
        // Given an optimistic DM report with a draft comment and user on a different report
        const reportID = '1';
        const preexistingReportID = '2';
        const draftComment = 'This is a draft message';

        mockIsReady.mockReturnValue(true);
        mockGetActiveRoute.mockReturnValue('/r/999');

        const optimisticReport = createRandomReport(Number(reportID), undefined);
        optimisticReport.reportID = reportID;
        optimisticReport.preexistingReportID = preexistingReportID;

        const existingReport = createRandomReport(Number(preexistingReportID), undefined);
        existingReport.reportID = preexistingReportID;

        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`, optimisticReport);
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${preexistingReportID}`, existingReport);
        await waitForBatchedUpdates();

        // When replaceOptimisticReportWithActualReport is called with a draft comment
        replaceOptimisticReportWithActualReport(optimisticReport, draftComment, 1);

        await waitForBatchedUpdates();

        // Then the draft comment should be transferred to the preexisting report
        const preexistingDraftComment = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_DRAFT_COMMENT}${preexistingReportID}`);
        expect(preexistingDraftComment).toBe(draftComment);

        // And the optimistic report should be cleared
        const deletedReport = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`);
        expect(deletedReport).toBeFalsy();
    });

    it('should transfer draft comment to preexisting thread report for transaction thread', async () => {
        // Given an optimistic transaction thread with a parent IOU report and user on a different report
        const iouReportID = '9999';
        const chatReportID = '8888';
        const optimisticReportID = '1234';
        const preexistingReportID = '5555';
        const draftComment = 'Draft for transaction thread';

        // Mock navigation to be ready
        mockIsReady.mockReturnValue(true);

        // User is on a different report
        mockGetActiveRoute.mockReturnValue('/r/999');

        const iouReportAction = {
            reportActionID: '1',
            actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
            originalMessage: {
                type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
                IOUTransactionID: 'trans123',
            },
            childReportID: preexistingReportID,
        };

        // Create an IOU report
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${iouReportID}`, {
            reportID: iouReportID,
            type: CONST.REPORT.TYPE.IOU,
            chatReportID,
        });
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${chatReportID}`, {
            reportID: chatReportID,
            type: CONST.REPORT.TYPE.CHAT,
        });
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${iouReportID}`, {
            [iouReportAction.reportActionID]: iouReportAction,
        });

        // Create the preexisting thread report
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${preexistingReportID}`, {
            reportID: preexistingReportID,
            type: CONST.REPORT.TYPE.CHAT,
            parentReportID: iouReportID,
            parentReportActionID: '1',
        });

        // Create the optimistic transaction thread report
        const optimisticReport = {
            reportID: optimisticReportID,
            type: CONST.REPORT.TYPE.CHAT,
            parentReportID: iouReportID,
            parentReportActionID: '1',
            preexistingReportID,
        };

        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${optimisticReportID}`, optimisticReport);
        await waitForBatchedUpdates();

        // When replaceOptimisticReportWithActualReport is called with a draft comment
        replaceOptimisticReportWithActualReport(optimisticReport, draftComment, 1);

        await waitForBatchedUpdates();

        // Then the draft comment should be transferred to the preexisting thread report
        const preexistingDraftComment = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_DRAFT_COMMENT}${preexistingReportID}`);
        expect(preexistingDraftComment).toBe(draftComment);

        // And the optimistic report should be cleared
        const deletedReport = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${optimisticReportID}`);
        expect(deletedReport).toBeFalsy();
    });

    it('should transfer draft comment to parent IOU report for one-transaction report when user is not on report', async () => {
        // Given an optimistic transaction thread under a one-transaction IOU report with user on a different report
        const iouReportID = '9999';
        const optimisticReportID = '1234';
        const preexistingReportID = '5555';
        const draftComment = 'Draft for one-transaction thread';

        mockIsReady.mockReturnValue(true);
        mockGetActiveRoute.mockReturnValue('/r/999');
        mockGetCurrentRoute.mockReturnValue({name: SCREENS.REPORT, params: {}});

        const reportActionID = '1';
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${iouReportID}`, {
            reportID: iouReportID,
            type: CONST.REPORT.TYPE.IOU,
            transactionCount: 1,
        });
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${iouReportID}`, {
            [reportActionID]: {
                reportActionID,
                actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                originalMessage: {type: CONST.IOU.REPORT_ACTION_TYPE.CREATE, IOUTransactionID: 'trans123'},
            },
        });

        const optimisticReport = {
            reportID: optimisticReportID,
            type: CONST.REPORT.TYPE.CHAT,
            parentReportID: iouReportID,
            parentReportActionID: reportActionID,
            preexistingReportID,
        };

        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${optimisticReportID}`, optimisticReport);
        await waitForBatchedUpdates();

        // When replaceOptimisticReportWithActualReport is called with a draft comment
        replaceOptimisticReportWithActualReport(optimisticReport, draftComment, 1);

        await waitForBatchedUpdates();

        // Then the draft comment should be transferred to the parent IOU report
        const parentDraft = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_DRAFT_COMMENT}${iouReportID}`);
        expect(parentDraft).toBe(draftComment);

        // And the preexisting thread should NOT have the draft
        const preexistingDraft = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_DRAFT_COMMENT}${preexistingReportID}`);
        expect(preexistingDraft).toBeFalsy();
    });

    it('should clear optimistic report draft comment after transfer', async () => {
        // Given an optimistic report with a draft comment stored in Onyx
        const reportID = '1';
        const preexistingReportID = '2';
        const draftComment = 'Draft to be cleared';

        const optimisticReport = createRandomReport(Number(reportID), undefined);
        optimisticReport.reportID = reportID;
        optimisticReport.preexistingReportID = preexistingReportID;

        const existingReport = createRandomReport(Number(preexistingReportID), undefined);
        existingReport.reportID = preexistingReportID;

        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`, optimisticReport);
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${preexistingReportID}`, existingReport);
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_DRAFT_COMMENT}${reportID}`, draftComment);
        await waitForBatchedUpdates();

        // When replaceOptimisticReportWithActualReport is called with the draft comment
        replaceOptimisticReportWithActualReport(optimisticReport, draftComment, 1);

        await waitForBatchedUpdates();

        // Then the optimistic report's draft comment should be cleared from Onyx
        const optimisticDraftComment = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_DRAFT_COMMENT}${reportID}`);
        expect(optimisticDraftComment).toBeFalsy();
    });

    it('should navigate to preexisting report when user is focused on optimistic DM report', async () => {
        // Given an optimistic DM report with the user currently viewing it
        const reportID = '1';
        const preexistingReportID = '2';

        mockIsReady.mockReturnValue(true);
        mockGetActiveRoute.mockReturnValue(`/r/${reportID}`);
        mockGetCurrentRoute.mockReturnValue({name: SCREENS.REPORT, params: {}});

        const optimisticReport = createRandomReport(Number(reportID), undefined);
        optimisticReport.reportID = reportID;
        optimisticReport.preexistingReportID = preexistingReportID;

        const existingReport = createRandomReport(Number(preexistingReportID), undefined);
        existingReport.reportID = preexistingReportID;

        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`, optimisticReport);
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${preexistingReportID}`, existingReport);
        await waitForBatchedUpdates();

        let capturedEventData: SwitchReportEventData | undefined;
        const subscription = DeviceEventEmitter.addListener(`switchToPreExistingReport_${reportID}`, (data: SwitchReportEventData) => {
            capturedEventData = data;
        });

        // When replaceOptimisticReportWithActualReport is called
        replaceOptimisticReportWithActualReport(optimisticReport, undefined, 1);
        await waitForBatchedUpdates();

        // Then the switchToPreExistingReport event should be emitted
        expect(capturedEventData).toBeDefined();
        expect(capturedEventData).toMatchObject({
            preexistingReportID,
            reportToCopyDraftTo: preexistingReportID,
        });

        // And when the callback is executed (simulating ComposerWithSuggestions behavior)
        capturedEventData?.callback();
        await waitForBatchedUpdates();

        // Then the navigation should update to the preexisting report
        expect(mockSetParams).toHaveBeenCalledWith({reportID: preexistingReportID});

        subscription.remove();
    });

    it.each([
        {title: 'with a saved draft', draft: 'Saved draft'},
        {title: 'without a draft', draft: undefined},
    ])('should replace the open optimistic report when it has no composer, $title', async ({draft}) => {
        // Given the user is viewing an optimistic DM without a composer, for example because they are blocked from chat
        const reportID = '1';
        const preexistingReportID = '2';
        mockIsReady.mockReturnValue(true);
        mockGetActiveRoute.mockReturnValue(`/r/${reportID}`);
        mockGetCurrentRoute.mockReturnValue({name: SCREENS.REPORT, params: {}});
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${preexistingReportID}`, {...createRandomReport(2, undefined), reportID: preexistingReportID});
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_DRAFT_COMMENT}${reportID}`, draft ?? null);
        await waitForBatchedUpdates();

        // When the server says that the DM already exists
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`, {...createRandomReport(1, undefined), reportID, preexistingReportID});
        await waitForBatchedUpdates();

        // Then the user moves to the preexisting DM with their draft, because no composer will ever answer the event and they would stay on a dead chat
        expect(mockSetParams).toHaveBeenCalledWith({reportID: preexistingReportID});
        expect(await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`)).toBeUndefined();
        expect(await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_DRAFT_COMMENT}${preexistingReportID}`)).toBe(draft);
    });

    it('should navigate to parent IOU report when user is focused on transaction thread of one-transaction report', async () => {
        // Given an optimistic transaction thread under a one-transaction IOU report with the user viewing it
        const iouReportID = '9999';
        const optimisticReportID = '1234';
        const preexistingReportID = '5555';

        mockIsReady.mockReturnValue(true);
        mockGetActiveRoute.mockReturnValue(`/r/${optimisticReportID}`);
        mockGetCurrentRoute.mockReturnValue({name: SCREENS.REPORT, params: {}});

        const iouReportAction = {
            reportActionID: '1',
            actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
            originalMessage: {
                type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
                IOUTransactionID: 'trans123',
            },
        };

        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${iouReportID}`, {
            reportID: iouReportID,
            type: CONST.REPORT.TYPE.IOU,
            transactionCount: 1,
        });
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${iouReportID}`, {
            [iouReportAction.reportActionID]: iouReportAction,
        });

        const optimisticReport = {
            reportID: optimisticReportID,
            type: CONST.REPORT.TYPE.CHAT,
            parentReportID: iouReportID,
            parentReportActionID: '1',
            preexistingReportID,
        };

        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${optimisticReportID}`, optimisticReport);
        await waitForBatchedUpdates();

        let capturedEventData: SwitchReportEventData | undefined;
        const subscription = DeviceEventEmitter.addListener(`switchToPreExistingReport_${optimisticReportID}`, (data: SwitchReportEventData) => {
            capturedEventData = data;
        });

        // When replaceOptimisticReportWithActualReport is called and the callback is executed
        replaceOptimisticReportWithActualReport(optimisticReport, undefined, 1);
        await waitForBatchedUpdates();

        capturedEventData?.callback();
        await waitForBatchedUpdates();

        // Then the navigation should go to the parent IOU report, not the preexisting thread
        expect(mockSetParams).toHaveBeenCalledWith({reportID: iouReportID});

        subscription.remove();
    });

    it('should navigate to preexisting thread when user is focused on thread under comment', async () => {
        // Given an optimistic thread under a chat comment with the user viewing it
        const chatReportID = '9999';
        const optimisticReportID = '1234';
        const preexistingReportID = '5555';
        const reportActionID = '1';

        mockIsReady.mockReturnValue(true);
        mockGetActiveRoute.mockReturnValue(`/r/${optimisticReportID}`);
        mockGetCurrentRoute.mockReturnValue({name: SCREENS.REPORT, params: {}});

        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${chatReportID}`, {
            reportID: chatReportID,
            type: CONST.REPORT.TYPE.CHAT,
        });
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${chatReportID}`, {
            [reportActionID]: {
                reportActionID,
                actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
                childReportID: optimisticReportID,
            },
        });

        const optimisticReport = {
            reportID: optimisticReportID,
            type: CONST.REPORT.TYPE.CHAT,
            parentReportID: chatReportID,
            parentReportActionID: reportActionID,
            preexistingReportID,
        };

        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${optimisticReportID}`, optimisticReport);
        await waitForBatchedUpdates();

        let capturedEventData: SwitchReportEventData | undefined;
        const subscription = DeviceEventEmitter.addListener(`switchToPreExistingReport_${optimisticReportID}`, (data: SwitchReportEventData) => {
            capturedEventData = data;
        });

        // When replaceOptimisticReportWithActualReport is called and the callback is executed
        replaceOptimisticReportWithActualReport(optimisticReport, undefined, 1);
        await waitForBatchedUpdates();

        capturedEventData?.callback();
        await waitForBatchedUpdates();

        // Then the navigation should go to the preexisting thread
        expect(mockSetParams).toHaveBeenCalledWith({reportID: preexistingReportID});

        subscription.remove();
    });

    it('should navigate to preexisting thread when user is focused on transaction thread of multi-transaction report', async () => {
        // Given an optimistic transaction thread under a multi-transaction IOU report with the user viewing it
        const iouReportID = '9999';
        const optimisticReportID = '1234';
        const preexistingReportID = '5555';

        mockIsReady.mockReturnValue(true);
        mockGetActiveRoute.mockReturnValue(`/r/${optimisticReportID}`);
        mockGetCurrentRoute.mockReturnValue({name: SCREENS.REPORT, params: {}});

        const reportActionID1 = '1';
        const reportActionID2 = '2';
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${iouReportID}`, {
            reportID: iouReportID,
            type: CONST.REPORT.TYPE.IOU,
            transactionCount: 2,
        });
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${iouReportID}`, {
            [reportActionID1]: {
                reportActionID: reportActionID1,
                actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                originalMessage: {type: CONST.IOU.REPORT_ACTION_TYPE.CREATE, IOUTransactionID: 'trans1'},
            },
            [reportActionID2]: {
                reportActionID: reportActionID2,
                actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                originalMessage: {type: CONST.IOU.REPORT_ACTION_TYPE.CREATE, IOUTransactionID: 'trans2'},
            },
        });

        const optimisticReport = {
            reportID: optimisticReportID,
            type: CONST.REPORT.TYPE.CHAT,
            parentReportID: iouReportID,
            parentReportActionID: '1',
            preexistingReportID,
        };

        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${optimisticReportID}`, optimisticReport);
        await waitForBatchedUpdates();

        let capturedEventData: SwitchReportEventData | undefined;
        const subscription = DeviceEventEmitter.addListener(`switchToPreExistingReport_${optimisticReportID}`, (data: SwitchReportEventData) => {
            capturedEventData = data;
        });

        // When replaceOptimisticReportWithActualReport is called and the callback is executed
        replaceOptimisticReportWithActualReport(optimisticReport, undefined, 1);
        await waitForBatchedUpdates();

        capturedEventData?.callback();
        await waitForBatchedUpdates();

        // Then the navigation should go to the preexisting thread, NOT the parent IOU report
        expect(mockSetParams).toHaveBeenCalledWith({reportID: preexistingReportID});

        subscription.remove();
    });

    it('should swap to preexisting thread when focused on the search RHP transaction-thread carousel', async () => {
        // Given an optimistic transaction thread under a multi-transaction IOU report opened in the
        // "Review X expenses" carousel, i.e. the focused route is the SEARCH_REPORT RHP (search/view/:reportID)
        const iouReportID = '9999';
        const optimisticReportID = '1234';
        const preexistingReportID = '5555';

        mockIsReady.mockReturnValue(true);
        // The carousel route is search/view/<id>, NOT /r/<id>
        mockGetActiveRoute.mockReturnValue(`/search/view/${optimisticReportID}`);
        mockGetCurrentRoute.mockReturnValue({name: SCREENS.RIGHT_MODAL.SEARCH_REPORT, params: {reportID: optimisticReportID}});

        const reportActionID1 = '1';
        const reportActionID2 = '2';
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${iouReportID}`, {
            reportID: iouReportID,
            type: CONST.REPORT.TYPE.IOU,
            transactionCount: 2,
        });
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${iouReportID}`, {
            [reportActionID1]: {
                reportActionID: reportActionID1,
                actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                originalMessage: {type: CONST.IOU.REPORT_ACTION_TYPE.CREATE, IOUTransactionID: 'trans1'},
            },
            [reportActionID2]: {
                reportActionID: reportActionID2,
                actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                originalMessage: {type: CONST.IOU.REPORT_ACTION_TYPE.CREATE, IOUTransactionID: 'trans2'},
            },
        });

        const optimisticReport = {
            reportID: optimisticReportID,
            type: CONST.REPORT.TYPE.CHAT,
            parentReportID: iouReportID,
            parentReportActionID: reportActionID1,
            preexistingReportID,
        };

        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${optimisticReportID}`, optimisticReport);
        await waitForBatchedUpdates();

        let capturedEventData: SwitchReportEventData | undefined;
        const subscription = DeviceEventEmitter.addListener(`switchToPreExistingReport_${optimisticReportID}`, (data: SwitchReportEventData) => {
            capturedEventData = data;
        });

        // When replaceOptimisticReportWithActualReport is called and the callback is executed
        replaceOptimisticReportWithActualReport(optimisticReport, undefined, 1);
        await waitForBatchedUpdates();

        // Then the switch event is emitted (the focused optimistic report is recognized on the RHP route)
        expect(capturedEventData).toBeDefined();

        capturedEventData?.callback();
        await waitForBatchedUpdates();

        // And the carousel is swapped to the preexisting thread via setParams (staying in the RHP),
        // instead of being cleared out and bounced to the parent report
        expect(mockSetParams).toHaveBeenCalledWith({reportID: preexistingReportID.toString()});

        subscription.remove();
    });

    it('should update backTo route when optimistic report is in background on expense report screen', async () => {
        // Given an optimistic report in the background while user is on expense report screen with backTo pointing to it
        const reportID = '1';
        const preexistingReportID = '2';

        mockIsReady.mockReturnValue(true);
        mockGetActiveRoute.mockReturnValue('/e/999');
        mockGetCurrentRoute.mockReturnValue({
            name: SCREENS.RIGHT_MODAL.EXPENSE_REPORT,
            params: {backTo: `/r/${reportID}`},
        });

        const optimisticReport = createRandomReport(Number(reportID), undefined);
        optimisticReport.reportID = reportID;
        optimisticReport.preexistingReportID = preexistingReportID;

        const existingReport = createRandomReport(Number(preexistingReportID), undefined);
        existingReport.reportID = preexistingReportID;

        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`, optimisticReport);
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${preexistingReportID}`, existingReport);
        await waitForBatchedUpdates();

        let capturedEventData: SwitchReportEventData | undefined;
        const subscription = DeviceEventEmitter.addListener(`switchToPreExistingReport_${reportID}`, (data: SwitchReportEventData) => {
            capturedEventData = data;
        });

        // When replaceOptimisticReportWithActualReport is called and the callback is executed
        replaceOptimisticReportWithActualReport(optimisticReport, undefined, 1);
        await waitForBatchedUpdates();

        capturedEventData?.callback();
        await waitForBatchedUpdates();

        // Then the navigation should update the backTo route with the preexisting report ID
        // The production code builds this path with a string replace and casts it to Route, but `/r/...` isn't in the Route
        // union, so the typed toHaveBeenCalledWith rejects it. Checking the recorded calls asserts the same exact path.
        expect(mockNavigate.mock.calls).toContainEqual([`/r/${preexistingReportID}`]);

        subscription.remove();
    });

    it('should replace the optimistic report without rewriting backTo when backTo is an array', async () => {
        // Given the expense report screen with a repeated backTo query param, which arrives as an array whose element points to the optimistic report
        const reportID = '1';
        const preexistingReportID = '2';
        mockIsReady.mockReturnValue(true);
        mockGetActiveRoute.mockReturnValue('/e/999');
        mockGetCurrentRoute.mockReturnValue({
            name: SCREENS.RIGHT_MODAL.EXPENSE_REPORT,
            params: {backTo: [`/r/${reportID}`, '/home']},
        });
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`, {reportID, type: CONST.REPORT.TYPE.CHAT});

        // And a composer listening for the optimistic report
        let capturedEventData: SwitchReportEventData | undefined;
        const subscription = DeviceEventEmitter.addListener(`switchToPreExistingReport_${reportID}`, (data: SwitchReportEventData) => {
            capturedEventData = data;
        });

        try {
            // When OpenReport says the report already exists under another ID
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`, {preexistingReportID});
            await waitForBatchedUpdates();

            // Then the composer is asked to switch, and the optimistic report is still there until it runs the callback
            expect(capturedEventData).toMatchObject({preexistingReportID});
            expect(await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`)).toBeTruthy();

            // When the composer runs the callback
            // Then it does not throw, because only a string backTo is rewritten
            expect(() => capturedEventData?.callback()).not.toThrow();
            await waitForBatchedUpdates();

            // And the optimistic report is removed like any other replacement, with no backTo navigation
            expect(await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`)).toBeFalsy();
            expect(mockNavigate).not.toHaveBeenCalled();
        } finally {
            subscription.remove();
        }
    });

    it('should emit event with parent report as reportToCopyDraftTo for one-transaction report', async () => {
        // Given an optimistic transaction thread under a one-transaction IOU report with the user viewing it
        const iouReportID = '9999';
        const optimisticReportID = '1234';
        const preexistingReportID = '5555';
        const reportActionID = '1';

        mockIsReady.mockReturnValue(true);
        mockGetActiveRoute.mockReturnValue(`/r/${optimisticReportID}`);
        mockGetCurrentRoute.mockReturnValue({name: SCREENS.REPORT, params: {}});

        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${iouReportID}`, {
            reportID: iouReportID,
            type: CONST.REPORT.TYPE.IOU,
            transactionCount: 1,
        });
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${iouReportID}`, {
            [reportActionID]: {
                reportActionID,
                actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                originalMessage: {type: CONST.IOU.REPORT_ACTION_TYPE.CREATE, IOUTransactionID: 'trans123'},
            },
        });

        const optimisticReport = {
            reportID: optimisticReportID,
            type: CONST.REPORT.TYPE.CHAT,
            parentReportID: iouReportID,
            parentReportActionID: reportActionID,
            preexistingReportID,
        };

        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${optimisticReportID}`, optimisticReport);
        await waitForBatchedUpdates();

        let capturedEventData: SwitchReportEventData | undefined;
        const subscription = DeviceEventEmitter.addListener(`switchToPreExistingReport_${optimisticReportID}`, (data: SwitchReportEventData) => {
            capturedEventData = data;
        });

        // When replaceOptimisticReportWithActualReport is called
        replaceOptimisticReportWithActualReport(optimisticReport, undefined, 1);
        await waitForBatchedUpdates();

        // Then the emitted event should have the parent IOU report as reportToCopyDraftTo
        expect(capturedEventData?.reportToCopyDraftTo).toBe(iouReportID);

        subscription.remove();
    });

    it('should NOT emit switchToPreExistingReport event when user is not on optimistic report', async () => {
        // Given an optimistic report with the user on a completely different report
        const reportID = '1';
        const preexistingReportID = '2';

        mockIsReady.mockReturnValue(true);
        mockGetActiveRoute.mockReturnValue('/r/999');
        mockGetCurrentRoute.mockReturnValue({name: SCREENS.REPORT, params: {}});

        const optimisticReport = createRandomReport(Number(reportID), undefined);
        optimisticReport.reportID = reportID;
        optimisticReport.preexistingReportID = preexistingReportID;

        const existingReport = createRandomReport(Number(preexistingReportID), undefined);
        existingReport.reportID = preexistingReportID;

        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`, optimisticReport);
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${preexistingReportID}`, existingReport);
        await waitForBatchedUpdates();

        // And no composer showing the optimistic report
        const emitSpy = jest.spyOn(DeviceEventEmitter, 'emit');

        // When replaceOptimisticReportWithActualReport is called
        replaceOptimisticReportWithActualReport(optimisticReport, undefined, 1);
        await waitForBatchedUpdates();

        // Then the switchToPreExistingReport event should NOT be emitted
        expect(emitSpy).not.toHaveBeenCalledWith(`switchToPreExistingReport_${reportID}`, expect.anything());

        // But the optimistic report should still be cleared
        const deletedReport = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`);
        expect(deletedReport).toBeFalsy();

        emitSpy.mockRestore();
    });

    it('should call openReport when user is already on parent one expense report', async () => {
        // Given an optimistic transaction thread under a one-transaction IOU report with the user on the parent IOU report
        const iouReportID = '9999';
        const optimisticReportID = '1234';
        const preexistingReportID = '5555';

        mockIsReady.mockReturnValue(true);
        mockGetActiveRoute.mockReturnValue(`/r/${iouReportID}`);
        mockGetCurrentRoute.mockReturnValue({name: SCREENS.REPORT, params: {}});

        const reportActionID = '1';
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${iouReportID}`, {
            reportID: iouReportID,
            type: CONST.REPORT.TYPE.IOU,
            transactionCount: 1,
        });
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${iouReportID}`, {
            [reportActionID]: {
                reportActionID,
                actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                originalMessage: {type: CONST.IOU.REPORT_ACTION_TYPE.CREATE, IOUTransactionID: 'trans123'},
            },
        });

        const optimisticReport = {
            reportID: optimisticReportID,
            type: CONST.REPORT.TYPE.CHAT,
            parentReportID: iouReportID,
            parentReportActionID: reportActionID,
            preexistingReportID,
        };

        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${optimisticReportID}`, optimisticReport);
        await waitForBatchedUpdates();

        // When replaceOptimisticReportWithActualReport is called
        replaceOptimisticReportWithActualReport(optimisticReport, undefined, 1);
        await waitForBatchedUpdates();

        // Then openReport should be called with the parent IOU report ID
        expect(mockOpenReport).toHaveBeenCalledWith({
            reportID: iouReportID,
            introSelected: undefined,
            conciergeChat: undefined,
            hasCompletedGuidedSetupFlow: undefined,
            personalDetails: undefined,
            hasReportActions: true,
            currentUserAccountID: 1,
        });

        // And the optimistic report should be cleared
        const deletedReport = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${optimisticReportID}`);
        expect(deletedReport).toBeFalsy();
    });

    it('should transfer draft to parent IOU report and call openReport when user is already on parent one expense report', async () => {
        // Given an optimistic transaction thread with a draft comment under a one-transaction IOU report with the user on the parent
        const iouReportID = '9999';
        const optimisticReportID = '1234';
        const preexistingReportID = '5555';
        const draftComment = 'Draft while on parent report';

        mockIsReady.mockReturnValue(true);
        mockGetActiveRoute.mockReturnValue(`/r/${iouReportID}`);
        mockGetCurrentRoute.mockReturnValue({name: SCREENS.REPORT, params: {}});

        const reportActionID = '1';
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${iouReportID}`, {
            reportID: iouReportID,
            type: CONST.REPORT.TYPE.IOU,
            transactionCount: 1,
        });
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${iouReportID}`, {
            [reportActionID]: {
                reportActionID,
                actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                originalMessage: {type: CONST.IOU.REPORT_ACTION_TYPE.CREATE, IOUTransactionID: 'trans123'},
            },
        });

        const optimisticReport = {
            reportID: optimisticReportID,
            type: CONST.REPORT.TYPE.CHAT,
            parentReportID: iouReportID,
            parentReportActionID: reportActionID,
            preexistingReportID,
        };

        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${optimisticReportID}`, optimisticReport);
        await waitForBatchedUpdates();

        // When replaceOptimisticReportWithActualReport is called with a draft comment
        replaceOptimisticReportWithActualReport(optimisticReport, draftComment, 1);
        await waitForBatchedUpdates();

        // Then the draft should be transferred to the parent IOU report
        const parentDraft = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_DRAFT_COMMENT}${iouReportID}`);
        expect(parentDraft).toBe(draftComment);

        // And openReport should be called after the draft is saved
        expect(mockOpenReport).toHaveBeenCalledWith({
            reportID: iouReportID,
            introSelected: undefined,
            conciergeChat: undefined,
            hasCompletedGuidedSetupFlow: undefined,
            personalDetails: undefined,
            hasReportActions: true,
            currentUserAccountID: 1,
        });

        // And the optimistic report should be cleared
        const deletedReport = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${optimisticReportID}`);
        expect(deletedReport).toBeFalsy();
    });

    it('should call openReport when user is on search report view of parent one expense report', async () => {
        // Given an optimistic transaction thread under a one-transaction IOU report with the user on the search report view
        const iouReportID = '9999';
        const optimisticReportID = '1234';
        const preexistingReportID = '5555';

        mockIsReady.mockReturnValue(true);
        mockGetActiveRoute.mockReturnValue(`/search/view/${iouReportID}`);
        mockGetCurrentRoute.mockReturnValue({name: SCREENS.SEARCH.MONEY_REQUEST_REPORT, params: {}});

        const reportActionID = '1';
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${iouReportID}`, {
            reportID: iouReportID,
            type: CONST.REPORT.TYPE.IOU,
            transactionCount: 1,
        });
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${iouReportID}`, {
            [reportActionID]: {
                reportActionID,
                actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                originalMessage: {type: CONST.IOU.REPORT_ACTION_TYPE.CREATE, IOUTransactionID: 'trans123'},
            },
        });

        const optimisticReport = {
            reportID: optimisticReportID,
            type: CONST.REPORT.TYPE.CHAT,
            parentReportID: iouReportID,
            parentReportActionID: reportActionID,
            preexistingReportID,
        };

        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${optimisticReportID}`, optimisticReport);
        await waitForBatchedUpdates();

        // When replaceOptimisticReportWithActualReport is called
        replaceOptimisticReportWithActualReport(optimisticReport, undefined, 1);
        await waitForBatchedUpdates();

        // Then openReport should be called with the parent IOU report ID
        expect(mockOpenReport).toHaveBeenCalledWith({
            reportID: iouReportID,
            introSelected: undefined,
            conciergeChat: undefined,
            hasCompletedGuidedSetupFlow: undefined,
            personalDetails: undefined,
            hasReportActions: true,
            currentUserAccountID: 1,
        });
    });

    it('should transfer draft to parent IOU report and call openReport when user is on search report view with draft comment', async () => {
        // Given an optimistic transaction thread with a draft comment under a one-transaction IOU report with the user on search view
        const iouReportID = '9999';
        const optimisticReportID = '1234';
        const preexistingReportID = '5555';
        const draftComment = 'Draft while on search view';

        mockIsReady.mockReturnValue(true);
        mockGetActiveRoute.mockReturnValue(`/search/view/${iouReportID}`);
        mockGetCurrentRoute.mockReturnValue({name: SCREENS.SEARCH.MONEY_REQUEST_REPORT, params: {}});

        const reportActionID = '1';
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${iouReportID}`, {
            reportID: iouReportID,
            type: CONST.REPORT.TYPE.IOU,
            transactionCount: 1,
        });
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${iouReportID}`, {
            [reportActionID]: {
                reportActionID,
                actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                originalMessage: {type: CONST.IOU.REPORT_ACTION_TYPE.CREATE, IOUTransactionID: 'trans123'},
            },
        });

        const optimisticReport = {
            reportID: optimisticReportID,
            type: CONST.REPORT.TYPE.CHAT,
            parentReportID: iouReportID,
            parentReportActionID: reportActionID,
            preexistingReportID,
        };

        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${optimisticReportID}`, optimisticReport);
        await waitForBatchedUpdates();

        // When replaceOptimisticReportWithActualReport is called with a draft comment
        replaceOptimisticReportWithActualReport(optimisticReport, draftComment, 1);
        await waitForBatchedUpdates();

        // Then the draft should be transferred to the parent IOU report
        const parentDraft = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_DRAFT_COMMENT}${iouReportID}`);
        expect(parentDraft).toBe(draftComment);

        // And openReport should be called after the draft is saved
        expect(mockOpenReport).toHaveBeenCalledWith({
            reportID: iouReportID,
            introSelected: undefined,
            conciergeChat: undefined,
            hasCompletedGuidedSetupFlow: undefined,
            personalDetails: undefined,
            hasReportActions: true,
            currentUserAccountID: 1,
        });

        // And the optimistic report should be cleared
        const deletedReport = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${optimisticReportID}`);
        expect(deletedReport).toBeFalsy();
    });

    it('should clean up optimistic IOU report action when money request report has preexistingReportID', async () => {
        // Given an optimistic transaction thread with an optimistic parent IOU report action
        const iouReportID = '9999';
        const optimisticReportID = '1234';
        const preexistingReportID = '5555';
        const reportActionID = 'action123';

        // Create the parent IOU report
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${iouReportID}`, {
            reportID: iouReportID,
            type: CONST.REPORT.TYPE.IOU,
        });

        // Create the parent IOU action with isOptimisticAction = true
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${iouReportID}`, {
            [reportActionID]: {
                reportActionID,
                actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                originalMessage: {type: CONST.IOU.REPORT_ACTION_TYPE.CREATE, IOUTransactionID: 'trans123'},
                childReportID: optimisticReportID,
                isOptimisticAction: true,
            },
        });

        // Create the optimistic transaction thread report
        const optimisticReport = {
            reportID: optimisticReportID,
            type: CONST.REPORT.TYPE.CHAT,
            parentReportID: iouReportID,
            parentReportActionID: reportActionID,
            preexistingReportID,
        };

        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${optimisticReportID}`, optimisticReport);
        await waitForBatchedUpdates();

        // When replaceOptimisticReportWithActualReport is called
        replaceOptimisticReportWithActualReport(optimisticReport, undefined, 1);
        await waitForBatchedUpdates();

        // Then the optimistic parent IOU action should be deleted
        const parentActions = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${iouReportID}`);
        expect(parentActions?.[reportActionID]).toBeFalsy();
    });

    it('should NOT clean up non-optimistic IOU report action when money request report has preexistingReportID', async () => {
        // Given an optimistic transaction thread with a non-optimistic parent IOU report action
        const iouReportID = '9999';
        const optimisticReportID = '1234';
        const preexistingReportID = '5555';
        const reportActionID = 'action123';

        // Create the parent IOU report
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${iouReportID}`, {
            reportID: iouReportID,
            type: CONST.REPORT.TYPE.IOU,
        });

        // Create the parent IOU action without isOptimisticAction
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${iouReportID}`, {
            [reportActionID]: {
                reportActionID,
                actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                originalMessage: {type: CONST.IOU.REPORT_ACTION_TYPE.CREATE, IOUTransactionID: 'trans123'},
                childReportID: optimisticReportID,
            },
        });

        // Create the optimistic transaction thread report
        const optimisticReport = {
            reportID: optimisticReportID,
            type: CONST.REPORT.TYPE.CHAT,
            parentReportID: iouReportID,
            parentReportActionID: reportActionID,
            preexistingReportID,
        };

        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${optimisticReportID}`, optimisticReport);
        await waitForBatchedUpdates();

        // When replaceOptimisticReportWithActualReport is called
        replaceOptimisticReportWithActualReport(optimisticReport, undefined, 1);
        await waitForBatchedUpdates();

        // Then the non-optimistic parent IOU action should NOT be deleted
        const parentActions = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${iouReportID}`);
        expect(parentActions?.[reportActionID]).toBeDefined();

        // And it should be updated to point to the preexisting report
        expect(parentActions?.[reportActionID]?.childReportID).toBe(preexistingReportID);
    });

    describe('guided setup flag when refetching the parent one expense report', () => {
        const IOU_REPORT_ID = '9999';
        const OPTIMISTIC_REPORT_ID = '1234';
        const PREEXISTING_REPORT_ID = '5555';
        const REPORT_ACTION_ID = '1';

        /** Puts the user on the parent of a one-transaction IOU report whose optimistic transaction thread was replaced */
        async function setUpOptimisticThreadUnderOneTransactionReport(activeRoute: string, screenName: string) {
            mockIsReady.mockReturnValue(true);
            mockGetActiveRoute.mockReturnValue(activeRoute);
            mockGetCurrentRoute.mockReturnValue({name: screenName, params: {}});

            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${IOU_REPORT_ID}`, {
                reportID: IOU_REPORT_ID,
                type: CONST.REPORT.TYPE.IOU,
                transactionCount: 1,
            });
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${IOU_REPORT_ID}`, {
                [REPORT_ACTION_ID]: {
                    reportActionID: REPORT_ACTION_ID,
                    actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                    originalMessage: {type: CONST.IOU.REPORT_ACTION_TYPE.CREATE, IOUTransactionID: 'trans123'},
                },
            });

            const optimisticReport = {
                reportID: OPTIMISTIC_REPORT_ID,
                type: CONST.REPORT.TYPE.CHAT,
                parentReportID: IOU_REPORT_ID,
                parentReportActionID: REPORT_ACTION_ID,
                preexistingReportID: PREEXISTING_REPORT_ID,
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${OPTIMISTIC_REPORT_ID}`, optimisticReport);
            await waitForBatchedUpdates();

            return optimisticReport;
        }

        it('sends no guided setup data with the refetch even when the user has not finished onboarding', async () => {
            // Given a user whose stored onboarding is still pending, with an intro choice that would normally add guided setup data.
            // The real openReport runs here, and only the network request is stubbed, so the request built from the explicit
            // undefined values can be inspected.
            const actualReportActions = jest.requireActual<typeof ReportActions>('@src/libs/actions/Report');
            const paginateSpy = jest.spyOn(API, 'paginate').mockImplementation(() => undefined);
            try {
                mockOpenReport.mockImplementation(actualReportActions.openReport);
                await Onyx.set(ONYXKEYS.NVP_ONBOARDING, {hasCompletedGuidedSetupFlow: false});
                await Onyx.set(ONYXKEYS.NVP_INTRO_SELECTED, {choice: CONST.ONBOARDING_CHOICES.ADMIN, isInviteOnboardingComplete: false});
                const optimisticReport = await setUpOptimisticThreadUnderOneTransactionReport(`/r/${IOU_REPORT_ID}`, SCREENS.REPORT);

                // When the optimistic report is replaced while the user is on the parent report
                replaceOptimisticReportWithActualReport(optimisticReport, undefined, 1);
                await waitForBatchedUpdates();

                // Then the refetch is a plain OpenReport for the parent, without guided setup data, because it is only a data
                // refresh and must not start onboarding tasks whatever the stored onboarding state is
                const openReportCall = paginateSpy.mock.calls.find(([, command]) => command === WRITE_COMMANDS.OPEN_REPORT);
                const requestParams = openReportCall?.[2];
                expect(requestParams).toEqual(expect.objectContaining({reportID: IOU_REPORT_ID}));
                expect(requestParams).not.toHaveProperty('guidedSetupData');
            } finally {
                paginateSpy.mockRestore();
                mockOpenReport.mockReset();
            }
        });
    });
});

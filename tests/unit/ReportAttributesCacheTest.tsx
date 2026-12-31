/* eslint-disable hosted/naming-convention -- Onyx collection keys and account IDs are used as object keys */
/**
 * What the report attributes hold for given Onyx data: names, errors, RBR/GBR and their propagation to parent chats.
 */

import {renderHook} from '@testing-library/react-native';

import useReportAttributes from '@hooks/useReportAttributes';

import computeReportAttributes, {resetReportAttributesComputeState} from '@libs/computeReportAttributes';
import {resetReportAttributesCache} from '@libs/ReportAttributesCache';

import CONST from '@src/CONST';
import IntlStore from '@src/languages/IntlStore';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Report, ReportActions} from '@src/types/onyx';

import type {OnyxCollection} from 'react-native-onyx';

import Onyx from 'react-native-onyx';

import {createRandomReport} from '../utils/collections/reports';
import createRandomTransaction from '../utils/collections/transaction';
import readReportAttributes from '../utils/readReportAttributes';
import {getFakeReportAction} from '../utils/ReportTestUtils';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

beforeAll(() => {
    Onyx.init({keys: ONYXKEYS});
});

beforeEach(async () => {
    await Onyx.clear();
});

describe('ReportAttributesCache', () => {
    beforeAll(async () => {
        await IntlStore.load(CONST.LOCALES.EN);
        await waitForBatchedUpdates();
    });

    beforeEach(async () => {
        // Each test starts from no attributes, so none of them diffs against what an earlier test left behind
        resetReportAttributesCache();
        await Onyx.set(ONYXKEYS.RAM_ONLY_ARE_TRANSLATIONS_LOADING, false);
        await waitForBatchedUpdates();
    });

    afterEach(async () => {
        await IntlStore.load(CONST.LOCALES.EN);
        await waitForBatchedUpdates();
    });

    const mockReport: Report = {
        reportID: `test_1`,
        reportName: 'Test Report',
        type: 'chat',
        chatType: CONST.REPORT.CHAT_TYPE.POLICY_ROOM,
        lastVisibleActionCreated: '2023-01-01T00:00:00.000Z',
        lastMessageText: 'Test message',
        lastActorAccountID: 1,
        lastMessageHtml: '<p>Test message</p>',
        policyID: '123',
        ownerAccountID: 1,
        stateNum: CONST.REPORT.STATE_NUM.OPEN,
        statusNum: CONST.REPORT.STATUS_NUM.OPEN,
    };

    // A DM has no stored name, so its name is built from the other participant's display name.
    const mockDMReport: Report = {
        reportID: 'dm_1',
        type: CONST.REPORT.TYPE.CHAT,
        lastVisibleActionCreated: '2023-01-01T00:00:00.000Z',
        lastMessageText: 'Test message',
        ownerAccountID: 1,
        participants: {'1': {notificationPreference: 'always'}},
        stateNum: CONST.REPORT.STATE_NUM.OPEN,
        statusNum: CONST.REPORT.STATUS_NUM.OPEN,
    };

    it('should return empty reports when no reports are stored', async () => {
        // Given an account with no reports
        await waitForBatchedUpdates();

        // When the report attributes are read
        const derivedReportAttributes = await readReportAttributes();

        // Then there is nothing to show
        expect(derivedReportAttributes).toMatchObject({
            reports: {},
        });
    });

    it('should compute the attributes of a stored report', async () => {
        // Given a stored room
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${mockReport.reportID}`, mockReport);
        await waitForBatchedUpdates();

        // When the report attributes are read
        const derivedReportAttributes = await readReportAttributes();

        // Then the room gets its stored name
        expect(derivedReportAttributes).toMatchObject({
            reports: {
                [mockReport.reportID]: {
                    reportName: mockReport.reportName,
                },
            },
        });
    });

    it('should keep the stored name as the raw report name of an archived room', async () => {
        // Given an archived room, whose display name gets the archived suffix
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${mockReport.reportID}`, {private_isArchived: 'true'});
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${mockReport.reportID}`, {...mockReport, reportName: '#archived-room'});
        await waitForBatchedUpdates();

        // When the report attributes are computed
        const derivedReportAttributes = await readReportAttributes();

        // Then the raw report name stays the stored name, so room mentions in previews read the same as in the rendered message
        expect(derivedReportAttributes?.reports?.[mockReport.reportID]?.reportName).toContain('(archived)');
        expect(derivedReportAttributes?.reports?.[mockReport.reportID]?.rawReportName).toBe('#archived-room');
    });

    it('should clear the report attributes when the report is cleared', async () => {
        // Given a room whose attributes were computed
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${mockReport.reportID}`, mockReport);
        await waitForBatchedUpdates();

        let derivedReportAttributes = await readReportAttributes();

        expect(derivedReportAttributes).toMatchObject({
            reports: {
                [mockReport.reportID]: {
                    reportName: mockReport.reportName,
                },
            },
        });

        // When the room is removed
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${mockReport.reportID}`, null);

        derivedReportAttributes = await readReportAttributes();

        // Then its attributes are dropped too, so the LHN doesn't keep a row for it
        expect(derivedReportAttributes).toMatchObject({
            reports: {},
        });
    });

    it('should recompute in the new locale when the locale changes', async () => {
        // Given a stored room
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${mockReport.reportID}`, mockReport);

        // When the user switches to Spanish and its translations finish loading
        await IntlStore.load(CONST.LOCALES.ES);
        await waitForBatchedUpdates();

        const derivedReportAttributes = await readReportAttributes();

        // Then the attributes are computed in Spanish, since names are built from translated copy
        expect(derivedReportAttributes).toMatchObject({
            locale: 'es',
        });
    });

    it('should contain both report attributes update when there are report and transaction updates', async () => {
        // The compute keeps its baselines between calls, like the cache does between writes. Start from none.
        resetReportAttributesComputeState();
        await waitForBatchedUpdates();
        // Given 2 reports and 1 transaction
        const reportID1 = '0';
        const reportID2 = '1';
        const reports: OnyxCollection<Report> = {
            [`${ONYXKEYS.COLLECTION.REPORT}${reportID1}`]: createRandomReport(Number(reportID1), undefined),
            [`${ONYXKEYS.COLLECTION.REPORT}${reportID2}`]: createRandomReport(Number(reportID2), undefined),
        };
        const transaction = createRandomTransaction(1);

        // When the report attributes are recomputed with both report and transaction updates
        computeReportAttributes(
            [
                reports,
                undefined,
                undefined,
                undefined,
                undefined,
                undefined,
                undefined,
                undefined,
                undefined,
                undefined,
                undefined,
                undefined,
                undefined,
                undefined,
                undefined,
                undefined,
                undefined,
                undefined,
                undefined,
                undefined,
                undefined,
            ],
            {},
        );
        const reportAttributesComputedValue = computeReportAttributes(
            [
                reports,
                undefined,
                undefined,
                undefined,
                undefined,
                undefined,
                undefined,
                undefined,
                undefined,
                undefined,
                undefined,
                undefined,
                undefined,
                undefined,
                undefined,
                undefined,
                undefined,
                undefined,
                undefined,
                undefined,
                undefined,
            ],
            {
                sourceValues: {
                    [ONYXKEYS.COLLECTION.REPORT]: {
                        [`${ONYXKEYS.COLLECTION.REPORT}${reportID1}`]: reports[`${ONYXKEYS.COLLECTION.REPORT}${reportID1}`],
                    },
                    [ONYXKEYS.COLLECTION.TRANSACTION]: {
                        [`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`]: transaction,
                    },
                },
            },
        ).reports;

        // Then the computed report attributes should contain both reports
        expect(Object.keys(reportAttributesComputedValue)).toEqual([reportID1, reportID2]);
    });

    it('should not recompute reportAttributes when personalDetailsList changes without displayName change', async () => {
        // Given a room and a personal detail whose display name it could read
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${mockReport.reportID}`, mockReport);
        await Onyx.set(ONYXKEYS.PERSONAL_DETAILS_LIST, {
            '1': {
                accountID: 1,
                displayName: 'John Doe',
                login: 'john.doe@example.com',
                firstName: 'John',
                lastName: 'Doe',
            },
        });
        await waitForBatchedUpdates();

        // Get initial computed value
        const initialDerivedReportAttributes = await readReportAttributes();

        // Spy on generateReportAttributes - this function should NOT be called
        // when the optimization kicks in and skips the computation
        const generateReportAttributesSpy = jest.spyOn(require('@libs/ReportUtils'), 'generateReportAttributes');

        // When only the lastName changes, which no report name reads
        await Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, {
            '1': {
                lastName: 'Smith',
            },
        });
        await waitForBatchedUpdates();
        const derivedReportAttributesAfterLastNameChange = await readReportAttributes();

        // Then no report is recomputed and the attributes stay as they were
        try {
            expect(generateReportAttributesSpy).not.toHaveBeenCalled();
            expect(derivedReportAttributesAfterLastNameChange).toEqual(initialDerivedReportAttributes);
        } finally {
            generateReportAttributesSpy.mockRestore();
        }
    });

    it('should recompute reportAttributes when personalDetailsList displayName changes', async () => {
        // Given a DM whose name comes from the other participant's display name
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${mockDMReport.reportID}`, mockDMReport);
        await Onyx.set(ONYXKEYS.PERSONAL_DETAILS_LIST, {
            '1': {
                accountID: 1,
                displayName: 'John Doe',
                login: 'john.doe@example.com',
                firstName: 'John',
                lastName: 'Doe',
            },
        });
        await waitForBatchedUpdates();

        // Get initial computed value reference
        const initialDerivedReportAttributes = await readReportAttributes();

        // Change the displayName - this should trigger full recomputation
        await Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, {
            '1': {
                displayName: 'Jane Doe',
                firstName: 'Jane',
            },
        });
        await waitForBatchedUpdates();

        // Get the computed value after displayName change
        const derivedReportAttributesAfterDisplayNameChange = await readReportAttributes();

        // Then the DM name follows the new display name
        expect(derivedReportAttributesAfterDisplayNameChange).not.toBe(initialDerivedReportAttributes);
        expect(derivedReportAttributesAfterDisplayNameChange.reports[mockDMReport.reportID]?.reportName).toContain('Jane');
        expect(initialDerivedReportAttributes.reports[mockDMReport.reportID]?.reportName).toContain('John');
    });

    it('should only recompute reports that reference the changed accountID when a display name changes', () => {
        // The compute keeps its baselines between calls, like the cache does between writes. Start from none.
        resetReportAttributesComputeState();
        // Given two reports, one owned by account 2 and the other by account 3
        const reports: OnyxCollection<Report> = {
            [`${ONYXKEYS.COLLECTION.REPORT}ref_report`]: {...mockDMReport, reportID: 'ref_report', ownerAccountID: 2, participants: {'2': {notificationPreference: 'always'}}},
            [`${ONYXKEYS.COLLECTION.REPORT}unrelated_report`]: {...mockReport, reportID: 'unrelated_report', policyID: '456', ownerAccountID: 3},
        };
        const personalDetails = {
            '2': {accountID: 2, displayName: 'Alice', login: 'alice@example.com'},
            '3': {accountID: 3, displayName: 'Bob', login: 'bob@example.com'},
        };
        const changedPersonalDetails = {...personalDetails, '2': {accountID: 2, displayName: 'Alice Smith', login: 'alice@example.com'}};

        // PERSONAL_DETAILS_LIST is a valid runtime source key (hasKeyTriggeredCompute reads it), but the
        // sourceValues type only models collection keys, so there's no representable type for this marker.
        // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- non-collection source keys aren't modeled by DerivedSourceValues
        const personalDetailsSource = {
            sourceValues: {[ONYXKEYS.PERSONAL_DETAILS_LIST]: true},
            triggeredKeys: new Set([ONYXKEYS.PERSONAL_DETAILS_LIST]),
        } as unknown as Parameters<typeof computeReportAttributes>[1];

        // First personal-details compute computes both reports (no prior currentValue) and seeds the baseline.
        const initial = computeReportAttributes(
            [
                reports,
                undefined,
                undefined,
                undefined,
                undefined,
                undefined,
                undefined,
                personalDetails,
                undefined,
                undefined,
                undefined,
                undefined,
                undefined,
                undefined,
                undefined,
                undefined,
                undefined,
                undefined,
                undefined,
                undefined,
                undefined,
            ],
            personalDetailsSource,
        );
        // When only account 2's display name changes
        const afterChange = computeReportAttributes(
            [
                reports,
                undefined,
                undefined,
                undefined,
                undefined,
                undefined,
                undefined,
                changedPersonalDetails,
                undefined,
                undefined,
                undefined,
                undefined,
                undefined,
                undefined,
                undefined,
                undefined,
                undefined,
                undefined,
                undefined,
                undefined,
                undefined,
            ],
            {...personalDetailsSource, currentValue: initial},
        );

        // Then only account 2's report is recomputed; the other keeps its object, so its readers don't re-render
        expect(afterChange.reports.ref_report).not.toBe(initial.reports.ref_report);
        expect(afterChange.reports.ref_report?.reportName).toContain('Alice Smith');
        expect(afterChange.reports.unrelated_report).toBe(initial.reports.unrelated_report);
    });

    it('should not compute again for every reader while the same inputs keep throwing', async () => {
        // Given a report whose attributes throw when computed
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${mockReport.reportID}`, mockReport);
        await waitForBatchedUpdates();
        const generateReportAttributesSpy = jest.spyOn(require('@libs/ReportUtils'), 'generateReportAttributes').mockImplementation(() => {
            throw new Error('compute failed');
        });

        // When two components read the attributes of that same state
        const {unmount} = renderHook(() => [useReportAttributes(), useReportAttributes()]);
        await waitForBatchedUpdates();

        // Then the compute runs once, since running it again on the same inputs can only throw again
        try {
            expect(generateReportAttributesSpy).toHaveBeenCalledTimes(1);
        } finally {
            unmount();
            generateReportAttributesSpy.mockRestore();
        }
    });

    it('should not recompute when a full rewrite of the reports keeps every value', async () => {
        // Given enough computed reports that a rewrite of all of them is compared by value
        const reports: Record<`${typeof ONYXKEYS.COLLECTION.REPORT}${string}`, Report> = {};
        for (let index = 0; index < 60; index++) {
            reports[`${ONYXKEYS.COLLECTION.REPORT}${index}`] = createRandomReport(index, undefined);
        }
        await Onyx.setCollection(ONYXKEYS.COLLECTION.REPORT, reports);
        const {result, unmount} = renderHook(() => useReportAttributes());
        await waitForBatchedUpdates();
        const initialAttributes = result.current;
        const generateReportAttributesSpy = jest.spyOn(require('@libs/ReportUtils'), 'generateReportAttributes');

        // When a full reconnect sets every report again with the same values in new objects
        await Onyx.setCollection(ONYXKEYS.COLLECTION.REPORT, structuredClone(reports));
        await waitForBatchedUpdates();

        // Then no report is recomputed and readers keep the same map, since nothing they show changed
        try {
            expect(generateReportAttributesSpy).not.toHaveBeenCalled();
            expect(result.current).toBe(initialAttributes);
        } finally {
            unmount();
            generateReportAttributesSpy.mockRestore();
        }
    });

    describe('reportErrors', () => {
        it('should return empty errors when no errors exist', async () => {
            // Given a report with no errors
            const report = createRandomReport(1, undefined);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${report.reportID}`, report);
            await waitForBatchedUpdates();

            // When the report attributes are read
            const derivedReportAttributes = await readReportAttributes();

            // Then there are no errors to show
            expect(derivedReportAttributes?.reports[report.reportID].reportErrors).toEqual({});
        });

        it('should combine report error fields with report action errors', async () => {
            // Given a report with an error field and an action with an error
            const report = {
                ...createRandomReport(1, undefined),
                errorFields: {
                    field1: {
                        '1234567890': 'Error message 1',
                    },
                },
            };

            const reportActions: ReportActions = {
                '1': {
                    reportActionID: '1',
                    actionName: 'ADDCOMMENT',
                    created: '2024-01-01',
                    message: [{html: 'some content', text: 'some content', type: 'text'}],
                    errors: {
                        field2: {
                            '1234567891': 'Error message 2',
                        },
                    },
                },
            };

            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${report.reportID}`, report);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${report.reportID}`, reportActions);

            await waitForBatchedUpdates();

            // When the report attributes are read
            const derivedReportAttributes = await readReportAttributes();

            // Then both errors are listed, so the RBR shows whichever one the user has to fix
            expect(derivedReportAttributes?.reports[report.reportID].reportErrors).toEqual({
                '1234567890': 'Error message 1',
                '1234567891': 'Error message 2',
            });
        });

        it('should list the errors of every field and every action', async () => {
            // Given a report with two errored fields and two errored actions
            const report = {
                ...createRandomReport(1, undefined),
                errorFields: {
                    field1: {
                        '1234567890': 'Error message 1',
                    },
                    field2: {
                        '1234567891': 'Error message 2',
                    },
                },
            };

            const reportActions: ReportActions = {
                '1': {
                    reportActionID: '1',
                    actionName: 'ADDCOMMENT',
                    created: '2024-01-01',
                    message: [{html: 'some content', text: 'some content', type: 'text'}],
                    errors: {
                        field3: {
                            '1234567892': 'Error message 3',
                        },
                    },
                },
                '2': {
                    reportActionID: '2',
                    actionName: 'ADDCOMMENT',
                    created: '2024-01-01',
                    message: [{html: 'some content', text: 'some content', type: 'text'}],
                    errors: {
                        field4: {
                            '1234567893': 'Error message 4',
                        },
                    },
                },
            };

            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${report.reportID}`, report);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${report.reportID}`, reportActions);
            await waitForBatchedUpdates();

            // When the report attributes are read
            const derivedReportAttributes = await readReportAttributes();

            // Then only the actual messages are listed
            expect(derivedReportAttributes?.reports[report.reportID].reportErrors).toEqual({
                '1234567890': 'Error message 1',
                '1234567891': 'Error message 2',
                '1234567892': 'Error message 3',
                '1234567893': 'Error message 4',
            });
        });

        it('should skip empty error objects', async () => {
            // Given a report and actions where some error objects are empty
            const report = {
                ...createRandomReport(1, undefined),
                errorFields: {
                    field1: {},
                    field2: {
                        '1234567890': 'Error message 1',
                    },
                },
            };

            const reportActions: ReportActions = {
                '1': {
                    reportActionID: '1',
                    actionName: 'ADDCOMMENT',
                    created: '2024-01-01',
                    message: [{html: 'some content', text: 'some content', type: 'text'}],
                    errors: {},
                },
                '2': {
                    reportActionID: '2',
                    actionName: 'ADDCOMMENT',
                    created: '2024-01-01',
                    message: [{html: 'some content', text: 'some content', type: 'text'}],
                    errors: {
                        field3: {
                            '1234567891': 'Error message 2',
                        },
                    },
                },
            };

            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${report.reportID}`, report);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${report.reportID}`, reportActions);
            await waitForBatchedUpdates();

            // When the report attributes are read
            const derivedReportAttributes = await readReportAttributes();

            // Then only the actual messages are listed
            expect(derivedReportAttributes?.reports[report.reportID].reportErrors).toEqual({
                '1234567890': 'Error message 1',
                '1234567891': 'Error message 2',
            });
        });
    });

    describe('RBR handling for support tickets', () => {
        it('should not show a Fix badge for a support ticket error', async () => {
            // Given a support ticket with an error
            const supportTicket = {
                ...createRandomReport(1, undefined),
                type: CONST.REPORT.TYPE.SUPPORT_TICKET,
                errorFields: {
                    createReport: {
                        '1234567890': 'Support ticket error',
                    },
                },
            };

            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${supportTicket.reportID}`, supportTicket);
            await waitForBatchedUpdates();

            // When the report attributes are read
            const derivedReportAttributes = await readReportAttributes();

            // Then the error is kept but shows no RBR or Fix badge, since the user can't fix a support ticket
            expect(derivedReportAttributes?.reports[supportTicket.reportID]).toMatchObject({
                reportErrors: {'1234567890': 'Support ticket error'},
            });
            expect(derivedReportAttributes?.reports[supportTicket.reportID].brickRoadStatus).toBeUndefined();
            expect(derivedReportAttributes?.reports[supportTicket.reportID].actionBadge).toBeUndefined();
        });
    });

    describe('RBR propagation for IOU reports', () => {
        it('should correctly propagate and resolve RBR for IOU reports', async () => {
            const parentReport = createRandomReport(2, undefined);
            const iouReport = {
                ...createRandomReport(2, undefined),
                chatReportID: parentReport.reportID,
                ownerAccountID: 1,
                type: CONST.REPORT.TYPE.IOU,
                errorFields: {
                    generic: {
                        '1234567890': 'Generic error',
                    },
                },
            };

            // Given a chat and an IOU report on it with an error
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${parentReport.reportID}`, parentReport);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${iouReport.reportID}`, iouReport);
            await waitForBatchedUpdates();

            // Then the chat shows the RBR, since the error can be fixed from it
            let derivedReportAttributes = await readReportAttributes();
            expect(derivedReportAttributes?.reports[parentReport.reportID].brickRoadStatus).toBe(CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR);

            // When the error on the IOU report is cleared
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${iouReport.reportID}`, {errorFields: null});
            await waitForBatchedUpdates();

            // Then the chat's RBR is cleared too
            derivedReportAttributes = await readReportAttributes();
            expect(derivedReportAttributes?.reports[parentReport.reportID].brickRoadStatus).toBeUndefined();
        });

        it('should not propagate RBR from an IOU report whose preview action in the chat was deleted', async () => {
            // Given a chat and an IOU report with an error, whose preview action in the chat was deleted
            const parentReport = {...createRandomReport(3, undefined), reportID: '700', type: CONST.REPORT.TYPE.CHAT};
            const previewAction = getFakeReportAction(701, {reportActionID: '701', actionName: CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW, childReportID: '702'});
            const deletedPreviewAction = {...previewAction, message: [{type: 'COMMENT', html: '', text: '', deleted: '2024-01-01 10:00:00'}]};
            const iouReport = {
                ...createRandomReport(4, undefined),
                reportID: '702',
                chatReportID: parentReport.reportID,
                parentReportID: parentReport.reportID,
                parentReportActionID: previewAction.reportActionID,
                ownerAccountID: 1,
                type: CONST.REPORT.TYPE.IOU,
                errorFields: {generic: {'1234567890': 'Generic error'}},
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${parentReport.reportID}`, {[deletedPreviewAction.reportActionID]: deletedPreviewAction});
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${parentReport.reportID}`, parentReport);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${iouReport.reportID}`, iouReport);
            await waitForBatchedUpdates();

            // Then the chat does not show the error, since it has no surface left to fix it from
            let derivedReportAttributes = await readReportAttributes();
            expect(derivedReportAttributes?.reports[parentReport.reportID].brickRoadStatus).toBeUndefined();

            // When the preview action is restored
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${parentReport.reportID}`, {[previewAction.reportActionID]: previewAction});
            await waitForBatchedUpdates();

            // Then the chat shows the child's error
            derivedReportAttributes = await readReportAttributes();
            expect(derivedReportAttributes?.reports[parentReport.reportID].brickRoadStatus).toBe(CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR);
        });
    });

    describe('RBR for report field violations', () => {
        const POLICY_ID = 'fieldViolationPolicy';
        const SUBMITTER_ACCOUNT_ID = 31;
        const SUBMITTER_LOGIN = 'submitter@example.com';
        const FIRST_APPROVER_ACCOUNT_ID = 32;
        const FIRST_APPROVER_LOGIN = 'first.approver@example.com';
        const SECOND_APPROVER_ACCOUNT_ID = 33;
        const SECOND_APPROVER_LOGIN = 'second.approver@example.com';

        const requiredField = {
            fieldID: 'requiredField',
            name: 'Required field',
            type: CONST.REPORT_FIELD_TYPES.TEXT,
            defaultValue: '',
            deletable: true,
            target: CONST.REPORT.TYPE.EXPENSE,
            values: [],
            keys: [],
            externalIDs: [],
            disabledOptions: [],
            orderWeight: 1,
            isTax: false,
        };

        const expenseReport: Report = {
            ...createRandomReport(5, undefined),
            reportID: 'fieldViolationReport',
            type: CONST.REPORT.TYPE.EXPENSE,
            policyID: POLICY_ID,
            ownerAccountID: SUBMITTER_ACCOUNT_ID,
            managerID: FIRST_APPROVER_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
            statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
            errorFields: undefined,
        };

        beforeEach(async () => {
            // The submitter sends reports to the first approver, who forwards them to the second
            await Onyx.set(ONYXKEYS.SESSION, {accountID: SUBMITTER_ACCOUNT_ID, email: SUBMITTER_LOGIN});
            await Onyx.set(ONYXKEYS.PERSONAL_DETAILS_LIST, {
                [SUBMITTER_ACCOUNT_ID]: {accountID: SUBMITTER_ACCOUNT_ID, login: SUBMITTER_LOGIN},
                [FIRST_APPROVER_ACCOUNT_ID]: {accountID: FIRST_APPROVER_ACCOUNT_ID, login: FIRST_APPROVER_LOGIN},
                [SECOND_APPROVER_ACCOUNT_ID]: {accountID: SECOND_APPROVER_ACCOUNT_ID, login: SECOND_APPROVER_LOGIN},
            });
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, {
                id: POLICY_ID,
                name: 'Field violation policy',
                type: CONST.POLICY.TYPE.CORPORATE,
                role: CONST.POLICY.ROLE.USER,
                owner: SECOND_APPROVER_LOGIN,
                outputCurrency: CONST.CURRENCY.USD,
                approvalMode: CONST.POLICY.APPROVAL_MODE.ADVANCED,
                approver: SECOND_APPROVER_LOGIN,
                areReportFieldsEnabled: true,
                employeeList: {
                    [SUBMITTER_LOGIN]: {email: SUBMITTER_LOGIN, role: CONST.POLICY.ROLE.USER, submitsTo: FIRST_APPROVER_LOGIN},
                    [FIRST_APPROVER_LOGIN]: {email: FIRST_APPROVER_LOGIN, role: CONST.POLICY.ROLE.USER, submitsTo: SECOND_APPROVER_LOGIN},
                },
                fieldList: {[`expensify_${requiredField.fieldID}`]: requiredField},
            });
            await waitForBatchedUpdates();
        });

        it('should show the RBR to the submitter while the report waits on its first approver, and hides it once the report is forwarded', async () => {
            // Given a submitted report with an empty required field, held by the approver the submitter sends reports to
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`, expenseReport);
            await waitForBatchedUpdates();

            // Then the submitter sees the RBR, since they can still fill the field in
            let derivedReportAttributes = await readReportAttributes();
            expect(derivedReportAttributes?.reports[expenseReport.reportID]?.brickRoadStatus).toBe(CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR);

            // When the first approver forwards the report to the second approver
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`, {managerID: SECOND_APPROVER_ACCOUNT_ID});
            await waitForBatchedUpdates();

            // Then the RBR is gone, since the submitter can no longer edit the field to fix it
            derivedReportAttributes = await readReportAttributes();
            expect(derivedReportAttributes?.reports[expenseReport.reportID]?.brickRoadStatus).toBeUndefined();
        });
    });
});

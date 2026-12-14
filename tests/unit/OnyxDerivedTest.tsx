import {act, renderHook} from '@testing-library/react-native';

import useOnyx from '@hooks/useOnyx';

import reportAttributes from '@libs/actions/OnyxDerived/configs/reportAttributes';
import * as ReportActionsUtils from '@libs/ReportActionsUtils';
import {isReportActionVisible} from '@libs/ReportActionsUtils';
import * as ActiveSpans from '@libs/telemetry/activeSpans';

import {KEYS_TO_PRESERVE_DELEGATE_ACCESS} from '@userActions/Delegate';
import initOnyxDerivedValues from '@userActions/OnyxDerived';
import * as OnyxDerivedUtils from '@userActions/OnyxDerived/utils';

import CONST from '@src/CONST';
import IntlStore from '@src/languages/IntlStore';
import ONYXKEYS from '@src/ONYXKEYS';
import type {PersonalDetailsList, Report, Transaction, TransactionViolation, ReportAction, ReportActions} from '@src/types/onyx';

import type {OnyxCollection, OnyxUpdate} from 'react-native-onyx';
import type {TupleToUnion} from 'type-fest';

/* eslint-disable @typescript-eslint/naming-convention */
import Onyx from 'react-native-onyx';
import OnyxUtils from 'react-native-onyx/dist/OnyxUtils';

import {createRandomCompanyCard, createRandomExpensifyCard} from '../utils/collections/card';
import {createRandomReport} from '../utils/collections/reports';
import createRandomTransaction from '../utils/collections/transaction';
import getOnyxValue from '../utils/getOnyxValue';
import {createMockReport, getFakeReportAction} from '../utils/ReportTestUtils';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

const onyxDerivedTestSetup = () => {
    Onyx.init({keys: ONYXKEYS});
    initOnyxDerivedValues();
};

const GUIDE_ACCOUNT_ID = 8;
const MEMBER_ACCOUNT_ID = 1;
const NEW_GUIDE_ACCOUNT_ID = 9;
const NEW_MEMBER_ACCOUNT_ID = 2;

const PERSONAL_DETAILS: PersonalDetailsList = {
    [GUIDE_ACCOUNT_ID]: {accountID: GUIDE_ACCOUNT_ID, login: `guide@${CONST.EMAIL.GUIDES_DOMAIN}`, displayName: 'Guide'},
    [MEMBER_ACCOUNT_ID]: {accountID: MEMBER_ACCOUNT_ID, login: 'member@example.com', displayName: 'Member'},
};

const KEYS_READ_WITHOUT_SELECTOR = [ONYXKEYS.DERIVED.GUIDE_ACCOUNT_IDS, ONYXKEYS.DERIVED.LOGIN_TO_ACCOUNT_ID_MAP] as const;

function renderHookWithoutSelector<TKey extends TupleToUnion<typeof KEYS_READ_WITHOUT_SELECTOR> | typeof ONYXKEYS.DERIVED.OUTSTANDING_REPORTS_BY_POLICY_ID>(key: TKey) {
    let renderCount = 0;
    const hook = renderHook(() => {
        renderCount++;
        return useOnyx(key);
    });
    return {hook, getRenderCount: () => renderCount};
}

function getGuideWrites(setDerivedValueSpy: jest.Spied<typeof OnyxDerivedUtils.setDerivedValue>) {
    return setDerivedValueSpy.mock.calls.filter(([key]) => key === ONYXKEYS.DERIVED.GUIDE_ACCOUNT_IDS);
}

describe('OnyxDerived', () => {
    beforeAll(async () => {
        onyxDerivedTestSetup();
    });

    beforeEach(async () => {
        await Onyx.clear();
    });

    describe('visibleReportActions', () => {
        it.each([
            CONST.REPORT.ACTIONS.TYPE.REIMBURSEMENT_DEQUEUED,
            CONST.REPORT.ACTIONS.TYPE.REIMBURSEMENT_ACH_CANCELED,
            CONST.REPORT.ACTIONS.TYPE.REIMBURSEMENT_ACH_BOUNCE,
            CONST.REPORT.ACTIONS.TYPE.REIMBURSEMENT_REFUNDED,
            CONST.REPORT.ACTIONS.TYPE.RETRACTED,
            CONST.REPORT.ACTIONS.TYPE.REOPENED,
            CONST.REPORT.ACTIONS.TYPE.UNAPPROVED,
        ])('keeps a later reimbursement visible after %s even when the earlier PAY was cached', async (actionName) => {
            const reportID = `reportWithHistoricalPay-${actionName}`;
            const reportActionsKey = `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}` as const;
            const markedReimbursed = getFakeReportAction(1, {
                reportID,
                actionName: CONST.REPORT.ACTIONS.TYPE.MARKED_REIMBURSED,
                created: '2025-01-01 00:00:00.000',
                originalMessage: {},
            });
            const pay = getFakeReportAction(2, {
                reportID,
                actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                created: '2025-01-01 00:00:01.000',
                originalMessage: {type: CONST.IOU.REPORT_ACTION_TYPE.PAY, IOUReportID: reportID, amount: 100, currency: CONST.CURRENCY.USD},
            });
            await Onyx.set(reportActionsKey, {[markedReimbursed.reportActionID]: markedReimbursed, [pay.reportActionID]: pay});
            await waitForBatchedUpdates();

            const initialVisibility = await OnyxUtils.get(ONYXKEYS.DERIVED.VISIBLE_REPORT_ACTIONS);
            expect(isReportActionVisible(markedReimbursed, reportID, true, initialVisibility)).toBe(false);

            const cancellation = getFakeReportAction(3, {reportID, actionName, created: '2025-01-02 00:00:00.000'});
            const laterReimbursement = {...markedReimbursed, reportActionID: '4', created: '2025-01-03 00:00:00.000'};
            // History can arrive out of order: initially the earlier payment appears to cover this action too.
            await Onyx.mergeCollection(ONYXKEYS.COLLECTION.REPORT_ACTIONS, {[reportActionsKey]: {[laterReimbursement.reportActionID]: laterReimbursement}});
            await waitForBatchedUpdates();
            const incompleteVisibility = await OnyxUtils.get(ONYXKEYS.DERIVED.VISIBLE_REPORT_ACTIONS);
            expect(isReportActionVisible(laterReimbursement, reportID, true, incompleteVisibility)).toBe(false);

            await Onyx.mergeCollection(ONYXKEYS.COLLECTION.REPORT_ACTIONS, {
                [reportActionsKey]: {[cancellation.reportActionID]: cancellation},
            });
            await waitForBatchedUpdates();

            const updatedVisibility = await OnyxUtils.get(ONYXKEYS.DERIVED.VISIBLE_REPORT_ACTIONS);
            expect(isReportActionVisible(laterReimbursement, reportID, true, updatedVisibility)).toBe(true);
            expect(isReportActionVisible(markedReimbursed, reportID, true, updatedVisibility)).toBe(false);

            // A PAY belonging to the new payment attempt should still hide its duplicate when it arrives later.
            const laterPay = {...pay, reportActionID: '5', created: '2025-01-03 00:00:01.000'};
            await Onyx.mergeCollection(ONYXKEYS.COLLECTION.REPORT_ACTIONS, {[reportActionsKey]: {[laterPay.reportActionID]: laterPay}});
            await waitForBatchedUpdates();

            const finalVisibility = await OnyxUtils.get(ONYXKEYS.DERIVED.VISIBLE_REPORT_ACTIONS);
            expect(isReportActionVisible(laterReimbursement, reportID, true, finalVisibility)).toBe(false);
        });

        it.each([CONST.REPORT.ACTIONS.TYPE.RETRACTED, CONST.REPORT.ACTIONS.TYPE.REOPENED, CONST.REPORT.ACTIONS.TYPE.UNAPPROVED])(
            'does not retroactively hide a standalone reimbursement when PAY arrives after %s',
            async (actionName) => {
                const reportID = `reportWithFuturePay-${actionName}`;
                const reportActionsKey = `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}` as const;
                const markedReimbursed = getFakeReportAction(1, {
                    actionName: CONST.REPORT.ACTIONS.TYPE.MARKED_REIMBURSED,
                    created: '2025-01-01 00:00:00.000',
                    originalMessage: {},
                });
                await Onyx.set(reportActionsKey, {[markedReimbursed.reportActionID]: markedReimbursed});
                await waitForBatchedUpdates();
                const initialVisibility = await OnyxUtils.get(ONYXKEYS.DERIVED.VISIBLE_REPORT_ACTIONS);
                expect(isReportActionVisible(markedReimbursed, reportID, true, initialVisibility)).toBe(true);

                const boundary = getFakeReportAction(2, {actionName, created: '2025-02-01 00:00:00.000'});
                const pay = getFakeReportAction(3, {
                    actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                    created: '2025-06-01 00:00:00.000',
                    originalMessage: {type: CONST.IOU.REPORT_ACTION_TYPE.PAY, IOUReportID: reportID, amount: 100, currency: CONST.CURRENCY.USD},
                });
                const laterReimbursement = {...markedReimbursed, reportActionID: '4', created: '2025-06-01 00:00:01.000'};
                await Onyx.mergeCollection(ONYXKEYS.COLLECTION.REPORT_ACTIONS, {
                    [reportActionsKey]: {[boundary.reportActionID]: boundary, [pay.reportActionID]: pay, [laterReimbursement.reportActionID]: laterReimbursement},
                });
                await waitForBatchedUpdates();

                const updatedVisibility = await OnyxUtils.get(ONYXKEYS.DERIVED.VISIBLE_REPORT_ACTIONS);
                expect(isReportActionVisible(markedReimbursed, reportID, true, updatedVisibility)).toBe(true);
                expect(isReportActionVisible(laterReimbursement, reportID, true, updatedVisibility)).toBe(false);
            },
        );

        it('uses the collection reportID to hide MARKED_REIMBURSED when its sibling PAY arrives later', async () => {
            const reportID = 'reportWithLatePaySibling';
            const reportActionsKey = `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}` as const;
            const markedReimbursedAction: ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.MARKED_REIMBURSED> = {
                actionName: CONST.REPORT.ACTIONS.TYPE.MARKED_REIMBURSED,
                reportActionID: '1',
                created: '2025-01-01 00:00:00',
                message: [{type: 'TEXT', style: 'normal', text: 'Marked as reimbursed'}],
                originalMessage: {},
            };
            const payAction = {
                actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                reportActionID: '2',
                created: '2025-01-01 00:00:01',
                message: [{type: 'TEXT', style: 'normal', text: 'paid'}],
                originalMessage: {type: CONST.IOU.REPORT_ACTION_TYPE.PAY, IOUReportID: reportID, amount: 100, currency: CONST.CURRENCY.USD},
            } as ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.IOU>;

            await Onyx.set(reportActionsKey, {[markedReimbursedAction.reportActionID]: markedReimbursedAction});
            await waitForBatchedUpdates();

            const initialVisibility = await OnyxUtils.get(ONYXKEYS.DERIVED.VISIBLE_REPORT_ACTIONS);
            expect(initialVisibility?.[reportID]).toBeDefined();
            expect(isReportActionVisible(markedReimbursedAction, reportID, true, initialVisibility)).toBe(true);

            // Only PAY is included in this update, so derived visibility must not retain a stale result for its sibling.
            await Onyx.mergeCollection(ONYXKEYS.COLLECTION.REPORT_ACTIONS, {[reportActionsKey]: {[payAction.reportActionID]: payAction}});
            await waitForBatchedUpdates();

            const updatedVisibility = await OnyxUtils.get(ONYXKEYS.DERIVED.VISIBLE_REPORT_ACTIONS);
            expect(updatedVisibility?.[reportID]?.[payAction.reportActionID]).toBe(true);
            expect(isReportActionVisible(markedReimbursedAction, reportID, true, updatedVisibility)).toBe(false);
            expect(isReportActionVisible(markedReimbursedAction, reportID, true)).toBe(false);
            expect(isReportActionVisible(markedReimbursedAction, reportID, true, {})).toBe(false);
            expect(isReportActionVisible({...markedReimbursedAction, pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD}, reportID, true, updatedVisibility)).toBe(false);
        });

        it('hides a Wise REIMBURSED action once the update with the Wise details sets shouldShow true, even when it has no reportID of its own', async () => {
            // Given a Wise payment as the paying admin sees it: PAY without the Wise details, and REIMBURSED hidden by shouldShow false.
            // Neither action carries its own reportID, so only the collection key ties them to the report.
            const reportID = 'reportWithWisePayment';
            const reportActionsKey = `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}` as const;
            const reimbursedAction = {
                actionName: CONST.REPORT.ACTIONS.TYPE.REIMBURSED,
                reportActionID: '1',
                created: '2025-01-01 00:00:00',
                shouldShow: false,
                message: [{type: 'TEXT', style: 'normal', text: 'reimbursed this report'}],
                originalMessage: {entryID: 30631842, method: 'ACH'},
            } as ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.REIMBURSED>;
            const payAction = {
                actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                reportActionID: '2',
                created: '2025-01-01 00:00:01',
                message: [{type: 'TEXT', style: 'normal', text: 'paid'}],
                originalMessage: {
                    type: CONST.IOU.REPORT_ACTION_TYPE.PAY,
                    IOUReportID: reportID,
                    amount: 100000,
                    currency: CONST.CURRENCY.USD,
                    paymentType: CONST.IOU.PAYMENT_TYPE.VBBA,
                    entryID: 30631842,
                },
            } as ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.IOU>;
            await Onyx.set(reportActionsKey, {[reimbursedAction.reportActionID]: reimbursedAction, [payAction.reportActionID]: payAction});
            await waitForBatchedUpdates();

            // When the update with the Wise details arrives, adding them to PAY and setting shouldShow true on REIMBURSED
            const wiseDetails = {creditedAmount: 90711, creditedCurrency: 'EUR', debitBankAccountLast4: '1111', creditBankAccountLast4: '3000'};
            await Onyx.mergeCollection(ONYXKEYS.COLLECTION.REPORT_ACTIONS, {
                [reportActionsKey]: {
                    [reimbursedAction.reportActionID]: {shouldShow: true, originalMessage: wiseDetails},
                    [payAction.reportActionID]: {originalMessage: wiseDetails},
                },
            });
            await waitForBatchedUpdates();

            // Then REIMBURSED stays hidden through the derived visibility the report view uses, because the PAY action already shows the same payment
            const updatedVisibility = await OnyxUtils.get(ONYXKEYS.DERIVED.VISIBLE_REPORT_ACTIONS);
            const updatedReimbursedAction = {...reimbursedAction, shouldShow: true, originalMessage: {...reimbursedAction.originalMessage, ...wiseDetails}};
            expect(isReportActionVisible(updatedReimbursedAction, reportID, true, updatedVisibility)).toBe(false);
            expect(isReportActionVisible(payAction, reportID, true, updatedVisibility)).toBe(true);
        });
    });

    describe('reportAttributes', () => {
        beforeAll(async () => {
            await IntlStore.load(CONST.LOCALES.EN);
            await waitForBatchedUpdates();
        });

        beforeEach(async () => {
            await Onyx.set(ONYXKEYS.RAM_ONLY_ARE_TRANSLATIONS_LOADING, false);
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

        it('returns empty reports when dependencies are not set', async () => {
            await waitForBatchedUpdates();
            const derivedReportAttributes = await OnyxUtils.get(ONYXKEYS.DERIVED.REPORT_ATTRIBUTES);
            expect(derivedReportAttributes).toMatchObject({
                reports: {},
            });
        });

        it('computes report attributes when reports are set', async () => {
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${mockReport.reportID}`, mockReport);
            await waitForBatchedUpdates();

            const derivedReportAttributes = await OnyxUtils.get(ONYXKEYS.DERIVED.REPORT_ATTRIBUTES);

            expect(derivedReportAttributes).toMatchObject({
                reports: {
                    [mockReport.reportID]: {
                        reportName: mockReport.reportName,
                    },
                },
            });
        });

        it('keeps the stored name as the raw report name of an archived room', async () => {
            // Given an archived room, whose display name gets the archived suffix
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${mockReport.reportID}`, {private_isArchived: 'true'});
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${mockReport.reportID}`, {...mockReport, reportName: '#archived-room'});
            await waitForBatchedUpdates();

            // When the report attributes are computed
            const derivedReportAttributes = await OnyxUtils.get(ONYXKEYS.DERIVED.REPORT_ATTRIBUTES);

            // Then the raw report name stays the stored name, so room mentions in previews read the same as in the rendered message
            expect(derivedReportAttributes?.reports?.[mockReport.reportID]?.reportName).toContain('(archived)');
            expect(derivedReportAttributes?.reports?.[mockReport.reportID]?.rawReportName).toBe('#archived-room');
        });

        it('should clear the report attributes when the report is cleared', async () => {
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${mockReport.reportID}`, mockReport);
            await waitForBatchedUpdates();

            let derivedReportAttributes = await OnyxUtils.get(ONYXKEYS.DERIVED.REPORT_ATTRIBUTES);

            expect(derivedReportAttributes).toMatchObject({
                reports: {
                    [mockReport.reportID]: {
                        reportName: mockReport.reportName,
                    },
                },
            });

            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${mockReport.reportID}`, null);

            derivedReportAttributes = await OnyxUtils.get(ONYXKEYS.DERIVED.REPORT_ATTRIBUTES);

            expect(derivedReportAttributes).toMatchObject({
                reports: {},
            });
        });

        it('updates when locale changes', async () => {
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${mockReport.reportID}`, mockReport);
            await IntlStore.load(CONST.LOCALES.ES);
            // Derived recomputes are coalesced onto a microtask; pump it so the locale change is applied.
            await waitForBatchedUpdates();

            const derivedReportAttributes = await OnyxUtils.get(ONYXKEYS.DERIVED.REPORT_ATTRIBUTES);

            expect(derivedReportAttributes).toMatchObject({
                locale: 'es',
            });
        });

        describe('coalescing', () => {
            // Each flush/recompute writes the derived value exactly once via setDerivedValue, so counting
            // its calls for a given derived key = counting how many times that value was recomputed.
            const countRecomputes = (spy: jest.SpyInstance, derivedKey: string) => spy.mock.calls.filter(([calledKey]) => calledKey === derivedKey).length;

            it('coalesces the dependency changes from a single Onyx.update batch (without dropping any)', async () => {
                // Prime so the derived value is populated and connections are warm.
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${mockReport.reportID}`, mockReport);
                await waitForBatchedUpdates();

                const setDerivedValueSpy = jest.spyOn(OnyxDerivedUtils, 'setDerivedValue');

                // One logical update touching 3 different reportAttributes dependencies at once.
                const updates: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT | typeof ONYXKEYS.COLLECTION.TRANSACTION | typeof ONYXKEYS.COLLECTION.REPORT_METADATA>> = [
                    {
                        onyxMethod: Onyx.METHOD.MERGE_COLLECTION,
                        key: ONYXKEYS.COLLECTION.REPORT,
                        value: {[`${ONYXKEYS.COLLECTION.REPORT}${mockReport.reportID}`]: {reportName: 'Renamed report'}},
                    },
                    {onyxMethod: Onyx.METHOD.MERGE_COLLECTION, key: ONYXKEYS.COLLECTION.TRANSACTION, value: {[`${ONYXKEYS.COLLECTION.TRANSACTION}1`]: createRandomTransaction(1)}},
                    {
                        onyxMethod: Onyx.METHOD.MERGE_COLLECTION,
                        key: ONYXKEYS.COLLECTION.REPORT_METADATA,
                        value: {[`${ONYXKEYS.COLLECTION.REPORT_METADATA}${mockReport.reportID}`]: {isOptimisticReport: false}},
                    },
                ];
                await Onyx.update(updates);
                await waitForBatchedUpdates();

                // Microtask flushing coalesces the changes delivered within a synchronous broadcast burst, so
                // this recomputes fewer times than one-per-changed-dependency (3). We assert it's reduced rather
                // than a brittle exact count, because Onyx.update can span a couple of microtask turns and a
                // microtask flush does not batch across Onyx's async pipeline.
                expect(countRecomputes(setDerivedValueSpy, ONYXKEYS.DERIVED.REPORT_ATTRIBUTES)).toBeLessThan(3);

                // And the coalesced compute must not drop any of the batched changes.
                const derived = await OnyxUtils.get(ONYXKEYS.DERIVED.REPORT_ATTRIBUTES);
                expect(derived?.reports?.[mockReport.reportID]?.reportName).toBe('Renamed report');

                setDerivedValueSpy.mockRestore();
            });

            it('applies every change from separate merges in the same tick without dropping any', async () => {
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${mockReport.reportID}`, mockReport);
                await waitForBatchedUpdates();

                // Separate merges to different dependencies, fired synchronously (not awaited between). Microtask
                // flushing intentionally does NOT batch these into a single recompute — batching across ticks would
                // require deferring the flush past render, reintroducing stale-frame reads. The invariant that must
                // hold is that no update is dropped: every change is reflected in the final derived value.
                Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${mockReport.reportID}`, {reportName: 'Renamed again'});
                Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}1`, createRandomTransaction(1));
                Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_METADATA}${mockReport.reportID}`, {isOptimisticReport: false});
                await waitForBatchedUpdates();

                const derived = await OnyxUtils.get(ONYXKEYS.DERIVED.REPORT_ATTRIBUTES);
                expect(derived?.reports?.[mockReport.reportID]?.reportName).toBe('Renamed again');
            });
        });

        it('should contain both report attributes update when there are report and transaction updates', async () => {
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
            reportAttributes.compute(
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
                ],
                {},
            );
            const reportAttributesComputedValue = reportAttributes.compute(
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
            // Set up initial state with report and personalDetailsList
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
            const initialDerivedReportAttributes = await OnyxUtils.get(ONYXKEYS.DERIVED.REPORT_ATTRIBUTES);

            // Spy on generateReportAttributes - this function should NOT be called
            // when the optimization kicks in and skips the computation
            const generateReportAttributesSpy = jest.spyOn(require('@libs/ReportUtils'), 'generateReportAttributes');

            // Change only the login (not displayName) - this should trigger the optimization
            await Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, {
                '1': {
                    login: 'john.newemail@example.com',
                },
            });
            await waitForBatchedUpdates();

            // The generateReportAttributes function should not have been called
            // because the optimization should have returned early
            expect(generateReportAttributesSpy).not.toHaveBeenCalled();

            // Get the computed value after login change
            const derivedReportAttributesAfterLoginChange = await OnyxUtils.get(ONYXKEYS.DERIVED.REPORT_ATTRIBUTES);

            // And the values should be preserved correctly
            expect(derivedReportAttributesAfterLoginChange).toEqual(initialDerivedReportAttributes);

            generateReportAttributesSpy.mockRestore();
        });

        it('should recompute reportAttributes when personalDetailsList displayName changes', async () => {
            // Set up initial state with report and personalDetailsList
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

            // Get initial computed value reference
            const initialDerivedReportAttributes = await OnyxUtils.get(ONYXKEYS.DERIVED.REPORT_ATTRIBUTES);

            // Change the displayName - this should trigger full recomputation
            await Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, {
                '1': {
                    displayName: 'Jane Doe',
                    firstName: 'Jane',
                },
            });
            await waitForBatchedUpdates();

            // Get the computed value after displayName change
            const derivedReportAttributesAfterDisplayNameChange = await OnyxUtils.get(ONYXKEYS.DERIVED.REPORT_ATTRIBUTES);

            // The computed value should not be the same object (new computation happened)
            expect(derivedReportAttributesAfterDisplayNameChange).not.toBe(initialDerivedReportAttributes);
        });

        it('should only recompute reports that reference the changed accountID when a display name changes', () => {
            // Given two reports owned by different accounts and no saved names
            const reports: OnyxCollection<Report> = {
                [`${ONYXKEYS.COLLECTION.REPORT}ref_report`]: {...mockReport, reportID: 'ref_report', ownerAccountID: 2},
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
            } as unknown as Parameters<typeof reportAttributes.compute>[1];

            reportAttributes.onReset?.();
            // First personal-details compute computes both reports (no prior currentValue) and seeds the baseline.
            const initial = reportAttributes.compute(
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
                ],
                personalDetailsSource,
            );
            // When only account 2's display name changes
            const afterChange = reportAttributes.compute(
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
                ],
                {...personalDetailsSource, currentValue: initial},
            );

            // Then only account 2's report is recomputed; the other is kept by reference
            expect(afterChange.reports.ref_report).not.toBe(initial.reports.ref_report);
            expect(afterChange.reports.unrelated_report).toBe(initial.reports.unrelated_report);
        });

        describe('reportErrors', () => {
            it('returns empty errors when no errors exist', async () => {
                const report = createRandomReport(1, undefined);
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${report.reportID}`, report);
                await waitForBatchedUpdates();

                const derivedReportAttributes = await OnyxUtils.get(ONYXKEYS.DERIVED.REPORT_ATTRIBUTES);
                expect(derivedReportAttributes?.reports[report.reportID].reportErrors).toEqual({});
            });

            it('combines report error fields with report action errors', async () => {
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

                const derivedReportAttributes = await OnyxUtils.get(ONYXKEYS.DERIVED.REPORT_ATTRIBUTES);

                await waitForBatchedUpdates();

                expect(derivedReportAttributes?.reports[report.reportID].reportErrors).toEqual({
                    '1234567890': 'Error message 1',
                    '1234567891': 'Error message 2',
                });
            });

            it('handles multiple error sources', async () => {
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

                const derivedReportAttributes = await OnyxUtils.get(ONYXKEYS.DERIVED.REPORT_ATTRIBUTES);
                expect(derivedReportAttributes?.reports[report.reportID].reportErrors).toEqual({
                    '1234567890': 'Error message 1',
                    '1234567891': 'Error message 2',
                    '1234567892': 'Error message 3',
                    '1234567893': 'Error message 4',
                });
            });

            it('handles empty error objects in sources', async () => {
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

                const derivedReportAttributes = await OnyxUtils.get(ONYXKEYS.DERIVED.REPORT_ATTRIBUTES);
                expect(derivedReportAttributes?.reports[report.reportID].reportErrors).toEqual({
                    '1234567890': 'Error message 1',
                    '1234567891': 'Error message 2',
                });
            });
        });

        describe('RBR handling for support tickets', () => {
            it('does not show a Fix badge for a support ticket error', async () => {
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

                const derivedReportAttributes = await OnyxUtils.get(ONYXKEYS.DERIVED.REPORT_ATTRIBUTES);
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

                // --- Setup ---
                // Set the reports in Onyx.
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${parentReport.reportID}`, parentReport);
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${iouReport.reportID}`, iouReport);
                await waitForBatchedUpdates();

                // --- Assertion 1: Propagation Works ---
                // The parent report should have an error RBR because the child IOU report has an error.
                let derivedReportAttributes = await OnyxUtils.get(ONYXKEYS.DERIVED.REPORT_ATTRIBUTES);
                expect(derivedReportAttributes?.reports[parentReport.reportID].brickRoadStatus).toBe(CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR);

                // --- Action: Resolve Error ---
                // Remove the error from the IOU report. This will trigger a partial update.
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${iouReport.reportID}`, {errorFields: null});
                await waitForBatchedUpdates();

                // --- Assertion 2: RBR is Cleared ---
                // The parent report's RBR should be cleared now that the child's error is gone.
                derivedReportAttributes = await OnyxUtils.get(ONYXKEYS.DERIVED.REPORT_ATTRIBUTES);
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
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${parentReport.reportID}`, {[deletedPreviewAction.reportActionID]: deletedPreviewAction} as ReportActions);
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${parentReport.reportID}`, parentReport);
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${iouReport.reportID}`, iouReport);
                await waitForBatchedUpdates();

                // Then the chat does not show the error, since it has no surface left to fix it from
                let derivedReportAttributes = await OnyxUtils.get(ONYXKEYS.DERIVED.REPORT_ATTRIBUTES);
                expect(derivedReportAttributes?.reports[parentReport.reportID].brickRoadStatus).toBeUndefined();

                // When the preview action is restored
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${parentReport.reportID}`, {[previewAction.reportActionID]: previewAction} as ReportActions);
                await waitForBatchedUpdates();

                // Then the chat shows the child's error
                derivedReportAttributes = await OnyxUtils.get(ONYXKEYS.DERIVED.REPORT_ATTRIBUTES);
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

            it('shows the RBR to the submitter while the report waits on its first approver, and hides it once the report is forwarded', async () => {
                // Given a submitted report with an empty required field, held by the approver the submitter sends reports to
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`, expenseReport);
                await waitForBatchedUpdates();

                // Then the submitter sees the RBR, since they can still fill the field in
                let derivedReportAttributes = await OnyxUtils.get(ONYXKEYS.DERIVED.REPORT_ATTRIBUTES);
                expect(derivedReportAttributes?.reports[expenseReport.reportID]?.brickRoadStatus).toBe(CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR);

                // When the first approver forwards the report to the second approver
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`, {managerID: SECOND_APPROVER_ACCOUNT_ID});
                await waitForBatchedUpdates();

                // Then the RBR is gone, since the submitter can no longer edit the field to fix it
                derivedReportAttributes = await OnyxUtils.get(ONYXKEYS.DERIVED.REPORT_ATTRIBUTES);
                expect(derivedReportAttributes?.reports[expenseReport.reportID]?.brickRoadStatus).toBeUndefined();
            });
        });
    });

    describe('reportTransactionsAndViolations', () => {
        it('keeps a violations-only change for one transaction when coalesced with a transaction change for another', async () => {
            const transactionA: Transaction = {...createRandomTransaction(1), transactionID: 'A', reportID: 'rA', amount: 100};
            const transactionB: Transaction = {...createRandomTransaction(2), transactionID: 'B', reportID: 'rB', amount: 200};

            // Prime so both transactions are tracked and the connections are warm.
            await Onyx.multiSet({
                [`${ONYXKEYS.COLLECTION.TRANSACTION}A` as const]: transactionA,
                [`${ONYXKEYS.COLLECTION.TRANSACTION}B` as const]: transactionB,
            });
            await waitForBatchedUpdates();

            const violation: TransactionViolation = {type: CONST.VIOLATION_TYPES.VIOLATION, name: CONST.VIOLATIONS.MISSING_CATEGORY};

            // One logical update: transaction A changes AND violations change for transaction B.
            const updates: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.TRANSACTION | typeof ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS>> = [
                {onyxMethod: Onyx.METHOD.MERGE_COLLECTION, key: ONYXKEYS.COLLECTION.TRANSACTION, value: {[`${ONYXKEYS.COLLECTION.TRANSACTION}A`]: {amount: 999}}},
                {onyxMethod: Onyx.METHOD.MERGE_COLLECTION, key: ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS, value: {[`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}B`]: [violation]}},
            ];
            await Onyx.update(updates);
            await waitForBatchedUpdates();

            const derived = await OnyxUtils.get(ONYXKEYS.DERIVED.REPORT_TRANSACTIONS_AND_VIOLATIONS);

            // The batched violations change for B must not be dropped...
            expect(derived?.rB?.violations?.[`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}B`]).toEqual([violation]);
            // ...and the transaction change for A must also land.
            expect(derived?.rA?.transactions?.[`${ONYXKEYS.COLLECTION.TRANSACTION}A`]?.amount).toBe(999);
        });
    });

    describe('sortedReportActions', () => {
        it('applies a REPORT change that is coalesced with a REPORT_ACTIONS change for another report', async () => {
            const chatReportID = '10';
            const expenseReportID = '20';
            const parentChatReportID = '30';
            const threadReportID = '40';

            const iouAction = getFakeReportAction(100, {
                actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                childReportID: threadReportID,
                reportID: expenseReportID,
                originalMessage: {IOUTransactionID: 'txn1', type: CONST.IOU.REPORT_ACTION_TYPE.CREATE, amount: 100, currency: 'USD'},
            } as Partial<ReportAction>);

            await Onyx.multiSet({
                [`${ONYXKEYS.COLLECTION.REPORT}${chatReportID}` as const]: createMockReport({reportID: chatReportID, type: CONST.REPORT.TYPE.CHAT}),
                // The expense report starts as a CHAT, so its one-transaction thread does not resolve yet.
                [`${ONYXKEYS.COLLECTION.REPORT}${expenseReportID}` as const]: createMockReport({reportID: expenseReportID, type: CONST.REPORT.TYPE.CHAT, chatReportID: parentChatReportID}),
                [`${ONYXKEYS.COLLECTION.REPORT}${parentChatReportID}` as const]: createMockReport({reportID: parentChatReportID, type: CONST.REPORT.TYPE.CHAT}),
                [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${chatReportID}` as const]: {'1': getFakeReportAction(1, {actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT})},
                [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${expenseReportID}` as const]: {'100': iouAction},
                [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${threadReportID}` as const]: {'200': getFakeReportAction(200, {actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT})},
            });
            await waitForBatchedUpdates();

            // Precondition: while it is a CHAT, no transaction thread is resolved for the report.
            let derived = await OnyxUtils.get(ONYXKEYS.DERIVED.RAM_ONLY_SORTED_REPORT_ACTIONS);
            expect(derived?.transactionThreadIDs?.[expenseReportID]).toBeUndefined();

            // One logical update: flip the report to EXPENSE (a REPORT change that resolves its thread) batched
            // with an unrelated REPORT_ACTIONS change to a different report.
            const updates: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS>> = [
                {onyxMethod: Onyx.METHOD.MERGE_COLLECTION, key: ONYXKEYS.COLLECTION.REPORT, value: {[`${ONYXKEYS.COLLECTION.REPORT}${expenseReportID}`]: {type: CONST.REPORT.TYPE.EXPENSE}}},
                {
                    onyxMethod: Onyx.METHOD.MERGE_COLLECTION,
                    key: ONYXKEYS.COLLECTION.REPORT_ACTIONS,
                    value: {[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${chatReportID}`]: {'2': getFakeReportAction(2, {actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT})}},
                },
            ];
            await Onyx.update(updates);
            await waitForBatchedUpdates();

            // The batched REPORT change must be applied: the expense report's transaction thread now resolves.
            derived = await OnyxUtils.get(ONYXKEYS.DERIVED.RAM_ONLY_SORTED_REPORT_ACTIONS);
            expect(derived?.transactionThreadIDs?.[expenseReportID]).toBe(threadReportID);
        });

        it("recomputes a one-transaction report's last action when only its transaction thread's actions change", async () => {
            const expenseReportID = '20';
            const parentChatReportID = '30';
            const threadReportID = '40';

            const iouAction = getFakeReportAction(100, {
                actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                childReportID: threadReportID,
                reportID: expenseReportID,
                created: '2024-01-01 10:00:00.000',
                originalMessage: {IOUTransactionID: 'txn1', type: CONST.IOU.REPORT_ACTION_TYPE.CREATE, amount: 100, currency: 'USD'},
            });

            // Given a one-transaction expense report whose combined last action comes from its transaction thread
            await Onyx.multiSet({
                [`${ONYXKEYS.COLLECTION.REPORT}${expenseReportID}` as const]: createMockReport({
                    reportID: expenseReportID,
                    type: CONST.REPORT.TYPE.EXPENSE,
                    chatReportID: parentChatReportID,
                }),
                [`${ONYXKEYS.COLLECTION.REPORT}${parentChatReportID}` as const]: createMockReport({reportID: parentChatReportID, type: CONST.REPORT.TYPE.CHAT}),
                [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${expenseReportID}` as const]: {'100': iouAction},
                [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${threadReportID}` as const]: {
                    '200': getFakeReportAction(200, {actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT, created: '2024-01-02 10:00:00.000'}),
                },
            });
            await waitForBatchedUpdates();

            let derived = await OnyxUtils.get(ONYXKEYS.DERIVED.RAM_ONLY_SORTED_REPORT_ACTIONS);
            expect(derived?.transactionThreadIDs?.[expenseReportID]).toBe(threadReportID);
            expect(derived?.lastActions?.[expenseReportID]?.reportActionID).toBe('200');

            // When a newer comment is added to the transaction thread only (the parent's actions are untouched)
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${threadReportID}`, {
                '201': getFakeReportAction(201, {actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT, created: '2024-01-03 10:00:00.000'}),
            });
            await waitForBatchedUpdates();

            // Then the parent's last action is recomputed from the combined actions and picks up the new thread comment
            derived = await OnyxUtils.get(ONYXKEYS.DERIVED.RAM_ONLY_SORTED_REPORT_ACTIONS);
            expect(derived?.lastActions?.[expenseReportID]?.reportActionID).toBe('201');
            expect(derived?.sortedActions?.[expenseReportID]?.at(0)?.reportActionID).toBe('201');
        });

        it('does not rebuild any derived value when only the network time skew changes', async () => {
            // Given computed sorted report actions for a report
            const reportID = '10';
            await Onyx.multiSet({
                [`${ONYXKEYS.COLLECTION.REPORT}${reportID}` as const]: createMockReport({reportID, type: CONST.REPORT.TYPE.CHAT}),
                [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}` as const]: {'1': getFakeReportAction(1, {actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT})},
            });
            await waitForBatchedUpdates();
            const derivedBefore = await OnyxUtils.get(ONYXKEYS.DERIVED.RAM_ONLY_SORTED_REPORT_ACTIONS);
            const startSpanSpy = jest.spyOn(ActiveSpans, 'startSpan');

            // When a server response writes timeSkew
            await Onyx.merge(ONYXKEYS.NETWORK, {timeSkew: 1234});
            await waitForBatchedUpdates();

            // Then only the sorted actions compute, and they keep the same value
            const derivedComputeSpanIDs = startSpanSpy.mock.calls.map(([spanID]) => spanID).filter((spanID) => spanID.startsWith(CONST.TELEMETRY.SPAN_ONYX_DERIVED_COMPUTE));
            expect(derivedComputeSpanIDs).toEqual([`${CONST.TELEMETRY.SPAN_ONYX_DERIVED_COMPUTE}_${ONYXKEYS.DERIVED.RAM_ONLY_SORTED_REPORT_ACTIONS}`]);
            expect(await OnyxUtils.get(ONYXKEYS.DERIVED.RAM_ONLY_SORTED_REPORT_ACTIONS)).toBe(derivedBefore);
            startSpanSpy.mockRestore();
        });

        it('recomputes the one transaction thread when Force offline is toggled', async () => {
            const expenseReportID = '20';
            const parentChatReportID = '30';
            const threadReportID = '40';
            const liveExpense = getFakeReportAction(100, {
                actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                childReportID: threadReportID,
                reportID: expenseReportID,
                originalMessage: {IOUTransactionID: 'txn1', type: CONST.IOU.REPORT_ACTION_TYPE.CREATE, amount: 100, currency: 'USD'},
            });
            const pendingDeleteExpense = getFakeReportAction(101, {
                actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                childReportID: '41',
                reportID: expenseReportID,
                pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE,
                message: [{type: CONST.REPORT.MESSAGE.TYPE.COMMENT, html: '', text: ''}],
                originalMessage: {IOUTransactionID: 'txn2', type: CONST.IOU.REPORT_ACTION_TYPE.CREATE, amount: 200, currency: 'USD'},
            });

            // Given an online report with one live expense and one pending deletion
            await Onyx.multiSet({
                [`${ONYXKEYS.COLLECTION.REPORT}${expenseReportID}` as const]: createMockReport({
                    reportID: expenseReportID,
                    type: CONST.REPORT.TYPE.EXPENSE,
                    chatReportID: parentChatReportID,
                }),
                [`${ONYXKEYS.COLLECTION.REPORT}${parentChatReportID}` as const]: createMockReport({reportID: parentChatReportID, type: CONST.REPORT.TYPE.CHAT}),
                [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${expenseReportID}` as const]: {'100': liveExpense, '101': pendingDeleteExpense},
            });
            await waitForBatchedUpdates();
            let derived = await OnyxUtils.get(ONYXKEYS.DERIVED.RAM_ONLY_SORTED_REPORT_ACTIONS);
            expect(derived?.transactionThreadIDs?.[expenseReportID]).toBe(threadReportID);

            // When Force offline is turned on in the same update as a comment on another report
            const updates: Array<OnyxUpdate<typeof ONYXKEYS.NETWORK | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS>> = [
                {onyxMethod: Onyx.METHOD.MERGE, key: ONYXKEYS.NETWORK, value: {shouldForceOffline: true}},
                {
                    onyxMethod: Onyx.METHOD.MERGE_COLLECTION,
                    key: ONYXKEYS.COLLECTION.REPORT_ACTIONS,
                    value: {[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${parentChatReportID}`]: {'1': getFakeReportAction(1, {actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT})}},
                },
            ];
            await Onyx.update(updates);
            await waitForBatchedUpdates();

            // Then the pending deletion counts, so there is no one transaction thread
            derived = await OnyxUtils.get(ONYXKEYS.DERIVED.RAM_ONLY_SORTED_REPORT_ACTIONS);
            expect(derived?.transactionThreadIDs?.[expenseReportID]).toBeUndefined();

            // When Force offline is turned off again
            await Onyx.merge(ONYXKEYS.NETWORK, {shouldForceOffline: false});
            await waitForBatchedUpdates();

            // Then the live expense's thread is back
            derived = await OnyxUtils.get(ONYXKEYS.DERIVED.RAM_ONLY_SORTED_REPORT_ACTIONS);
            expect(derived?.transactionThreadIDs?.[expenseReportID]).toBe(threadReportID);
        });

        it('rebuilds on the next change when the rebuild for a Force offline toggle threw', async () => {
            const expenseReportID = '20';
            const parentChatReportID = '30';
            const threadReportID = '40';
            const liveExpense = getFakeReportAction(100, {
                actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                childReportID: threadReportID,
                reportID: expenseReportID,
                originalMessage: {IOUTransactionID: 'txn1', type: CONST.IOU.REPORT_ACTION_TYPE.CREATE, amount: 100, currency: 'USD'},
            });
            const pendingDeleteExpense = getFakeReportAction(101, {
                actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                childReportID: '41',
                reportID: expenseReportID,
                pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE,
                message: [{type: CONST.REPORT.MESSAGE.TYPE.COMMENT, html: '', text: ''}],
                originalMessage: {IOUTransactionID: 'txn2', type: CONST.IOU.REPORT_ACTION_TYPE.CREATE, amount: 200, currency: 'USD'},
            });

            // Given an online report with one live expense and one pending deletion
            await Onyx.multiSet({
                [`${ONYXKEYS.COLLECTION.REPORT}${expenseReportID}` as const]: createMockReport({
                    reportID: expenseReportID,
                    type: CONST.REPORT.TYPE.EXPENSE,
                    chatReportID: parentChatReportID,
                }),
                [`${ONYXKEYS.COLLECTION.REPORT}${parentChatReportID}` as const]: createMockReport({reportID: parentChatReportID, type: CONST.REPORT.TYPE.CHAT}),
                [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${expenseReportID}` as const]: {'100': liveExpense, '101': pendingDeleteExpense},
            });
            await waitForBatchedUpdates();

            // When the rebuild for turning on Force offline throws, and a comment then lands on another report
            const getSortedReportActionsSpy = jest.spyOn(ReportActionsUtils, 'getSortedReportActions').mockImplementationOnce(() => {
                throw new Error('compute failed');
            });
            await Onyx.merge(ONYXKEYS.NETWORK, {shouldForceOffline: true});
            await waitForBatchedUpdates();
            getSortedReportActionsSpy.mockRestore();
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${parentChatReportID}`, {'1': getFakeReportAction(1, {actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT})});
            await waitForBatchedUpdates();

            // Then that change rebuilds offline, so there is no one transaction thread
            const derived = await OnyxUtils.get(ONYXKEYS.DERIVED.RAM_ONLY_SORTED_REPORT_ACTIONS);
            expect(derived?.transactionThreadIDs?.[expenseReportID]).toBeUndefined();
        });
    });

    describe('nonPersonalAndWorkspaceCardList', () => {
        beforeAll(async () => {
            // Initialize dependency keys so Onyx.clear() in beforeEach triggers derived value recomputation
            await Onyx.set(ONYXKEYS.CARD_LIST, {});
            await waitForBatchedUpdates();
        });

        it('returns empty object when dependencies are not set', async () => {
            await waitForBatchedUpdates();
            const derivedCardList = await OnyxUtils.get(ONYXKEYS.DERIVED.NON_PERSONAL_AND_WORKSPACE_CARD_LIST);
            expect(derivedCardList).toEqual({});
        });

        it('merges cardList and workspaceCardFeeds when dependencies are set', async () => {
            // Non-personal cards (fundID !== '0') from cardList are kept, workspace cards are always included
            const nonPersonalCard1 = createRandomExpensifyCard(1, {fundID: '123'});
            const nonPersonalCard2 = createRandomExpensifyCard(2, {fundID: '456'});
            const workspaceCard3 = createRandomCompanyCard(3, {bank: 'vcf'});

            await Onyx.set(ONYXKEYS.CARD_LIST, {
                '1': nonPersonalCard1,
                '2': nonPersonalCard2,
            });
            await Onyx.set(`${ONYXKEYS.COLLECTION.WORKSPACE_CARDS_LIST}workspace_123`, {
                '3': workspaceCard3,
            });
            await waitForBatchedUpdates();
            const derivedCardList = await OnyxUtils.get(ONYXKEYS.DERIVED.NON_PERSONAL_AND_WORKSPACE_CARD_LIST);

            expect(derivedCardList).toMatchObject({
                '1': expect.objectContaining({cardID: 1}),
                '2': expect.objectContaining({cardID: 2}),
                '3': expect.objectContaining({cardID: 3}),
            });
        });

        it('filters out personal cards from cardList when dependencies are set', async () => {
            const nonPersonalCard = createRandomExpensifyCard(1, {fundID: '123'});
            const personalCard = createRandomExpensifyCard(2, {fundID: '0'});
            const workspaceCard = createRandomCompanyCard(3, {bank: 'vcf'});

            await Onyx.set(ONYXKEYS.CARD_LIST, {
                '1': nonPersonalCard,
                '2': personalCard,
            });
            await Onyx.set(`${ONYXKEYS.COLLECTION.WORKSPACE_CARDS_LIST}workspace_123`, {
                '3': workspaceCard,
            });
            await waitForBatchedUpdates();
            const derivedCardList = await OnyxUtils.get(ONYXKEYS.DERIVED.NON_PERSONAL_AND_WORKSPACE_CARD_LIST);

            expect(derivedCardList?.['1']).toBeDefined();
            expect(derivedCardList?.['1']).toMatchObject({cardID: 1});
            expect(derivedCardList?.['2']).toBeUndefined();
            expect(derivedCardList?.['3']).toBeDefined();
            expect(derivedCardList?.['3']).toMatchObject({cardID: 3});
        });

        it('handles empty cardList when workspaceCardFeeds are set', async () => {
            const workspaceCard = createRandomCompanyCard(1, {bank: 'vcf'});

            await Onyx.set(ONYXKEYS.CARD_LIST, {});
            await Onyx.set(`${ONYXKEYS.COLLECTION.WORKSPACE_CARDS_LIST}workspace_123`, {
                '1': workspaceCard,
            });
            await waitForBatchedUpdates();
            const derivedCardList = await OnyxUtils.get(ONYXKEYS.DERIVED.NON_PERSONAL_AND_WORKSPACE_CARD_LIST);

            expect(derivedCardList).toMatchObject({
                '1': expect.objectContaining({cardID: 1}),
            });
        });

        it('handles empty workspaceCardFeeds when cardList is set', async () => {
            const nonPersonalCard = createRandomExpensifyCard(1, {fundID: '123'});

            await Onyx.set(ONYXKEYS.CARD_LIST, {
                '1': nonPersonalCard,
            });
            await waitForBatchedUpdates();
            const derivedCardList = await OnyxUtils.get(ONYXKEYS.DERIVED.NON_PERSONAL_AND_WORKSPACE_CARD_LIST);

            expect(derivedCardList).toMatchObject({
                '1': expect.objectContaining({cardID: 1}),
            });
        });

        it('includes cards from multiple workspace feeds when dependencies are set', async () => {
            const card1 = createRandomCompanyCard(1, {bank: 'vcf'});
            const card2 = createRandomCompanyCard(2, {bank: 'stripe'});

            await Onyx.set(ONYXKEYS.CARD_LIST, {});
            await Onyx.set(`${ONYXKEYS.COLLECTION.WORKSPACE_CARDS_LIST}workspace_123`, {
                '1': card1,
            });
            await Onyx.set(`${ONYXKEYS.COLLECTION.WORKSPACE_CARDS_LIST}workspace_456`, {
                '2': card2,
            });
            await waitForBatchedUpdates();
            const derivedCardList = await OnyxUtils.get(ONYXKEYS.DERIVED.NON_PERSONAL_AND_WORKSPACE_CARD_LIST);

            expect(derivedCardList).toMatchObject({
                '1': expect.objectContaining({cardID: 1}),
                '2': expect.objectContaining({cardID: 2}),
            });
        });
    });

    describe('personalAndWorkspaceCardList', () => {
        it('merges cardList and workspaceCardFeeds when dependencies are set', async () => {
            // Non-personal cards (fundID !== '0') from cardList are kept, workspace cards are always included
            const nonPersonalCard1 = createRandomExpensifyCard(1, {fundID: '123'});
            const nonPersonalCard2 = createRandomExpensifyCard(2, {fundID: '456'});
            const personalCard = createRandomExpensifyCard(3, {fundID: '0'});
            const workspaceCard3 = createRandomCompanyCard(4, {bank: 'vcf'});

            await Onyx.set(ONYXKEYS.CARD_LIST, {
                '1': nonPersonalCard1,
                '2': nonPersonalCard2,
                '3': personalCard,
            });
            await Onyx.set(`${ONYXKEYS.COLLECTION.WORKSPACE_CARDS_LIST}workspace_123`, {
                '4': workspaceCard3,
            });
            await waitForBatchedUpdates();
            const derivedCardList = await OnyxUtils.get(ONYXKEYS.DERIVED.PERSONAL_AND_WORKSPACE_CARD_LIST);

            expect(derivedCardList).toMatchObject({
                '1': expect.objectContaining({cardID: 1}),
                '2': expect.objectContaining({cardID: 2}),
                '3': expect.objectContaining({cardID: 3}),
                '4': expect.objectContaining({cardID: 4}),
            });
        });

        it('handles empty cardList when workspaceCardFeeds are set', async () => {
            const workspaceCard = createRandomCompanyCard(1, {bank: 'vcf'});

            await Onyx.set(ONYXKEYS.CARD_LIST, {});
            await Onyx.set(`${ONYXKEYS.COLLECTION.WORKSPACE_CARDS_LIST}workspace_123`, {
                '1': workspaceCard,
            });
            await waitForBatchedUpdates();
            const derivedCardList = await OnyxUtils.get(ONYXKEYS.DERIVED.PERSONAL_AND_WORKSPACE_CARD_LIST);

            expect(derivedCardList).toMatchObject({
                '1': expect.objectContaining({cardID: 1}),
            });
        });

        it('handles empty workspaceCardFeeds when cardList is set', async () => {
            const nonPersonalCard = createRandomExpensifyCard(1, {fundID: '123'});

            await Onyx.set(ONYXKEYS.CARD_LIST, {
                '1': nonPersonalCard,
            });
            await waitForBatchedUpdates();
            const derivedCardList = await OnyxUtils.get(ONYXKEYS.DERIVED.PERSONAL_AND_WORKSPACE_CARD_LIST);

            expect(derivedCardList).toMatchObject({
                '1': expect.objectContaining({cardID: 1}),
            });
        });

        it('includes cards from multiple workspace feeds when dependencies are set', async () => {
            const card1 = createRandomCompanyCard(1, {bank: 'vcf'});
            const card2 = createRandomCompanyCard(2, {bank: 'stripe'});

            await Onyx.set(ONYXKEYS.CARD_LIST, {});
            await Onyx.set(`${ONYXKEYS.COLLECTION.WORKSPACE_CARDS_LIST}workspace_123`, {
                '1': card1,
            });
            await Onyx.set(`${ONYXKEYS.COLLECTION.WORKSPACE_CARDS_LIST}workspace_456`, {
                '2': card2,
            });
            await waitForBatchedUpdates();
            const derivedCardList = await OnyxUtils.get(ONYXKEYS.DERIVED.PERSONAL_AND_WORKSPACE_CARD_LIST);

            expect(derivedCardList).toMatchObject({
                '1': expect.objectContaining({cardID: 1}),
                '2': expect.objectContaining({cardID: 2}),
            });
        });
    });

    describe('skipping the write when compute returns the current value', () => {
        beforeEach(async () => {
            jest.restoreAllMocks();
            await Onyx.set(ONYXKEYS.PERSONAL_DETAILS_LIST, PERSONAL_DETAILS);
            await waitForBatchedUpdates();
        });

        it('should not write to Onyx when compute returns the current value', async () => {
            // Given the guide accountIDs have been computed and stored
            const setDerivedValueSpy = jest.spyOn(OnyxDerivedUtils, 'setDerivedValue');

            // When a member is renamed, which recomputes the guides to the value already held
            await Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, {[MEMBER_ACCOUNT_ID]: {displayName: 'Renamed member'}});
            await waitForBatchedUpdates();

            // Then nothing is written, so subscribers aren't notified and the value isn't rewritten to disk
            expect(getGuideWrites(setDerivedValueSpy)).toHaveLength(0);
            expect(await getOnyxValue(ONYXKEYS.DERIVED.GUIDE_ACCOUNT_IDS)).toEqual([GUIDE_ACCOUNT_ID]);
        });

        it('should still end the compute span when the write is skipped', async () => {
            // Given the compute span is observed
            const endSpanSpy = jest.spyOn(ActiveSpans, 'endSpan');

            // When a recompute returns the current value and skips the write
            await Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, {[MEMBER_ACCOUNT_ID]: {displayName: 'Renamed member'}});
            await waitForBatchedUpdates();

            // Then the early return still goes through finally, so no compute span is left open
            expect(endSpanSpy).toHaveBeenCalledWith(`${CONST.TELEMETRY.SPAN_ONYX_DERIVED_COMPUTE}_${ONYXKEYS.DERIVED.GUIDE_ACCOUNT_IDS}`);
        });

        it('should rewrite the value after Onyx.clear', async () => {
            // Given the guide accountIDs are stored and Onyx is then cleared, as on sign-out
            await Onyx.clear();
            await waitForBatchedUpdates();
            const setDerivedValueSpy = jest.spyOn(OnyxDerivedUtils, 'setDerivedValue');

            // When the same personal details come back, as on signing in again
            await Onyx.set(ONYXKEYS.PERSONAL_DETAILS_LIST, PERSONAL_DETAILS);
            await waitForBatchedUpdates();

            // Then the engine writes the value again instead of treating the pre-clear value as current
            expect(getGuideWrites(setDerivedValueSpy).length).toBeGreaterThan(0);
            expect(await getOnyxValue(ONYXKEYS.DERIVED.GUIDE_ACCOUNT_IDS)).toEqual([GUIDE_ACCOUNT_ID]);
        });

        it('should restore derived keys after a clear that keeps PERSONAL_DETAILS_LIST', async () => {
            // Given the derived keys are computed, and Onyx is cleared with the keep list the delegate switch uses.
            // A preserved dependency is never notified, so the engine never resets and keeps the pre-clear value,
            // while Onyx drops the derived keys because they are not preserved.
            await Onyx.clear(KEYS_TO_PRESERVE_DELEGATE_ACCESS);
            await waitForBatchedUpdates();

            // When a personal details write changes a name but no login, as OpenApp does on return
            await Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, {[MEMBER_ACCOUNT_ID]: {displayName: 'Renamed member'}});
            await waitForBatchedUpdates();

            // Then both derived keys are written again rather than staying empty until a login set changes
            expect(await getOnyxValue(ONYXKEYS.DERIVED.LOGIN_TO_ACCOUNT_ID_MAP)).toEqual({
                [`guide@${CONST.EMAIL.GUIDES_DOMAIN}`]: GUIDE_ACCOUNT_ID,
                'member@example.com': MEMBER_ACCOUNT_ID,
            });
            expect(await getOnyxValue(ONYXKEYS.DERIVED.GUIDE_ACCOUNT_IDS)).toEqual([GUIDE_ACCOUNT_ID]);
        });
    });

    describe('consumers without a selector on PERSONAL_DETAILS_LIST writes', () => {
        beforeAll(async () => {
            await IntlStore.load(CONST.LOCALES.EN);
        });

        beforeEach(async () => {
            await act(async () => {
                await Onyx.set(ONYXKEYS.RAM_ONLY_ARE_TRANSLATIONS_LOADING, false);
                await Onyx.set(ONYXKEYS.PERSONAL_DETAILS_LIST, PERSONAL_DETAILS);
            });
            await waitForBatchedUpdatesWithAct();
        });

        it.each(KEYS_READ_WITHOUT_SELECTOR)('should keep the %s reference when an unrelated personal detail changes', async (key) => {
            // Given a component that reads the derived value without a selector, the way 10 App sites do
            const {hook, getRenderCount} = renderHookWithoutSelector(key);
            await waitForBatchedUpdatesWithAct();
            const [valueBefore] = hook.result.current;
            const rendersBefore = getRenderCount();

            // When a member renames themselves, which leaves both derived values with the same content
            await act(async () => {
                await Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, {[MEMBER_ACCOUNT_ID]: {displayName: 'Renamed member'}});
            });
            await waitForBatchedUpdatesWithAct();

            // Then the engine's fresh but equal result must not reach the consumer as a new reference or a re-render
            expect(hook.result.current[0]).toBe(valueBefore);
            expect(getRenderCount()).toBe(rendersBefore);
        });

        it('should return new guide accountIDs when a guide is added', async () => {
            // Given a consumer of the guide accountIDs
            const {hook} = renderHookWithoutSelector(ONYXKEYS.DERIVED.GUIDE_ACCOUNT_IDS);
            await waitForBatchedUpdatesWithAct();
            const [valueBefore] = hook.result.current;

            // When a second guide's personal details arrive
            await act(async () => {
                await Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, {
                    [NEW_GUIDE_ACCOUNT_ID]: {accountID: NEW_GUIDE_ACCOUNT_ID, login: `new.guide@${CONST.EMAIL.GUIDES_DOMAIN}`},
                });
            });
            await waitForBatchedUpdatesWithAct();

            // Then the consumer sees the change, so the stability check above is not passing on a frozen value
            expect(hook.result.current[0]).not.toBe(valueBefore);
            expect(hook.result.current[0]).toEqual([GUIDE_ACCOUNT_ID, NEW_GUIDE_ACCOUNT_ID]);
        });

        it('should return a new login map when a login is added', async () => {
            // Given a consumer of the login to accountID map
            const {hook} = renderHookWithoutSelector(ONYXKEYS.DERIVED.LOGIN_TO_ACCOUNT_ID_MAP);
            await waitForBatchedUpdatesWithAct();
            const [valueBefore] = hook.result.current;

            // When a new member's personal details arrive
            await act(async () => {
                await Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, {
                    [NEW_MEMBER_ACCOUNT_ID]: {accountID: NEW_MEMBER_ACCOUNT_ID, login: 'new.member@example.com'},
                });
            });
            await waitForBatchedUpdatesWithAct();

            // Then the consumer sees the new login
            expect(hook.result.current[0]).not.toBe(valueBefore);
            expect(hook.result.current[0]?.['new.member@example.com']).toBe(NEW_MEMBER_ACCOUNT_ID);
        });
    });

    describe('consumers without a selector on REPORT writes', () => {
        const CHAT_REPORT_ID = '100';
        const EXPENSE_REPORT_ID = '200';
        const POLICY_ID = 'policy1';

        beforeAll(async () => {
            await IntlStore.load(CONST.LOCALES.EN);
        });

        beforeEach(async () => {
            await act(async () => {
                await Onyx.set(ONYXKEYS.RAM_ONLY_ARE_TRANSLATIONS_LOADING, false);
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${CHAT_REPORT_ID}`, {
                    ...createRandomReport(Number(CHAT_REPORT_ID)),
                    type: CONST.REPORT.TYPE.CHAT,
                    policyID: undefined,
                });
            });
            await waitForBatchedUpdatesWithAct();
        });

        it('should keep the outstanding reports reference when a report with no outstanding expenses changes', async () => {
            // Given a component that reads the derived value without a selector, the way 10 App sites do, on an
            // account with no outstanding expense reports so every compute produces an equal but fresh empty object
            const {hook, getRenderCount} = renderHookWithoutSelector(ONYXKEYS.DERIVED.OUTSTANDING_REPORTS_BY_POLICY_ID);
            await waitForBatchedUpdatesWithAct();
            const [valueBefore] = hook.result.current;
            const rendersBefore = getRenderCount();

            // When chat reports are written, which the derived value does not list
            await act(async () => {
                for (let i = 0; i < 5; i++) {
                    await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${CHAT_REPORT_ID}`, {lastMessageText: `message ${i}`});
                }
            });
            await waitForBatchedUpdatesWithAct();

            // Then the engine's fresh but equal result must not reach the consumer as a new reference or a re-render
            expect(hook.result.current[0]).toBe(valueBefore);
            expect(getRenderCount()).toBe(rendersBefore);
        });

        it('should return new outstanding reports when an outstanding expense report arrives', async () => {
            // Given a consumer of the outstanding reports
            const {hook} = renderHookWithoutSelector(ONYXKEYS.DERIVED.OUTSTANDING_REPORTS_BY_POLICY_ID);
            await waitForBatchedUpdatesWithAct();
            const [valueBefore] = hook.result.current;

            // When an open expense report on a workspace arrives
            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${EXPENSE_REPORT_ID}`, {
                    reportID: EXPENSE_REPORT_ID,
                    type: CONST.REPORT.TYPE.EXPENSE,
                    policyID: POLICY_ID,
                    stateNum: CONST.REPORT.STATE_NUM.OPEN,
                });
            });
            await waitForBatchedUpdatesWithAct();

            // Then the consumer sees the change, so the stability check above is not passing on a frozen value
            expect(hook.result.current[0]).not.toBe(valueBefore);
            expect(hook.result.current[0]?.[POLICY_ID]?.[`${ONYXKEYS.COLLECTION.REPORT}${EXPENSE_REPORT_ID}`]).toBeTruthy();
        });
    });
});

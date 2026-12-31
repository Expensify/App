/* eslint-disable @typescript-eslint/no-unsafe-assignment */
import {waitFor} from '@testing-library/react-native';

import type {SearchQueryJSON} from '@components/Search/types';

import {detachReceipt, replaceReceipt, setMoneyRequestReceipt} from '@libs/actions/IOU/Receipt';
import initOnyxDerivedValues from '@libs/actions/OnyxDerived';
import {addComment} from '@libs/actions/Report';
import {WRITE_COMMANDS} from '@libs/API/types';
import DateUtils from '@libs/DateUtils';
import {flush as flushSequentialQueue, waitForIdle} from '@libs/Network/SequentialQueue';
import type * as PolicyUtils from '@libs/PolicyUtils';

import {clear as clearPersistedRequests, getAll as getAllPersistedRequests} from '@userActions/PersistedRequests';

import CONST from '@src/CONST';
import OnyxUpdateManager from '@src/libs/actions/OnyxUpdateManager';
import * as API from '@src/libs/API';
import * as SearchQueryUtils from '@src/libs/SearchQueryUtils';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Policy, SearchResults} from '@src/types/onyx';
import type {AnyRequest} from '@src/types/onyx/Request';
import type Transaction from '@src/types/onyx/Transaction';
import type {ReceiptError} from '@src/types/onyx/Transaction';

import type {OnyxEntry} from 'react-native-onyx';

import Onyx from 'react-native-onyx';

import type {MockFetch} from '../../utils/TestHelper';

import createRandomPolicy from '../../utils/collections/policies';
import createRandomPolicyTags from '../../utils/collections/policyTags';
import {createRandomReport} from '../../utils/collections/reports';
import createRandomTransaction from '../../utils/collections/transaction';
import createMock from '../../utils/createMock';
import getOnyxValue from '../../utils/getOnyxValue';
import {expectAPICommandToHaveBeenCalled, getGlobalFetchMock, getRequiredOnyxUpdate, getRequiredOnyxUpdates, getRequiredWriteCall} from '../../utils/TestHelper';
import waitForBatchedUpdates from '../../utils/waitForBatchedUpdates';

jest.mock('@src/libs/Navigation/Navigation', () => ({
    navigate: jest.fn(),
    dismissModal: jest.fn(),
    dismissModalWithReport: jest.fn(),
    goBack: jest.fn(),
    getTopmostReportId: jest.fn(() => '23423423'),
    setNavigationActionToMicrotaskQueue: jest.fn(),
    removeScreenByKey: jest.fn(),
    isNavigationReady: jest.fn(() => Promise.resolve()),
    getReportRouteByID: jest.fn(),
    getActiveRouteWithoutParams: jest.fn(),
    getActiveRoute: jest.fn(),
    navigationRef: {
        getRootState: jest.fn(),
    },
}));

jest.mock('@react-navigation/native');

jest.mock('@libs/Navigation/helpers/isSearchTopmostFullScreenRoute', () => jest.fn());

jest.mock('@libs/PolicyUtils', () => ({
    ...jest.requireActual<typeof PolicyUtils>('@libs/PolicyUtils'),
    isPaidGroupPolicy: jest.fn().mockReturnValue(true),
    isPolicyOwner: jest.fn().mockImplementation((policy?: OnyxEntry<Policy>, currentUserAccountID?: number) => !!currentUserAccountID && policy?.ownerAccountID === currentUserAccountID),
}));

const RORY_EMAIL = 'rory@expensifail.com';
const RORY_ACCOUNT_ID = 3;

type ReceiptAuditAction = {
    reportActionID: string;
    created: string;
    originalMessage: {receiptAdded?: boolean; receiptRemoved?: boolean};
};

/** Narrows the untyped values of an Onyx report actions update, so the audit actions can be inspected field by field. */
function isReceiptAuditAction(action: unknown): action is ReceiptAuditAction {
    return typeof action === 'object' && action !== null && 'originalMessage' in action;
}

OnyxUpdateManager();

describe('actions/IOU/Receipt', () => {
    beforeAll(() => {
        Onyx.init({
            keys: ONYXKEYS,
            initialKeyStates: {
                [ONYXKEYS.SESSION]: {accountID: RORY_ACCOUNT_ID, email: RORY_EMAIL},
                [ONYXKEYS.PERSONAL_DETAILS_LIST]: {[RORY_ACCOUNT_ID]: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL}},
            },
        });
        initOnyxDerivedValues();
    });

    beforeEach(() => {
        global.fetch = getGlobalFetchMock();
        return Onyx.clear().then(waitForBatchedUpdates);
    });

    afterEach(() => {
        jest.mocked(global.fetch).mockClear();
    });

    describe('replaceReceipt', () => {
        const snapshotHash = 918273645;
        const source = 'test';
        const policyID = 'replaceReceiptPolicyID';

        let transactionID: string;
        const OLD_RECEIPT = {source: 'old.jpg', state: CONST.IOU.RECEIPT_STATE.OPEN, filename: 'old.jpg'};

        const createFile = () => {
            const file = new File([new Blob(['test'])], 'test.jpg', {type: 'image/jpeg'});
            file.source = 'test';
            return file;
        };

        const setupTransactionWithSnapshot = async (id: string, transactionData: Record<string, unknown> = {}) => {
            const transaction = {...createRandomTransaction(Number(id)), ...transactionData};
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${id}`, transaction);
            await Onyx.set(`${ONYXKEYS.COLLECTION.SNAPSHOT}${snapshotHash}`, {
                // @ts-expect-error: Allow partial record in snapshot update
                data: {
                    [`${ONYXKEYS.COLLECTION.TRANSACTION}${id}`]: transaction,
                },
            });
            await waitForBatchedUpdates();
            return transaction;
        };

        const getUpdatedTransaction = async (id: string) => {
            return new Promise<OnyxEntry<Transaction>>((resolve) => {
                const connection = Onyx.connect({
                    key: ONYXKEYS.COLLECTION.TRANSACTION,
                    callback: (transactions) => {
                        connection.unsubscribe();
                        resolve(transactions[`${ONYXKEYS.COLLECTION.TRANSACTION}${id}`]);
                    },
                });
            });
        };

        const getSearchSnapshot = async (hash: number): Promise<OnyxEntry<SearchResults>> => {
            const snapshots = await getOnyxValue(ONYXKEYS.COLLECTION.SNAPSHOT);
            return snapshots?.[`${ONYXKEYS.COLLECTION.SNAPSHOT}${hash}`];
        };

        let getCurrentSearchQueryJSONSpy: jest.SpyInstance;

        const mockApiWrite = () => {
            return jest.spyOn(API, 'write').mockImplementation(jest.fn());
        };

        beforeEach(() => {
            // Transaction IDs are converted to numbers by the test fixture. Keep this value
            // within JavaScript's safe integer range so the transaction data and its Onyx key
            // continue to refer to the same ID.
            transactionID = Date.now().toString();
            getCurrentSearchQueryJSONSpy = jest.spyOn(SearchQueryUtils, 'getCurrentSearchQueryJSON').mockReturnValue(createMock<SearchQueryJSON>({hash: snapshotHash}));
        });

        afterEach(() => {
            getCurrentSearchQueryJSONSpy.mockRestore();
        });

        it('should do nothing when file is undefined', async () => {
            // Given a transaction with an existing receipt
            const transaction = await setupTransactionWithSnapshot(transactionID, {receipt: {source: 'original.jpg'}});

            // When replaceReceipt is called without a file
            replaceReceipt({
                transaction,
                file: undefined,
                source,
                transactionPolicy: undefined,
                transactionPolicyTagList: undefined,
                transactionReport: undefined,
                isVendorMatchingBetaEnabled: false,
                delegateAccountID: undefined,
                currentUserPersonalDetails: {accountID: RORY_ACCOUNT_ID, email: RORY_EMAIL},
                transactionThreadReport: undefined,
            });
            await waitForBatchedUpdates();

            // Then the receipt source remains unchanged
            const updatedTransaction = await getUpdatedTransaction(transactionID);
            expect(updatedTransaction?.receipt?.source).toBe('original.jpg');
        });

        it('should replace the receipt of the transaction', async () => {
            // Given a transaction with an existing receipt
            const transaction = await setupTransactionWithSnapshot(transactionID, {receipt: {source: 'test1'}});

            // When replaceReceipt is called with a new file
            replaceReceipt({
                transaction,
                file: createFile(),
                source,
                transactionPolicy: undefined,
                transactionPolicyTagList: undefined,
                transactionReport: undefined,
                isVendorMatchingBetaEnabled: false,
                delegateAccountID: undefined,
                currentUserPersonalDetails: {accountID: RORY_ACCOUNT_ID, email: RORY_EMAIL},
                transactionThreadReport: undefined,
            });
            await waitForBatchedUpdates();

            // Then both the transaction and its snapshot entry reflect the new receipt
            const updatedTransaction = await getUpdatedTransaction(transactionID);
            expect(updatedTransaction?.receipt?.source).toBe(source);
            expect(updatedTransaction?.receipt?.state).toBe(CONST.IOU.RECEIPT_STATE.OPEN);

            const updatedSnapshot = await getSearchSnapshot(snapshotHash);
            expect(updatedSnapshot?.data?.[`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`]?.receipt?.source).toBe(source);
            expect(updatedSnapshot?.data?.[`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`]?.receipt?.state).toBe(CONST.IOU.RECEIPT_STATE.OPEN);
        });

        it('should clear the scan error when the receipt is replaced', async () => {
            // Given a moved expense whose receipt carries a skipped-scan message, keyed by the microsecond timestamp the backend uses
            const scanErrorTimestamp = '1737000000000000';
            const transaction = await setupTransactionWithSnapshot(transactionID, {receipt: {source: 'test1'}, errorFields: {scan: {[scanErrorTimestamp]: 'Receipt not scanned'}}});

            // When replaceReceipt is called with a new file that starts its own scan
            replaceReceipt({
                transaction,
                file: createFile(),
                source,
                transactionPolicy: undefined,
                transactionPolicyTagList: undefined,
                transactionReport: undefined,
                isVendorMatchingBetaEnabled: false,
                delegateAccountID: undefined,
                currentUserPersonalDetails: {accountID: RORY_ACCOUNT_ID, email: RORY_EMAIL},
                transactionThreadReport: undefined,
            });
            await waitForBatchedUpdates();

            // Then the stale scan message is gone so it cannot look like it applies to the new receipt
            const updatedTransaction = await getUpdatedTransaction(transactionID);
            expect(updatedTransaction?.errorFields?.scan).toBeFalsy();
        });

        it('should keep the scan error when the receipt is only cropped or rotated', async () => {
            // Given a moved expense with a skipped-scan message
            const writeSpy = mockApiWrite();
            const scanErrorTimestamp = '1737000000000000';
            const scanError = {[scanErrorTimestamp]: 'Receipt not scanned'};
            const transaction = await setupTransactionWithSnapshot(transactionID, {receipt: {source: 'test1'}, errorFields: {scan: scanError}});

            try {
                // When the same receipt is replaced by a crop or rotate, which starts no new scan
                replaceReceipt({
                    transaction,
                    file: createFile(),
                    source,
                    isSameReceipt: true,
                    transactionPolicy: undefined,
                    transactionPolicyTagList: undefined,
                    transactionReport: undefined,
                    isVendorMatchingBetaEnabled: false,
                    delegateAccountID: undefined,
                    currentUserPersonalDetails: {accountID: RORY_ACCOUNT_ID, email: RORY_EMAIL},
                    transactionThreadReport: undefined,
                });
                await waitForBatchedUpdates();

                // Then the scan warning is left untouched, since it still describes the same receipt
                const [, , onyxData] = getRequiredWriteCall(writeSpy.mock.calls, 0);
                const transactionOptimistic = getRequiredOnyxUpdate(onyxData, 'optimisticData', `${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, Onyx.METHOD.MERGE, true);
                expect(transactionOptimistic.value.errorFields).toBeUndefined();
            } finally {
                writeSpy.mockRestore();
            }
        });

        it('should keep the scan error cleared on success', async () => {
            // Given a moved expense whose receipt carries a skipped-scan message
            const writeSpy = mockApiWrite();
            const scanErrorTimestamp = '1737000000000000';
            const transaction = await setupTransactionWithSnapshot(transactionID, {receipt: {source: 'test1'}, errorFields: {scan: {[scanErrorTimestamp]: 'Receipt not scanned'}}});

            try {
                // When the receipt is replaced
                replaceReceipt({
                    transaction,
                    file: createFile(),
                    source,
                    transactionPolicy: undefined,
                    transactionPolicyTagList: undefined,
                    transactionReport: undefined,
                    isVendorMatchingBetaEnabled: false,
                    delegateAccountID: undefined,
                    currentUserPersonalDetails: {accountID: RORY_ACCOUNT_ID, email: RORY_EMAIL},
                    transactionThreadReport: undefined,
                });
                await waitForBatchedUpdates();

                // Then the successData clears it again, so a queued move that re-applies it before this replacement flushes cannot resurrect it
                const [, , onyxData] = getRequiredWriteCall(writeSpy.mock.calls, 0);
                const transactionSuccess = getRequiredOnyxUpdate(onyxData, 'successData', `${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, Onyx.METHOD.MERGE, true);
                expect(transactionSuccess.value.errorFields).toEqual({scan: null});
            } finally {
                writeSpy.mockRestore();
            }
        });

        it('should preserve receipt state when state is provided', async () => {
            // Given a transaction with a receipt in SCAN_READY state
            const transaction = await setupTransactionWithSnapshot(transactionID, {receipt: {source: 'test1', state: CONST.IOU.RECEIPT_STATE.SCAN_READY}});

            // When replaceReceipt is called with the same state explicitly passed
            replaceReceipt({
                isVendorMatchingBetaEnabled: false,
                transaction,
                file: createFile(),
                source,
                state: CONST.IOU.RECEIPT_STATE.SCAN_READY,
                transactionPolicy: undefined,
                transactionPolicyTagList: undefined,
                transactionReport: undefined,
                delegateAccountID: undefined,
                currentUserPersonalDetails: {accountID: RORY_ACCOUNT_ID, email: RORY_EMAIL},
                transactionThreadReport: undefined,
            });
            await waitForBatchedUpdates();

            // Then the new receipt retains the provided state instead of falling back to OPEN
            const updatedTransaction = await getUpdatedTransaction(transactionID);
            expect(updatedTransaction?.receipt?.source).toBe(source);
            expect(updatedTransaction?.receipt?.state).toBe(CONST.IOU.RECEIPT_STATE.SCAN_READY);

            const updatedSnapshot = await getSearchSnapshot(snapshotHash);
            expect(updatedSnapshot?.data?.[`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`]?.receipt?.source).toBe(source);
            expect(updatedSnapshot?.data?.[`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`]?.receipt?.state).toBe(CONST.IOU.RECEIPT_STATE.SCAN_READY);
        });

        it('should optimistically set receipt state to SCAN_READY when replacing a failed scan placeholder', async () => {
            // Given a transaction whose receipt is SCAN_FAILED and whose amount has never been filled in
            const transaction = await setupTransactionWithSnapshot(transactionID, {
                receipt: {source: 'failed.jpg', state: CONST.IOU.RECEIPT_STATE.SCAN_FAILED, filename: 'failed.jpg'},
                iouRequestType: CONST.IOU.REQUEST_TYPE.SCAN,
                amount: 0,
                modifiedAmount: undefined,
                isAmountSet: false,
            });

            // When replaceReceipt is called without an explicit state and not as a crop/rotate
            replaceReceipt({
                transaction,
                file: createFile(),
                source,
                transactionPolicy: undefined,
                transactionPolicyTagList: undefined,
                transactionReport: undefined,
                isVendorMatchingBetaEnabled: false,
                delegateAccountID: undefined,
                currentUserPersonalDetails: {accountID: RORY_ACCOUNT_ID, email: RORY_EMAIL},
                transactionThreadReport: undefined,
            });
            await waitForBatchedUpdates();

            // Then the optimistic state is SCAN_READY, mirroring the backend upgrade so the UI shows "Scanning" instead of 0.00
            const updatedTransaction = await getUpdatedTransaction(transactionID);
            expect(updatedTransaction?.receipt?.source).toBe(source);
            expect(updatedTransaction?.receipt?.state).toBe(CONST.IOU.RECEIPT_STATE.SCAN_READY);
        });

        it('should keep optimistic state OPEN on failed scan replacement when the user has already entered an amount', async () => {
            // Given a transaction whose receipt is SCAN_FAILED but whose amount the user has already confirmed
            const transaction = await setupTransactionWithSnapshot(transactionID, {
                receipt: {source: 'failed.jpg', state: CONST.IOU.RECEIPT_STATE.SCAN_FAILED, filename: 'failed.jpg'},
                iouRequestType: CONST.IOU.REQUEST_TYPE.SCAN,
                amount: 0,
                modifiedAmount: 1234,
                isAmountSet: true,
            });

            // When replaceReceipt is called
            replaceReceipt({
                transaction,
                file: createFile(),
                source,
                transactionPolicy: undefined,
                transactionPolicyTagList: undefined,
                transactionReport: undefined,
                isVendorMatchingBetaEnabled: false,
                delegateAccountID: undefined,
                currentUserPersonalDetails: {accountID: RORY_ACCOUNT_ID, email: RORY_EMAIL},
                transactionThreadReport: undefined,
            });
            await waitForBatchedUpdates();

            // Then the optimistic state stays OPEN so re-scanning does not overwrite the user's confirmed amount
            const updatedTransaction = await getUpdatedTransaction(transactionID);
            expect(updatedTransaction?.receipt?.state).toBe(CONST.IOU.RECEIPT_STATE.OPEN);
        });

        it('should add receipt if it does not exist', async () => {
            // Given a transaction with no receipt
            const transaction = await setupTransactionWithSnapshot(transactionID, {receipt: null});

            // When replaceReceipt is called
            replaceReceipt({
                transaction,
                file: createFile(),
                source,
                transactionPolicy: undefined,
                transactionPolicyTagList: undefined,
                transactionReport: undefined,
                isVendorMatchingBetaEnabled: false,
                delegateAccountID: undefined,
                currentUserPersonalDetails: {accountID: RORY_ACCOUNT_ID, email: RORY_EMAIL},
                transactionThreadReport: undefined,
            });
            await waitForBatchedUpdates();

            // Then the receipt is created with the new source on both the transaction and snapshot
            const updatedTransaction = await getUpdatedTransaction(transactionID);
            expect(updatedTransaction?.receipt?.source).toBe(source);

            await waitFor(async () => {
                const updatedSnapshot = await getSearchSnapshot(snapshotHash);
                expect(updatedSnapshot?.data?.[`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`]?.receipt?.source).toBe(source);
            });
        });

        it('should clear the previous reservation dates when a new receipt replaces the old one', async () => {
            // Given an expense whose SmartScanned hotel receipt has reservation dates
            const transaction = await setupTransactionWithSnapshot(transactionID, {
                receipt: {...OLD_RECEIPT, hotelReservationStartDate: '2026-10-01', hotelReservationEndDate: '2026-10-04'},
            });

            // When the user replaces it with a different receipt
            replaceReceipt({
                transaction,
                file: createFile(),
                source,
                transactionPolicy: undefined,
                transactionPolicyTagList: undefined,
                transactionReport: undefined,
                isVendorMatchingBetaEnabled: false,
                delegateAccountID: undefined,
                currentUserPersonalDetails: {accountID: RORY_ACCOUNT_ID, email: RORY_EMAIL},
                transactionThreadReport: undefined,
            });
            await waitForBatchedUpdates();

            // Then the old dates are gone, so the per-night limit check and hint don't use them for the new receipt
            const updatedTransaction = await getUpdatedTransaction(transactionID);
            expect(updatedTransaction?.receipt?.hotelReservationStartDate).toBeUndefined();
            expect(updatedTransaction?.receipt?.hotelReservationEndDate).toBeUndefined();
        });

        it('should keep the reservation dates when the same receipt is cropped or rotated', async () => {
            // Given an expense whose SmartScanned hotel receipt has reservation dates
            const transaction = await setupTransactionWithSnapshot(transactionID, {
                receipt: {...OLD_RECEIPT, hotelReservationStartDate: '2026-10-01', hotelReservationEndDate: '2026-10-04'},
            });

            // When the user crops or rotates that receipt
            replaceReceipt({
                transaction,
                file: createFile(),
                source,
                isSameReceipt: true,
                transactionPolicy: undefined,
                transactionPolicyTagList: undefined,
                transactionReport: undefined,
                isVendorMatchingBetaEnabled: false,
                delegateAccountID: undefined,
                currentUserPersonalDetails: {accountID: RORY_ACCOUNT_ID, email: RORY_EMAIL},
                transactionThreadReport: undefined,
            });
            await waitForBatchedUpdates();

            // Then the dates stay, because the receipt is still the same stay
            const updatedTransaction = await getUpdatedTransaction(transactionID);
            expect(updatedTransaction?.receipt?.hotelReservationStartDate).toBe('2026-10-01');
            expect(updatedTransaction?.receipt?.hotelReservationEndDate).toBe('2026-10-04');
        });

        it('should optimistically set pending field for receipt', async () => {
            // Given a transaction with an existing receipt
            const writeSpy = mockApiWrite();
            const transaction = await setupTransactionWithSnapshot(transactionID, {receipt: OLD_RECEIPT});

            try {
                // When replaceReceipt is called
                replaceReceipt({
                    transaction,
                    file: createFile(),
                    source,
                    transactionPolicy: undefined,
                    transactionPolicyTagList: undefined,
                    transactionReport: undefined,
                    isVendorMatchingBetaEnabled: false,
                    delegateAccountID: undefined,
                    currentUserPersonalDetails: {accountID: RORY_ACCOUNT_ID, email: RORY_EMAIL},
                    transactionThreadReport: undefined,
                });
                await waitForBatchedUpdates();

                // Then the optimisticData marks the receipt field as pending UPDATE
                const [, , onyxData] = getRequiredWriteCall(writeSpy.mock.calls, 0);
                const transactionOptimistic = getRequiredOnyxUpdate(onyxData, 'optimisticData', `${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, Onyx.METHOD.MERGE, true);
                expect(transactionOptimistic.value).toEqual(
                    expect.objectContaining({
                        receipt: expect.objectContaining({source, state: CONST.IOU.RECEIPT_STATE.OPEN}),
                        pendingFields: {receipt: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE},
                    }),
                );
            } finally {
                writeSpy.mockRestore();
            }
        });

        it('should call API.write with REPLACE_RECEIPT command and correct params', async () => {
            // Given a transaction with an existing receipt
            const writeSpy = mockApiWrite();
            const transaction = await setupTransactionWithSnapshot(transactionID, {receipt: OLD_RECEIPT});

            try {
                // When replaceReceipt is called
                replaceReceipt({
                    transaction,
                    file: createFile(),
                    source,
                    transactionPolicy: undefined,
                    transactionPolicyTagList: undefined,
                    transactionReport: undefined,
                    isVendorMatchingBetaEnabled: false,
                    delegateAccountID: undefined,
                    currentUserPersonalDetails: {accountID: RORY_ACCOUNT_ID, email: RORY_EMAIL},
                    transactionThreadReport: undefined,
                });
                await waitForBatchedUpdates();

                // Then API.write is invoked with the REPLACE_RECEIPT command and the correct transactionID
                expect(writeSpy).toHaveBeenCalledWith(
                    WRITE_COMMANDS.REPLACE_RECEIPT,
                    expect.objectContaining({transactionID}),
                    expect.anything(),
                    expect.objectContaining({checkAndFixConflictingRequest: expect.any(Function)}),
                );
            } finally {
                writeSpy.mockRestore();
            }
        });

        it('should compute violations when policy is paid group', async () => {
            // Given a transaction and expense report linked to a paid group policy with tag definitions
            const reportID = 'replaceReceiptReportID';
            const policy = {
                ...createRandomPolicy(1, CONST.POLICY.TYPE.TEAM),
                id: policyID,
            };
            const policyTagList = createRandomPolicyTags('Department', 3);
            const transaction = {
                ...createRandomTransaction(1),
                transactionID,
                reportID,
                receipt: OLD_RECEIPT,
            };
            const report = {
                ...createRandomReport(1, undefined),
                reportID,
                policyID,
                type: CONST.REPORT.TYPE.EXPENSE,
            };

            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, transaction);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`, report);
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, policy);
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${policyID}`, policyTagList);
            await waitForBatchedUpdates();

            // When replaceReceipt is called with the paid group policy
            replaceReceipt({
                transaction,
                file: createFile(),
                source,
                transactionPolicy: policy,
                transactionPolicyTagList: undefined,
                transactionReport: undefined,
                isVendorMatchingBetaEnabled: false,
                delegateAccountID: undefined,
                currentUserPersonalDetails: {accountID: RORY_ACCOUNT_ID, email: RORY_EMAIL},
                transactionThreadReport: undefined,
            });
            await waitForBatchedUpdates();

            // Then transaction violations are computed and stored
            const violations = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transactionID}`);
            expect(violations).toBeDefined();
            expect(Array.isArray(violations)).toBe(true);
        });

        it('should rollback to the previous receipt in failure data', async () => {
            // Given a transaction with OLD_RECEIPT
            const writeSpy = mockApiWrite();
            const transaction = await setupTransactionWithSnapshot(transactionID, {receipt: OLD_RECEIPT});

            try {
                // When replaceReceipt is called
                replaceReceipt({
                    transaction,
                    file: createFile(),
                    source,
                    transactionPolicy: undefined,
                    transactionPolicyTagList: undefined,
                    transactionReport: undefined,
                    isVendorMatchingBetaEnabled: false,
                    delegateAccountID: undefined,
                    currentUserPersonalDetails: {accountID: RORY_ACCOUNT_ID, email: RORY_EMAIL},
                    transactionThreadReport: undefined,
                });
                await waitForBatchedUpdates();

                // Then the failureData restores the original receipt, clears pendingFields, and attaches errors
                const [, , onyxData] = getRequiredWriteCall(writeSpy.mock.calls, 0);
                const transactionFailure = getRequiredOnyxUpdate(onyxData, 'failureData', `${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, Onyx.METHOD.MERGE, true);
                expect(transactionFailure.value).toEqual(
                    expect.objectContaining({
                        receipt: OLD_RECEIPT,
                        pendingFields: {receipt: null},
                    }),
                );
                expect(transactionFailure.value.errors).toBeDefined();
            } finally {
                writeSpy.mockRestore();
            }
        });

        it('should rollback the receipt to null in failure data when there was no previous receipt', async () => {
            // Given a transaction with no receipt
            const writeSpy = mockApiWrite();
            const transaction = await setupTransactionWithSnapshot(transactionID, {receipt: null});

            try {
                // When replaceReceipt is called
                replaceReceipt({
                    transaction,
                    file: createFile(),
                    source,
                    transactionPolicy: undefined,
                    transactionPolicyTagList: undefined,
                    transactionReport: undefined,
                    isVendorMatchingBetaEnabled: false,
                    delegateAccountID: undefined,
                    currentUserPersonalDetails: {accountID: RORY_ACCOUNT_ID, email: RORY_EMAIL},
                    transactionThreadReport: undefined,
                });
                await waitForBatchedUpdates();

                // Then the failureData sets receipt to null since there was nothing to restore
                const [, , onyxData] = getRequiredWriteCall(writeSpy.mock.calls, 0);
                const transactionFailure = getRequiredOnyxUpdate(onyxData, 'failureData', `${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, Onyx.METHOD.MERGE, true);
                expect(transactionFailure.value).toEqual(
                    expect.objectContaining({
                        receipt: null,
                        pendingFields: {receipt: null},
                    }),
                );
            } finally {
                writeSpy.mockRestore();
            }
        });

        it('should clear pending fields in success data', async () => {
            // Given a transaction with an existing receipt
            const writeSpy = mockApiWrite();
            const transaction = await setupTransactionWithSnapshot(transactionID, {receipt: OLD_RECEIPT});

            try {
                // When replaceReceipt is called
                replaceReceipt({
                    transaction,
                    file: createFile(),
                    source,
                    transactionPolicy: undefined,
                    transactionPolicyTagList: undefined,
                    transactionReport: undefined,
                    isVendorMatchingBetaEnabled: false,
                    delegateAccountID: undefined,
                    currentUserPersonalDetails: {accountID: RORY_ACCOUNT_ID, email: RORY_EMAIL},
                    transactionThreadReport: undefined,
                });
                await waitForBatchedUpdates();

                // Then the successData clears the pending field for the receipt, and clears any scan warning a queued move may re-apply
                const [, , onyxData] = getRequiredWriteCall(writeSpy.mock.calls, 0);
                const transactionSuccess = getRequiredOnyxUpdate(onyxData, 'successData', `${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, Onyx.METHOD.MERGE, true);
                expect(transactionSuccess.value).toEqual({
                    errorFields: {scan: null},
                    pendingFields: {receipt: null},
                });
            } finally {
                writeSpy.mockRestore();
            }
        });

        it('should not include snapshot updates when there is no current search query hash', async () => {
            // Given there is no active search query hash
            getCurrentSearchQueryJSONSpy.mockReturnValueOnce(null);
            const writeSpy = mockApiWrite();
            const transaction = await setupTransactionWithSnapshot(transactionID, {receipt: OLD_RECEIPT});

            try {
                // When replaceReceipt is called
                replaceReceipt({
                    transaction,
                    file: createFile(),
                    source,
                    transactionPolicy: undefined,
                    transactionPolicyTagList: undefined,
                    transactionReport: undefined,
                    isVendorMatchingBetaEnabled: false,
                    delegateAccountID: undefined,
                    currentUserPersonalDetails: {accountID: RORY_ACCOUNT_ID, email: RORY_EMAIL},
                    transactionThreadReport: undefined,
                });
                await waitForBatchedUpdates();

                // Then no snapshot updates are included in either optimisticData or failureData
                const [, , onyxData] = getRequiredWriteCall(writeSpy.mock.calls, 0);
                expect(getRequiredOnyxUpdates(onyxData, 'optimisticData')).not.toEqual(
                    expect.arrayContaining([expect.objectContaining({key: expect.stringMatching(new RegExp(`^${ONYXKEYS.COLLECTION.SNAPSHOT}`))})]),
                );
                expect(getRequiredOnyxUpdates(onyxData, 'failureData')).not.toEqual(
                    expect.arrayContaining([expect.objectContaining({key: expect.stringMatching(new RegExp(`^${ONYXKEYS.COLLECTION.SNAPSHOT}`))})]),
                );
            } finally {
                writeSpy.mockRestore();
            }
        });

        it('should rollback the snapshot receipt in failure data when a search query hash exists', async () => {
            // Given a transaction with OLD_RECEIPT and an active search snapshot
            const writeSpy = mockApiWrite();
            const transaction = await setupTransactionWithSnapshot(transactionID, {receipt: OLD_RECEIPT});

            try {
                // When replaceReceipt is called
                replaceReceipt({
                    transaction,
                    file: createFile(),
                    source,
                    transactionPolicy: undefined,
                    transactionPolicyTagList: undefined,
                    transactionReport: undefined,
                    isVendorMatchingBetaEnabled: false,
                    delegateAccountID: undefined,
                    currentUserPersonalDetails: {accountID: RORY_ACCOUNT_ID, email: RORY_EMAIL},
                    transactionThreadReport: undefined,
                });
                await waitForBatchedUpdates();

                // Then the failureData restores the original receipt inside the snapshot entry
                const [, , onyxData] = getRequiredWriteCall(writeSpy.mock.calls, 0);
                const snapshotFailure = getRequiredOnyxUpdate(onyxData, 'failureData', `${ONYXKEYS.COLLECTION.SNAPSHOT}${snapshotHash}`, Onyx.METHOD.MERGE, true);
                expect(snapshotFailure.value).toEqual(
                    expect.objectContaining({
                        data: expect.objectContaining({
                            [`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`]: expect.objectContaining({receipt: OLD_RECEIPT}),
                        }),
                    }),
                );
            } finally {
                writeSpy.mockRestore();
            }
        });

        it('should forward isSameReceipt and receiptState to API parameters', async () => {
            // Given a transaction with an existing receipt
            const writeSpy = mockApiWrite();
            const transaction = await setupTransactionWithSnapshot(transactionID, {receipt: OLD_RECEIPT});

            try {
                // When replaceReceipt is called with isSameReceipt=true and a specific receipt state
                replaceReceipt({
                    isVendorMatchingBetaEnabled: false,
                    transaction,
                    file: createFile(),
                    source,
                    state: CONST.IOU.RECEIPT_STATE.SCAN_READY,
                    transactionPolicy: undefined,
                    transactionPolicyTagList: undefined,
                    transactionReport: undefined,
                    isSameReceipt: true,
                    delegateAccountID: undefined,
                    currentUserPersonalDetails: {accountID: RORY_ACCOUNT_ID, email: RORY_EMAIL},
                    transactionThreadReport: undefined,
                });
                await waitForBatchedUpdates();

                // Then API.write receives those parameters verbatim
                expect(writeSpy).toHaveBeenCalledWith(
                    WRITE_COMMANDS.REPLACE_RECEIPT,
                    expect.objectContaining({
                        transactionID,
                        receiptState: CONST.IOU.RECEIPT_STATE.SCAN_READY,
                        isSameReceipt: true,
                        receipt: expect.any(Object),
                    }),
                    expect.anything(),
                    expect.objectContaining({checkAndFixConflictingRequest: expect.any(Function)}),
                );
            } finally {
                writeSpy.mockRestore();
            }
        });

        it('should store isSameReceipt and receiptState in the receipt error retry params', async () => {
            // Given an expense with a receipt
            const writeSpy = mockApiWrite();
            const transaction = await setupTransactionWithSnapshot(transactionID, {receipt: OLD_RECEIPT});

            try {
                // When the receipt is cropped or rotated, which passes isSameReceipt and the current scan state
                replaceReceipt({
                    isVendorMatchingBetaEnabled: false,
                    transaction,
                    file: createFile(),
                    source,
                    state: CONST.IOU.RECEIPT_STATE.SCAN_READY,
                    transactionPolicy: undefined,
                    transactionReport: undefined,
                    isSameReceipt: true,
                    delegateAccountID: undefined,
                    currentUserPersonalDetails: {accountID: RORY_ACCOUNT_ID, email: RORY_EMAIL},
                    transactionThreadReport: undefined,
                });
                await waitForBatchedUpdates();

                // Then the receipt error stores both, which a retry needs to stay a same-receipt update
                const [, , onyxData] = getRequiredWriteCall(writeSpy.mock.calls, 0);
                const transactionFailure = getRequiredOnyxUpdate(onyxData, 'failureData', `${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, Onyx.METHOD.MERGE, true);
                const receiptError: Partial<ReceiptError> | undefined = Object.values(transactionFailure.value.errors ?? {}).at(0);
                expect(receiptError?.action).toBe(CONST.IOU.ACTION_PARAMS.REPLACE_RECEIPT);
                expect(JSON.parse(typeof receiptError?.retryParams === 'string' ? receiptError.retryParams : '')).toEqual(
                    expect.objectContaining({transactionID, isSameReceipt: true, state: CONST.IOU.RECEIPT_STATE.SCAN_READY}),
                );
            } finally {
                writeSpy.mockRestore();
            }
        });

        it('should rollback transaction violations in failure data when policy is paid group', async () => {
            // Given a transaction with existing violations linked to a paid group policy
            const reportID = 'replaceReceiptViolationsRollbackReportID';
            const policy = {
                ...createRandomPolicy(1, CONST.POLICY.TYPE.TEAM),
                id: policyID,
            };
            const existingViolations = [{name: CONST.VIOLATIONS.MISSING_CATEGORY, type: CONST.VIOLATION_TYPES.VIOLATION}];
            const transaction = {
                ...createRandomTransaction(1),
                transactionID,
                reportID,
                receipt: OLD_RECEIPT,
            };
            const report = {
                ...createRandomReport(1, undefined),
                reportID,
                policyID,
                type: CONST.REPORT.TYPE.EXPENSE,
            };

            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, transaction);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`, report);
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, policy);
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transactionID}`, existingViolations);
            await waitForBatchedUpdates();

            // When replaceReceipt is called with the paid group policy
            const writeSpy = mockApiWrite();
            try {
                replaceReceipt({
                    isVendorMatchingBetaEnabled: false,
                    transaction,
                    file: createFile(),
                    source,
                    transactionPolicy: policy,
                    transactionPolicyTagList: undefined,
                    transactionReport: undefined,
                    transactionViolations: existingViolations,
                    delegateAccountID: undefined,
                    currentUserPersonalDetails: {accountID: RORY_ACCOUNT_ID, email: RORY_EMAIL},
                    transactionThreadReport: undefined,
                });
                await waitForBatchedUpdates();

                // Then the failureData restores the original violations
                const [, , onyxData] = getRequiredWriteCall(writeSpy.mock.calls, 0);
                const violationsFailure = getRequiredOnyxUpdate(onyxData, 'failureData', `${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transactionID}`, Onyx.METHOD.MERGE);
                expect(violationsFailure.value).toEqual(existingViolations);
            } finally {
                writeSpy.mockRestore();
            }
        });

        it('should reuse the failed audit actions on retry and clear their errors', async () => {
            // Given a retry of an upload whose "removed a receipt" and "added a receipt" actions failed and kept an error
            const failedActionID = '1234567890';
            const failedRemovedActionID = '1234567891';
            const threadReport = {...createRandomReport(2, undefined), reportID: 'replaceReceiptRetryThreadReportID'};
            const transaction = await setupTransactionWithSnapshot(transactionID, {receipt: OLD_RECEIPT});
            const writeSpy = mockApiWrite();

            try {
                // When replaceReceipt is called again with that action's ID
                replaceReceipt({
                    isVendorMatchingBetaEnabled: false,
                    transaction,
                    file: createFile(),
                    source,
                    transactionPolicy: undefined,
                    transactionReport: undefined,
                    delegateAccountID: undefined,
                    currentUserPersonalDetails: {accountID: RORY_ACCOUNT_ID, email: RORY_EMAIL},
                    transactionThreadReport: threadReport,
                    receiptAddedReportActionID: failedActionID,
                    receiptRemovedReportActionID: failedRemovedActionID,
                });
                await waitForBatchedUpdates();

                // Then the same actions are sent and overwritten without their errors, and their IDs are stored again for another retry
                const [, parameters, onyxData] = getRequiredWriteCall(writeSpy.mock.calls, 0);
                const threadActionsUpdate = getRequiredOnyxUpdate(onyxData, 'optimisticData', `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${threadReport.reportID}`, Onyx.METHOD.MERGE, true);
                const transactionFailure = getRequiredOnyxUpdate(onyxData, 'failureData', `${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, Onyx.METHOD.MERGE, true);
                const receiptError: Partial<ReceiptError> | undefined = Object.values(transactionFailure.value.errors ?? {}).at(0);
                const auditActions = Object.values(threadActionsUpdate.value).filter(isReceiptAuditAction);
                const addedActions = auditActions.filter((action) => !!action.originalMessage.receiptAdded);
                const removedActions = auditActions.filter((action) => !!action.originalMessage.receiptRemoved);
                expect(parameters.reportActionID).toBe(failedActionID);
                expect(addedActions).toHaveLength(1);
                expect(addedActions.at(0)?.reportActionID).toBe(failedActionID);
                // The receipt already has a file, so the retry still audits the removal alongside the reused addition.
                expect(removedActions).toHaveLength(1);
                expect(removedActions.at(0)?.reportActionID).toBe(failedRemovedActionID);
                expect(parameters.receiptRemovedReportActionID).toBe(failedRemovedActionID);
                expect(threadActionsUpdate.value[failedActionID]).toEqual(expect.objectContaining({errors: null}));
                expect(threadActionsUpdate.value[failedRemovedActionID]).toEqual(expect.objectContaining({errors: null}));
                expect(JSON.parse(typeof receiptError?.retryParams === 'string' ? receiptError.retryParams : '')).toEqual(
                    expect.objectContaining({receiptAddedReportActionID: failedActionID, receiptRemovedReportActionID: failedRemovedActionID}),
                );
            } finally {
                writeSpy.mockRestore();
            }
        });

        it('should post an optimistic "added a receipt" action to the existing transaction thread', async () => {
            // Given an expense whose IOU action already has a transaction thread, replaced by a copilot
            const expenseReportID = 'replaceReceiptThreadExpenseReportID';
            const threadReportID = 'replaceReceiptThreadReportID';
            const previousThreadTime = '2024-01-01 00:00:00';
            const delegateAccountID = 99;
            const transaction = {
                ...createRandomTransaction(1),
                transactionID,
                reportID: expenseReportID,
                receipt: {},
            };

            const threadReport = {
                ...createRandomReport(2, undefined),
                reportID: threadReportID,
                lastVisibleActionCreated: previousThreadTime,
                lastReadTime: previousThreadTime,
            };

            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, transaction);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${threadReportID}`, threadReport);
            await waitForBatchedUpdates();

            const writeSpy = mockApiWrite();
            try {
                // When the receipt is replaced with a different one
                replaceReceipt({
                    isVendorMatchingBetaEnabled: false,
                    transaction,
                    file: createFile(),
                    source,
                    transactionPolicy: undefined,
                    transactionPolicyTagList: undefined,
                    transactionReport: undefined,
                    delegateAccountID,
                    currentUserPersonalDetails: {accountID: RORY_ACCOUNT_ID, email: RORY_EMAIL},
                    transactionThreadReport: threadReport,
                });
                await waitForBatchedUpdates();

                // Then the thread timestamps move to the new action so it is treated as the newest one
                const [, , onyxData] = getRequiredWriteCall(writeSpy.mock.calls, 0);
                const threadReportUpdate = getRequiredOnyxUpdate(onyxData, 'optimisticData', `${ONYXKEYS.COLLECTION.REPORT}${threadReportID}`, Onyx.METHOD.MERGE, true);
                const {lastVisibleActionCreated, lastReadTime} = threadReportUpdate.value;
                expect(lastVisibleActionCreated).not.toBe(previousThreadTime);
                expect(lastReadTime).toBe(lastVisibleActionCreated);

                // And the thread receives the action, attributed to the copilot so the actor does not change once the server responds
                const threadActionsUpdate = getRequiredOnyxUpdate(onyxData, 'optimisticData', `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${threadReportID}`, Onyx.METHOD.MERGE, true);
                const optimisticAction = Object.values(threadActionsUpdate.value).at(0);
                expect(optimisticAction).toEqual(
                    expect.objectContaining({
                        actionName: CONST.REPORT.ACTIONS.TYPE.MODIFIED_EXPENSE,
                        delegateAccountID,
                        created: lastVisibleActionCreated,
                        originalMessage: expect.objectContaining({receiptAdded: true}),
                    }),
                );

                // The expense held no receipt, so there is nothing to audit as removed
                expect(Object.values(threadActionsUpdate.value)).toHaveLength(1);

                // And a failed upload restores the timestamps the thread had before
                const threadReportFailure = getRequiredOnyxUpdate(onyxData, 'failureData', `${ONYXKEYS.COLLECTION.REPORT}${threadReportID}`, Onyx.METHOD.MERGE, true);
                expect(threadReportFailure.value).toEqual({
                    lastVisibleActionCreated: previousThreadTime,
                    lastReadTime: previousThreadTime,
                });
            } finally {
                writeSpy.mockRestore();
            }
        });

        it('should audit a swap as a removal followed by an addition', async () => {
            // Given an expense whose receipt is already stored server-side, so it has a receiptID
            const expenseReportID = 'replaceReceiptReplacementExpenseReportID';
            const threadReportID = 'replaceReceiptReplacementThreadReportID';
            const transaction = {
                ...createRandomTransaction(1),
                transactionID,
                reportID: expenseReportID,
                receipt: {...OLD_RECEIPT, receiptID: 1234},
            };

            const threadReport = {
                ...createRandomReport(2, undefined),
                reportID: threadReportID,
            };

            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, transaction);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${threadReportID}`, threadReport);
            await waitForBatchedUpdates();

            const writeSpy = mockApiWrite();
            try {
                // When the receipt is replaced with a different one
                replaceReceipt({
                    isVendorMatchingBetaEnabled: false,
                    transaction,
                    file: createFile(),
                    source,
                    transactionPolicy: undefined,
                    transactionPolicyTagList: undefined,
                    transactionReport: undefined,
                    delegateAccountID: undefined,
                    currentUserPersonalDetails: {accountID: RORY_ACCOUNT_ID, email: RORY_EMAIL},
                    transactionThreadReport: threadReport,
                });
                await waitForBatchedUpdates();

                // Then the thread gets both messages, so the swap reads the same as removing and re-adding by hand
                const [, parameters, onyxData] = getRequiredWriteCall(writeSpy.mock.calls, 0);
                const threadActionsUpdate = getRequiredOnyxUpdate(onyxData, 'optimisticData', `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${threadReportID}`, Onyx.METHOD.MERGE, true);
                const auditActions = Object.values(threadActionsUpdate.value).filter(isReceiptAuditAction);
                expect(auditActions).toHaveLength(2);

                const removedAction = auditActions.find((action) => !!action.originalMessage.receiptRemoved);
                const addedAction = auditActions.find((action) => !!action.originalMessage.receiptAdded);
                expect(removedAction).toBeDefined();
                expect(addedAction).toBeDefined();

                // And the removal is stamped earlier, because the two are built in the same millisecond and
                // would otherwise sort on their random reportActionIDs
                expect(removedAction?.created.localeCompare(addedAction?.created ?? '')).toBeLessThan(0);

                // And both IDs reach the server so the actions it writes reconcile with these
                expect(parameters).toEqual(
                    expect.objectContaining({
                        reportActionID: addedAction?.reportActionID,
                        receiptRemovedReportActionID: removedAction?.reportActionID,
                    }),
                );
            } finally {
                writeSpy.mockRestore();
            }
        });

        it('should audit a swap of a receipt that was added offline and has no receiptID yet', async () => {
            // Given a receipt that exists only on this device, with a file but no receipt ID yet
            const expenseReportID = 'replaceReceiptOfflineExpenseReportID';
            const threadReportID = 'replaceReceiptOfflineThreadReportID';
            const transaction = {
                ...createRandomTransaction(1),
                transactionID,
                reportID: expenseReportID,
                receipt: OLD_RECEIPT,
            };

            const threadReport = {
                ...createRandomReport(2, undefined),
                reportID: threadReportID,
            };

            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, transaction);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${threadReportID}`, threadReport);
            await waitForBatchedUpdates();

            const writeSpy = mockApiWrite();
            try {
                // When that receipt is replaced before it has been stored server-side
                replaceReceipt({
                    isVendorMatchingBetaEnabled: false,
                    transaction,
                    file: createFile(),
                    source,
                    transactionPolicy: undefined,
                    transactionPolicyTagList: undefined,
                    transactionReport: undefined,
                    delegateAccountID: undefined,
                    currentUserPersonalDetails: {accountID: RORY_ACCOUNT_ID, email: RORY_EMAIL},
                    transactionThreadReport: threadReport,
                });
                await waitForBatchedUpdates();

                // Then "removed a receipt" shows right away, and its ID is sent so the server message matches it
                const [, parameters, onyxData] = getRequiredWriteCall(writeSpy.mock.calls, 0);
                const threadActionsUpdate = getRequiredOnyxUpdate(onyxData, 'optimisticData', `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${threadReportID}`, Onyx.METHOD.MERGE, true);
                const auditActions = Object.values(threadActionsUpdate.value).filter(isReceiptAuditAction);
                expect(auditActions).toHaveLength(2);

                const removedAction = auditActions.find((action) => !!action.originalMessage.receiptRemoved);
                const addedAction = auditActions.find((action) => !!action.originalMessage.receiptAdded);
                expect(removedAction).toBeDefined();
                expect(addedAction).toBeDefined();
                expect(parameters).toEqual(
                    expect.objectContaining({
                        reportActionID: addedAction?.reportActionID,
                        receiptRemovedReportActionID: removedAction?.reportActionID,
                    }),
                );
            } finally {
                writeSpy.mockRestore();
            }
        });
    });

    describe('offline receipt replacements', () => {
        const transactionID = '107135';
        const transactionKey = `${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}` as const;
        const threadReportID = '107136';
        const snapshotHash = 918273645;
        const originalReceipt = {source: 'original.jpg', filename: 'original.jpg', state: CONST.IOU.RECEIPT_STATE.OPEN};
        const originalTimestamp = '2026-01-01 00:00:00.000';
        const currentUserPersonalDetails = {accountID: RORY_ACCOUNT_ID, email: RORY_EMAIL};
        let mockFetch: MockFetch;

        const getTransaction = () => getOnyxValue(transactionKey);
        const getThread = () => getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${threadReportID}`);
        const getActions = () => getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${threadReportID}`);
        const getQueuedReplacement = () => getAllPersistedRequests().find((request) => request.command === WRITE_COMMANDS.REPLACE_RECEIPT);
        const getAuditActionIDs = (request: AnyRequest | undefined) =>
            [request?.data?.reportActionID, request?.data?.receiptRemovedReportActionID].filter((id): id is string => typeof id === 'string' && id !== '0');

        const replaceWithLatestState = async (source: string, isSameReceipt?: boolean) => {
            replaceReceipt({
                transaction: await getTransaction(),
                file: new File([new Blob(['test'])], source, {type: 'image/jpeg'}),
                source,
                isSameReceipt,
                transactionPolicy: undefined,
                transactionReport: undefined,
                isVendorMatchingBetaEnabled: false,
                delegateAccountID: undefined,
                currentUserPersonalDetails,
                transactionThreadReport: await getThread(),
            });
            await waitForBatchedUpdates();
        };

        const detachLatestState = async () => {
            detachReceipt({
                transaction: await getTransaction(),
                transactionPolicy: undefined,
                transactionPolicyTagList: undefined,
                transactionViolations: undefined,
                transactionReport: undefined,
                isVendorMatchingBetaEnabled: false,
                transactionThreadReport: await getThread(),
                delegateAccountID: undefined,
                currentUserPersonalDetails,
            });
            await waitForBatchedUpdates();
        };

        const reconnect = async () => {
            await Onyx.set(ONYXKEYS.NETWORK, {shouldForceOffline: false});
            flushSequentialQueue();
            await waitForIdle();
            await waitForBatchedUpdates();
        };

        beforeEach(async () => {
            mockFetch = getGlobalFetchMock();
            global.fetch = mockFetch;
            clearPersistedRequests();
            await Onyx.set(ONYXKEYS.NETWORK, {shouldForceOffline: true});
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${threadReportID}`, {
                ...createRandomReport(2, undefined),
                reportID: threadReportID,
                lastVisibleActionCreated: originalTimestamp,
                lastReadTime: originalTimestamp,
            });
            const transaction = {...createRandomTransaction(Number(transactionID)), receipt: originalReceipt};
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, transaction);
            await Onyx.set(`${ONYXKEYS.COLLECTION.SNAPSHOT}${snapshotHash}`, createMock<SearchResults>({data: {[transactionKey]: {receipt: originalReceipt}}}));
            jest.spyOn(SearchQueryUtils, 'getCurrentSearchQueryJSON').mockReturnValue(createMock<SearchQueryJSON>({hash: snapshotHash}));
        });

        afterEach(async () => {
            jest.restoreAllMocks();
            clearPersistedRequests();
            await Onyx.set(ONYXKEYS.NETWORK, {shouldForceOffline: false});
        });

        it('sends only the latest replacement followed by detach without leaving superseded audit actions', async () => {
            // Given three offline uploads, whose discarded audit actions must not remain pending
            await replaceWithLatestState('first.jpg');
            const supersededIDs = getAuditActionIDs(getQueuedReplacement());
            await replaceWithLatestState('second.jpg');
            supersededIDs.push(...getAuditActionIDs(getQueuedReplacement()));
            await replaceWithLatestState('third.jpg');
            const keptIDs = getAuditActionIDs(getQueuedReplacement());
            await detachLatestState();

            // When all changes are still offline, only the final upload and detach remain
            expect(getAllPersistedRequests()).toEqual([
                expect.objectContaining({command: WRITE_COMMANDS.REPLACE_RECEIPT, data: expect.objectContaining({receipt: expect.objectContaining({source: 'third.jpg'})})}),
                expect.objectContaining({command: WRITE_COMMANDS.DETACH_RECEIPT}),
            ]);
            const actions = await getActions();
            for (const id of supersededIDs) {
                expect(actions?.[id]).toBeUndefined();
            }
            for (const id of keptIDs) {
                expect(actions?.[id]).toBeDefined();
            }
            await reconnect();

            // Then reconnect sends one upload followed by detach, and discarded audit actions never return
            expectAPICommandToHaveBeenCalled(WRITE_COMMANDS.REPLACE_RECEIPT, 1);
            expectAPICommandToHaveBeenCalled(WRITE_COMMANDS.DETACH_RECEIPT, 1);
            const syncedActions = await getActions();
            for (const id of supersededIDs) {
                expect(syncedActions?.[id]).toBeUndefined();
            }
        });

        it('restores the original receipt, snapshot and timestamps but keeps the latest error on upload failure', async () => {
            // Given several unsent uploads whose intermediate files never reached the server
            await replaceWithLatestState('first.jpg');
            const supersededIDs = getAuditActionIDs(getQueuedReplacement());
            await replaceWithLatestState('second.jpg');
            await replaceWithLatestState('third.jpg');

            // When the surviving upload fails
            mockFetch.fail();
            await reconnect();

            // Then rollback restores the original state without resurrecting the discarded uploads' audit actions
            const transaction = await getTransaction();
            expect(transaction?.receipt?.source).toBe(originalReceipt.source);
            const snapshot = await getOnyxValue(`${ONYXKEYS.COLLECTION.SNAPSHOT}${snapshotHash}`);
            expect(snapshot?.data?.[transactionKey]?.receipt?.source).toBe(originalReceipt.source);
            expect(Object.values(transaction?.errors ?? {}).at(0)).toEqual(expect.objectContaining({source: 'third.jpg'}));
            expect((await getThread())?.lastVisibleActionCreated).toBe(originalTimestamp);
            expect((await getThread())?.lastReadTime).toBe(originalTimestamp);
            const actions = await getActions();
            for (const id of supersededIDs) {
                expect(actions?.[id]).toBeUndefined();
            }
        });

        it('restores the scan warning with the original receipt when a coalesced replacement fails', async () => {
            // Given a moved expense whose receipt carries a skipped-scan warning
            const scanErrorTimestamp = '1737000000000000';
            const scanError = {[scanErrorTimestamp]: 'Receipt not scanned'};
            await Onyx.merge(transactionKey, {errorFields: {scan: scanError}});
            await waitForBatchedUpdates();

            // When it is replaced twice offline, so the surviving request captured scan: null after the first upload cleared it,
            // and that surviving upload then fails
            await replaceWithLatestState('first.jpg');
            await replaceWithLatestState('second.jpg');
            mockFetch.fail();
            await reconnect();

            // Then the original receipt returns together with the warning that explains why it was not scanned
            const transaction = await getTransaction();
            expect(transaction?.receipt?.source).toBe(originalReceipt.source);
            expect(transaction?.errorFields?.scan).toEqual(scanError);
        });

        it('preserves a successful intervening comment when the surviving receipt upload fails', async () => {
            // Given a comment queued between receipt replacements, with distinct timestamps for each activity
            const timeSpy = jest.spyOn(DateUtils, 'getDBTime').mockReturnValue('2026-01-01 00:00:01.000');
            await replaceWithLatestState('first.jpg');
            const supersededIDs = getAuditActionIDs(getQueuedReplacement());
            timeSpy.mockReturnValue('2026-01-01 00:00:02.000');
            addComment({
                report: await getThread(),
                notifyReportID: threadReportID,
                ancestors: [],
                text: 'Keep this comment after the receipt upload fails',
                timezoneParam: CONST.DEFAULT_TIME_ZONE,
                currentUserAccountID: RORY_ACCOUNT_ID,
                delegateAccountID: undefined,
                conciergeReportID: undefined,
            });
            await waitForBatchedUpdates();
            const commentThread = await getThread();
            const commentRequest = getAllPersistedRequests().find((request) => request.command === WRITE_COMMANDS.ADD_COMMENT);
            const commentID = String(commentRequest?.data?.reportActionID);

            // When further replacements discard both earlier uploads, only the comment and latest upload are sent
            timeSpy.mockReturnValue('2026-01-01 00:00:03.000');
            await replaceWithLatestState('second.jpg');
            supersededIDs.push(...getAuditActionIDs(getQueuedReplacement()));
            timeSpy.mockReturnValue('2026-01-01 00:00:04.000');
            await replaceWithLatestState('third.jpg');
            expect(getAllPersistedRequests().map((request) => request.command)).toEqual([WRITE_COMMANDS.ADD_COMMENT, WRITE_COMMANDS.REPLACE_RECEIPT]);
            mockFetch.mockAPICommand(WRITE_COMMANDS.REPLACE_RECEIPT, () => ({jsonCode: 400}));
            await reconnect();

            // Then comment success survives upload rollback, including its activity and read timestamps
            expectAPICommandToHaveBeenCalled(WRITE_COMMANDS.ADD_COMMENT, 1);
            expectAPICommandToHaveBeenCalled(WRITE_COMMANDS.REPLACE_RECEIPT, 1);
            const thread = await getThread();
            expect(thread?.lastVisibleActionCreated).toBe(commentThread?.lastVisibleActionCreated);
            expect(thread?.lastReadTime).toBe(commentThread?.lastReadTime);
            expect(thread?.lastVisibleActionCreated).not.toBe(originalTimestamp);
            expect(thread?.lastReadTime).not.toBe(originalTimestamp);
            const actions = await getActions();
            expect(actions?.[commentID]).toBeDefined();
            expect(actions?.[commentID]?.pendingAction).toBeFalsy();
            expect(actions?.[commentID]?.isOptimisticAction).toBeFalsy();
            expect(actions?.[commentID]?.errors).toBeFalsy();
            for (const id of supersededIDs) {
                expect(actions?.[id]).toBeUndefined();
            }
            const transaction = await getTransaction();
            expect(transaction?.receipt?.source).toBe(originalReceipt.source);
            expect(Object.values(transaction?.errors ?? {}).at(0)).toEqual(expect.objectContaining({source: 'third.jpg'}));
        });

        it.each(['lastVisibleActionCreated', 'lastReadTime'] as const)('preserves independently advanced %s on upload failure', async (timestampField) => {
            // Given activity that advances only one timestamp after an unsent receipt replacement
            jest.spyOn(DateUtils, 'getDBTime').mockReturnValue('2026-01-01 00:00:01.000');
            await replaceWithLatestState('first.jpg');
            const activityTimestamp = '2026-01-01 00:00:02.000';
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${threadReportID}`, {[timestampField]: activityTimestamp});

            // When the next replacement fails, only timestamps written by the discarded upload should be undone
            jest.mocked(DateUtils.getDBTime).mockReturnValue('2026-01-01 00:00:03.000');
            await replaceWithLatestState('second.jpg');
            mockFetch.fail();
            await reconnect();

            // Then the activity timestamp survives while the other timestamp returns to its original baseline
            const thread = await getThread();
            expect(thread?.lastVisibleActionCreated).toBe(timestampField === 'lastVisibleActionCreated' ? activityTimestamp : originalTimestamp);
            expect(thread?.lastReadTime).toBe(timestampField === 'lastReadTime' ? activityTimestamp : originalTimestamp);
        });

        it('sends a crop of an unsent replacement with replacement audit actions', async () => {
            // Given a new receipt the server has not seen
            await replaceWithLatestState('first.jpg');

            // When it is cropped offline
            await replaceWithLatestState('cropped.jpg', true);

            // Then the single surviving upload is a replacement, not a crop of the server's old file
            expect(getAllPersistedRequests()).toHaveLength(1);
            expect(getQueuedReplacement()?.data?.isSameReceipt).toBe(false);
            expect(getAuditActionIDs(getQueuedReplacement())).toHaveLength(2);
        });

        it.each([true, false])('restores earlier snapshots when search changes between uploads (another search: %s)', async (opensAnotherSearch) => {
            // Given an unsent replacement made in one search
            await replaceWithLatestState('first.jpg');
            const secondSnapshotHash = snapshotHash + 1;
            if (opensAnotherSearch) {
                const transaction = await getTransaction();
                await Onyx.set(`${ONYXKEYS.COLLECTION.SNAPSHOT}${secondSnapshotHash}`, createMock<SearchResults>({data: {[transactionKey]: {receipt: transaction?.receipt}}}));
            }

            // When the user replaces in another search or outside search, then replaces once more outside search
            jest.mocked(SearchQueryUtils.getCurrentSearchQueryJSON).mockReturnValue(opensAnotherSearch ? createMock<SearchQueryJSON>({hash: secondSnapshotHash}) : undefined);
            await replaceWithLatestState('second.jpg');
            jest.mocked(SearchQueryUtils.getCurrentSearchQueryJSON).mockReturnValue(undefined);
            await replaceWithLatestState('third.jpg');

            // And when the surviving upload fails
            mockFetch.fail();
            await reconnect();

            // Then no touched snapshot rolls back to the first file, including snapshots absent from the latest failure data
            expect((await getTransaction())?.receipt?.source).toBe(originalReceipt.source);
            for (const hash of opensAnotherSearch ? [snapshotHash, secondSnapshotHash] : [snapshotHash]) {
                const snapshot = await getOnyxValue(`${ONYXKEYS.COLLECTION.SNAPSHOT}${hash}`);
                expect(snapshot?.data?.[transactionKey]?.receipt?.source).toBe(originalReceipt.source);
            }
        });

        it('does not report a receipt removal when the expense originally had none', async () => {
            // Given an expense without a server receipt
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, {receipt: null});

            // When an unsent receipt is replaced again
            await replaceWithLatestState('first.jpg');
            await replaceWithLatestState('second.jpg');

            // Then only an addition is sent, because the server never stored a receipt to remove
            expect(getAllPersistedRequests()).toHaveLength(1);
            expect(getQueuedReplacement()?.data?.reportActionID).toEqual(expect.any(String));
            expect(getQueuedReplacement()?.data?.receiptRemovedReportActionID).toBeUndefined();
        });

        it('preserves additions and removals across detach boundaries from the earlier audit-trail fix', async () => {
            // Given an expense without a receipt, matching the historical missing-audit regression
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, {receipt: null});

            // When receipts are added and deleted twice offline, with redundant replacements within each segment
            await replaceWithLatestState('first-discarded.jpg');
            await replaceWithLatestState('first-kept.jpg');
            await detachLatestState();
            await replaceWithLatestState('second-discarded.jpg');
            await replaceWithLatestState('second-kept.jpg');
            await detachLatestState();
            const queued = [...getAllPersistedRequests()];
            const actionIDs = queued.flatMap((request) => getAuditActionIDs(request));

            // Then each addition preceding a deletion survives with its audit action, in its original history order
            expect(queued.map((request) => request.command)).toEqual([
                WRITE_COMMANDS.REPLACE_RECEIPT,
                WRITE_COMMANDS.DETACH_RECEIPT,
                WRITE_COMMANDS.REPLACE_RECEIPT,
                WRITE_COMMANDS.DETACH_RECEIPT,
            ]);
            expect(actionIDs).toHaveLength(4);
            await reconnect();
            expectAPICommandToHaveBeenCalled(WRITE_COMMANDS.REPLACE_RECEIPT, 2);
            expectAPICommandToHaveBeenCalled(WRITE_COMMANDS.DETACH_RECEIPT, 2);
            const actions = await getActions();
            for (const id of actionIDs) {
                expect(actions?.[id]).toBeDefined();
                expect(actions?.[id]?.pendingAction).toBeFalsy();
                expect(actions?.[id]?.errors).toBeFalsy();
            }
        });
    });

    describe('detachReceipt', () => {
        const transactionID = '1';
        const reportID = '2';
        const policyID = '3';
        const tagListName = 'Department';

        const policy = {
            ...createRandomPolicy(1, CONST.POLICY.TYPE.TEAM),
            id: policyID,
        };

        const policyTagList = createRandomPolicyTags(tagListName, 3);

        const transaction = {
            ...createRandomTransaction(1),
            transactionID,
            reportID,
            receipt: {source: 'receipt-url.jpg'},
            merchant: 'Test Merchant',
        };

        const report = {
            ...createRandomReport(1, undefined),
            reportID,
            policyID,
            type: CONST.REPORT.TYPE.EXPENSE,
            lastVisibleActionCreated: '2024-01-01 00:00:00',
            lastReadTime: '2024-01-01 00:00:00',
        };

        const threadReportID = 'detachReceiptThreadReportID';
        const previousThreadTime = '2024-01-01 00:00:00';
        const threadReport = {
            ...createRandomReport(2, undefined),
            reportID: threadReportID,
            lastVisibleActionCreated: previousThreadTime,
            lastReadTime: previousThreadTime,
        };

        const baseParams = {
            transaction,
            transactionPolicy: undefined,
            transactionPolicyTagList: undefined,
            transactionViolations: undefined,
            transactionReport: undefined,
            isVendorMatchingBetaEnabled: false,
            transactionThreadReport: undefined,
            delegateAccountID: undefined,
            currentUserPersonalDetails: {accountID: RORY_ACCOUNT_ID, email: RORY_EMAIL},
        };

        const seedOnyx = async () => {
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, transaction);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`, report);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${threadReportID}`, threadReport);
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, policy);
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${policyID}`, policyTagList);
            await waitForBatchedUpdates();
        };

        it('should do nothing when transactionID is undefined', async () => {
            const transactionsBefore = await getOnyxValue(ONYXKEYS.COLLECTION.TRANSACTION);

            detachReceipt({...baseParams, transaction: undefined});
            await waitForBatchedUpdates();

            const transactionsAfter = await getOnyxValue(ONYXKEYS.COLLECTION.TRANSACTION);
            expect(transactionsAfter).toEqual(transactionsBefore);
        });

        it('should optimistically null the receipt and set pending field', async () => {
            // eslint-disable-next-line rulesdir/no-multiple-api-calls
            const writeSpy = jest.spyOn(API, 'write').mockImplementation(jest.fn());
            await seedOnyx();

            try {
                detachReceipt(baseParams);
                await waitForBatchedUpdates();

                const [, , onyxData] = getRequiredWriteCall(writeSpy.mock.calls, 0);
                const transactionOptimistic = getRequiredOnyxUpdate(onyxData, 'optimisticData', `${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, Onyx.METHOD.MERGE, true);
                expect(transactionOptimistic.value).toEqual(
                    expect.objectContaining({
                        receipt: null,
                        pendingFields: {receipt: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE},
                    }),
                );
            } finally {
                writeSpy.mockRestore();
            }
        });

        it('should clear the scan error optimistically and restore it on failure', async () => {
            // eslint-disable-next-line rulesdir/no-multiple-api-calls
            const writeSpy = jest.spyOn(API, 'write').mockImplementation(jest.fn());
            // Given a moved expense whose receipt carries a skipped-scan message, keyed by the microsecond timestamp the backend uses
            const scanErrorTimestamp = '1737000000000000';
            const scanError = {[scanErrorTimestamp]: 'Receipt not scanned'};
            const transactionWithScanError = {...transaction, errorFields: {scan: scanError}};
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, transactionWithScanError);
            await waitForBatchedUpdates();

            try {
                // When the receipt is removed
                detachReceipt({...baseParams, transaction: transactionWithScanError});
                await waitForBatchedUpdates();

                const [, , onyxData] = getRequiredWriteCall(writeSpy.mock.calls, 0);

                // Then the scan message is dropped with the receipt
                const transactionOptimistic = getRequiredOnyxUpdate(onyxData, 'optimisticData', `${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, Onyx.METHOD.MERGE, true);
                expect(transactionOptimistic.value.errorFields).toEqual({scan: null});

                // And it stays cleared on success, so a queued move that re-applies it before this removal flushes cannot resurrect it
                const transactionSuccess = getRequiredOnyxUpdate(onyxData, 'successData', `${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, Onyx.METHOD.MERGE, true);
                expect(transactionSuccess.value.errorFields).toEqual({scan: null});

                // And it comes back if the removal fails, since the receipt is restored too
                const transactionFailure = getRequiredOnyxUpdate(onyxData, 'failureData', `${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, Onyx.METHOD.MERGE, true);
                expect(transactionFailure.value.errorFields).toEqual({scan: scanError});
            } finally {
                writeSpy.mockRestore();
            }
        });

        it('should audit the removal on the transaction thread', async () => {
            // eslint-disable-next-line rulesdir/no-multiple-api-calls
            const writeSpy = jest.spyOn(API, 'write').mockImplementation(jest.fn());
            await seedOnyx();

            try {
                // When a receipt is removed from an expense that already has a thread
                detachReceipt({...baseParams, transactionReport: report, transactionThreadReport: threadReport});
                await waitForBatchedUpdates();

                // Then the message lands on the thread next to "added a receipt", rather than on the expense
                // report, where the backend only records it for a manager or a submitted report
                const [, parameters, onyxData] = getRequiredWriteCall(writeSpy.mock.calls, 0);
                const threadActionsUpdate = getRequiredOnyxUpdate(onyxData, 'optimisticData', `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${threadReportID}`, Onyx.METHOD.MERGE, true);
                const optimisticAction = Object.values(threadActionsUpdate.value).find(isReceiptAuditAction);
                expect(optimisticAction).toEqual(
                    expect.objectContaining({
                        actionName: CONST.REPORT.ACTIONS.TYPE.MODIFIED_EXPENSE,
                        originalMessage: expect.objectContaining({receiptRemoved: true}),
                    }),
                );

                // And its ID reaches the server so the action it writes reconciles with this one
                expect(parameters).toEqual(expect.objectContaining({receiptRemovedReportActionID: optimisticAction?.reportActionID}));

                // And the thread timestamps move to it, then roll back if the request fails
                const threadReportUpdate = getRequiredOnyxUpdate(onyxData, 'optimisticData', `${ONYXKEYS.COLLECTION.REPORT}${threadReportID}`, Onyx.METHOD.MERGE, true);
                expect(threadReportUpdate.value.lastVisibleActionCreated).toBe(optimisticAction?.created);

                const threadReportFailure = getRequiredOnyxUpdate(onyxData, 'failureData', `${ONYXKEYS.COLLECTION.REPORT}${threadReportID}`, Onyx.METHOD.MERGE, true);
                expect(threadReportFailure.value).toEqual({
                    lastVisibleActionCreated: previousThreadTime,
                    lastReadTime: previousThreadTime,
                });
            } finally {
                writeSpy.mockRestore();
            }
        });

        it('should leave the expense report untouched, since the backend may not record the removal there', async () => {
            await seedOnyx();

            // When a receipt is removed
            detachReceipt({...baseParams, transactionReport: report, transactionThreadReport: threadReport});
            await waitForBatchedUpdates();

            // Then nothing is shown optimistically on the expense report, because whether the backend writes
            // its MANAGER_DETACH_RECEIPT action depends on who is acting and whether the report was submitted
            const reportActions = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`);
            expect(Object.values(reportActions ?? {})).toHaveLength(0);

            const updatedReport = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`);
            expect(updatedReport?.lastVisibleActionCreated).toBe('2024-01-01 00:00:00');
        });

        it('should call API.write with DETACH_RECEIPT command and correct params', async () => {
            // eslint-disable-next-line rulesdir/no-multiple-api-calls
            const writeSpy = jest.spyOn(API, 'write').mockImplementation(jest.fn());
            await seedOnyx();

            try {
                detachReceipt(baseParams);
                await waitForBatchedUpdates();

                expect(writeSpy).toHaveBeenCalledWith(WRITE_COMMANDS.DETACH_RECEIPT, expect.objectContaining({transactionID}), expect.anything());
            } finally {
                writeSpy.mockRestore();
            }
        });

        it('should compute violations when policy is paid group', async () => {
            await seedOnyx();

            detachReceipt({...baseParams, transactionPolicy: policy, transactionPolicyTagList: policyTagList});
            await waitForBatchedUpdates();

            const violations = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transactionID}`);
            expect(violations).toBeDefined();
            expect(Array.isArray(violations)).toBe(true);
        });
    });

    describe('setMoneyRequestReceipt', () => {
        it('keeps the ordered photos only until another file replaces the stitched draft', async () => {
            const transactionID = 'odometerDraft';
            const key = `${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${transactionID}` as const;
            const sources = {start: 'blob:start', end: 'blob:end'};
            setMoneyRequestReceipt(transactionID, 'blob:stitched', 'stitched.jpg', true, 'image/jpeg', false, false, undefined, undefined, sources);
            await waitForBatchedUpdates();
            expect((await getOnyxValue(key))?.receipt?.odometerSources).toEqual(sources);

            setMoneyRequestReceipt(transactionID, 'blob:other', 'other.jpg', true, 'image/jpeg');
            await waitForBatchedUpdates();
            expect((await getOnyxValue(key))?.receipt?.odometerSources).toBeUndefined();
        });

        it('should clear the previous receipt page count when a new receipt is set', async () => {
            // Given a draft transaction whose current receipt has a server-provided page count
            const transactionID = 'setReceiptTransactionID';
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${transactionID}`, {
                ...createRandomTransaction(1),
                transactionID,
                receipt: {source: 'old-receipt.pdf', filename: 'old-receipt.pdf', pageCount: 3},
            });
            await waitForBatchedUpdates();

            // When the receipt is replaced with a different file
            setMoneyRequestReceipt(transactionID, 'new-receipt.pdf', 'new-receipt.pdf', true, 'application/pdf');
            await waitForBatchedUpdates();

            // Then the old page count is dropped because it described the previous file, not the new one
            const transaction = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${transactionID}`);
            expect(transaction?.receipt?.source).toBe('new-receipt.pdf');
            expect(transaction?.receipt?.pageCount).toBeUndefined();
        });
    });
});

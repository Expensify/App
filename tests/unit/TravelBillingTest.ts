import {
    clearTravelBillingSettlementAccountErrors,
    clearTravelBillingSettlementFrequencyErrors,
    configureTravelBillingForPolicy,
    deactivateTravelBilling,
    exportTravelBillingStatementCSV,
    getTravelBillingStatementPDF,
    retryTravelCardsProvisioning,
    setTravelBillingReconciliationBankAccount,
    setTravelBillingSettlementAccount,
    toggleTravelBillingContinuousReconciliation,
    updateTravelBillingSettlementFrequency,
} from '@libs/actions/TravelBilling';
import * as API from '@libs/API';
import {READ_COMMANDS} from '@libs/API/types';
// We need to import API because it is used in the tests
import {getLatestErrorField, getLatestErrorMessage, getMicroSecondOnyxErrorWithTranslationKey} from '@libs/ErrorUtils';
import localFileDownload from '@libs/localFileDownload';
import {getTravelBillingCardSettingsKey, getTravelBillingStatementCacheKey} from '@libs/TravelBillingUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import Onyx from 'react-native-onyx';

import type {MockFetch} from '../utils/TestHelper';

import getOnyxValue from '../utils/getOnyxValue';
import {getGlobalFetchMock, translateLocal} from '../utils/TestHelper';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

jest.mock('@libs/localFileDownload', () => jest.fn());

describe('TravelBilling', () => {
    let spyAPIWrite: jest.SpyInstance;
    let spyOnyxMerge: jest.SpyInstance;

    beforeEach(() => {
        spyAPIWrite = jest.spyOn(API, 'write');
        spyOnyxMerge = jest.spyOn(Onyx, 'merge');
    });

    afterEach(() => {
        jest.clearAllMocks();
    });

    it('setTravelBillingSettlementAccount sends correct optimistic, success, and failure data', () => {
        const policyID = '123';
        const workspaceAccountID = 456;
        const settlementBankAccountID = 789;
        const previousPaymentBankAccountID = 111;
        const cardSettingsKey = getTravelBillingCardSettingsKey(workspaceAccountID);

        setTravelBillingSettlementAccount(policyID, workspaceAccountID, settlementBankAccountID, previousPaymentBankAccountID);

        expect(spyAPIWrite).toHaveBeenCalledWith(
            'SetTravelBillingSettlementAccount',
            {
                policyID,
                settlementBankAccountID,
            },
            expect.objectContaining({
                optimisticData: expect.arrayContaining([
                    expect.objectContaining({
                        key: cardSettingsKey,
                        value: expect.objectContaining({
                            [CONST.TRAVEL.PROGRAM_TRAVEL_US]: expect.objectContaining({
                                paymentBankAccountID: settlementBankAccountID,
                                previousPaymentBankAccountID,
                            }),
                            isLoading: true,
                            pendingFields: expect.objectContaining({
                                paymentBankAccountID: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                            }),
                            errorFields: expect.objectContaining({
                                paymentBankAccountID: null,
                            }),
                        }),
                    }),
                ]),
                successData: expect.arrayContaining([
                    expect.objectContaining({
                        key: cardSettingsKey,
                        value: expect.objectContaining({
                            [CONST.TRAVEL.PROGRAM_TRAVEL_US]: expect.objectContaining({
                                paymentBankAccountID: settlementBankAccountID,
                                previousPaymentBankAccountID: null,
                            }),
                            isLoading: false,
                            pendingFields: expect.objectContaining({
                                paymentBankAccountID: null,
                            }),
                            errorFields: expect.objectContaining({
                                paymentBankAccountID: null,
                            }),
                        }),
                    }),
                ]),
                failureData: expect.arrayContaining([
                    expect.objectContaining({
                        key: cardSettingsKey,
                        value: expect.objectContaining({
                            [CONST.TRAVEL.PROGRAM_TRAVEL_US]: expect.objectContaining({
                                paymentBankAccountID: previousPaymentBankAccountID,
                                previousPaymentBankAccountID,
                            }),
                            isLoading: false,
                            pendingFields: expect.objectContaining({
                                paymentBankAccountID: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                            }),
                            errorFields: expect.objectContaining({
                                paymentBankAccountID: expect.anything() as unknown,
                            }),
                        }),
                    }),
                ]),
            }),
        );
    });

    it('setTravelBillingSettlementAccount reverts to the previous account when the change fails', () => {
        const workspaceAccountID = 456;
        const previousPaymentBankAccountID = 111;
        const cardSettingsKey = getTravelBillingCardSettingsKey(workspaceAccountID);

        setTravelBillingSettlementAccount('123', workspaceAccountID, 789, previousPaymentBankAccountID);

        // Matched exactly so the rejected account cannot linger anywhere in the failure update
        expect(spyAPIWrite).toHaveBeenCalledWith(
            'SetTravelBillingSettlementAccount',
            expect.anything(),
            expect.objectContaining({
                failureData: [
                    {
                        onyxMethod: Onyx.METHOD.MERGE,
                        key: cardSettingsKey,
                        value: {
                            [CONST.TRAVEL.PROGRAM_TRAVEL_US]: {
                                paymentBankAccountID: previousPaymentBankAccountID,
                                previousPaymentBankAccountID,
                                monthlySettlementDate: undefined,
                            },
                            isLoading: false,
                            pendingFields: {
                                paymentBankAccountID: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                            },
                            errorFields: {
                                paymentBankAccountID: getMicroSecondOnyxErrorWithTranslationKey('common.genericErrorMessage', 0),
                            },
                        },
                    },
                ],
            }),
        );
    });

    it('setTravelBillingSettlementAccount keeps the new account and clears the previous one on success', () => {
        const workspaceAccountID = 456;
        const settlementBankAccountID = 789;
        const cardSettingsKey = getTravelBillingCardSettingsKey(workspaceAccountID);

        setTravelBillingSettlementAccount('123', workspaceAccountID, settlementBankAccountID, 111);

        expect(spyAPIWrite).toHaveBeenCalledWith(
            'SetTravelBillingSettlementAccount',
            expect.anything(),
            expect.objectContaining({
                successData: [
                    {
                        onyxMethod: Onyx.METHOD.MERGE,
                        key: cardSettingsKey,
                        value: {
                            [CONST.TRAVEL.PROGRAM_TRAVEL_US]: {
                                paymentBankAccountID: settlementBankAccountID,
                                previousPaymentBankAccountID: null,
                                monthlySettlementDate: undefined,
                            },
                            isLoading: false,
                            pendingFields: {
                                paymentBankAccountID: null,
                            },
                            errorFields: {
                                paymentBankAccountID: null,
                            },
                        },
                    },
                ],
            }),
        );
    });

    it('setTravelBillingSettlementAccount leaves no settlement account when a first enable fails', () => {
        const workspaceAccountID = 456;
        const cardSettingsKey = getTravelBillingCardSettingsKey(workspaceAccountID);

        setTravelBillingSettlementAccount('123', workspaceAccountID, 789);

        expect(spyAPIWrite).toHaveBeenCalledWith(
            'SetTravelBillingSettlementAccount',
            expect.anything(),
            expect.objectContaining({
                failureData: expect.arrayContaining([
                    expect.objectContaining({
                        key: cardSettingsKey,
                        value: expect.objectContaining({
                            [CONST.TRAVEL.PROGRAM_TRAVEL_US]: expect.objectContaining({
                                // null rather than undefined, otherwise the Onyx merge would not overwrite the optimistic value
                                paymentBankAccountID: null,
                            }),
                        }),
                    }),
                ]),
            }),
        );
    });

    it('setTravelBillingSettlementAccount falls back to the generic error keyed below a server message', () => {
        const workspaceAccountID = 456;
        const cardSettingsKey = getTravelBillingCardSettingsKey(workspaceAccountID);

        setTravelBillingSettlementAccount('123', workspaceAccountID, 789, 111);

        expect(spyAPIWrite).toHaveBeenCalledWith(
            'SetTravelBillingSettlementAccount',
            expect.anything(),
            expect.objectContaining({
                failureData: expect.arrayContaining([
                    expect.objectContaining({
                        key: cardSettingsKey,
                        value: expect.objectContaining({
                            errorFields: {
                                paymentBankAccountID: getMicroSecondOnyxErrorWithTranslationKey('common.genericErrorMessage', 0),
                            },
                        }),
                    }),
                ]),
            }),
        );
    });

    it('a server-supplied settlement account message outranks the generic fallback error', () => {
        const serverErrorKey = '1770000000000000';
        const serverMessage = 'The selected bank account ending in 1234 could not be used as the settlement account. Please contact Concierge to verify the account.';
        const fallbackErrors = getMicroSecondOnyxErrorWithTranslationKey('common.genericErrorMessage', 0);

        // The backend applies its onyxData before failureData, so both messages end up merged under the same field
        const cardSettings = {errorFields: {paymentBankAccountID: {...fallbackErrors, [serverErrorKey]: serverMessage}}};

        expect(getLatestErrorField(cardSettings, 'paymentBankAccountID')).toEqual({[serverErrorKey]: serverMessage});
        expect(getLatestErrorField({errorFields: {paymentBankAccountID: fallbackErrors}}, 'paymentBankAccountID')).toEqual(fallbackErrors);
    });

    it('clearTravelBillingSettlementAccountErrors clears errors and pendingFields', () => {
        const workspaceAccountID = 456;
        const restoredAccountID = 111;
        const cardSettingsKey = getTravelBillingCardSettingsKey(workspaceAccountID);

        clearTravelBillingSettlementAccountErrors(workspaceAccountID, restoredAccountID);

        expect(spyOnyxMerge).toHaveBeenCalledWith(cardSettingsKey, {
            [CONST.TRAVEL.PROGRAM_TRAVEL_US]: {
                paymentBankAccountID: restoredAccountID,
                previousPaymentBankAccountID: null,
            },
            pendingFields: {
                paymentBankAccountID: null,
            },
            errorFields: {
                paymentBankAccountID: null,
            },
        });
    });

    it('toggleTravelBillingContinuousReconciliation sends travel-specific optimistic, success, and failure data', () => {
        const workspaceAccountID = 456;
        const connectionName = CONST.POLICY.CONNECTIONS.NAME.NETSUITE;
        const oldConnectionName = CONST.POLICY.CONNECTIONS.NAME.QBO;

        toggleTravelBillingContinuousReconciliation(workspaceAccountID, true, connectionName, oldConnectionName);

        expect(spyAPIWrite).toHaveBeenCalledWith(
            'ToggleTravelBillingContinuousReconciliation',
            {
                policyAccountID: workspaceAccountID,
                shouldUseContinuousReconciliation: true,
                travelBillingContinuousReconciliationConnection: connectionName,
            },
            expect.objectContaining({
                optimisticData: expect.arrayContaining([
                    expect.objectContaining({
                        key: `${ONYXKEYS.COLLECTION.TRAVEL_BILLING_USE_CONTINUOUS_RECONCILIATION}${workspaceAccountID}`,
                        value: true,
                    }),
                    expect.objectContaining({
                        key: `${ONYXKEYS.COLLECTION.TRAVEL_BILLING_USE_CONTINUOUS_RECONCILIATION_PENDING_ACTION}${workspaceAccountID}`,
                        value: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                    }),
                    expect.objectContaining({
                        key: `${ONYXKEYS.COLLECTION.TRAVEL_BILLING_CONTINUOUS_RECONCILIATION_CONNECTION}${workspaceAccountID}`,
                        value: connectionName,
                    }),
                ]),
                successData: expect.arrayContaining([
                    expect.objectContaining({
                        key: `${ONYXKEYS.COLLECTION.TRAVEL_BILLING_USE_CONTINUOUS_RECONCILIATION_PENDING_ACTION}${workspaceAccountID}`,
                        value: null,
                    }),
                ]),
                failureData: expect.arrayContaining([
                    expect.objectContaining({
                        key: `${ONYXKEYS.COLLECTION.TRAVEL_BILLING_USE_CONTINUOUS_RECONCILIATION}${workspaceAccountID}`,
                        value: false,
                    }),
                    expect.objectContaining({
                        key: `${ONYXKEYS.COLLECTION.TRAVEL_BILLING_CONTINUOUS_RECONCILIATION_CONNECTION}${workspaceAccountID}`,
                        value: oldConnectionName,
                    }),
                ]),
            }),
        );
    });

    it('setTravelBillingReconciliationBankAccount sends the selected bank account and reverts on failure', () => {
        const workspaceAccountID = 456;
        const domainName = 'expensify_policy_123.expensify.com';
        const selectedBankAccountID = 'account-123';
        const previousBankAccountID = 'account-111';

        setTravelBillingReconciliationBankAccount(workspaceAccountID, domainName, selectedBankAccountID, previousBankAccountID);

        expect(spyAPIWrite).toHaveBeenCalledWith(
            'SetTravelBillingReconciliationBankAccount',
            {
                domainName,
                travelBillingReconciliationBankAccountID: selectedBankAccountID,
            },
            expect.objectContaining({
                optimisticData: expect.arrayContaining([
                    expect.objectContaining({
                        key: `${ONYXKEYS.COLLECTION.TRAVEL_BILLING_RECONCILIATION_BANK_ACCOUNT_ID}${workspaceAccountID}`,
                        value: selectedBankAccountID,
                    }),
                ]),
                failureData: expect.arrayContaining([
                    expect.objectContaining({
                        key: `${ONYXKEYS.COLLECTION.TRAVEL_BILLING_RECONCILIATION_BANK_ACCOUNT_ID}${workspaceAccountID}`,
                        value: previousBankAccountID,
                    }),
                ]),
            }),
        );
    });

    it('clearTravelBillingSettlementFrequencyErrors clears errors', () => {
        const workspaceAccountID = 456;
        const cardSettingsKey = getTravelBillingCardSettingsKey(workspaceAccountID);

        const monthlySettlementDate = 1;
        clearTravelBillingSettlementFrequencyErrors(workspaceAccountID, monthlySettlementDate);

        expect(spyOnyxMerge).toHaveBeenCalledWith(cardSettingsKey, {
            [CONST.TRAVEL.PROGRAM_TRAVEL_US]: {
                monthlySettlementDate: monthlySettlementDate ?? null,
                previousMonthlySettlementDate: null,
            },
            pendingFields: {
                monthlySettlementDate: null,
            },
            errorFields: {
                monthlySettlementDate: null,
            },
        });
    });

    it('updateTravelBillingSettlementFrequency sends correct optimistic, success, and failure data', () => {
        const workspaceAccountID = 456;
        const frequency = CONST.EXPENSIFY_CARD.FREQUENCY_SETTING.MONTHLY;
        const currentMonthlySettlementDate = 1;
        const cardSettingsKey = getTravelBillingCardSettingsKey(workspaceAccountID);

        // Set fake time to ensure deterministic optimistic data. The optimistic day of the month is read in local time,
        // so derive the expected day from the mocked date rather than hard-coding it.
        const mockDate = new Date('2024-05-20');
        const mockDayOfMonth = mockDate.getDate();
        jest.useFakeTimers();
        jest.setSystemTime(mockDate);

        updateTravelBillingSettlementFrequency(workspaceAccountID, frequency, currentMonthlySettlementDate);

        expect(spyAPIWrite).toHaveBeenCalledWith(
            'UpdateTravelBillingSettlementFrequency',
            {
                domainAccountID: workspaceAccountID,
                settlementFrequency: frequency,
            },
            expect.objectContaining({
                optimisticData: expect.arrayContaining([
                    expect.objectContaining({
                        key: cardSettingsKey,
                        value: expect.objectContaining({
                            [CONST.TRAVEL.PROGRAM_TRAVEL_US]: expect.objectContaining({
                                monthlySettlementDate: mockDayOfMonth,
                                previousMonthlySettlementDate: currentMonthlySettlementDate,
                            }),
                            pendingFields: expect.objectContaining({
                                monthlySettlementDate: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                            }),
                            errorFields: {
                                monthlySettlementDate: null,
                            },
                        }),
                    }),
                ]),
                successData: expect.arrayContaining([
                    expect.objectContaining({
                        key: cardSettingsKey,
                        value: expect.objectContaining({
                            [CONST.TRAVEL.PROGRAM_TRAVEL_US]: expect.objectContaining({
                                monthlySettlementDate: mockDayOfMonth,
                                previousMonthlySettlementDate: null,
                            }),
                            pendingFields: expect.objectContaining({
                                monthlySettlementDate: null,
                            }),
                            errorFields: {
                                monthlySettlementDate: null,
                            },
                        }),
                    }),
                ]),
                failureData: expect.arrayContaining([
                    expect.objectContaining({
                        key: cardSettingsKey,
                        value: expect.objectContaining({
                            [CONST.TRAVEL.PROGRAM_TRAVEL_US]: expect.objectContaining({
                                monthlySettlementDate: mockDayOfMonth,
                                previousMonthlySettlementDate: currentMonthlySettlementDate,
                            }),
                            pendingFields: expect.objectContaining({
                                monthlySettlementDate: null,
                            }),
                            errorFields: {
                                // Keyed at 0 so a server message always outranks it
                                monthlySettlementDate: getMicroSecondOnyxErrorWithTranslationKey('common.genericErrorMessage', 0),
                            },
                        }),
                    }),
                ]),
            }),
        );

        jest.useRealTimers();
    });

    it('configureTravelBillingForPolicy sends correct optimistic, success, and failure data', () => {
        const policyID = '123';
        const workspaceAccountID = 456;
        const settlementBankAccountID = 789;
        const cardSettingsKey = getTravelBillingCardSettingsKey(workspaceAccountID);

        configureTravelBillingForPolicy(policyID, workspaceAccountID, settlementBankAccountID);

        expect(spyAPIWrite).toHaveBeenCalledWith(
            'ConfigureTravelBillingForPolicy',
            {
                policyID,
                settlementBankAccountID,
            },
            expect.objectContaining({
                optimisticData: expect.arrayContaining([
                    expect.objectContaining({
                        key: cardSettingsKey,
                        value: expect.objectContaining({
                            isLoading: true,
                            isSuccess: false,
                            pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                            pendingFields: expect.objectContaining({
                                paymentBankAccountID: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                            }),
                            errors: null,
                        }),
                    }),
                ]),
                successData: expect.arrayContaining([
                    expect.objectContaining({
                        key: cardSettingsKey,
                        value: expect.objectContaining({
                            isLoading: false,
                            isSuccess: true,
                            pendingAction: null,
                            pendingFields: expect.objectContaining({
                                paymentBankAccountID: null,
                            }),
                        }),
                    }),
                ]),
                failureData: expect.arrayContaining([
                    expect.objectContaining({
                        key: cardSettingsKey,
                        value: expect.objectContaining({
                            isLoading: false,
                            isSuccess: false,
                            pendingAction: null,
                            pendingFields: expect.objectContaining({
                                paymentBankAccountID: null,
                            }),
                            errors: expect.anything() as unknown,
                        }),
                    }),
                ]),
            }),
        );
    });

    it('deactivateTravelBilling sends correct optimistic, success, and failure data', () => {
        const policyID = '123';
        const workspaceAccountID = 456;
        const cardSettingsKey = getTravelBillingCardSettingsKey(workspaceAccountID);

        deactivateTravelBilling(policyID, workspaceAccountID);

        expect(spyAPIWrite).toHaveBeenCalledWith(
            'DeactivateTravelBilling',
            {
                policyID,
            },
            expect.objectContaining({
                optimisticData: expect.arrayContaining([
                    expect.objectContaining({
                        key: cardSettingsKey,
                        value: expect.objectContaining({
                            [CONST.TRAVEL.PROGRAM_TRAVEL_US]: expect.objectContaining({
                                isEnabled: false,
                            }),
                            pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                            errors: null,
                        }),
                    }),
                ]),
                successData: expect.arrayContaining([
                    expect.objectContaining({
                        key: cardSettingsKey,
                        value: expect.objectContaining({
                            pendingAction: null,
                            [CONST.TRAVEL.PROGRAM_TRAVEL_US]: expect.objectContaining({
                                isEnabled: false,
                            }),
                        }),
                    }),
                ]),
                failureData: expect.arrayContaining([
                    expect.objectContaining({
                        key: cardSettingsKey,
                        value: expect.objectContaining({
                            [CONST.TRAVEL.PROGRAM_TRAVEL_US]: expect.objectContaining({
                                isEnabled: true,
                            }),
                            pendingAction: null,
                            errors: expect.anything() as unknown,
                        }),
                    }),
                ]),
            }),
        );
    });

    it('retryTravelCardsProvisioning restores provisioning errors on the shared domain member key when the retry fails', () => {
        const policyID = '123';
        const workspaceAccountID = 456;
        const failedAccountID = 769;
        const currentProvisioningErrors = {[failedAccountID]: {accountID: failedAccountID, email: 'rodrigo+9@testfeedfilter5.com'}};
        const travelBillingKey = `${ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_DOMAIN_MEMBER}${workspaceAccountID}`;

        retryTravelCardsProvisioning(policyID, workspaceAccountID, currentProvisioningErrors);

        expect(spyAPIWrite).toHaveBeenCalledWith(
            'RetryTravelCardsProvisioning',
            {
                policyID,
            },
            expect.objectContaining({
                optimisticData: expect.arrayContaining([
                    expect.objectContaining({
                        key: travelBillingKey,
                        value: {
                            settings: {
                                travelInvoicing: {
                                    errors: null,
                                },
                            },
                        },
                    }),
                ]),
                failureData: expect.arrayContaining([
                    expect.objectContaining({
                        key: travelBillingKey,
                        value: {
                            settings: {
                                travelInvoicing: {
                                    errors: currentProvisioningErrors,
                                },
                            },
                        },
                    }),
                ]),
            }),
        );
    });
});

describe('TravelBilling statement exports', () => {
    const policyID = '123';
    const startDate = '2026-12-01';
    const endDate = '2026-12-31';
    const refusedMessage = "You don't have access to this Consolidated Travel Billing statement. Ask a domain admin to export it.";
    const refusedResponse = {jsonCode: 403, message: refusedMessage, UUID: 'refused-statement'};
    const originalFetch = global.fetch;
    let mockFetch: MockFetch;

    const exportCSV = async () => {
        exportTravelBillingStatementCSV(policyID, startDate, endDate, translateLocal);
        await waitForBatchedUpdates();
    };

    const exportPDF = async () => {
        getTravelBillingStatementPDF(policyID, startDate, endDate);
        await waitForBatchedUpdates();
    };

    const getErrorMessage = async () => getLatestErrorMessage(await getOnyxValue(ONYXKEYS.TRAVEL_BILLING_STATEMENT));

    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        await Onyx.clear();
        jest.mocked(localFileDownload).mockClear();
        mockFetch = getGlobalFetchMock({headers: new Headers([['content-type', 'application/json']])});
        global.fetch = mockFetch;
    });

    afterAll(() => {
        global.fetch = originalFetch;
    });

    it('saves the server message and downloads nothing when the CSV export is refused', async () => {
        // Given a user who can't access the statement
        mockFetch.mockAPICommand(READ_COMMANDS.EXPORT_TRAVEL_BILLING_STATEMENT_CSV, () => refusedResponse);

        // When they export it as CSV
        await exportCSV();

        // Then they are told why, because an empty file would look like there was no spend
        expect(await getErrorMessage()).toBe(refusedMessage);
        expect(localFileDownload).not.toHaveBeenCalled();
    });

    it('downloads an empty CSV without an error when the period has no spend', async () => {
        // Given a period without spend, which the server answers with a 404
        mockFetch.mockAPICommand(READ_COMMANDS.EXPORT_TRAVEL_BILLING_STATEMENT_CSV, () => ({
            jsonCode: CONST.JSON_CODE.NOT_FOUND,
            message: 'No results found to be exported.',
            UUID: 'no-results',
        }));

        // When the user exports it as CSV
        await exportCSV();

        // Then the file itself says that there are no results, since nothing went wrong
        expect(localFileDownload).toHaveBeenCalledTimes(1);
        expect(jest.mocked(localFileDownload).mock.calls.at(0)?.[1]).toBe(translateLocal('common.noResultsFound'));
        expect(await getErrorMessage()).toBe('');
    });

    it('saves the generic error instead of an empty CSV when a 404 is not about missing spend', async () => {
        // Given a statement without a bank account, which Auth answers with a 404 that has no UUID
        mockFetch.mockAPICommand(READ_COMMANDS.EXPORT_TRAVEL_BILLING_STATEMENT_CSV, () => ({
            jsonCode: CONST.JSON_CODE.NOT_FOUND,
            message: 'Auth GetTravelBillingPayments returned an error',
        }));

        // When the user exports it as CSV
        await exportCSV();

        // Then they see an error, because an empty file would look like there was no spend
        expect(await getErrorMessage()).toBe(translateLocal('common.genericErrorMessage'));
        expect(localFileDownload).not.toHaveBeenCalled();
    });

    it.each([
        ['CSV', READ_COMMANDS.EXPORT_TRAVEL_BILLING_STATEMENT_CSV, exportCSV],
        ['PDF', READ_COMMANDS.GET_TRAVEL_BILLING_STATEMENT_PDF, exportPDF],
    ] as const)('saves the generic error when the %s export fails without a message for the user', async (_format, command, exportStatement) => {
        // Given an internal server error, which has no UUID because its message wasn't written for users
        mockFetch.mockAPICommand(command, () => ({jsonCode: 401, message: 'Auth GetTravelBillingPayments returned an error'}));

        // When the user exports the statement
        await exportStatement();

        // Then they see that it failed without the internal details
        expect(await getErrorMessage()).toBe(translateLocal('common.genericErrorMessage'));
        expect(localFileDownload).not.toHaveBeenCalled();
    });

    it('clears the error when the next CSV export starts', async () => {
        // Given an export that was refused
        mockFetch.mockAPICommand(READ_COMMANDS.EXPORT_TRAVEL_BILLING_STATEMENT_CSV, () => refusedResponse);
        await exportCSV();
        expect(await getErrorMessage()).toBe(refusedMessage);

        // When the user tries again and the server hasn't answered yet
        mockFetch.pause();
        await exportCSV();

        // Then the old error is gone, so it can't be mistaken for the new export's result
        expect(await getErrorMessage()).toBe('');
    });

    it('saves the server message and drops the earlier file when the PDF export is refused', async () => {
        // Given a user who exported these dates before, and can't access the statement anymore
        const cacheKey = getTravelBillingStatementCacheKey(policyID, startDate, endDate);
        await Onyx.merge(ONYXKEYS.TRAVEL_BILLING_STATEMENT, {[cacheKey]: 'earlier.pdf'});
        mockFetch.mockAPICommand(READ_COMMANDS.GET_TRAVEL_BILLING_STATEMENT_PDF, () => refusedResponse);

        // When they export it as PDF
        await exportPDF();

        // Then they are told why, and there is no file name left that the page would download
        const statement = await getOnyxValue(ONYXKEYS.TRAVEL_BILLING_STATEMENT);
        expect(getLatestErrorMessage(statement)).toBe(refusedMessage);
        expect(statement?.isGenerating).toBe(false);
        expect(statement?.[cacheKey]).toBeUndefined();
    });
});

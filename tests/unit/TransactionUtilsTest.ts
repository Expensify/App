import type {LocaleContextProps} from '@components/LocaleContextProvider';

import DateUtils from '@libs/DateUtils';
import DistanceRequestUtils from '@libs/DistanceRequestUtils';
import {translate as translateWithLocale} from '@libs/Localize';
import {
    doesMoneyRequestDraftHaveUserInput,
    isDistanceTypeRequest,
    isGPSDistanceRequest,
    isManualDistanceRequest,
    isMapDistanceRequest,
    isOdometerDistanceRequest,
    isPerDiemRequest,
    isScanRequest,
    isTimeRequest,
    shouldShowBrokenConnectionViolation,
    shouldShowBrokenConnectionViolationForMultipleTransactions,
} from '@libs/TransactionUtils';
import {removeSettledAndApprovedTransactions} from '@libs/TransactionUtils/duplicates';
import hasDistanceRouteErrors from '@libs/TransactionUtils/hasDistanceRouteErrors';

import CONST from '@src/CONST';
import IntlStore from '@src/languages/IntlStore';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Attendee} from '@src/types/onyx/IOU';

import type {OnyxCollection} from 'react-native-onyx';

import Onyx from 'react-native-onyx';

import type {Card, Policy, Report, ReviewDuplicates, Transaction} from '../../src/types/onyx';
import type {Routes, TransactionCustomUnit} from '../../src/types/onyx/Transaction';
import type {TransactionViolation} from '../../src/types/onyx/TransactionViolation';

import * as TransactionUtils from '../../src/libs/TransactionUtils';
import {
    buildMergeDuplicatesParams,
    buildNewTransactionAfterReviewingDuplicates,
    canMergeDuplicates,
    compareDuplicateTransactionFields,
    doesReportKeepExpensesAfterMerge,
    hasMultipleCardImports,
    wouldDeleteCardExpense,
} from '../../src/libs/TransactionUtils/duplicates';
import createRandomPolicy, {createCategoryTaxRulesCollection} from '../utils/collections/policies';
import {createRandomReport} from '../utils/collections/reports';
import createRandomTransaction from '../utils/collections/transaction';
import createMock from '../utils/createMock';
import {formatPhoneNumber, getCurrencyDecimalsLocal, getCurrencySymbolLocal, translateLocal} from '../utils/TestHelper';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

function generateTransaction(values: Partial<Transaction> = {}): Transaction {
    const reportID = '1';
    const amount = 100;
    const currency = 'USD';
    const comment = '';
    const attendees: Attendee[] = [];
    const created = '2023-10-01';
    const baseValues = TransactionUtils.buildOptimisticTransaction({
        transactionParams: {
            amount,
            currency,
            reportID,
            comment,
            attendees,
            created,
        },
    });

    return {...baseValues, ...values};
}

const CURRENT_USER_ID = 1;
const CURRENT_USER_EMAIL = 'test@example.com';
const OTHER_USER_EMAIL = 'other@example.com';
const SECOND_USER_ID = 2;
const FAKE_OPEN_REPORT_ID = 'FAKE_OPEN_REPORT_ID';
const FAKE_OPEN_REPORT_SECOND_USER_ID = 'FAKE_OPEN_REPORT_SECOND_USER_ID';
const FAKE_PROCESSING_REPORT_ID = 'FAKE_PROCESSING_REPORT_ID';
const FAKE_APPROVED_REPORT_ID = 'FAKE_APPROVED_REPORT_ID';
const FAKE_SETTLED_REPORT_ID = 'FAKE_SETTLED_REPORT_ID';
const FAKE_CHAT_REPORT_ID = '12345';
const openReport = {
    reportID: FAKE_OPEN_REPORT_ID,
    ownerAccountID: CURRENT_USER_ID,
    type: CONST.REPORT.TYPE.EXPENSE,
    stateNum: CONST.REPORT.STATE_NUM.OPEN,
    statusNum: CONST.REPORT.STATUS_NUM.OPEN,
};
const processingReport = {
    reportID: FAKE_PROCESSING_REPORT_ID,
    ownerAccountID: CURRENT_USER_ID,
    type: CONST.REPORT.TYPE.EXPENSE,
    stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
};
const approvedReport = {
    reportID: FAKE_APPROVED_REPORT_ID,
    ownerAccountID: SECOND_USER_ID,
    type: CONST.REPORT.TYPE.EXPENSE,
    stateNum: CONST.REPORT.STATE_NUM.APPROVED,
};
const settledReport = {
    reportID: FAKE_SETTLED_REPORT_ID,
    ownerAccountID: CURRENT_USER_ID,
    type: CONST.REPORT.TYPE.EXPENSE,
    stateNum: CONST.REPORT.STATE_NUM.APPROVED,
    statusNum: CONST.REPORT.STATUS_NUM.REIMBURSED,
};
const secondUserOpenReport = {
    reportID: FAKE_OPEN_REPORT_SECOND_USER_ID,
    ownerAccountID: SECOND_USER_ID,
    type: CONST.REPORT.TYPE.EXPENSE,
    stateNum: CONST.REPORT.STATE_NUM.OPEN,
    statusNum: CONST.REPORT.STATUS_NUM.OPEN,
};
const chatReport = {
    reportID: FAKE_CHAT_REPORT_ID,
    ownerAccountID: CURRENT_USER_ID,
    type: CONST.REPORT.TYPE.CHAT,
    stateNum: CONST.REPORT.STATE_NUM.OPEN,
    statusNum: CONST.REPORT.STATUS_NUM.OPEN,
};
const reportCollectionDataSet = {
    [`${ONYXKEYS.COLLECTION.REPORT}${FAKE_OPEN_REPORT_ID}`]: openReport,
    [`${ONYXKEYS.COLLECTION.REPORT}${FAKE_PROCESSING_REPORT_ID}`]: processingReport,
    [`${ONYXKEYS.COLLECTION.REPORT}${FAKE_APPROVED_REPORT_ID}`]: approvedReport,
    [`${ONYXKEYS.COLLECTION.REPORT}${FAKE_SETTLED_REPORT_ID}`]: settledReport,
    [`${ONYXKEYS.COLLECTION.REPORT}${FAKE_OPEN_REPORT_SECOND_USER_ID}`]: secondUserOpenReport,
    [`${ONYXKEYS.COLLECTION.REPORT}${FAKE_CHAT_REPORT_ID}`]: chatReport,
} as OnyxCollection<Report>;

const currentUserPersonalDetails = {
    accountID: CURRENT_USER_ID,
    login: CURRENT_USER_EMAIL,
    displayName: 'Current User',
};

describe('TransactionUtils', () => {
    beforeAll(() => {
        Onyx.init({
            keys: ONYXKEYS,
            initialKeyStates: {
                [ONYXKEYS.SESSION]: {accountID: CURRENT_USER_ID, email: CURRENT_USER_EMAIL},
                [ONYXKEYS.PERSONAL_DETAILS_LIST]: {
                    [CURRENT_USER_ID]: {
                        accountID: CURRENT_USER_ID,
                        login: CURRENT_USER_EMAIL,
                        displayName: 'Current User',
                    },
                    [SECOND_USER_ID]: {
                        accountID: SECOND_USER_ID,
                        login: OTHER_USER_EMAIL,
                        displayName: 'Second User',
                    },
                },
                ...reportCollectionDataSet,
            },
        });
        IntlStore.load(CONST.LOCALES.EN);
        return waitForBatchedUpdates();
    });

    describe('hasUploadedReceipt', () => {
        const receiptIDTransaction = generateTransaction({receipt: {receiptID: 1}});
        const receiptIDWithLocalSourceTransaction = generateTransaction({receipt: {receiptID: 2, source: 'blob:receipt'}});
        const remoteReceiptTransaction = generateTransaction({receipt: {source: 'https://www.expensify.com/receipts/w_abc.jpg'}});
        const localReceiptTransaction = generateTransaction({receipt: {source: 'blob:receipt'}});
        const transactionWithoutReceipt = generateTransaction({receipt: undefined});

        test.each<[string, Transaction | undefined, boolean]>([
            ['true when receiptID is present', receiptIDTransaction, true],
            ['true when receiptID is present alongside a local source', receiptIDWithLocalSourceTransaction, true],
            ['false when only a remote source is present', remoteReceiptTransaction, false],
            ['false when only a local source is present', localReceiptTransaction, false],
            ['false when no receipt is present', transactionWithoutReceipt, false],
            ['false when the transaction is undefined', undefined, false],
        ])('returns %s', (_scenario: string, transaction: Transaction | undefined, expectedResult: boolean) => {
            expect(TransactionUtils.hasUploadedReceipt(transaction)).toBe(expectedResult);
        });
    });

    describe('hasSubmissionBlockingViolationInReport', () => {
        it('returns true when another report transaction has a submission-blocking violation and the optimistic transaction only has non-blocking violations', () => {
            const transactionWithBlockingViolation = generateTransaction({
                transactionID: 'transaction-with-blocking-violation',
                reportID: FAKE_OPEN_REPORT_ID,
            });
            const optimisticTransaction = generateTransaction({
                transactionID: 'optimistic-transaction',
                reportID: FAKE_OPEN_REPORT_ID,
            });
            const transactionViolations: OnyxCollection<TransactionViolation[]> = {
                [`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transactionWithBlockingViolation.transactionID}`]: [
                    {
                        name: CONST.VIOLATIONS.SMARTSCAN_FAILED,
                        type: CONST.VIOLATION_TYPES.WARNING,
                    },
                ],
            };
            const optimisticViolations: TransactionViolation[] = [
                {
                    name: CONST.VIOLATIONS.MISSING_TAG,
                    type: CONST.VIOLATION_TYPES.VIOLATION,
                },
            ];

            const result = TransactionUtils.hasSubmissionBlockingViolationInReport(
                [transactionWithBlockingViolation, optimisticTransaction],
                transactionViolations,
                optimisticTransaction.transactionID,
                optimisticViolations,
            );

            expect(result).toBe(true);
        });

        it('uses optimistic violations for the updated transaction instead of stale Onyx violations', () => {
            const optimisticTransaction = generateTransaction({
                transactionID: 'optimistic-transaction',
                reportID: FAKE_OPEN_REPORT_ID,
            });
            const transactionViolations: OnyxCollection<TransactionViolation[]> = {
                [`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${optimisticTransaction.transactionID}`]: [
                    {
                        name: CONST.VIOLATIONS.NO_ROUTE,
                        type: CONST.VIOLATION_TYPES.VIOLATION,
                    },
                ],
            };
            const optimisticViolations: TransactionViolation[] = [
                {
                    name: CONST.VIOLATIONS.MISSING_TAG,
                    type: CONST.VIOLATION_TYPES.VIOLATION,
                },
            ];

            const result = TransactionUtils.hasSubmissionBlockingViolationInReport([optimisticTransaction], transactionViolations, optimisticTransaction.transactionID, optimisticViolations);

            expect(result).toBe(false);
        });
    });

    describe('getCreated', () => {
        describe('when the transaction property "modifiedCreated" has value', () => {
            const transaction = generateTransaction({
                created: '2023-10-01',
                modifiedCreated: '2023-10-25',
            });

            it('returns the "modifiedCreated" date with the correct format', () => {
                const expectedResult = '2023-10-25';

                const result = TransactionUtils.getFormattedCreated(transaction);

                expect(result).toEqual(expectedResult);
            });
        });

        describe('when the transaction property "modifiedCreated" does not have value', () => {
            describe('and the transaction property "created" has value', () => {
                const transaction = generateTransaction({
                    created: '2023-10-01',
                    modifiedCreated: undefined,
                });

                it('returns the "created" date with the correct format', () => {
                    const expectedResult = '2023-10-01';

                    const result = TransactionUtils.getFormattedCreated(transaction);

                    expect(result).toEqual(expectedResult);
                });
            });

            describe('and the transaction property "created" does not have value', () => {
                const transaction = generateTransaction({
                    created: undefined,
                    modifiedCreated: undefined,
                });

                it('returns an empty string', () => {
                    const expectedResult = '';

                    const result = TransactionUtils.getFormattedCreated(transaction);

                    expect(result).toEqual(expectedResult);
                });
            });
        });
    });
    describe('getPostedDate', () => {
        describe('when posted date is undefined', () => {
            const transaction = generateTransaction({
                posted: undefined,
            });

            it('returns an empty string', () => {
                const expectedResult = '';

                const result = TransactionUtils.getFormattedPostedDate(transaction);

                expect(result).toEqual(expectedResult);
            });
        });

        describe('when posted date has value with format YYYYMMdd', () => {
            const transaction = generateTransaction({
                posted: '20241125',
            });

            it('returns the posted date with the correct format YYYY-MM-dd', () => {
                const expectedResult = '2024-11-25';

                const result = TransactionUtils.getFormattedPostedDate(transaction);

                expect(result).toEqual(expectedResult);
            });
        });

        describe('when posted date has value with format YYYYMMddHHmmss', () => {
            // Given a card transaction whose posted value has a time suffix, as some card feeds (e.g. Amex) send it
            const transaction = generateTransaction({
                posted: '20261002153000',
            });

            it('returns the posted date with the correct format YYYY-MM-dd', () => {
                const expectedResult = '2026-10-02';

                // When the posted date is formatted for the expense view
                const result = TransactionUtils.getFormattedPostedDate(transaction);

                // Then the date is still parsed, so the expense shows "Date • Posted" instead of plain "Date"
                expect(result).toEqual(expectedResult);
            });
        });
    });

    describe('getIsFromGlobalCreate', () => {
        it('returns true when isFromFloatingActionButton is true', () => {
            expect(TransactionUtils.getIsFromGlobalCreate(createMock<Transaction>({isFromFloatingActionButton: true}))).toBe(true);
        });

        it('returns false when isFromFloatingActionButton is explicitly false (FAB takes precedence over isFromGlobalCreate via ?? semantics)', () => {
            expect(TransactionUtils.getIsFromGlobalCreate(createMock<Transaction>({isFromFloatingActionButton: false, isFromGlobalCreate: true}))).toBe(false);
        });

        it('falls back to isFromGlobalCreate when isFromFloatingActionButton is undefined', () => {
            expect(TransactionUtils.getIsFromGlobalCreate(createMock<Transaction>({isFromGlobalCreate: true}))).toBe(true);
        });

        it('returns undefined when both flags are absent', () => {
            expect(TransactionUtils.getIsFromGlobalCreate(createMock<Transaction>({}))).toBeUndefined();
        });

        it('returns undefined when the transaction is undefined', () => {
            expect(TransactionUtils.getIsFromGlobalCreate(undefined)).toBeUndefined();
        });
    });

    describe('getCategoryTaxCode', () => {
        const POLICY_ID = '0';
        const policyWithTaxTracking: Policy = {...createRandomPolicy(0), id: POLICY_ID, taxRates: CONST.DEFAULT_TAX, tax: {trackingEnabled: true}, areRulesEnabled: true};

        it('should return the associated tax when the category matches a category rule', () => {
            // Given a policy with an expense default that sets a tax for a category
            const category = 'Advertising';
            const rules = createCategoryTaxRulesCollection(POLICY_ID, category, 'id_TAX_RATE_1');

            // When retrieving the tax from the associated category
            const categoryTaxCode = TransactionUtils.getCategoryTaxCode(category, generateTransaction(), policyWithTaxTracking, rules);

            // Then it should return the tax code the rule sets
            expect(categoryTaxCode).toBe('id_TAX_RATE_1');
        });

        it('leaves tax alone while workspace tax tracking is off', () => {
            // Given an active rate and a matching category rule in a workspace with taxes turned off
            const category = 'Advertising';
            const policyWithoutTaxTracking = {...policyWithTaxTracking, tax: {trackingEnabled: false}};
            const rules = createCategoryTaxRulesCollection(POLICY_ID, category, 'id_TAX_RATE_1');
            const transaction = generateTransaction();

            // When resolving tax for the confirmation preview or a category edit
            const categoryTaxCode = TransactionUtils.getCategoryTaxCode(category, transaction, policyWithoutTaxTracking, rules);
            const categoryTaxDetails = TransactionUtils.getCategoryTaxDetails(category, transaction, policyWithoutTaxTracking, rules, getCurrencyDecimalsLocal);

            // Then neither the rule nor its workspace fallback writes a tax
            expect(categoryTaxCode).toBeUndefined();
            expect(categoryTaxDetails).toEqual({categoryTaxCode: undefined, categoryTaxAmount: undefined, categoryTaxValue: undefined});
        });

        it('ignores a matching category rule while Rules is off (Case A)', () => {
            // Given a workspace with Rules off that still holds a rule setting 5% for Advertising
            const category = 'Advertising';
            const policyWithRulesOff = {...policyWithTaxTracking, areRulesEnabled: false};
            const rules = createCategoryTaxRulesCollection(POLICY_ID, category, 'id_TAX_RATE_1');
            const transaction = generateTransaction();

            // When resolving tax after editing to that category
            const categoryTaxCode = TransactionUtils.getCategoryTaxCode(category, transaction, policyWithRulesOff, rules);
            const categoryTaxDetails = TransactionUtils.getCategoryTaxDetails(category, transaction, policyWithRulesOff, rules, getCurrencyDecimalsLocal);

            // Then the rule is not applied, matching the server, which ignores rules while Rules is off
            expect(categoryTaxCode).toBeUndefined();
            expect(categoryTaxDetails).toEqual({categoryTaxCode: undefined, categoryTaxAmount: undefined, categoryTaxValue: undefined});
        });

        it('does not reset tax to the workspace default while Rules is off (Case B)', () => {
            // Given a workspace with Rules off that holds a rule for Advertising, editing to Insurance which has no rule
            const policyWithRulesOff = {...policyWithTaxTracking, areRulesEnabled: false};
            const rules = createCategoryTaxRulesCollection(POLICY_ID, 'Advertising', 'id_TAX_RATE_1');
            const transaction = generateTransaction({taxCode: 'id_TAX_RATE_1', taxValue: '5%'});

            // When resolving tax after editing to the ruleless category
            const categoryTaxDetails = TransactionUtils.getCategoryTaxDetails('Insurance', transaction, policyWithRulesOff, rules, getCurrencyDecimalsLocal);

            // Then nothing is written, so the manually picked rate is preserved instead of reset to the workspace default
            expect(categoryTaxDetails).toEqual({categoryTaxCode: undefined, categoryTaxAmount: undefined, categoryTaxValue: undefined});
        });

        it('treats an undefined Rules flag as off, matching the server', () => {
            // Given a workspace whose areRulesEnabled is undefined, as migrated Control workspaces can be
            const category = 'Advertising';
            const policyWithRulesUndefined = {...policyWithTaxTracking, areRulesEnabled: undefined};
            const rules = createCategoryTaxRulesCollection(POLICY_ID, category, 'id_TAX_RATE_1');

            // When resolving the category tax
            const categoryTaxCode = TransactionUtils.getCategoryTaxCode(category, generateTransaction(), policyWithRulesUndefined, rules);

            // Then no rule applies, because the server reads an undefined flag as off
            expect(categoryTaxCode).toBeUndefined();
        });

        it("should return undefined when the category doesn't match any category rule", () => {
            // Given an expense default that sets a tax for a different category
            const rules = createCategoryTaxRulesCollection(POLICY_ID, 'Advertising', 'id_TAX_RATE_1');

            // When retrieving the tax for a category no rule matches
            const categoryTaxCode = TransactionUtils.getCategoryTaxCode('Benefits', generateTransaction(), policyWithTaxTracking, rules);

            // Then no rule applies, so the caller is left to fall back to the workspace default
            expect(categoryTaxCode).toBeUndefined();
        });

        it('should ignore a rule that also matches on a merchant', () => {
            // Given a rule matching on a category and a merchant, which is narrower than the category alone
            const category = 'Advertising';
            const rules = createCategoryTaxRulesCollection(POLICY_ID, category, 'id_TAX_RATE_1', 'Starbucks');

            // When retrieving the tax for that category
            const categoryTaxCode = TransactionUtils.getCategoryTaxCode(category, generateTransaction(), policyWithTaxTracking, rules);

            // Then the rule is skipped, because applying it would tax every expense in the category rather than the ones it matches
            expect(categoryTaxCode).toBeUndefined();
        });

        describe('distance expenses', () => {
            const distanceRateID = 'DISTANCE_RATE_ID';

            function buildDistancePolicy(taxEnabled: boolean, rateTaxRateExternalID?: string, isRateTaxDisabled = false): Policy {
                return {
                    ...policyWithTaxTracking,
                    taxRates: {
                        ...CONST.DEFAULT_TAX,
                        taxes: {
                            ...CONST.DEFAULT_TAX.taxes,
                            // eslint-disable-next-line @typescript-eslint/naming-convention
                            id_TAX_RATE_2: {name: 'Tax Rate 2', value: '8%', isDisabled: isRateTaxDisabled},
                        },
                    },
                    customUnits: {
                        DISTANCE_CUSTOM_UNIT: {
                            attributes: {taxEnabled, unit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES},
                            customUnitID: 'DISTANCE_CUSTOM_UNIT',
                            enabled: true,
                            name: CONST.CUSTOM_UNITS.NAME_DISTANCE,
                            rates: {
                                [distanceRateID]: {
                                    attributes: {taxRateExternalID: rateTaxRateExternalID},
                                    currency: 'USD',
                                    customUnitRateID: distanceRateID,
                                    enabled: true,
                                    name: 'Test rate',
                                    rate: 67,
                                    subRates: [],
                                },
                            },
                        },
                    },
                };
            }

            function buildDistanceTransaction(): Transaction {
                const transaction = generateTransaction();
                return {
                    ...transaction,
                    iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE,
                    comment: {...transaction.comment, customUnit: {customUnitRateID: distanceRateID}},
                };
            }

            const category = 'Advertising';

            it('should apply the category rule when distance tax tracking is on and the rate has no tax rate of its own', () => {
                // Given a policy whose distance rates track tax, where the selected rate has no tax rate of its own
                const fakePolicy = buildDistancePolicy(true);
                const rules = createCategoryTaxRulesCollection(POLICY_ID, category, 'id_TAX_RATE_1');

                // When retrieving the tax from the associated category
                const categoryTaxCode = TransactionUtils.getCategoryTaxCode(category, buildDistanceTransaction(), fakePolicy, rules);

                // Then the category rule fills the slot the rate left empty, rather than the workspace default
                expect(categoryTaxCode).toBe('id_TAX_RATE_1');
            });

            it('should keep the rate tax rate when distance tax tracking is on and the rate has its own tax rate', () => {
                // Given a policy whose distance rates track tax, where the selected rate carries its own tax rate
                const fakePolicy = buildDistancePolicy(true, 'id_TAX_RATE_2');
                const rules = createCategoryTaxRulesCollection(POLICY_ID, category, 'id_TAX_RATE_1');

                // When retrieving the tax from the associated category
                const categoryTaxCode = TransactionUtils.getCategoryTaxCode(category, buildDistanceTransaction(), fakePolicy, rules);

                // Then the category rule is skipped, because the rate's own tax rate takes precedence over it
                expect(categoryTaxCode).toBeUndefined();
            });

            it('should apply the category rule when the rate points at a tax rate that was disabled', () => {
                // Given a distance rate that still points at a tax rate the admin has since disabled
                const fakePolicy = buildDistancePolicy(true, 'id_TAX_RATE_2', true);
                const rules = createCategoryTaxRulesCollection(POLICY_ID, category, 'id_TAX_RATE_1');

                // When retrieving the tax from the associated category
                const categoryTaxCode = TransactionUtils.getCategoryTaxCode(category, buildDistanceTransaction(), fakePolicy, rules);

                // Then the rate counts as having no tax rate, so the category rule applies no matter which of the two the user picked first
                expect(categoryTaxCode).toBe('id_TAX_RATE_1');
            });

            it('should fall back to the workspace default when the category rule points at a disabled tax rate', () => {
                // Given a category rule pointing at a tax rate the admin has since disabled, on a rate with no tax rate of its own
                const fakePolicy: Policy = {
                    ...buildDistancePolicy(true),
                    taxRates: {
                        ...CONST.DEFAULT_TAX,
                        taxes: {
                            ...CONST.DEFAULT_TAX.taxes,
                            // eslint-disable-next-line @typescript-eslint/naming-convention
                            id_TAX_RATE_1: {name: 'Tax Rate 1', value: '5%', isDisabled: true},
                        },
                    },
                };
                const rules = createCategoryTaxRulesCollection(POLICY_ID, category, 'id_TAX_RATE_1');

                // When retrieving the tax from the associated category
                const categoryTaxCode = TransactionUtils.getCategoryTaxCode(category, buildDistanceTransaction(), fakePolicy, rules);

                // Then the rule is skipped, because the expense cannot carry a tax rate the user is no longer offered
                expect(categoryTaxCode).toBe('id_TAX_EXEMPT');
            });

            it('should return undefined when distance tax tracking is disabled', () => {
                // Given a category rule on a policy whose distance rates do not track tax
                const fakePolicy = buildDistancePolicy(false);
                const rules = createCategoryTaxRulesCollection(POLICY_ID, category, 'id_TAX_RATE_1');

                // When retrieving the tax from the associated category
                const categoryTaxCode = TransactionUtils.getCategoryTaxCode(category, buildDistanceTransaction(), fakePolicy, rules);

                // Then no tax is resolved, because the Tax field is hidden and a value written there would be invisible
                expect(categoryTaxCode).toBeUndefined();
            });
        });

        it('should return undefined when the policy has no expense defaults', () => {
            // Given taxes are on, so the only reason to skip a default is that no rule matches
            // When resolving the category tax with no rules configured
            const categoryTaxCode = TransactionUtils.getCategoryTaxCode('Advertising', generateTransaction(), policyWithTaxTracking, {});

            // Then no rule applies
            expect(categoryTaxCode).toBeUndefined();
        });
    });

    describe('getDefaultTaxCode for distance requests', () => {
        const RATE_ID = 'rate_1';

        const buildDistancePolicy = ({
            rateTaxCode,
            isRateTaxDisabled = false,
            isDefaultTaxDisabled = false,
        }: {
            rateTaxCode: string;
            isRateTaxDisabled?: boolean;
            isDefaultTaxDisabled?: boolean;
        }) =>
            ({
                ...createRandomPolicy(0),
                tax: {trackingEnabled: true},
                areRulesEnabled: true,
                taxRates: {
                    ...CONST.DEFAULT_TAX,
                    taxes: {
                        // eslint-disable-next-line @typescript-eslint/naming-convention
                        id_TAX_EXEMPT: {name: 'Tax exempt', value: '0%', isDisabled: isDefaultTaxDisabled},
                        // eslint-disable-next-line @typescript-eslint/naming-convention
                        id_TAX_RATE_1: {name: 'Tax Rate 1', value: '5%', isDisabled: isRateTaxDisabled},
                    },
                },
                customUnits: {
                    distance: {
                        customUnitID: 'distance',
                        name: CONST.CUSTOM_UNITS.NAME_DISTANCE,
                        attributes: {unit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES, taxEnabled: true},
                        rates: {
                            [RATE_ID]: {customUnitRateID: RATE_ID, name: 'Custom rate', rate: 100, enabled: true, attributes: {taxRateExternalID: rateTaxCode, taxClaimablePercentage: 1}},
                        },
                    },
                },
            }) as Policy;

        const distanceTransaction: Transaction = {
            ...generateTransaction(),
            iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE_MANUAL,
            comment: {type: CONST.TRANSACTION.TYPE.CUSTOM_UNIT, customUnit: {name: CONST.CUSTOM_UNITS.NAME_DISTANCE, customUnitRateID: RATE_ID}},
        };

        it("returns the distance rate's tax code while it is enabled", () => {
            // Given a distance rate whose reclaimable tax rate is still enabled
            const policy = buildDistancePolicy({rateTaxCode: 'id_TAX_RATE_1'});

            // When resolving the default tax code for a distance expense on that rate
            // Then the rate's own tax code is used
            expect(TransactionUtils.getDefaultTaxCode(policy, distanceTransaction)).toBe('id_TAX_RATE_1');
        });

        it("falls back to the policy default when the distance rate's tax rate was disabled", () => {
            // Given a distance rate that still points at a tax rate the admin has since disabled
            const policy = buildDistancePolicy({rateTaxCode: 'id_TAX_RATE_1', isRateTaxDisabled: true});

            // When resolving the default tax code for a distance expense on that rate
            // Then the disabled code is skipped so the split/save request isn't rejected, and the policy default is used
            expect(TransactionUtils.getDefaultTaxCode(policy, distanceTransaction)).toBe('id_TAX_EXEMPT');
        });

        it('returns undefined when both the distance rate tax and the policy default are disabled', () => {
            // Given a disabled distance rate tax and a disabled policy default
            const policy = buildDistancePolicy({rateTaxCode: 'id_TAX_RATE_1', isRateTaxDisabled: true, isDefaultTaxDisabled: true});

            // When resolving the default tax code for a distance expense on that rate
            // Then no tax code is returned, because none of them can be picked
            expect(TransactionUtils.getDefaultTaxCode(policy, distanceTransaction)).toBeUndefined();
        });

        it('taxes only the reimbursable distance when a commuter exclusion applies', () => {
            // Given a 30 mile trip on a taxed rate, where the workspace excludes 10 miles as a commute
            const policy = buildDistancePolicy({rateTaxCode: 'id_TAX_RATE_1'});
            const buildTrip = (customUnit: TransactionCustomUnit): Transaction => ({
                ...distanceTransaction,
                comment: {
                    type: CONST.TRANSACTION.TYPE.CUSTOM_UNIT,
                    customUnit: {name: CONST.CUSTOM_UNITS.NAME_DISTANCE, customUnitRateID: RATE_ID, distanceUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES, ...customUnit},
                },
            });

            // When computing the tax for the full trip, the excluded trip, and a trip of only the reimbursable part
            const fullTrip = TransactionUtils.getDistanceRateTaxUpdates(policy, buildTrip({quantity: 30}), RATE_ID, {}, getCurrencyDecimalsLocal);
            const excludedTrip = TransactionUtils.getDistanceRateTaxUpdates(
                policy,
                buildTrip({quantity: 30, commuterExclusion: 10, reimbursableDistance: 20}),
                RATE_ID,
                {},
                getCurrencyDecimalsLocal,
            );
            const shortTrip = TransactionUtils.getDistanceRateTaxUpdates(policy, buildTrip({quantity: 20}), RATE_ID, {}, getCurrencyDecimalsLocal);

            // Then the commute is left out of the tax, so the expense is taxed as if it were only the reimbursable 20 miles
            expect(excludedTrip.taxAmount).toBe(shortTrip.taxAmount);
            expect(excludedTrip.taxAmount).toBeLessThan(fullTrip.taxAmount);
        });

        it('makes getDistanceRateTaxUpdates drop the disabled tax rate', () => {
            // Given a distance rate that still points at a disabled tax rate
            const policy = buildDistancePolicy({rateTaxCode: 'id_TAX_RATE_1', isRateTaxDisabled: true});

            // When computing the tax updates for that distance rate
            const {taxCode} = TransactionUtils.getDistanceRateTaxUpdates(policy, distanceTransaction, RATE_ID, {}, getCurrencyDecimalsLocal);

            // Then the disabled tax code is not used
            expect(taxCode).toBe('id_TAX_EXEMPT');
        });

        describe('getCategoryTaxDetails for a distance split', () => {
            // A rate carrying its own tax rate outranks a category rule, so the rate is left without one.
            const buildRuledPolicy = () => buildDistancePolicy({rateTaxCode: ''});

            it("applies the category rule's rate", () => {
                // Given a workspace whose Car category carries a tax rule
                const policy = buildRuledPolicy();

                // When the tax for a distance split on that category is resolved
                const {categoryTaxCode} = TransactionUtils.getCategoryTaxDetails(
                    'Car',
                    distanceTransaction,
                    policy,
                    createCategoryTaxRulesCollection(policy.id, 'Car', 'id_TAX_RATE_1'),
                    getCurrencyDecimalsLocal,
                );

                // Then the rule's rate is used
                expect(categoryTaxCode).toBe('id_TAX_RATE_1');
            });

            it('falls back to the workspace default for a category with no rule', () => {
                // Given the same workspace, and a category it has no rule for
                const policy = buildRuledPolicy();

                // When the tax for a distance split on that category is resolved
                const {categoryTaxCode} = TransactionUtils.getCategoryTaxDetails(
                    'Equipment',
                    distanceTransaction,
                    policy,
                    createCategoryTaxRulesCollection(policy.id, 'Car', 'id_TAX_RATE_1'),
                    getCurrencyDecimalsLocal,
                );

                // Then the workspace default is written rather than nothing, so switching away from a category with
                // a rule does not leave that category's rate on the split
                expect(categoryTaxCode).toBe('id_TAX_EXEMPT');
            });

            it('leaves a split alone on a workspace with no category tax rule at all', () => {
                // Given a workspace with no category tax rule, so the split's tax was never rule driven
                const policy = buildRuledPolicy();

                // When the tax for a distance split is resolved
                const {categoryTaxCode} = TransactionUtils.getCategoryTaxDetails('Equipment', distanceTransaction, policy, {}, getCurrencyDecimalsLocal);

                // Then nothing is written, so whatever tax the split holds stands
                expect(categoryTaxCode).toBeUndefined();
            });
        });
    });

    describe('getUpdatedTransaction', () => {
        it('uses the supplied translator for a pending route instead of the global locale', () => {
            // Given a translator whose output differs from the global locale
            const translate = jest.fn(() => 'Injected pending label');
            const transaction = generateTransaction({comment: {waypoints: {}}});

            // When a waypoint edit has no resolved route yet
            const updatedTransaction = TransactionUtils.getUpdatedTransaction({
                translate,
                transaction,
                transactionChanges: {waypoints: {waypoint0: {address: 'New destination'}}},
                isFromExpenseReport: false,
                personalPolicyOutputCurrency: undefined,
                getCurrencySymbol: getCurrencySymbolLocal,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
            });

            // Then the optimistic merchant comes from the caller's translator
            expect(translate).toHaveBeenCalledWith('iou.fieldPending');
            expect(updatedTransaction.modifiedMerchant).toBe('Injected pending label');
        });

        it('should preserve a confirmed zero Scan amount while another field edit is pending', () => {
            // Given a submitted Scan whose explicit zero survived a cache reset without its draft flag
            const transaction = generateTransaction({
                amount: 0,
                modifiedAmount: '',
                iouRequestType: CONST.IOU.REQUEST_TYPE.SCAN,
                merchant: 'Zero Scan',
                receipt: {source: 'https://example.com/receipt.jpg', state: CONST.IOU.RECEIPT_STATE.OPEN},
            });

            // When the merchant is edited and marked pending while offline
            const updatedTransaction = TransactionUtils.getUpdatedTransaction({
                translate: translateLocal,
                transaction,
                isFromExpenseReport: true,
                transactionChanges: {merchant: 'Zero Scan edited'},
                personalPolicyOutputCurrency: undefined,
                getCurrencySymbol: getCurrencySymbolLocal,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
            });
            updatedTransaction.pendingFields = {merchant: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE};

            // Then the optimistic edit retains proof that zero is valid instead of showing a missing-amount error
            expect(updatedTransaction.isAmountSet).toBe(true);
            expect(TransactionUtils.isFailedScanAmountPlaceholder(updatedTransaction)).toBe(false);
        });

        it('should keep a genuinely missing failed Scan amount missing while another field edit is pending', () => {
            // Given a failed Scan whose zero is still an unconfirmed placeholder
            const transaction = generateTransaction({
                amount: 0,
                modifiedAmount: '',
                iouRequestType: CONST.IOU.REQUEST_TYPE.SCAN,
                merchant: 'Failed Scan',
                receipt: {source: 'https://example.com/receipt.jpg', state: CONST.IOU.RECEIPT_STATE.SCAN_FAILED},
            });

            // When the merchant is edited and marked pending while offline
            const updatedTransaction = TransactionUtils.getUpdatedTransaction({
                translate: translateLocal,
                transaction,
                isFromExpenseReport: true,
                transactionChanges: {merchant: 'Failed Scan edited'},
                personalPolicyOutputCurrency: undefined,
                getCurrencySymbol: getCurrencySymbolLocal,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
            });
            updatedTransaction.pendingFields = {merchant: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE};

            // Then the edit does not incorrectly confirm the missing amount
            expect(updatedTransaction.isAmountSet).not.toBe(true);
            expect(TransactionUtils.isFailedScanAmountPlaceholder(updatedTransaction)).toBe(true);
        });

        it('should clear the workspace amount from Search when the amount is edited', () => {
            // Given a searched expense whose workspace amount came from Search
            const transaction = generateTransaction({amount: -1000, currency: CONST.CURRENCY.USD, policyConvertedAmount: -1000, policyCurrency: CONST.CURRENCY.USD});

            // When its amount is edited
            const updatedTransaction = TransactionUtils.getUpdatedTransaction({
                translate: translateLocal,
                transaction,
                isFromExpenseReport: true,
                transactionChanges: {amount: 2500},
                personalPolicyOutputCurrency: undefined,
                getCurrencySymbol: getCurrencySymbolLocal,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
            });

            // Then the stale workspace amount is cleared so the expense shows its own amount until the next search
            expect(updatedTransaction.policyConvertedAmount).toBeNull();
        });

        it('should clear the workspace amount when the amount is edited on a transaction without one', () => {
            // Given an expense whose stored copy has no workspace amount, while the Search snapshot still holds one from an earlier search
            const transaction = generateTransaction({amount: -1000, currency: CONST.CURRENCY.USD});

            // When its amount is edited
            const updatedTransaction = TransactionUtils.getUpdatedTransaction({
                translate: translateLocal,
                transaction,
                isFromExpenseReport: true,
                transactionChanges: {amount: 2500},
                personalPolicyOutputCurrency: undefined,
                getCurrencySymbol: getCurrencySymbolLocal,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
            });

            // Then the update still clears it, so the snapshot does not keep showing the old workspace amount
            expect(updatedTransaction.policyConvertedAmount).toBeNull();
        });

        it('should keep the workspace amount from Search when the amount does not change', () => {
            // Given a searched expense whose workspace amount came from Search
            const transaction = generateTransaction({amount: -1000, currency: CONST.CURRENCY.USD, policyConvertedAmount: -1000, policyCurrency: CONST.CURRENCY.USD});

            // When only its merchant is edited
            const updatedTransaction = TransactionUtils.getUpdatedTransaction({
                translate: translateLocal,
                transaction,
                isFromExpenseReport: true,
                transactionChanges: {merchant: 'New merchant'},
                personalPolicyOutputCurrency: undefined,
                getCurrencySymbol: getCurrencySymbolLocal,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
            });

            // Then the workspace amount stays because it still matches the expense
            expect(updatedTransaction.policyConvertedAmount).toBe(-1000);
        });

        it('should update transaction when distance is changed', () => {
            // Given: a policy with a mileage rate
            const fakePolicy: Policy = {
                ...createRandomPolicy(0),
                customUnits: {
                    distance: {
                        name: CONST.CUSTOM_UNITS.NAME_DISTANCE,
                        customUnitID: 'distance',
                        rates: {
                            default: {
                                customUnitRateID: '1',
                                currency: CONST.CURRENCY.USD,
                                rate: 1, // 1 USD per mile
                            },
                        },
                        attributes: {
                            unit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES,
                        },
                    },
                },
            };
            const transaction = generateTransaction({
                iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE_MAP,
                comment: {
                    customUnit: {
                        distanceUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES,
                        quantity: 10, // original distance
                    },
                },
                currency: CONST.CURRENCY.USD,
            });

            const newDistance = 20; // change distance to 20 miles
            const translate = jest.fn(() => 'Injected distance label');

            // When: updating the transaction with a new distance
            const updatedTransaction = TransactionUtils.getUpdatedTransaction({
                translate,
                transaction,
                isFromExpenseReport: false,
                policy: fakePolicy,
                transactionChanges: {distance: newDistance},
                personalPolicyOutputCurrency: undefined,
                getCurrencySymbol: getCurrencySymbolLocal,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
            });

            // Then: quantity should be updated
            expect(updatedTransaction.comment?.customUnit?.quantity).toBe(newDistance);
            expect(translate).toHaveBeenCalledWith('common.mile');

            // And: amount should be recalculated (20 miles × 1 USD = 20)
            expect(updatedTransaction.modifiedAmount).toBe(20);

            // And: merchant should be updated with mileage description
            expect(updatedTransaction.modifiedMerchant).toContain('20');

            // And: currency should be set from policy mileage rate
            expect(updatedTransaction.modifiedCurrency).toBe(CONST.CURRENCY.USD);

            // And: pending fields should mark distance-related updates
            expect(updatedTransaction.pendingFields).toMatchObject({
                quantity: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                amount: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                merchant: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
            });
        });

        it('leaves the existing routes intact when only the distance changes', () => {
            // A manual distance edit used to null out `routes.route0.distance`. That also wipes the alternate routes
            // the Map tab and the footer read from, so the routes are left untouched now and the manually typed value
            // lives only in `customUnit.quantity`.
            const routes: Routes = {
                route0: {
                    distance: 16093.44,
                    geometry: {
                        coordinates: [
                            [0, 0],
                            [1, 1],
                        ],
                    },
                },
                route1: {
                    distance: 19312.13,
                    geometry: {
                        coordinates: [
                            [0, 0],
                            [2, 2],
                        ],
                    },
                },
            };
            const transaction = generateTransaction({
                comment: {
                    customUnit: {
                        distanceUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES,
                        quantity: 10,
                    },
                },
                routes,
            });

            const updatedTransaction = TransactionUtils.getUpdatedTransaction({
                translate: translateLocal,
                transaction,
                isFromExpenseReport: false,
                policy: undefined,
                transactionChanges: {distance: 20},
                personalPolicyOutputCurrency: undefined,
                getCurrencySymbol: getCurrencySymbolLocal,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
            });

            expect(updatedTransaction.routes).toEqual(routes);
            expect(updatedTransaction.comment?.customUnit?.quantity).toBe(20);
        });

        it('recalculates amount/merchant on a rate change when waypoints are pending but the distance is known locally', () => {
            // Given: a policy with two mileage rates
            const fakePolicy: Policy = {
                ...createRandomPolicy(0),
                customUnits: {
                    distance: {
                        name: CONST.CUSTOM_UNITS.NAME_DISTANCE,
                        customUnitID: 'distance',
                        rates: {
                            rate1: {customUnitRateID: 'rate1', currency: CONST.CURRENCY.USD, rate: 1},
                            rate2: {customUnitRateID: 'rate2', currency: CONST.CURRENCY.USD, rate: 2},
                        },
                        attributes: {
                            unit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES,
                        },
                    },
                },
            };
            // And: a freshly created (not-yet-confirmed) waypoint expense — waypoints are pending on the server,
            // but the route distance is already known locally (quantity).
            const transaction = generateTransaction({
                comment: {
                    customUnit: {
                        customUnitRateID: 'rate1',
                        distanceUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES,
                        quantity: 10,
                    },
                },
                currency: CONST.CURRENCY.USD,
                pendingFields: {waypoints: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD},
            });

            // When: changing the rate while waypoints are still pending
            const updatedTransaction = TransactionUtils.getUpdatedTransaction({
                translate: translateLocal,
                transaction,
                isFromExpenseReport: false,
                policy: fakePolicy,
                transactionChanges: {customUnitRateID: 'rate2'},
                personalPolicyOutputCurrency: undefined,
                getCurrencySymbol: getCurrencySymbolLocal,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
            });

            // Then: the amount/merchant are recalculated locally against the new rate (10 mi × rate2), not deferred to the server
            expect(updatedTransaction.comment?.customUnit?.customUnitRateID).toBe('rate2');
            expect(updatedTransaction.modifiedAmount).toBe(20);
            expect(updatedTransaction.modifiedMerchant).toContain('mi');
        });

        it('defers amount/merchant recalculation on a rate change when waypoints are pending and no distance is known locally', () => {
            // Given: a policy with two mileage rates
            const fakePolicy: Policy = {
                ...createRandomPolicy(0),
                customUnits: {
                    distance: {
                        name: CONST.CUSTOM_UNITS.NAME_DISTANCE,
                        customUnitID: 'distance',
                        rates: {
                            rate1: {customUnitRateID: 'rate1', currency: CONST.CURRENCY.USD, rate: 1},
                            rate2: {customUnitRateID: 'rate2', currency: CONST.CURRENCY.USD, rate: 2},
                        },
                        attributes: {
                            unit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES,
                        },
                    },
                },
            };
            // And: waypoint addresses were just edited — the server is computing the route, so there is no
            // local distance (no quantity, no routes) to recalculate from.
            const transaction = generateTransaction({
                comment: {
                    customUnit: {
                        customUnitRateID: 'rate1',
                        distanceUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES,
                    },
                },
                currency: CONST.CURRENCY.USD,
                pendingFields: {waypoints: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD},
            });

            // When: changing the rate while waypoints are still pending
            const updatedTransaction = TransactionUtils.getUpdatedTransaction({
                translate: translateLocal,
                transaction,
                isFromExpenseReport: false,
                policy: fakePolicy,
                transactionChanges: {customUnitRateID: 'rate2'},
                personalPolicyOutputCurrency: undefined,
                getCurrencySymbol: getCurrencySymbolLocal,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
            });

            // Then: the rate id updates, but amount/merchant recalculation is deferred to the server (no valid local mileage data)
            expect(updatedTransaction.comment?.customUnit?.customUnitRateID).toBe('rate2');
            expect(updatedTransaction.modifiedAmount).not.toBe(20);
        });

        it('defers amount/merchant recalculation on a rate change after a waypoint edit cleared the prior route', () => {
            // Given: a policy with two mileage rates
            const fakePolicy: Policy = {
                ...createRandomPolicy(0),
                customUnits: {
                    distance: {
                        name: CONST.CUSTOM_UNITS.NAME_DISTANCE,
                        customUnitID: 'distance',
                        rates: {
                            rate1: {customUnitRateID: 'rate1', currency: CONST.CURRENCY.USD, rate: 1},
                            rate2: {customUnitRateID: 'rate2', currency: CONST.CURRENCY.USD, rate: 2},
                        },
                        attributes: {
                            unit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES,
                        },
                    },
                },
            };
            // And: an existing distance expense with a known route
            const transaction = generateTransaction({
                comment: {
                    customUnit: {
                        customUnitRateID: 'rate1',
                        distanceUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES,
                        quantity: 10,
                    },
                    waypoints: {waypoint0: {lat: 0, lng: 0}, waypoint1: {lat: 1, lng: 1}},
                },
                routes: {
                    route0: {
                        distance: 16093,
                        geometry: {
                            coordinates: [
                                [0, 0],
                                [1, 1],
                            ],
                            type: 'LineString',
                        },
                    },
                },
                currency: CONST.CURRENCY.USD,
            });

            // When: the waypoints are edited and the new route hasn't arrived from the server yet
            const transactionAfterWaypointEdit = TransactionUtils.getUpdatedTransaction({
                translate: translateLocal,
                transaction,
                isFromExpenseReport: false,
                policy: fakePolicy,
                transactionChanges: {waypoints: {waypoint0: {lat: 2, lng: 2}, waypoint1: {lat: 3, lng: 3}}},
                personalPolicyOutputCurrency: undefined,
                getCurrencySymbol: getCurrencySymbolLocal,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
            });

            // Then: the prior route's distance is cleared, since it no longer describes the edited trip
            expect(transactionAfterWaypointEdit.comment?.customUnit?.quantity).toBeFalsy();
            expect(transactionAfterWaypointEdit.routes).toBeFalsy();

            // When: the rate is changed before the new route arrives
            const updatedTransaction = TransactionUtils.getUpdatedTransaction({
                translate: translateLocal,
                transaction: transactionAfterWaypointEdit,
                isFromExpenseReport: false,
                policy: fakePolicy,
                transactionChanges: {customUnitRateID: 'rate2'},
                personalPolicyOutputCurrency: undefined,
                getCurrencySymbol: getCurrencySymbolLocal,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
            });

            // Then: the rate id updates, but there is no local distance left to recalculate from
            expect(updatedTransaction.comment?.customUnit?.customUnitRateID).toBe('rate2');
            expect(updatedTransaction.modifiedAmount).toBe(CONST.IOU.DEFAULT_AMOUNT);
        });

        it.each`
            distanceChanged | commuterSettingChanged | rateUnitChanged
            ${false}        | ${false}               | ${false}
            ${true}         | ${false}               | ${false}
            ${false}        | ${true}                | ${false}
            ${true}         | ${true}                | ${false}
            ${false}        | ${false}               | ${true}
            ${true}         | ${false}               | ${true}
            ${false}        | ${true}                | ${true}
            ${true}         | ${true}                | ${true}
        `(
            'preserves the saved commuter exclusion when distanceChanged=$distanceChanged, commuterSettingChanged=$commuterSettingChanged, and rateUnitChanged=$rateUnitChanged',
            ({distanceChanged, commuterSettingChanged, rateUnitChanged}) => {
                const targetUnit = rateUnitChanged ? CONST.CUSTOM_UNITS.DISTANCE_UNIT_KILOMETERS : CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES;
                const fakePolicy: Policy = {
                    ...createRandomPolicy(0),
                    commuterExclusions: {
                        method: CONST.POLICY.COMMUTER_EXCLUSION_METHOD.FIXED_DISTANCE,
                        fixedDistance: commuterSettingChanged ? 5 : 3,
                        fixedDistanceUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES,
                    },
                    customUnits: {
                        distance: {
                            name: CONST.CUSTOM_UNITS.NAME_DISTANCE,
                            customUnitID: 'distance',
                            rates: {
                                ID1: {customUnitRateID: '1', currency: CONST.CURRENCY.EUR, rate: 10},
                                ID2: {customUnitRateID: '2', currency: CONST.CURRENCY.EUR, rate: 30},
                            },
                            attributes: {unit: targetUnit},
                        },
                    },
                };
                const transaction = generateTransaction({
                    iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE_MAP,
                    comment: {
                        customUnit: {
                            customUnitRateID: 'ID1',
                            distanceUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES,
                            quantity: 10,
                            commuterExclusion: 3,
                            reimbursableDistance: 7,
                            commuterExclusionMethod: CONST.POLICY.COMMUTER_EXCLUSION_METHOD.FIXED_DISTANCE,
                        },
                    },
                    currency: CONST.CURRENCY.USD,
                });

                const updatedTransaction = TransactionUtils.getUpdatedTransaction({
                    translate: translateLocal,
                    transaction,
                    isFromExpenseReport: false,
                    policy: fakePolicy,
                    transactionChanges: {
                        ...(distanceChanged ? {distance: 20} : {}),
                        ...(rateUnitChanged ? {customUnitRateID: 'ID2'} : {}),
                    },
                    personalPolicyOutputCurrency: undefined,
                    getCurrencySymbol: getCurrencySymbolLocal,
                    getCurrencyDecimals: getCurrencyDecimalsLocal,
                });

                const expectedExclusion = rateUnitChanged ? 4.83 : 3;
                // A manual distance edit overrides any unit-conversion result: quantity becomes the entered value (20).
                let expectedDistance = rateUnitChanged ? 16.09 : 10;
                if (distanceChanged) {
                    expectedDistance = 20;
                }
                const expectedReimbursableDistance = expectedDistance - expectedExclusion;
                expect(updatedTransaction.comment?.customUnit?.customUnitRateID).toBe(rateUnitChanged ? 'ID2' : 'ID1');
                expect(updatedTransaction.comment?.customUnit?.distanceUnit).toBe(targetUnit);
                expect(updatedTransaction.comment?.customUnit?.quantity).toBeCloseTo(expectedDistance);
                expect(updatedTransaction.comment?.customUnit?.commuterExclusion).toBeCloseTo(expectedExclusion);
                expect(updatedTransaction.comment?.customUnit?.reimbursableDistance).toBeCloseTo(expectedReimbursableDistance);

                if (distanceChanged || rateUnitChanged) {
                    const expectedRate = rateUnitChanged ? 30 : 10;
                    expect(updatedTransaction.modifiedAmount).toBe(Math.round(expectedReimbursableDistance * expectedRate));
                }
            },
        );

        it('does not apply a newly enabled commuter exclusion when a historical manual distance is changed', () => {
            const fakePolicy: Policy = {
                ...createRandomPolicy(0),
                commuterExclusions: {
                    method: CONST.POLICY.COMMUTER_EXCLUSION_METHOD.FIXED_DISTANCE,
                    fixedDistance: 3,
                    fixedDistanceUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES,
                },
                customUnits: {
                    distance: {
                        name: CONST.CUSTOM_UNITS.NAME_DISTANCE,
                        customUnitID: 'distance',
                        rates: {
                            default: {
                                customUnitRateID: '1',
                                currency: CONST.CURRENCY.USD,
                                rate: 1,
                            },
                        },
                        attributes: {
                            unit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES,
                        },
                    },
                },
            };
            const transaction = generateTransaction({
                iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE_MANUAL,
                comment: {
                    customUnit: {
                        distanceUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES,
                        quantity: 10,
                    },
                },
                currency: CONST.CURRENCY.USD,
            });

            const updatedTransaction = TransactionUtils.getUpdatedTransaction({
                translate: translateLocal,
                transaction,
                isFromExpenseReport: false,
                policy: fakePolicy,
                transactionChanges: {distance: 20},
                personalPolicyOutputCurrency: undefined,
                getCurrencySymbol: getCurrencySymbolLocal,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
            });

            expect(updatedTransaction.comment?.customUnit?.quantity).toBe(20);
            expect(updatedTransaction.comment?.customUnit?.commuterExclusion).toBeUndefined();
            expect(updatedTransaction.comment?.customUnit?.reimbursableDistance).toBeUndefined();
            expect(updatedTransaction.modifiedAmount).toBe(20);
        });

        it('recalculates commuter exclusion data when an alternate route is selected', () => {
            const fakePolicy: Policy = {
                ...createRandomPolicy(0),
                commuterExclusions: {
                    method: CONST.POLICY.COMMUTER_EXCLUSION_METHOD.FIXED_DISTANCE,
                    fixedDistance: 3,
                    fixedDistanceUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES,
                },
                customUnits: {
                    distance: {
                        name: CONST.CUSTOM_UNITS.NAME_DISTANCE,
                        customUnitID: 'distance',
                        rates: {
                            default: {
                                customUnitRateID: '1',
                                currency: CONST.CURRENCY.USD,
                                rate: 1,
                            },
                        },
                        attributes: {
                            unit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES,
                        },
                    },
                },
            };
            // A 10 mile primary route and a 20 mile alternate one.
            const transaction = generateTransaction({
                iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE_MAP,
                comment: {
                    selectedRouteKey: CONST.TRANSACTION.DEFAULT_ROUTE_KEY,
                    customUnit: {
                        distanceUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES,
                        quantity: 10,
                        routeDistanceMeters: 16093.44,
                        commuterExclusion: 3,
                        reimbursableDistance: 7,
                        commuterExclusionMethod: CONST.POLICY.COMMUTER_EXCLUSION_METHOD.FIXED_DISTANCE,
                    },
                },
                routes: {
                    route0: {
                        distance: 16093.44,
                        geometry: {
                            coordinates: [
                                [0, 0],
                                [1, 1],
                            ],
                        },
                    },
                    route1: {
                        distance: 32186.88,
                        geometry: {
                            coordinates: [
                                [0, 0],
                                [2, 2],
                            ],
                        },
                    },
                },
                currency: CONST.CURRENCY.USD,
            });

            const updatedTransaction = TransactionUtils.getUpdatedTransaction({
                translate: translateLocal,
                transaction,
                isFromExpenseReport: false,
                policy: fakePolicy,
                transactionChanges: {selectedRouteKey: 'route1'},
                personalPolicyOutputCurrency: undefined,
                getCurrencySymbol: getCurrencySymbolLocal,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
            });

            // The commute is excluded from the new route's distance, so only the 17 reimbursable miles are charged.
            expect(updatedTransaction.comment?.customUnit?.quantity).toBe(20);
            expect(updatedTransaction.comment?.customUnit?.routeDistanceMeters).toBe(32186.88);
            expect(updatedTransaction.comment?.customUnit?.commuterExclusion).toBe(3);
            expect(updatedTransaction.comment?.customUnit?.reimbursableDistance).toBe(17);
            expect(updatedTransaction.modifiedAmount).toBe(17);
            expect(updatedTransaction.modifiedMerchant).toContain('17');
            expect(updatedTransaction.modifiedMerchant).not.toContain('20');
        });

        it('converts commuter exclusion data when the distance rate unit is changed', () => {
            // Given a policy with a 3 mile fixed distance commuter exclusion and a kilometer rate
            const fakePolicy: Policy = {
                ...createRandomPolicy(0),
                commuterExclusions: {
                    method: CONST.POLICY.COMMUTER_EXCLUSION_METHOD.FIXED_DISTANCE,
                    fixedDistance: 3,
                    fixedDistanceUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES,
                },
                customUnits: {
                    distance: {
                        name: CONST.CUSTOM_UNITS.NAME_DISTANCE,
                        customUnitID: 'distance',
                        rates: {
                            // getMileageRates keys its result by the rates map key, so it must match customUnitRateID
                            ID1: {
                                customUnitRateID: '1',
                                currency: CONST.CURRENCY.EUR,
                                rate: 10,
                            },
                            ID2: {
                                customUnitRateID: '2',
                                currency: CONST.CURRENCY.EUR,
                                rate: 30,
                            },
                        },
                        attributes: {
                            unit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_KILOMETERS,
                        },
                    },
                },
            };

            // And a 10 km route stored as a rounded mile quantity
            const transaction = generateTransaction({
                iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE_MAP,
                comment: {
                    customUnit: {
                        customUnitRateID: 'ID1',
                        distanceUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES,
                        quantity: 6.21,
                        routeDistanceMeters: 10000,
                        commuterExclusion: 3,
                        reimbursableDistance: 3.21,
                        commuterExclusionMethod: CONST.POLICY.COMMUTER_EXCLUSION_METHOD.FIXED_DISTANCE,
                    },
                },
                currency: CONST.CURRENCY.USD,
            });

            const updateRate = (transactionToUpdate: Transaction, policy: Policy | undefined, policies?: OnyxCollection<Policy>) =>
                TransactionUtils.getUpdatedTransaction({
                    translate: translateLocal,
                    transaction: transactionToUpdate,
                    isFromExpenseReport: false,
                    policy,
                    policies,
                    transactionChanges: {customUnitRateID: 'ID2'},
                    personalPolicyOutputCurrency: undefined,
                    getCurrencySymbol: getCurrencySymbolLocal,
                    getCurrencyDecimals: getCurrencyDecimalsLocal,
                });

            // When the rate is changed
            const updatedTransaction = updateRate(transaction, fakePolicy);

            // Then the original distance and commuter exclusion are converted to kilometers
            expect(updatedTransaction.comment?.customUnit?.distanceUnit).toBe(CONST.CUSTOM_UNITS.DISTANCE_UNIT_KILOMETERS);
            expect(updatedTransaction.comment?.customUnit?.quantity).toBe(10);
            expect(updatedTransaction.comment?.customUnit?.commuterExclusion).toBeCloseTo(4.83);
            expect(updatedTransaction.comment?.customUnit?.reimbursableDistance).toBeCloseTo(5.17);

            // And the amount and merchant use the converted reimbursable distance at the kilometer rate
            expect(updatedTransaction.modifiedAmount).toBe(155);
            expect(updatedTransaction.modifiedMerchant).toBe('5.17 km @ €0.30 / km');

            const manuallyOverriddenTransaction = {
                ...transaction,
                comment: {customUnit: {...transaction.comment?.customUnit, quantity: 8}},
            };
            const updatedManuallyOverriddenTransaction = updateRate(manuallyOverriddenTransaction, fakePolicy);

            expect(updatedManuallyOverriddenTransaction.comment?.customUnit?.quantity).toBe(12.87);
            expect(updatedManuallyOverriddenTransaction.comment?.customUnit?.reimbursableDistance).toBeCloseTo(8.04);
            expect(updatedManuallyOverriddenTransaction.modifiedAmount).toBe(241);
            expect(updatedManuallyOverriddenTransaction.modifiedMerchant).toBe('8.04 km @ €0.30 / km');

            const transactionWithoutAppliedCommuterExclusion = {
                ...transaction,
                comment: {
                    customUnit: {
                        ...transaction.comment?.customUnit,
                        commuterExclusion: undefined,
                        reimbursableDistance: undefined,
                        commuterExclusionMethod: undefined,
                    },
                },
            };
            expect(updateRate(transactionWithoutAppliedCommuterExclusion, fakePolicy).comment?.customUnit?.quantity).toBe(9.99);

            const policies = {[`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`]: fakePolicy};
            expect(updateRate(transaction, undefined, policies).comment?.customUnit?.quantity).toBe(10);
            expect(updateRate(manuallyOverriddenTransaction, undefined, policies).comment?.customUnit?.quantity).toBe(12.87);

            const legacyTransaction = {
                ...transaction,
                comment: {customUnit: {...transaction.comment?.customUnit, routeDistanceMeters: undefined, quantity: 10}},
            };
            expect(updateRate(legacyTransaction, fakePolicy).comment?.customUnit?.quantity).toBe(16.09);
        });

        it('threads personalPolicyOutputCurrency into the recalculated rate for a P2P distance expense with no policy', async () => {
            // A P2P distance expense (FAKE_P2P_ID) has no policy rate, so the mileage currency comes from the
            // resolved personal-policy currency that getUpdatedTransaction forwards to getRate. getRateForP2P only
            // returns that resolved currency when the default P2P rate is loaded, so seed it here.
            await Onyx.merge(ONYXKEYS.DEFAULT_P2P_MILEAGE_RATE, {rate: 30, unit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES});
            await waitForBatchedUpdates();

            try {
                // transaction.currency is deliberately USD so a passing result proves the EUR came from
                // personalPolicyOutputCurrency, not from the transaction itself.
                const transaction = generateTransaction({
                    currency: CONST.CURRENCY.USD,
                    comment: {
                        customUnit: {
                            customUnitRateID: CONST.CUSTOM_UNITS.FAKE_P2P_ID,
                            distanceUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES,
                            quantity: 10,
                        },
                    },
                });

                const updatedTransaction = TransactionUtils.getUpdatedTransaction({
                    translate: translateLocal,
                    transaction,
                    isFromExpenseReport: false,
                    policy: undefined,
                    transactionChanges: {distance: 20},
                    personalPolicyOutputCurrency: 'EUR',
                    getCurrencySymbol: getCurrencySymbolLocal,
                    getCurrencyDecimals: getCurrencyDecimalsLocal,
                });

                // Currency + merchant follow the threaded personal currency (EUR), and amount = 20 mi × 30¢ = 600.
                expect(updatedTransaction.modifiedCurrency).toBe('EUR');
                expect(updatedTransaction.modifiedMerchant).toContain('€');
                expect(updatedTransaction.modifiedMerchant).toContain('0.30');
                expect(updatedTransaction.modifiedAmount).toBe(600);
            } finally {
                await Onyx.merge(ONYXKEYS.DEFAULT_P2P_MILEAGE_RATE, null);
                await waitForBatchedUpdates();
            }
        });

        it('uses the resolved personal-policy currency (not transaction.currency) when recalculating a P2P expense from edited waypoints', async () => {
            // Regression: the waypoint/route branch used to format the merchant with transaction.currency and never set
            // modifiedCurrency, so a P2P expense whose personal currency differs from transaction.currency would show a
            // rate in the old currency for an amount computed in the new one (visible offline / before the server responds).
            await Onyx.merge(ONYXKEYS.DEFAULT_P2P_MILEAGE_RATE, {rate: 30, unit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES});
            await waitForBatchedUpdates();

            try {
                const transaction = generateTransaction({
                    currency: CONST.CURRENCY.USD,
                    comment: {
                        customUnit: {
                            customUnitRateID: CONST.CUSTOM_UNITS.FAKE_P2P_ID,
                            distanceUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES,
                            quantity: 10,
                        },
                        waypoints: {waypoint0: {address: 'Old A'}, waypoint1: {address: 'Old B'}},
                    },
                });

                // 32186.88 m ≈ 20 mi; at the EUR P2P rate of 30¢ the amount is 600.
                const updatedTransaction = TransactionUtils.getUpdatedTransaction({
                    translate: translateLocal,
                    transaction,
                    isFromExpenseReport: false,
                    policy: undefined,
                    transactionChanges: {
                        waypoints: {waypoint0: {address: 'New A'}, waypoint1: {address: 'New B'}},
                        routes: {
                            route0: {
                                distance: 32186.88,
                                geometry: {
                                    coordinates: [
                                        [0, 0],
                                        [1, 1],
                                    ],
                                },
                            },
                        },
                    },
                    personalPolicyOutputCurrency: 'EUR',
                    getCurrencySymbol: getCurrencySymbolLocal,
                    getCurrencyDecimals: getCurrencyDecimalsLocal,
                });

                // Merchant currency and modifiedCurrency both follow the EUR personal-policy rate, not the USD transaction currency.
                expect(updatedTransaction.modifiedCurrency).toBe('EUR');
                expect(updatedTransaction.modifiedMerchant).toContain('€');
                expect(updatedTransaction.modifiedMerchant).toContain('0.30');
                expect(updatedTransaction.modifiedAmount).toBe(600);
            } finally {
                await Onyx.merge(ONYXKEYS.DEFAULT_P2P_MILEAGE_RATE, null);
                await waitForBatchedUpdates();
            }
        });

        it('preserves the saved commuter exclusion when recalculating edited waypoints', () => {
            const fakePolicy: Policy = {
                ...createRandomPolicy(0),
                commuterExclusions: {
                    method: CONST.POLICY.COMMUTER_EXCLUSION_METHOD.FIXED_DISTANCE,
                    fixedDistance: 5,
                    fixedDistanceUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES,
                },
                customUnits: {
                    distance: {
                        name: CONST.CUSTOM_UNITS.NAME_DISTANCE,
                        customUnitID: 'distance',
                        rates: {default: {customUnitRateID: 'rate', currency: CONST.CURRENCY.USD, rate: 10}},
                        attributes: {unit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES},
                    },
                },
            };
            const transaction = generateTransaction({
                iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE_MAP,
                comment: {
                    customUnit: {
                        customUnitRateID: 'rate',
                        distanceUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES,
                        quantity: 10,
                        commuterExclusion: 3,
                        reimbursableDistance: 7,
                        commuterExclusionMethod: CONST.POLICY.COMMUTER_EXCLUSION_METHOD.FIXED_DISTANCE,
                    },
                    waypoints: {waypoint0: {address: 'Old A'}, waypoint1: {address: 'Old B'}},
                },
            });

            const updatedTransaction = TransactionUtils.getUpdatedTransaction({
                translate: translateLocal,
                transaction,
                isFromExpenseReport: false,
                policy: fakePolicy,
                transactionChanges: {
                    waypoints: {waypoint0: {address: 'New A'}, waypoint1: {address: 'New B'}},
                    routes: {
                        route0: {
                            distance: 32186.88,
                            geometry: {coordinates: [[0, 0]], type: 'LineString'},
                        },
                    },
                },
                personalPolicyOutputCurrency: undefined,
                getCurrencySymbol: getCurrencySymbolLocal,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
            });

            expect(updatedTransaction.comment?.customUnit).toMatchObject({quantity: 20, commuterExclusion: 3, reimbursableDistance: 17});
            expect(updatedTransaction.modifiedAmount).toBe(170);
        });

        it('does not carry a home and office exclusion onto edited waypoints', () => {
            // A home and office exclusion is derived from where the trip started and ended, so an edited trip
            // must not keep the deduction of the commute it used to be.
            const fakePolicy: Policy = {
                ...createRandomPolicy(0),
                commuterExclusions: {method: CONST.POLICY.COMMUTER_EXCLUSION_METHOD.HOME_AND_OFFICE},
                customUnits: {
                    distance: {
                        name: CONST.CUSTOM_UNITS.NAME_DISTANCE,
                        customUnitID: 'distance',
                        rates: {default: {customUnitRateID: 'rate', currency: CONST.CURRENCY.USD, rate: 10}},
                        attributes: {unit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES},
                    },
                },
            };

            // Given a 10 mile home to office commute that was excluded in full
            const transaction = generateTransaction({
                iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE_MAP,
                comment: {
                    customUnit: {
                        customUnitRateID: 'rate',
                        distanceUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES,
                        quantity: 10,
                        commuterExclusion: 10,
                        reimbursableDistance: 0,
                        commuterExclusionMethod: CONST.POLICY.COMMUTER_EXCLUSION_METHOD.HOME_AND_OFFICE,
                    },
                    waypoints: {waypoint0: {address: 'Home'}, waypoint1: {address: 'Office'}},
                },
            });

            // When its waypoints are edited to a 20 mile trip, the preview having been cleared with the routes
            const updatedTransaction = TransactionUtils.getUpdatedTransaction({
                translate: translateLocal,
                transaction,
                isFromExpenseReport: false,
                policy: fakePolicy,
                transactionChanges: {
                    waypoints: {waypoint0: {address: 'Client site'}, waypoint1: {address: 'Another client'}},
                    routes: {route0: {distance: 32186.88, geometry: {coordinates: [[0, 0]], type: 'LineString'}}},
                },
                personalPolicyOutputCurrency: undefined,
                getCurrencySymbol: getCurrencySymbolLocal,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
            });

            // Then the whole 20 miles is reimbursable, rather than the old commute coming off it
            expect(updatedTransaction.comment?.customUnit?.commuterExclusion ?? 0).toBe(0);
            expect(updatedTransaction.modifiedAmount).toBe(200);
        });

        it('applies the fresh home and office decision to edited waypoints', () => {
            const fakePolicy: Policy = {
                ...createRandomPolicy(0),
                commuterExclusions: {method: CONST.POLICY.COMMUTER_EXCLUSION_METHOD.HOME_AND_OFFICE},
                customUnits: {
                    distance: {
                        name: CONST.CUSTOM_UNITS.NAME_DISTANCE,
                        customUnitID: 'distance',
                        rates: {default: {customUnitRateID: 'rate', currency: CONST.CURRENCY.USD, rate: 10}},
                        attributes: {unit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES},
                    },
                },
            };

            // Given a commute that was excluded in full, and a decision for the edited trip saying it still
            // leaves home, with a 4 mile usual commute
            const transaction = generateTransaction({
                iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE_MAP,
                comment: {
                    customUnit: {
                        customUnitRateID: 'rate',
                        distanceUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES,
                        quantity: 10,
                        commuterExclusion: 10,
                        reimbursableDistance: 0,
                        commuterExclusionMethod: CONST.POLICY.COMMUTER_EXCLUSION_METHOD.HOME_AND_OFFICE,
                    },
                    waypoints: {waypoint0: {address: 'Home'}, waypoint1: {address: 'Office'}},
                },
                commuterExclusionPreview: {
                    policyID: fakePolicy.id,
                    hasExclusion: true,
                    isWholeTripExcluded: false,
                    commuteDistanceMeters: 6437.376,
                },
            });

            const updatedTransaction = TransactionUtils.getUpdatedTransaction({
                translate: translateLocal,
                transaction,
                isFromExpenseReport: false,
                policy: fakePolicy,
                transactionChanges: {
                    waypoints: {waypoint0: {address: 'Home'}, waypoint1: {address: 'Client site'}},
                    routes: {route0: {distance: 32186.88, geometry: {coordinates: [[0, 0]], type: 'LineString'}}},
                },
                personalPolicyOutputCurrency: undefined,
                getCurrencySymbol: getCurrencySymbolLocal,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
            });

            // Then only the usual commute comes off the 20 mile trip, not the old full-trip exclusion
            expect(updatedTransaction.comment?.customUnit?.quantity).toBe(20);
            expect(updatedTransaction.comment?.customUnit?.commuterExclusion).toBeCloseTo(4);
            expect(updatedTransaction.comment?.customUnit?.reimbursableDistance).toBeCloseTo(16);
            expect(updatedTransaction.modifiedAmount).toBe(160);
        });

        describe('when a distance expense moves to another day on a workspace that only excludes commutes on weekdays', () => {
            const weekdaysOnlyPolicy: Policy = {
                ...createRandomPolicy(0),
                commuterExclusions: {
                    method: CONST.POLICY.COMMUTER_EXCLUSION_METHOD.HOME_AND_OFFICE,
                    isWeekdaysOnly: true,
                },
                customUnits: {
                    distance: {
                        name: CONST.CUSTOM_UNITS.NAME_DISTANCE,
                        customUnitID: 'distance',
                        rates: {rate: {customUnitRateID: 'rate', currency: CONST.CURRENCY.USD, rate: 10}},
                        attributes: {unit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES},
                    },
                },
            };

            // A 10 mile trip on Friday 2026-12-11, with part or all of it excluded as a commute, and the backend's preview of
            // the member's commute when given
            const buildFridayTrip = (commuterExclusion: number, commuterExclusionPreview?: Transaction['commuterExclusionPreview']) =>
                generateTransaction({
                    created: '2026-12-11',
                    iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE_MAP,
                    commuterExclusionPreview,
                    comment: {
                        customUnit: {
                            customUnitRateID: 'rate',
                            distanceUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES,
                            quantity: 10,
                            commuterExclusion,
                            reimbursableDistance: 10 - commuterExclusion,
                            commuterExclusionMethod: CONST.POLICY.COMMUTER_EXCLUSION_METHOD.HOME_AND_OFFICE,
                        },
                    },
                });

            const moveTrip = (transaction: Transaction, created: string, isEditedByOwner = true, policy = weekdaysOnlyPolicy) =>
                TransactionUtils.getUpdatedTransaction({
                    translate: translateLocal,
                    transaction,
                    isFromExpenseReport: true,
                    policy,
                    transactionChanges: {created},
                    personalPolicyOutputCurrency: undefined,
                    getCurrencySymbol: getCurrencySymbolLocal,
                    getCurrencyDecimals: getCurrencyDecimalsLocal,
                    isEditedByOwner,
                });

            it('reimburses the whole trip right away when its owner moves a partial commute onto a weekend', () => {
                // Given a trip with 3 of its 10 miles excluded, so it doesn't run straight between home and the office
                const transaction = buildFridayTrip(3);

                // When its owner moves it to Saturday
                const updatedTransaction = moveTrip(transaction, '2026-12-12');

                // Then the commute is added back before the backend responds, since a weekend trip like it is never a commute
                expect(updatedTransaction.comment?.customUnit?.commuterExclusion).toBeNull();
                expect(updatedTransaction.comment?.customUnit?.reimbursableDistance).toBeNull();
                expect(updatedTransaction.comment?.customUnit?.commuterExclusionMethod).toBeNull();
                expect(updatedTransaction.modifiedAmount).toBe(-100);
            });

            it('reclaims tax on the whole trip right away when its owner moves a partial commute onto a weekend', () => {
                // Given a trip coded to 25% VAT with 3 of its 10 miles excluded, on a workspace where all of a trip's mileage is tax reclaimable
                const taxPolicy: Policy = {
                    ...weekdaysOnlyPolicy,
                    tax: {trackingEnabled: true},
                    taxRates: {name: 'Tax', defaultExternalID: 'vat', defaultValue: '25%', foreignTaxDefault: 'vat', taxes: {vat: {name: 'VAT', value: '25%'}}},
                    customUnits: {
                        distance: {
                            name: CONST.CUSTOM_UNITS.NAME_DISTANCE,
                            customUnitID: 'distance',
                            rates: {rate: {customUnitRateID: 'rate', currency: CONST.CURRENCY.USD, rate: 10, attributes: {taxClaimablePercentage: 1}}},
                            attributes: {unit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES, taxEnabled: true},
                        },
                    },
                };
                const transaction = {...buildFridayTrip(3), taxCode: 'vat'};

                // When its owner moves it to Saturday
                const updatedTransaction = moveTrip(transaction, '2026-12-12', true, taxPolicy);

                // Then tax is reclaimed on all 10 miles before the backend responds, since none of the trip is a commute any more,
                // which is the $0.20 of 25% VAT included in the trip's $1.00
                expect(updatedTransaction.taxAmount).toBe(-20);
            });

            // A 10 mile trip on Saturday 2026-12-12 reimbursed in full, with the backend's preview of a 3 mile commute when given
            const buildSaturdayTrip = (commuterExclusionPreview?: Transaction['commuterExclusionPreview']) =>
                generateTransaction({
                    created: '2026-12-12',
                    iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE_MAP,
                    commuterExclusionPreview,
                    comment: {
                        customUnit: {
                            customUnitRateID: 'rate',
                            distanceUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES,
                            quantity: 10,
                        },
                    },
                });
            const threeMileCommutePreview = {
                policyID: weekdaysOnlyPolicy.id,
                hasExclusion: true,
                isWholeTripExcluded: false,
                commuteDistanceMeters: DistanceRequestUtils.convertToDistanceInMeters(3, CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES),
            };

            it('takes the commute off right away when its owner moves a weekend trip onto a weekday', () => {
                // Given a Saturday trip whose preview says 3 of its miles are the member's commute
                const transaction = buildSaturdayTrip(threeMileCommutePreview);

                // When its owner moves it to Monday
                const updatedTransaction = moveTrip(transaction, '2026-12-14');

                // Then the commute is excluded before the backend responds, as it is on any weekday trip
                expect(updatedTransaction.comment?.customUnit?.commuterExclusion).toBe(3);
                expect(updatedTransaction.comment?.customUnit?.reimbursableDistance).toBe(7);
                expect(updatedTransaction.comment?.customUnit?.commuterExclusionMethod).toBe(CONST.POLICY.COMMUTER_EXCLUSION_METHOD.HOME_AND_OFFICE);
                expect(updatedTransaction.modifiedAmount).toBe(-70);
            });

            it('excludes the whole trip right away when its owner moves a weekend trip between home and the office onto a weekday', () => {
                // Given a Saturday trip whose preview says it runs straight between the member's home and the office
                const transaction = buildSaturdayTrip({...threeMileCommutePreview, isWholeTripExcluded: true});

                // When its owner moves it to Monday
                const updatedTransaction = moveTrip(transaction, '2026-12-14');

                // Then none of the trip is reimbursed before the backend responds, and the merchant says so instead of
                // keeping the full distance it showed on Saturday
                expect(updatedTransaction.comment?.customUnit?.commuterExclusion).toBe(10);
                expect(updatedTransaction.comment?.customUnit?.reimbursableDistance).toBe(0);
                expect(updatedTransaction.modifiedMerchant).toBe('0.00 mi @ $0.10 / mi');
            });

            it('reimburses a trip shorter than the usual commute right away when its owner moves it onto a weekend', () => {
                // Given a Friday trip excluded in full only because the member's usual commute of 12 miles is longer than the trip
                const transaction = buildFridayTrip(10, {
                    ...threeMileCommutePreview,
                    commuteDistanceMeters: DistanceRequestUtils.convertToDistanceInMeters(12, CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES),
                });

                // When its owner moves it to Saturday
                const updatedTransaction = moveTrip(transaction, '2026-12-12');

                // Then the whole trip is reimbursed before the backend responds, since it doesn't run between home and the office
                expect(updatedTransaction.comment?.customUnit?.commuterExclusion).toBeNull();
                expect(updatedTransaction.comment?.customUnit?.reimbursableDistance).toBeNull();
                expect(updatedTransaction.modifiedAmount).toBe(-100);
            });

            it('keeps a trip between home and the office excluded when its owner moves it onto a weekend', () => {
                // Given a Friday trip whose preview says it runs straight between the member's home and the office
                const transaction = buildFridayTrip(10, {...threeMileCommutePreview, isWholeTripExcluded: true});

                // When its owner moves it to Saturday
                const updatedTransaction = moveTrip(transaction, '2026-12-12');

                // Then it stays excluded, since a trip between home and the office is a commute on any day
                expect(updatedTransaction.comment?.customUnit?.commuterExclusion).toBe(10);
                expect(updatedTransaction.modifiedAmount).toBe(transaction.modifiedAmount);
            });

            it.each([
                ['the app has no preview of the trip', undefined],
                ['the preview was made for another workspace', {...threeMileCommutePreview, policyID: 'otherPolicy'}],
            ])('keeps the full distance until the backend responds when %s', (_description, commuterExclusionPreview) => {
                // Given a Saturday trip the app can't measure against the member's commute
                const transaction = buildSaturdayTrip(commuterExclusionPreview);

                // When its owner moves it to Monday
                const updatedTransaction = moveTrip(transaction, '2026-12-14');

                // Then the backend decides the exclusion
                expect(updatedTransaction.comment?.customUnit?.commuterExclusion).toBeUndefined();
                expect(updatedTransaction.modifiedAmount).toBe(transaction.modifiedAmount);
            });

            it.each([
                ['the app has no preview to tell whether a trip excluded in full runs between home and the office', 10, '2026-12-12', true],
                ['the trip moves to another weekday', 3, '2026-12-14', true],
                ['someone other than the owner moves it, since the backend only measures a trip against the home of its owner', 3, '2026-12-12', false],
            ])('keeps the exclusion until the backend responds when %s', (_description, commuterExclusion, created, isEditedByOwner) => {
                // Given a trip with some or all of its distance excluded
                const transaction = buildFridayTrip(commuterExclusion);

                // When it moves to another day
                const updatedTransaction = moveTrip(transaction, created, isEditedByOwner);

                // Then the app leaves the exclusion and the amount for the backend to decide
                expect(updatedTransaction.comment?.customUnit?.commuterExclusion).toBe(commuterExclusion);
                expect(updatedTransaction.modifiedAmount).toBe(transaction.modifiedAmount);
            });
        });

        it('should negate modifiedAmount when isFromExpenseReport is true', () => {
            const transaction = generateTransaction();
            const newAmount = 500;

            const updatedTransaction = TransactionUtils.getUpdatedTransaction({
                translate: translateLocal,
                transaction,
                isFromExpenseReport: true,
                transactionChanges: {amount: newAmount},
                personalPolicyOutputCurrency: undefined,
                getCurrencySymbol: getCurrencySymbolLocal,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
            });

            expect(updatedTransaction.modifiedAmount).toBe(-newAmount);
        });

        it('should not negate modifiedAmount when isFromExpenseReport is false', () => {
            const transaction = generateTransaction();
            const newAmount = 500;

            const updatedTransaction = TransactionUtils.getUpdatedTransaction({
                translate: translateLocal,
                transaction,
                isFromExpenseReport: false,
                transactionChanges: {amount: newAmount},
                personalPolicyOutputCurrency: undefined,
                getCurrencySymbol: getCurrencySymbolLocal,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
            });

            expect(updatedTransaction.modifiedAmount).toBe(newAmount);
        });

        it('should update taxValue when taxValue and taxCode are both in transactionChanges', () => {
            const transaction = generateTransaction();

            const updatedTransaction = TransactionUtils.getUpdatedTransaction({
                translate: translateLocal,
                transaction,
                isFromExpenseReport: true,
                transactionChanges: {taxCode: 'id_TAX_RATE_1', taxAmount: 50, taxValue: '5%'},
                personalPolicyOutputCurrency: undefined,
                getCurrencySymbol: getCurrencySymbolLocal,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
            });

            expect(updatedTransaction.taxValue).toBe('5%');
            expect(updatedTransaction.taxCode).toBe('id_TAX_RATE_1');
            expect(updatedTransaction.taxAmount).toBe(-50);
        });

        it('should not update taxValue when taxCode is not in transactionChanges', () => {
            const transaction = generateTransaction({taxValue: '10%'});

            const updatedTransaction = TransactionUtils.getUpdatedTransaction({
                translate: translateLocal,
                transaction,
                isFromExpenseReport: false,
                transactionChanges: {taxValue: '5%'},
                personalPolicyOutputCurrency: undefined,
                getCurrencySymbol: getCurrencySymbolLocal,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
            });

            expect(updatedTransaction.taxValue).toBe('10%');
        });

        it("resolves the category rule's tax when an existing expense's category changes", () => {
            // Given an expense on a policy whose expense default sets a tax for the category being picked
            const transaction = generateTransaction({category: 'Meals', taxCode: 'id_TAX_EXEMPT', taxValue: '0%', taxAmount: 0});
            const policy: Policy = {...createRandomPolicy(0), id: '0', taxRates: CONST.DEFAULT_TAX, tax: {trackingEnabled: true}, areRulesEnabled: true};
            const rules = createCategoryTaxRulesCollection('0', 'Advertising', 'id_TAX_RATE_1');

            // When the category is edited, which an existing expense does without passing through the confirmation page
            const updatedTransaction = TransactionUtils.getUpdatedTransaction({
                translate: translateLocal,
                transaction,
                isFromExpenseReport: false,
                transactionChanges: {category: 'Advertising'},
                policy,
                rules,
                personalPolicyOutputCurrency: undefined,
                getCurrencySymbol: getCurrencySymbolLocal,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
            });

            // Then the optimistic update carries the rule's tax, so offline the expense shows it without waiting for the server
            expect(updatedTransaction.taxCode).toBe('id_TAX_RATE_1');
            expect(updatedTransaction.taxValue).toBe('5%');
            expect(updatedTransaction.taxAmount).toBe(5);
        });

        it('leaves the tax alone when the category is cleared on a server backed edit', () => {
            // Given an expense carrying the tax its category rule set
            const transaction = generateTransaction({category: 'Advertising', taxCode: 'id_TAX_RATE_1', taxValue: '5%', taxAmount: 5});
            const policy: Policy = {...createRandomPolicy(0), id: '0', taxRates: CONST.DEFAULT_TAX, tax: {trackingEnabled: true}, areRulesEnabled: true};
            const rules = createCategoryTaxRulesCollection('0', 'Advertising', 'id_TAX_RATE_1');

            // When the category is cleared
            const updatedTransaction = TransactionUtils.getUpdatedTransaction({
                translate: translateLocal,
                transaction,
                isFromExpenseReport: false,
                transactionChanges: {category: ''},
                policy,
                rules,
                personalPolicyOutputCurrency: undefined,
                getCurrencySymbol: getCurrencySymbolLocal,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
            });

            // Then the stored tax is left untouched, because the server leaves it untouched too and predicting a change would flicker
            expect(updatedTransaction.taxCode).toBe('id_TAX_RATE_1');
            expect(updatedTransaction.taxValue).toBe('5%');
            expect(updatedTransaction.taxAmount).toBe(5);
        });
    });

    describe('isScanning', () => {
        it('returns true for a scan-eligible transaction without a manual amount override', () => {
            const transaction = generateTransaction({
                merchant: CONST.TRANSACTION.PARTIAL_TRANSACTION_MERCHANT,
                amount: 0,
                modifiedAmount: '',
                receipt: {
                    state: CONST.IOU.RECEIPT_STATE.SCANNING,
                },
            });

            expect(TransactionUtils.isScanning(transaction)).toBe(true);
        });

        it('returns false when a scan-eligible transaction has a manual amount override', () => {
            const transaction = generateTransaction({
                merchant: CONST.TRANSACTION.PARTIAL_TRANSACTION_MERCHANT,
                amount: 0,
                modifiedAmount: 1234,
                receipt: {
                    state: CONST.IOU.RECEIPT_STATE.SCAN_READY,
                },
            });

            expect(TransactionUtils.isScanning(transaction)).toBe(false);
        });

        it('returns false when the receipt is not in a scanning state', () => {
            const transaction = generateTransaction({
                merchant: CONST.TRANSACTION.PARTIAL_TRANSACTION_MERCHANT,
                amount: 0,
                modifiedAmount: '',
                receipt: {
                    state: CONST.IOU.RECEIPT_STATE.OPEN,
                },
            });

            expect(TransactionUtils.isScanning(transaction)).toBe(false);
        });
    });

    describe('getTransactionType', () => {
        it('returns card when the transaction is null', () => {
            // @ts-expect-error -- null intentionally exercises the runtime fallback.
            expect(TransactionUtils.getTransactionType(null)).toBe(CONST.SEARCH.TRANSACTION_TYPE.CASH);
        });

        it('returns distance when the transaction iouRequestType is a distance type', () => {
            const transaction = generateTransaction({
                iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE_MAP,
                merchant: '(none)',
            });

            expect(TransactionUtils.getTransactionType(transaction)).toBe(CONST.SEARCH.TRANSACTION_TYPE.DISTANCE);
        });

        it('returns per diem when the transaction iouRequestType is per-diem', () => {
            const transaction = generateTransaction({
                iouRequestType: CONST.IOU.REQUEST_TYPE.PER_DIEM,
            });

            expect(TransactionUtils.getTransactionType(transaction)).toBe(CONST.SEARCH.TRANSACTION_TYPE.PER_DIEM);
        });

        it('returns cash when the card has a cash card name', () => {
            const card = createMock<Card>({
                cardName: CONST.COMPANY_CARDS.CARD_NAME.CASH,
            });
            const transaction = generateTransaction({
                cardID: 101,
            });

            expect(TransactionUtils.getTransactionType(transaction, card)).toBe(CONST.SEARCH.TRANSACTION_TYPE.CASH);
        });

        it('returns cash when the transaction card name includes the cash card name substring', () => {
            const transaction = generateTransaction({
                cardName: `Example ${CONST.EXPENSE.TYPE.CASH_CARD_NAME}`,
            });

            expect(TransactionUtils.getTransactionType(transaction)).toBe(CONST.SEARCH.TRANSACTION_TYPE.CASH);
        });

        it('returns time when the transaction iouRequestType is time', () => {
            const transaction = generateTransaction({
                iouRequestType: CONST.IOU.REQUEST_TYPE.TIME,
                comment: {
                    units: {
                        count: 2,
                        unit: 'h',
                        rate: 50,
                    },
                },
            });

            expect(TransactionUtils.getTransactionType(transaction)).toBe(CONST.SEARCH.TRANSACTION_TYPE.TIME);
        });
    });

    describe('getDetailedExpenseTypeTranslationKey', () => {
        it('returns Expensify Card for an Expensify Card transaction', () => {
            const transaction = generateTransaction({managedCard: true, bank: CONST.EXPENSIFY_CARD.BANK});

            expect(TransactionUtils.getDetailedExpenseTypeTranslationKey(transaction)).toBe('cardTransactions.expensifyCard');
        });

        it('returns Company card for a managed card transaction on a company feed', () => {
            const transaction = generateTransaction({managedCard: true, bank: CONST.COMPANY_CARD.FEED_BANK_NAME.VISA});

            expect(TransactionUtils.getDetailedExpenseTypeTranslationKey(transaction)).toBe('cardTransactions.companyCard');
        });

        it('returns Personal card for an unmanaged card transaction', () => {
            const transaction = generateTransaction({cardName: 'Some personal card'});

            expect(TransactionUtils.getDetailedExpenseTypeTranslationKey(transaction)).toBe('cardTransactions.personalCard');
        });

        it('falls back to the plain expense type for a non-card transaction', () => {
            const transaction = generateTransaction({iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE_MAP, merchant: '(none)'});

            expect(TransactionUtils.getDetailedExpenseTypeTranslationKey(transaction)).toBe('common.distance');
        });

        it('returns pending for a still-posting card transaction, ahead of its card type', () => {
            const transaction = generateTransaction({managedCard: true, bank: CONST.COMPANY_CARD.FEED_BANK_NAME.VISA, status: CONST.TRANSACTION.STATUS.PENDING});

            expect(TransactionUtils.getDetailedExpenseTypeTranslationKey(transaction)).toBe('iou.pending');
        });

        it('returns Travel Card for a travel billing transaction', () => {
            const transaction = generateTransaction({managedCard: true, feedCountry: CONST.TRAVEL.PROGRAM_TRAVEL_US});

            expect(TransactionUtils.getDetailedExpenseTypeTranslationKey(transaction)).toBe('cardTransactions.travelCard');
        });
    });

    describe('hasHeldCorporateCardExpenses', () => {
        const holdComment = {hold: '1234'};

        it('returns true for a held managed card expense with a corporate liability', () => {
            // Given a held company card expense marked as a corporate liability
            const transaction = generateTransaction({managedCard: true, comment: {...holdComment, liabilityType: CONST.TRANSACTION.LIABILITY_TYPE.RESTRICT}});

            // When checking the report's expenses
            // Then it counts, because the backend can't move it off its statement report
            expect(TransactionUtils.hasHeldCorporateCardExpenses([transaction])).toBe(true);
        });

        it('returns true for a held managed card expense without a stored liability', () => {
            // Given a held Expensify Card expense, which stores no liability
            const transaction = generateTransaction({managedCard: true, comment: holdComment});

            // When checking the report's expenses
            // Then it counts, because the backend treats a managed card expense without a liability as corporate
            expect(TransactionUtils.hasHeldCorporateCardExpenses([transaction])).toBe(true);
        });

        it('returns false for a held managed card expense with a personal liability', () => {
            // Given a held company card expense that the domain marked as a personal liability
            const transaction = generateTransaction({managedCard: true, comment: {...holdComment, liabilityType: CONST.TRANSACTION.LIABILITY_TYPE.ALLOW}});

            // When checking the report's expenses
            // Then it doesn't count, because personal liability expenses can leave the statement report
            expect(TransactionUtils.hasHeldCorporateCardExpenses([transaction])).toBe(false);
        });

        it('returns false when the corporate card expense is not held or the held expense is not on a managed card', () => {
            // Given an unheld corporate card expense and a held cash expense
            const unheldCardTransaction = generateTransaction({managedCard: true, comment: {liabilityType: CONST.TRANSACTION.LIABILITY_TYPE.RESTRICT}});
            const heldCashTransaction = generateTransaction({managedCard: false, comment: holdComment});

            // When checking the report's expenses
            // Then neither counts, because only held corporate card expenses get moved off the statement report
            expect(TransactionUtils.hasHeldCorporateCardExpenses([unheldCardTransaction, heldCashTransaction])).toBe(false);
        });
    });

    describe('getSubmitBlockReason', () => {
        const holdComment = {hold: '1234'};

        it('returns the pending card reason when every expense is a pending card transaction', () => {
            // Given a report with only a pending card transaction
            const pendingTransaction = generateTransaction({status: CONST.TRANSACTION.STATUS.PENDING});

            // When checking whether Submit is blocked
            // Then it is blocked because pending card transactions can't be submitted
            expect(TransactionUtils.getSubmitBlockReason([pendingTransaction], false)).toBe(CONST.REPORT.SUBMIT_BLOCK_REASON.PENDING_CARD);
        });

        it('returns the all held reason when every expense is held', () => {
            // Given a card statement report whose only expense is a held corporate card expense
            const heldCardTransaction = generateTransaction({managedCard: true, comment: holdComment});

            // When checking whether Submit is blocked
            // Then the all held reason wins, because nothing would be left to submit
            expect(TransactionUtils.getSubmitBlockReason([heldCardTransaction], true)).toBe(CONST.REPORT.SUBMIT_BLOCK_REASON.ALL_HELD);
        });

        it('returns the held corporate card reason only for a card statement report', () => {
            // Given a held corporate card expense next to an unheld expense
            const heldCardTransaction = generateTransaction({managedCard: true, comment: holdComment});
            const unheldTransaction = generateTransaction({managedCard: false});

            // When checking whether Submit is blocked on a statement report and on a regular report
            // Then only the statement report is blocked, because only there the held expense can't be moved off the report
            expect(TransactionUtils.getSubmitBlockReason([heldCardTransaction, unheldTransaction], true)).toBe(CONST.REPORT.SUBMIT_BLOCK_REASON.HELD_CORPORATE_CARD_ON_STATEMENT);
            expect(TransactionUtils.getSubmitBlockReason([heldCardTransaction, unheldTransaction], false)).toBeUndefined();
        });
    });

    describe('isMapBasedDistanceRequest', () => {
        const waypoints = {
            waypoint0: {keyForList: 'start_waypoint', address: 'A'},
            waypoint1: {keyForList: 'stop_waypoint', address: 'B'},
        };

        it('returns false when the transaction is empty', () => {
            expect(TransactionUtils.isMapBasedDistanceRequest(undefined)).toBe(false);
        });

        it('returns false for a non-distance expense', () => {
            const transaction = generateTransaction({iouRequestType: CONST.IOU.REQUEST_TYPE.MANUAL});
            expect(TransactionUtils.isMapBasedDistanceRequest(transaction)).toBe(false);
        });

        it('returns false for an odometer distance expense (no map), even if it somehow carries waypoints', () => {
            const transaction = generateTransaction({iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE_ODOMETER, comment: {waypoints}});
            expect(TransactionUtils.isMapBasedDistanceRequest(transaction)).toBe(false);
        });

        it('returns false for a pure manual distance expense with no waypoints', () => {
            const transaction = generateTransaction({iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE_MANUAL, comment: {}});
            expect(TransactionUtils.isMapBasedDistanceRequest(transaction)).toBe(false);
        });

        it('returns true for a manual distance expense that carries waypoints (e.g. merged from a map expense)', () => {
            const transaction = generateTransaction({iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE_MANUAL, comment: {waypoints}});
            expect(TransactionUtils.isMapBasedDistanceRequest(transaction)).toBe(true);
        });

        it('returns true for a map distance expense', () => {
            const transaction = generateTransaction({iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE_MAP});
            expect(TransactionUtils.isMapBasedDistanceRequest(transaction)).toBe(true);
        });

        it('returns true for a GPS distance expense', () => {
            const transaction = generateTransaction({iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE_GPS});
            expect(TransactionUtils.isMapBasedDistanceRequest(transaction)).toBe(true);
        });
    });

    describe('hasPendingDistanceReceiptRegeneration', () => {
        const UPDATE = CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE;

        it('returns false when no receipt-regenerating field is pending', () => {
            expect(TransactionUtils.hasPendingDistanceReceiptRegeneration(generateTransaction())).toBe(false);
            expect(TransactionUtils.hasPendingDistanceReceiptRegeneration(generateTransaction({pendingFields: {}}))).toBe(false);
            // A pending field unrelated to the map receipt should not trigger it.
            expect(TransactionUtils.hasPendingDistanceReceiptRegeneration(generateTransaction({pendingFields: {amount: UPDATE}}))).toBe(false);
        });

        it('returns true while a distance/rate edit is regenerating the receipt', () => {
            expect(TransactionUtils.hasPendingDistanceReceiptRegeneration(generateTransaction({pendingFields: {waypoints: UPDATE}}))).toBe(true);
            expect(TransactionUtils.hasPendingDistanceReceiptRegeneration(generateTransaction({pendingFields: {merchant: UPDATE}}))).toBe(true);
        });
    });

    describe('getDisplayTransactionWithoutInvalidCommuterExclusion', () => {
        const translate: LocaleContextProps['translate'] = (path, ...parameters) => translateWithLocale(CONST.LOCALES.EN, path, ...parameters);
        const policyWithDistanceRate: Policy = {
            ...createRandomPolicy(0),
            customUnits: {
                distance: {
                    name: CONST.CUSTOM_UNITS.NAME_DISTANCE,
                    customUnitID: 'distance',
                    rates: {
                        rate1: {
                            customUnitRateID: 'rate1',
                            currency: CONST.CURRENCY.USD,
                            rate: 76,
                        },
                    },
                    attributes: {
                        unit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES,
                    },
                },
            },
        };

        it('rebuilds full-route amount and merchant for personal distance expenses with commuter metadata', () => {
            const transaction = generateTransaction({
                iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE_MAP,
                amount: 415,
                convertedAmount: 415,
                currency: CONST.CURRENCY.EUR,
                modifiedAmount: 415,
                merchant: '5.46 mi @ $0.76 / mi',
                modifiedMerchant: '5.46 mi @ $0.76 / mi',
                comment: {
                    customUnit: {
                        customUnitRateID: 'rate1',
                        quantity: 6.46,
                        reimbursableDistance: 5.46,
                        commuterExclusion: 1,
                        distanceUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES,
                    },
                },
            });

            const displayTransaction = TransactionUtils.getDisplayTransactionWithoutInvalidCommuterExclusion({
                transaction,
                isPolicyExpenseChat: false,
                policy: policyWithDistanceRate,
                translate,
                getCurrencySymbol: getCurrencySymbolLocal,
            });

            expect(displayTransaction).toBeDefined();
            if (!displayTransaction) {
                throw new Error('Expected a normalized display transaction');
            }
            expect(displayTransaction.amount).toBe(491);
            expect(displayTransaction.convertedAmount).toBeUndefined();
            expect(displayTransaction.modifiedAmount).toBeUndefined();
            expect(displayTransaction.merchant).toContain('6.46 mi');
            expect(displayTransaction.merchant).not.toContain('5.46 mi');
            expect(displayTransaction.modifiedMerchant).toBeUndefined();
            expect(displayTransaction.currency).toBe(CONST.CURRENCY.USD);
        });

        it('returns an ordinary transaction unchanged when no commuter exclusion is applied', () => {
            const transaction = generateTransaction({
                iouRequestType: CONST.IOU.REQUEST_TYPE.MANUAL,
                amount: 415,
                merchant: 'Lunch',
            });

            expect(
                TransactionUtils.getDisplayTransactionWithoutInvalidCommuterExclusion({
                    transaction,
                    isPolicyExpenseChat: false,
                    translate,
                    getCurrencySymbol: getCurrencySymbolLocal,
                }),
            ).toBe(transaction);
        });

        it('preserves a negative sign when rebuilding from the base amount', () => {
            const transaction = generateTransaction({
                iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE_MAP,
                amount: -415,
                modifiedAmount: undefined,
                merchant: '5.46 mi @ $0.76 / mi',
                comment: {
                    customUnit: {
                        customUnitRateID: 'rate1',
                        quantity: 6.46,
                        reimbursableDistance: 5.46,
                        commuterExclusion: 1,
                        distanceUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES,
                    },
                },
            });

            const displayTransaction = TransactionUtils.getDisplayTransactionWithoutInvalidCommuterExclusion({
                transaction,
                isPolicyExpenseChat: false,
                policy: policyWithDistanceRate,
                translate,
                getCurrencySymbol: getCurrencySymbolLocal,
            });

            expect(displayTransaction?.amount).toBe(-491);
        });

        it('returns the stored transaction when the full distance is missing', () => {
            const transaction = generateTransaction({
                iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE_MAP,
                amount: 415,
                merchant: '5.46 mi @ $0.76 / mi',
                comment: {
                    customUnit: {
                        customUnitRateID: 'rate1',
                        reimbursableDistance: 5.46,
                        commuterExclusion: 1,
                        distanceUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES,
                    },
                },
            });

            expect(
                TransactionUtils.getDisplayTransactionWithoutInvalidCommuterExclusion({
                    transaction,
                    isPolicyExpenseChat: false,
                    policy: policyWithDistanceRate,
                    translate,
                    getCurrencySymbol: getCurrencySymbolLocal,
                }),
            ).toBe(transaction);
        });

        it('returns the stored transaction when the distance rate ID is missing', () => {
            const transaction = generateTransaction({
                iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE_MAP,
                amount: 415,
                merchant: '5.46 mi @ $0.76 / mi',
                comment: {
                    customUnit: {
                        quantity: 6.46,
                        reimbursableDistance: 5.46,
                        commuterExclusion: 1,
                        distanceUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES,
                    },
                },
            });

            expect(
                TransactionUtils.getDisplayTransactionWithoutInvalidCommuterExclusion({
                    transaction,
                    isPolicyExpenseChat: false,
                    policy: policyWithDistanceRate,
                    translate,
                    getCurrencySymbol: getCurrencySymbolLocal,
                }),
            ).toBe(transaction);
        });

        it('uses the mileage rate unit when the transaction distance unit is missing', () => {
            const transaction = generateTransaction({
                iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE_MAP,
                amount: 415,
                merchant: '5.46 mi @ $0.76 / mi',
                comment: {
                    customUnit: {
                        customUnitRateID: 'rate1',
                        quantity: 6.46,
                        reimbursableDistance: 5.46,
                        commuterExclusion: 1,
                    },
                },
            });

            const displayTransaction = TransactionUtils.getDisplayTransactionWithoutInvalidCommuterExclusion({
                transaction,
                isPolicyExpenseChat: false,
                policy: policyWithDistanceRate,
                translate,
                getCurrencySymbol: getCurrencySymbolLocal,
            });

            expect(displayTransaction?.amount).toBe(491);
            expect(displayTransaction?.merchant).toContain('6.46 mi');
        });

        it('returns the stored transaction when the distance unit cannot be resolved', () => {
            const transaction = generateTransaction({
                iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE_MAP,
                amount: 415,
                merchant: '5.46 mi @ $0.76 / mi',
                comment: {
                    customUnit: {
                        customUnitRateID: 'missingRate',
                        quantity: 6.46,
                        reimbursableDistance: 5.46,
                        commuterExclusion: 1,
                    },
                },
            });

            expect(
                TransactionUtils.getDisplayTransactionWithoutInvalidCommuterExclusion({
                    transaction,
                    isPolicyExpenseChat: false,
                    policy: policyWithDistanceRate,
                    translate,
                    getCurrencySymbol: getCurrencySymbolLocal,
                }),
            ).toBe(transaction);
        });

        it('uses the transaction currency when the mileage rate has no currency', () => {
            const policyWithoutRateCurrency: Policy = {
                ...policyWithDistanceRate,
                customUnits: {
                    distance: {
                        ...policyWithDistanceRate.customUnits?.distance,
                        name: CONST.CUSTOM_UNITS.NAME_DISTANCE,
                        customUnitID: 'distance',
                        rates: {
                            rate1: {
                                ...policyWithDistanceRate.customUnits?.distance?.rates?.rate1,
                                customUnitRateID: 'rate1',
                                currency: undefined,
                            },
                        },
                    },
                },
            };
            const transaction = generateTransaction({
                iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE_MAP,
                amount: 415,
                currency: CONST.CURRENCY.EUR,
                merchant: '5.46 mi @ EUR0.76 / mi',
                comment: {
                    customUnit: {
                        customUnitRateID: 'rate1',
                        quantity: 6.46,
                        reimbursableDistance: 5.46,
                        commuterExclusion: 1,
                        distanceUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES,
                    },
                },
            });

            const displayTransaction = TransactionUtils.getDisplayTransactionWithoutInvalidCommuterExclusion({
                transaction,
                isPolicyExpenseChat: false,
                policy: policyWithoutRateCurrency,
                translate,
                getCurrencySymbol: getCurrencySymbolLocal,
            });

            expect(displayTransaction?.currency).toBe(CONST.CURRENCY.EUR);
        });

        it('keeps commuter-excluded values for policy expense chats', () => {
            const transaction = generateTransaction({
                iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE_MAP,
                amount: -415,
                modifiedAmount: -415,
                merchant: '5.46 mi @ $0.76 / mi',
                modifiedMerchant: '5.46 mi @ $0.76 / mi',
                comment: {
                    customUnit: {
                        customUnitRateID: 'rate1',
                        quantity: 6.46,
                        reimbursableDistance: 5.46,
                        commuterExclusion: 1,
                        distanceUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES,
                    },
                },
            });

            expect(
                TransactionUtils.getDisplayTransactionWithoutInvalidCommuterExclusion({
                    transaction,
                    isPolicyExpenseChat: true,
                    policy: policyWithDistanceRate,
                    translate,
                    getCurrencySymbol: getCurrencySymbolLocal,
                }),
            ).toBe(transaction);
        });

        it('falls back to stored values when the distance rate cannot be resolved', () => {
            const transaction = generateTransaction({
                iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE_MAP,
                amount: 415,
                merchant: '5.46 mi @ $0.76 / mi',
                comment: {
                    customUnit: {
                        customUnitRateID: 'missingRate',
                        quantity: 6.46,
                        reimbursableDistance: 5.46,
                        commuterExclusion: 1,
                        distanceUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES,
                    },
                },
            });

            expect(
                TransactionUtils.getDisplayTransactionWithoutInvalidCommuterExclusion({
                    transaction,
                    isPolicyExpenseChat: false,
                    policy: policyWithDistanceRate,
                    translate,
                    getCurrencySymbol: getCurrencySymbolLocal,
                }),
            ).toBe(transaction);
        });
    });

    describe('hasDistanceRouteErrors', () => {
        it('returns false when the route is clean', () => {
            expect(hasDistanceRouteErrors(generateTransaction())).toBe(false);
            expect(hasDistanceRouteErrors(generateTransaction({errors: {}, errorFields: {}}))).toBe(false);
        });

        it('returns true for a route or waypoint error', () => {
            expect(hasDistanceRouteErrors(generateTransaction({errorFields: {route: {someError: 'No route found'}}}))).toBe(true);
            expect(hasDistanceRouteErrors(generateTransaction({errorFields: {waypoints: {someError: 'Bad waypoint'}}}))).toBe(true);
        });

        it('ignores errors that say nothing about the route, such as a failed payment', () => {
            expect(hasDistanceRouteErrors(generateTransaction({errors: {someError: 'Something went wrong'}}))).toBe(false);
        });
    });

    describe('isMapBasedDistanceRequest', () => {
        const UPDATE = CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE;
        const PDF_RECEIPT = {source: 'https://www.expensify.com/receipts/w_abc123.pdf', filename: 'w_abc123.pdf'};

        function generateMapDistanceTransaction(values: Partial<Transaction> = {}): Transaction {
            return generateTransaction({iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE_MAP, receipt: PDF_RECEIPT, ...values});
        }

        // New Expensify draws its own distance e-receipt for these, so the generated PDF beside them is never shown.
        it('is true for a map distance expense whichever receipt it stores', () => {
            expect(TransactionUtils.isMapBasedDistanceRequest(generateMapDistanceTransaction())).toBe(true);
            expect(TransactionUtils.isMapBasedDistanceRequest(generateMapDistanceTransaction({receipt: undefined}))).toBe(true);
            expect(TransactionUtils.isMapBasedDistanceRequest(generateMapDistanceTransaction({pendingFields: {merchant: UPDATE}}))).toBe(true);
        });

        it('is true for a GPS distance expense, which also has a route to draw', () => {
            expect(TransactionUtils.isMapBasedDistanceRequest(generateMapDistanceTransaction({iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE_GPS}))).toBe(true);
        });

        it('is false for odometer and non-distance expenses, which keep their own receipt', () => {
            expect(TransactionUtils.isMapBasedDistanceRequest(generateMapDistanceTransaction({iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE_ODOMETER}))).toBe(false);
            expect(TransactionUtils.isMapBasedDistanceRequest(generateTransaction({receipt: undefined}))).toBe(false);
        });
    });

    describe('calculateTaxAmount', () => {
        it('returns 0 for undefined percentage', () => {
            const result = TransactionUtils.calculateTaxAmount(undefined, 10000, 2);
            expect(result).toBe(0);
        });

        it('returns 0 for empty percentage', () => {
            const result = TransactionUtils.calculateTaxAmount('', 10000, 2);
            expect(result).toBe(0);
        });

        it('returns 0 for zero percentage', () => {
            const result = TransactionUtils.calculateTaxAmount('0%', 10000, 2);
            expect(result).toBe(0);
        });

        it('returns 0 for zero amount', () => {
            const result = TransactionUtils.calculateTaxAmount('10%', 0, 2);
            expect(result).toBe(0);
        });

        it('returns correct tax amount for valid percentage and amount', () => {
            const result = TransactionUtils.calculateTaxAmount('10%', 10000, 2);
            expect(result).toBe(9.09);
        });
    });

    describe('shouldShowBrokenConnectionViolation', () => {
        it('should return false when no broken connection violations are found for the provided transaction', () => {
            const transactionViolations = [{type: CONST.VIOLATION_TYPES.VIOLATION, name: CONST.VIOLATIONS.DUPLICATED_TRANSACTION}];
            const showBrokenConnectionViolation = shouldShowBrokenConnectionViolation(undefined, undefined, transactionViolations, CURRENT_USER_ID);

            expect(showBrokenConnectionViolation).toBe(false);
        });

        it('should return true when a broken connection violation exists for one transaction and the user is the policy member', () => {
            const policy = createMock<Policy>({role: CONST.POLICY.ROLE.USER});
            const transactionViolations = [{type: CONST.VIOLATION_TYPES.VIOLATION, name: CONST.VIOLATIONS.RTER, data: {rterType: CONST.RTER_VIOLATION_TYPES.BROKEN_CARD_CONNECTION}}];
            const showBrokenConnectionViolation = shouldShowBrokenConnectionViolation(undefined, policy, transactionViolations, CURRENT_USER_ID);

            expect(showBrokenConnectionViolation).toBe(true);
        });

        it('should return true for a 531 (temporary, retry later) broken connection violation', () => {
            const policy = createMock<Policy>({role: CONST.POLICY.ROLE.USER});
            const transactionViolations = [{type: CONST.VIOLATION_TYPES.VIOLATION, name: CONST.VIOLATIONS.RTER, data: {rterType: CONST.RTER_VIOLATION_TYPES.BROKEN_CARD_CONNECTION_531}}];
            const showBrokenConnectionViolation = shouldShowBrokenConnectionViolation(undefined, policy, transactionViolations, CURRENT_USER_ID);

            expect(showBrokenConnectionViolation).toBe(true);
        });

        it('should return true when a re-auth broken connection violation exists and the user is the policy member', () => {
            const policy = createMock<Policy>({role: CONST.POLICY.ROLE.USER});
            const transactionViolations = [{type: CONST.VIOLATION_TYPES.VIOLATION, name: CONST.VIOLATIONS.RTER, data: {rterType: CONST.RTER_VIOLATION_TYPES.BROKEN_CARD_CONNECTION_REAUTH}}];
            const showBrokenConnectionViolation = shouldShowBrokenConnectionViolation(undefined, policy, transactionViolations, CURRENT_USER_ID);

            expect(showBrokenConnectionViolation).toBe(true);
        });

        it('should return true when a broken connection violation exists for any of the provided transactions and the user is the policy member', () => {
            const policy = createMock<Policy>({
                role: CONST.POLICY.ROLE.USER,
                autoReporting: true,
                autoReportingFrequency: CONST.POLICY.AUTO_REPORTING_FREQUENCIES.INSTANT,
            });
            const transaction1 = generateTransaction();
            const transaction2 = generateTransaction();
            const transactionViolations = {
                [`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transaction1.transactionID}`]: [
                    {
                        type: CONST.VIOLATION_TYPES.VIOLATION,
                        name: CONST.VIOLATIONS.RTER,
                        data: {rterType: CONST.RTER_VIOLATION_TYPES.BROKEN_CARD_CONNECTION},
                    },
                ],
            };
            const showBrokenConnectionViolation = shouldShowBrokenConnectionViolationForMultipleTransactions(
                [transaction1, transaction2],
                undefined,
                undefined,
                policy,
                transactionViolations,
                CURRENT_USER_EMAIL,
                CURRENT_USER_ID,
            );

            expect(showBrokenConnectionViolation).toBe(true);
        });

        it('should return true when a broken connection violation exists and the user is the policy admin and the expense submitter', () => {
            const policy = createMock<Policy>({role: CONST.POLICY.ROLE.ADMIN});
            const report = processingReport;
            const transactionViolations = [{type: CONST.VIOLATION_TYPES.VIOLATION, name: CONST.VIOLATIONS.RTER, data: {rterType: CONST.RTER_VIOLATION_TYPES.BROKEN_CARD_CONNECTION}}];
            const showBrokenConnectionViolation = shouldShowBrokenConnectionViolation(report, policy, transactionViolations, CURRENT_USER_ID);

            expect(showBrokenConnectionViolation).toBe(true);
        });

        it('should return true when a broken connection violation exists, the user is the policy admin and the expense report is in the open state', () => {
            const policy = createMock<Policy>({role: CONST.POLICY.ROLE.ADMIN});
            const report = secondUserOpenReport;
            const transactionViolations = [{type: CONST.VIOLATION_TYPES.VIOLATION, name: CONST.VIOLATIONS.RTER, data: {rterType: CONST.RTER_VIOLATION_TYPES.BROKEN_CARD_CONNECTION}}];
            const showBrokenConnectionViolation = shouldShowBrokenConnectionViolation(report, policy, transactionViolations, CURRENT_USER_ID);

            expect(showBrokenConnectionViolation).toBe(true);
        });

        it('should return true when a broken connection violation exists, the user is the policy admin, the expense report is in the processing state and instant submit is enabled', () => {
            const policy = createMock<Policy>({role: CONST.POLICY.ROLE.ADMIN, autoReporting: true, autoReportingFrequency: CONST.POLICY.AUTO_REPORTING_FREQUENCIES.INSTANT});
            const report = processingReport;
            const transactionViolations = [{type: CONST.VIOLATION_TYPES.VIOLATION, name: CONST.VIOLATIONS.RTER, data: {rterType: CONST.RTER_VIOLATION_TYPES.BROKEN_CARD_CONNECTION}}];
            const showBrokenConnectionViolation = shouldShowBrokenConnectionViolation(report, policy, transactionViolations, CURRENT_USER_ID);

            expect(showBrokenConnectionViolation).toBe(true);
        });

        it('should return false when a broken connection violation exists, the user is the policy admin but the expense report is in the approved state', () => {
            const policy = createMock<Policy>({role: CONST.POLICY.ROLE.ADMIN});
            const report = approvedReport;
            const transactionViolations = [{type: CONST.VIOLATION_TYPES.VIOLATION, name: CONST.VIOLATIONS.RTER, data: {rterType: CONST.RTER_VIOLATION_TYPES.BROKEN_CARD_CONNECTION}}];
            const showBrokenConnectionViolation = shouldShowBrokenConnectionViolation(report, policy, transactionViolations, CURRENT_USER_ID);

            expect(showBrokenConnectionViolation).toBe(false);
        });

        it('should return false for the report status bar when the expense report has been paid', () => {
            const policy = createMock<Policy>({role: CONST.POLICY.ROLE.USER});
            const transaction = generateTransaction();
            const transactionViolations = {
                [`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transaction.transactionID}`]: [
                    {
                        type: CONST.VIOLATION_TYPES.VIOLATION,
                        name: CONST.VIOLATIONS.RTER,
                        data: {rterType: CONST.RTER_VIOLATION_TYPES.BROKEN_CARD_CONNECTION_REAUTH},
                    },
                ],
            };
            const showBrokenConnectionViolation = shouldShowBrokenConnectionViolationForMultipleTransactions(
                [transaction],
                settledReport,
                CURRENT_USER_EMAIL,
                policy,
                transactionViolations,
                CURRENT_USER_EMAIL,
                CURRENT_USER_ID,
            );

            expect(showBrokenConnectionViolation).toBe(false);
        });

        it('should return true for the report status bar when the same expense report is still processing', () => {
            const policy = createMock<Policy>({role: CONST.POLICY.ROLE.USER});
            const transaction = generateTransaction();
            const transactionViolations = {
                [`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transaction.transactionID}`]: [
                    {
                        type: CONST.VIOLATION_TYPES.VIOLATION,
                        name: CONST.VIOLATIONS.RTER,
                        data: {rterType: CONST.RTER_VIOLATION_TYPES.BROKEN_CARD_CONNECTION_REAUTH},
                    },
                ],
            };
            const showBrokenConnectionViolation = shouldShowBrokenConnectionViolationForMultipleTransactions(
                [transaction],
                processingReport,
                CURRENT_USER_EMAIL,
                policy,
                transactionViolations,
                CURRENT_USER_EMAIL,
                CURRENT_USER_ID,
            );

            expect(showBrokenConnectionViolation).toBe(true);
        });
    });

    describe('getVisibleTransactionViolations', () => {
        const brokenConnectionViolation: TransactionViolation = {
            type: CONST.VIOLATION_TYPES.VIOLATION,
            name: CONST.VIOLATIONS.RTER,
            data: {rterType: CONST.RTER_VIOLATION_TYPES.BROKEN_CARD_CONNECTION_REAUTH},
        };

        it('should hide an RTER violation on a paid report when shouldShowRterForSettledReport is false', () => {
            const policy = createMock<Policy>({role: CONST.POLICY.ROLE.USER});
            const transaction = generateTransaction({reportID: FAKE_SETTLED_REPORT_ID});
            const visibleViolations = TransactionUtils.getVisibleTransactionViolations(
                transaction,
                [brokenConnectionViolation],
                CURRENT_USER_EMAIL,
                CURRENT_USER_ID,
                settledReport,
                CURRENT_USER_EMAIL,
                policy,
                false,
            );

            expect(visibleViolations).toEqual([]);
        });

        it('should keep an RTER violation on a paid report when shouldShowRterForSettledReport is true', () => {
            const policy = createMock<Policy>({role: CONST.POLICY.ROLE.USER});
            const transaction = generateTransaction({reportID: FAKE_SETTLED_REPORT_ID});
            const visibleViolations = TransactionUtils.getVisibleTransactionViolations(
                transaction,
                [brokenConnectionViolation],
                CURRENT_USER_EMAIL,
                CURRENT_USER_ID,
                settledReport,
                CURRENT_USER_EMAIL,
                policy,
                true,
            );

            expect(visibleViolations).toEqual([brokenConnectionViolation]);
        });

        it('should keep an RTER violation on a report that has not been paid even when shouldShowRterForSettledReport is false', () => {
            const policy = createMock<Policy>({role: CONST.POLICY.ROLE.USER});
            const transaction = generateTransaction({reportID: FAKE_PROCESSING_REPORT_ID});
            const visibleViolations = TransactionUtils.getVisibleTransactionViolations(
                transaction,
                [brokenConnectionViolation],
                CURRENT_USER_EMAIL,
                CURRENT_USER_ID,
                processingReport,
                CURRENT_USER_EMAIL,
                policy,
                false,
            );

            expect(visibleViolations).toEqual([brokenConnectionViolation]);
        });
    });

    describe('hasPendingRTERViolation', () => {
        it('should not treat a re-auth broken connection violation as pending', () => {
            const transactionViolations = [
                {type: CONST.VIOLATION_TYPES.VIOLATION, name: CONST.VIOLATIONS.RTER, data: {pendingPattern: true, rterType: CONST.RTER_VIOLATION_TYPES.BROKEN_CARD_CONNECTION_REAUTH}},
            ];

            expect(TransactionUtils.hasPendingRTERViolation(transactionViolations)).toBe(false);
        });

        it('should treat a seven-day-hold RTER violation as pending', () => {
            const transactionViolations = [
                {type: CONST.VIOLATION_TYPES.VIOLATION, name: CONST.VIOLATIONS.RTER, data: {pendingPattern: true, rterType: CONST.RTER_VIOLATION_TYPES.SEVEN_DAY_HOLD}},
            ];

            expect(TransactionUtils.hasPendingRTERViolation(transactionViolations)).toBe(true);
        });
    });

    describe('isMerchantMissing', () => {
        it('returns true for empty, default, and partial merchant values', () => {
            expect(TransactionUtils.isMerchantMissing(generateTransaction({merchant: ''}))).toBe(true);
            expect(TransactionUtils.isMerchantMissing(generateTransaction({merchant: CONST.TRANSACTION.DEFAULT_MERCHANT}))).toBe(true);
            expect(TransactionUtils.isMerchantMissing(generateTransaction({merchant: CONST.TRANSACTION.PARTIAL_TRANSACTION_MERCHANT}))).toBe(true);
        });

        it('returns false for a valid merchant', () => {
            expect(TransactionUtils.isMerchantMissing(generateTransaction({merchant: 'Starbucks'}))).toBe(false);
        });

        it('uses modifiedMerchant when present', () => {
            expect(
                TransactionUtils.isMerchantMissing(
                    generateTransaction({
                        merchant: 'Starbucks',
                        modifiedMerchant: CONST.TRANSACTION.DEFAULT_MERCHANT,
                    }),
                ),
            ).toBe(true);
            expect(
                TransactionUtils.isMerchantMissing(
                    generateTransaction({
                        merchant: CONST.TRANSACTION.DEFAULT_MERCHANT,
                        modifiedMerchant: 'Starbucks',
                    }),
                ),
            ).toBe(false);
        });
    });

    describe('areRequiredFieldsEmpty', () => {
        const regularChatReport: Report = createRandomReport(888);

        it('does not flag a zero amount on an unreported expense', () => {
            // Given a $0 track expense created in the self DM, which stores the transaction as unreported
            const transaction = generateTransaction({reportID: CONST.REPORT.UNREPORTED_REPORT_ID, amount: 0, merchant: 'Coffee Shop'});

            // When we check whether its required fields are empty, with no report to look up (reportID '0' resolves to nothing)
            const result = TransactionUtils.areRequiredFieldsEmpty(transaction, undefined);

            // Then the zero amount is not treated as missing, because an unreported expense deliberately allows $0
            expect(result).toBe(false);
        });

        it('flags an unresolved failed-scan zero amount on an unreported expense', () => {
            // Given an unreported failed Scan whose zero amount is still the scanning placeholder
            const transaction = generateTransaction({
                reportID: CONST.REPORT.UNREPORTED_REPORT_ID,
                amount: 0,
                merchant: CONST.TRANSACTION.PARTIAL_TRANSACTION_MERCHANT,
                iouRequestType: CONST.IOU.REQUEST_TYPE.SCAN,
                receipt: {state: CONST.IOU.RECEIPT_STATE.SCAN_FAILED},
            });

            // When we check whether its required fields are empty
            const result = TransactionUtils.areRequiredFieldsEmpty(transaction, undefined);

            // Then the amount is treated as missing until the user explicitly confirms it
            expect(result).toBe(true);
        });

        it('does not flag a confirmed failed-scan zero amount on an unreported expense', () => {
            // Given an unreported failed Scan whose zero amount has been explicitly confirmed
            const transaction = generateTransaction({
                reportID: CONST.REPORT.UNREPORTED_REPORT_ID,
                amount: 0,
                modifiedAmount: 0,
                merchant: CONST.TRANSACTION.PARTIAL_TRANSACTION_MERCHANT,
                iouRequestType: CONST.IOU.REQUEST_TYPE.SCAN,
                receipt: {state: CONST.IOU.RECEIPT_STATE.SCAN_FAILED},
            });

            // When we check whether its required fields are empty
            const result = TransactionUtils.areRequiredFieldsEmpty(transaction, undefined);

            // Then the confirmed zero remains valid in the Self DM
            expect(result).toBe(false);
        });

        it('still flags a zero amount on a regular chat report', () => {
            // Given a $0 expense on a reported, non-expense report
            const transaction = generateTransaction({reportID: regularChatReport.reportID, amount: 0, merchant: 'Coffee Shop'});

            // When we check whether its required fields are empty
            const result = TransactionUtils.areRequiredFieldsEmpty(transaction, regularChatReport);

            // Then the existing behaviour is preserved: $0 is only valid on an unreported expense
            expect(result).toBe(true);
        });

        it('ignores the amount on an expense report and checks the merchant instead', () => {
            // Given a $0 expense on an expense report, where only a missing merchant counts as a missing field
            const transaction = generateTransaction({reportID: openReport.reportID, amount: 0, merchant: 'Coffee Shop'});

            // When we check whether its required fields are empty
            const result = TransactionUtils.areRequiredFieldsEmpty(transaction, openReport as Report);

            // Then the valid merchant means nothing is missing, unchanged by the rule that only unreported expenses allow $0
            expect(result).toBe(false);
        });
    });

    describe('getMerchant', () => {
        it('should return merchant if transaction has merchant', () => {
            const transaction = generateTransaction({
                merchant: 'Merchant',
            });
            const merchant = TransactionUtils.getMerchant(transaction);
            expect(merchant).toBe('Merchant');
        });

        it('should return (none) if transaction has no merchant', () => {
            const transaction = generateTransaction();
            const merchant = TransactionUtils.getMerchant(transaction);
            expect(merchant).toBe('Expense');
        });

        it('should return modified merchant if transaction has modified merchant', () => {
            const transaction = generateTransaction({
                modifiedMerchant: 'Modified Merchant',
                merchant: 'Original Merchant',
            });
            const merchant = TransactionUtils.getMerchant(transaction);
            expect(merchant).toBe('Modified Merchant');
        });

        it('should return the stored merchant for a distance expense', () => {
            const transaction = generateTransaction({
                iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE,
                merchant: '10.00 mi @ USD 0.67 / mi',
            });
            const merchant = TransactionUtils.getMerchant(transaction);
            expect(merchant).toBe('10.00 mi @ USD 0.67 / mi');
        });

        it('should return modifiedMerchant over merchant for a distance expense', () => {
            const transaction = generateTransaction({
                iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE,
                merchant: '10.00 mi @ USD 0.67 / mi',
                modifiedMerchant: '10.00 mi @ USD 1.00 / mi',
            });
            const merchant = TransactionUtils.getMerchant(transaction);
            expect(merchant).toBe('10.00 mi @ USD 1.00 / mi');
        });
    });

    describe('getMerchantName', () => {
        const translate = ((key: string) => key) as Parameters<typeof TransactionUtils.getMerchantName>[1];

        it('should return the merchant for a valid merchant', () => {
            const transaction = generateTransaction({merchant: 'Starbucks'});
            expect(TransactionUtils.getMerchantName(transaction, translate)).toBe('Starbucks');
        });

        it('should normalize the DEFAULT_MERCHANT ("Expense") placeholder value to an empty string', () => {
            const transaction = generateTransaction({merchant: CONST.TRANSACTION.DEFAULT_MERCHANT});
            expect(TransactionUtils.getMerchantName(transaction, translate)).toBe('');
        });

        it('should normalize the PARTIAL_TRANSACTION_MERCHANT ("(none)") placeholder value to an empty string', () => {
            const transaction = generateTransaction({merchant: CONST.TRANSACTION.PARTIAL_TRANSACTION_MERCHANT});
            expect(TransactionUtils.getMerchantName(transaction, translate)).toBe('');
        });

        it('should prefer modifiedMerchant over merchant', () => {
            const transaction = generateTransaction({merchant: 'Original', modifiedMerchant: 'Modified'});
            expect(TransactionUtils.getMerchantName(transaction, translate)).toBe('Modified');
        });

        it('should return the localized scanning label while a receipt is scanning', () => {
            const transaction = generateTransaction({
                merchant: CONST.TRANSACTION.PARTIAL_TRANSACTION_MERCHANT,
                receipt: {state: CONST.IOU.RECEIPT_STATE.SCANNING, source: 'receipt.jpg'},
            });
            expect(TransactionUtils.getMerchantName(transaction, translate)).toBe('iou.receiptStatusTitle');
        });

        it('should return an empty string for a receipt whose scan failed', () => {
            const transaction = generateTransaction({
                merchant: CONST.TRANSACTION.PARTIAL_TRANSACTION_MERCHANT,
                receipt: {state: CONST.IOU.RECEIPT_STATE.SCAN_FAILED, source: 'receipt.jpg'},
            });
            expect(TransactionUtils.getMerchantName(transaction, translate)).toBe('');
        });
    });
    describe('getTransactionPendingAction', () => {
        it.each([
            ['when pendingAction is null', null, null],
            ['when pendingAction is delete', CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE, CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE],
            ['when pendingAction is add', CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD, CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD],
        ])('%s', (_description, pendingAction, expected) => {
            const transaction = generateTransaction({pendingAction});
            const result = TransactionUtils.getTransactionPendingAction(transaction);
            expect(result).toEqual(expected);
        });
        it('when pendingAction is update', () => {
            const pendingAction = CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE;
            const transaction = generateTransaction({
                pendingFields: {amount: pendingAction},
                pendingAction: null,
            });
            const result = TransactionUtils.getTransactionPendingAction(transaction);
            expect(result).toEqual(pendingAction);
        });
    });

    describe('isTransactionPendingDelete', () => {
        it.each([
            ['when pendingAction is null', null, false],
            ['when pendingAction is delete', CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE, true],
            ['when pendingAction is add', CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD, false],
            ['when pendingAction is update', CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE, false],
        ])('%s', (_description, pendingAction, expected) => {
            const transaction = generateTransaction({pendingAction});
            const result = TransactionUtils.isTransactionPendingDelete(transaction);
            expect(result).toEqual(expected);
        });
    });

    describe('isExpenseSplit', () => {
        it('should return false when transaction is assigned to a chat/DM report (not an expense report)', () => {
            const transaction = generateTransaction({
                reportID: FAKE_CHAT_REPORT_ID,
                comment: {
                    source: CONST.IOU.TYPE.SPLIT,
                    originalTransactionID: 'original123',
                },
            });
            expect(TransactionUtils.isExpenseSplit(transaction)).toBe(false);
        });

        it('should return true when transaction is in split report and has split comment', () => {
            const transaction = generateTransaction({
                reportID: CONST.REPORT.SPLIT_REPORT_ID,
                comment: {
                    source: CONST.IOU.TYPE.SPLIT,
                    originalTransactionID: 'original123',
                },
            });
            expect(TransactionUtils.isExpenseSplit(transaction)).toBe(true);
        });

        it('should return true when transaction is unreported and has split comment', () => {
            const transaction = generateTransaction({
                reportID: CONST.REPORT.UNREPORTED_REPORT_ID,
                comment: {
                    source: CONST.IOU.TYPE.SPLIT,
                    originalTransactionID: 'original123',
                },
            });
            expect(TransactionUtils.isExpenseSplit(transaction)).toBe(true);
        });

        it('should return true when transaction has no reportID and has split comment', () => {
            const transaction = generateTransaction({
                reportID: undefined,
                comment: {
                    source: CONST.IOU.TYPE.SPLIT,
                    originalTransactionID: 'original123',
                },
            });
            expect(TransactionUtils.isExpenseSplit(transaction)).toBe(true);
        });

        it('should return true when transaction is on expense report (regression: still treat as split)', () => {
            const transaction = generateTransaction({
                reportID: FAKE_OPEN_REPORT_ID,
                comment: {
                    source: CONST.IOU.TYPE.SPLIT,
                    originalTransactionID: 'original123',
                },
            });
            expect(TransactionUtils.isExpenseSplit(transaction)).toBe(true);
        });

        it('should return false when transaction comment source is not split', () => {
            const transaction = generateTransaction({
                reportID: CONST.REPORT.SPLIT_REPORT_ID,
                comment: {
                    source: CONST.IOU.TYPE.REQUEST,
                    originalTransactionID: 'original123',
                },
            });
            expect(TransactionUtils.isExpenseSplit(transaction)).toBe(false);
        });

        it('should return false when transaction comment is missing originalTransactionID', () => {
            const transaction = generateTransaction({
                reportID: CONST.REPORT.SPLIT_REPORT_ID,
                comment: {
                    source: CONST.IOU.TYPE.SPLIT,
                },
            });
            expect(TransactionUtils.isExpenseSplit(transaction)).toBe(false);
        });
    });

    describe('isViolationDismissed', () => {
        it('treats a categoryNotAllowed dismissal by an admin as dismissed for the member too', () => {
            // Given an admin who coded the member's expense to a category the member can't use, which dismisses categoryNotAllowed
            const transaction = generateTransaction({
                comment: {
                    dismissedViolations: {
                        [CONST.VIOLATIONS.CATEGORY_NOT_ALLOWED]: {
                            [OTHER_USER_EMAIL]: DateUtils.getDBTime(),
                        },
                    },
                },
            });
            const violation = {type: CONST.VIOLATION_TYPES.VIOLATION, name: CONST.VIOLATIONS.CATEGORY_NOT_ALLOWED};

            // When the member views the expense, without any report context
            const result = TransactionUtils.isViolationDismissed(transaction, violation, CURRENT_USER_EMAIL, CURRENT_USER_ID, undefined, undefined, undefined);

            // Then it's dismissed for them as well, since the admin's override applies to everyone
            expect(result).toBe(true);
        });

        describe('Current user dismissed it themselves', () => {
            it('should return true when current user dismissed the violation', () => {
                // Given a transaction with a violation dismissed by current user
                const transaction = generateTransaction({
                    comment: {
                        dismissedViolations: {
                            [CONST.VIOLATIONS.DUPLICATED_TRANSACTION]: {
                                [CURRENT_USER_EMAIL]: DateUtils.getDBTime(),
                            },
                        },
                    },
                });
                const violation = {type: CONST.VIOLATION_TYPES.VIOLATION, name: CONST.VIOLATIONS.DUPLICATED_TRANSACTION};

                // When checking if violation is dismissed
                const result = TransactionUtils.isViolationDismissed(transaction, violation, CURRENT_USER_EMAIL, CURRENT_USER_ID, undefined, undefined, undefined);

                // Then it should return true
                expect(result).toBe(true);
            });

            it('should return false when violation is not dismissed at all', () => {
                // Given a transaction with no dismissed violations
                const transaction = generateTransaction({
                    comment: {},
                });
                const violation = {type: CONST.VIOLATION_TYPES.VIOLATION, name: CONST.VIOLATIONS.DUPLICATED_TRANSACTION};

                // When checking if violation is dismissed
                const result = TransactionUtils.isViolationDismissed(transaction, violation, CURRENT_USER_EMAIL, CURRENT_USER_ID, undefined, undefined, undefined);

                // Then it should return false
                expect(result).toBe(false);
            });

            it('should return false when violation was dismissed by someone else only', () => {
                // Given a transaction with a violation dismissed by another user
                const transaction = generateTransaction({
                    comment: {
                        dismissedViolations: {
                            [CONST.VIOLATIONS.DUPLICATED_TRANSACTION]: {
                                [OTHER_USER_EMAIL]: DateUtils.getDBTime(),
                            },
                        },
                    },
                });
                const violation = {type: CONST.VIOLATION_TYPES.VIOLATION, name: CONST.VIOLATIONS.DUPLICATED_TRANSACTION};

                // When checking if violation is dismissed for current user
                const result = TransactionUtils.isViolationDismissed(transaction, violation, CURRENT_USER_EMAIL, CURRENT_USER_ID, undefined, undefined, undefined);

                // Then it should return false since current user hasn't dismissed it
                expect(result).toBe(false);
            });
        });

        describe('Admin viewing OPEN report AND report owner dismissed it', () => {
            it('should return true when admin views open report and owner dismissed violation', () => {
                // Given an OPEN report owned by user 2
                const iouReport: Report = {
                    ...openReport,
                    ownerAccountID: SECOND_USER_ID,
                };

                // And a transaction where owner (user 2) dismissed a violation
                const transaction = generateTransaction({
                    reportID: iouReport.reportID,
                    comment: {
                        dismissedViolations: {
                            [CONST.VIOLATIONS.DUPLICATED_TRANSACTION]: {
                                [OTHER_USER_EMAIL]: DateUtils.getDBTime(),
                            },
                        },
                    },
                });
                const violation = {type: CONST.VIOLATION_TYPES.VIOLATION, name: CONST.VIOLATIONS.DUPLICATED_TRANSACTION};

                // When current user (admin, not the owner) checks if violation is dismissed
                const result = TransactionUtils.isViolationDismissed(transaction, violation, CURRENT_USER_EMAIL, CURRENT_USER_ID, iouReport, OTHER_USER_EMAIL, undefined);

                // Then it should return true because admin sees owner's perspective on open reports
                expect(result).toBe(true);
            });

            it('should return false when admin views PROCESSING report and only owner dismissed violation', () => {
                // Given a PROCESSING report (not OPEN) owned by user 2
                const iouReport: Report = {
                    ...processingReport,
                    ownerAccountID: SECOND_USER_ID,
                };

                // And a transaction where owner dismissed a violation
                const transaction = generateTransaction({
                    reportID: iouReport.reportID,
                    comment: {
                        dismissedViolations: {
                            [CONST.VIOLATIONS.DUPLICATED_TRANSACTION]: {
                                [OTHER_USER_EMAIL]: DateUtils.getDBTime(),
                            },
                        },
                    },
                });
                const violation = {type: CONST.VIOLATION_TYPES.VIOLATION, name: CONST.VIOLATIONS.DUPLICATED_TRANSACTION};

                // When current user (admin, not the owner) checks if violation is dismissed
                const result = TransactionUtils.isViolationDismissed(transaction, violation, CURRENT_USER_EMAIL, CURRENT_USER_ID, iouReport, undefined, undefined);

                // Then it should return false because on processing reports, admin must dismiss separately
                expect(result).toBe(false);
            });

            it('should return false when submitter views their own open report (not condition 2)', () => {
                // Given an OPEN report owned by current user
                const iouReport: Report = {
                    ...openReport,
                    ownerAccountID: CURRENT_USER_ID,
                };

                // And a transaction where someone else dismissed a violation
                const transaction = generateTransaction({
                    reportID: iouReport.reportID,
                    comment: {
                        dismissedViolations: {
                            [CONST.VIOLATIONS.DUPLICATED_TRANSACTION]: {
                                [OTHER_USER_EMAIL]: DateUtils.getDBTime(),
                            },
                        },
                    },
                });
                const violation = {type: CONST.VIOLATION_TYPES.VIOLATION, name: CONST.VIOLATIONS.DUPLICATED_TRANSACTION};

                // When current user (the submitter) checks if violation is dismissed
                const result = TransactionUtils.isViolationDismissed(transaction, violation, CURRENT_USER_EMAIL, CURRENT_USER_ID, iouReport, undefined, undefined);

                // Then it should return false (condition 2 doesn't apply to submitters)
                expect(result).toBe(false);
            });
        });

        describe('RTER violation on instant submit policy - dismissed by anyone', () => {
            it('should return true when RTER violation dismissed by anyone on instant submit policy', () => {
                // Given an instant submit policy
                const policy: Policy = {
                    ...createRandomPolicy(0, CONST.POLICY.TYPE.TEAM),
                    autoReporting: true,
                    autoReportingFrequency: CONST.POLICY.AUTO_REPORTING_FREQUENCIES.INSTANT,
                };

                // And a transaction with RTER violation dismissed by someone else
                const transaction = generateTransaction({
                    comment: {
                        dismissedViolations: {
                            [CONST.VIOLATIONS.RTER]: {
                                [OTHER_USER_EMAIL]: DateUtils.getDBTime(),
                            },
                        },
                    },
                });
                const violation = {type: CONST.VIOLATION_TYPES.WARNING, name: CONST.VIOLATIONS.RTER};

                // When current user checks if violation is dismissed
                const result = TransactionUtils.isViolationDismissed(transaction, violation, CURRENT_USER_EMAIL, CURRENT_USER_ID, undefined, undefined, policy);

                // Then it should return true because on instant submit, anyone's dismissal counts
                expect(result).toBe(true);
            });

            it('should return false when RTER violation dismissed by anyone on NON-instant submit policy', () => {
                // Given a non-instant submit policy
                const policy: Policy = {
                    ...createRandomPolicy(0, CONST.POLICY.TYPE.TEAM),
                    autoReporting: true,
                    autoReportingFrequency: CONST.POLICY.AUTO_REPORTING_FREQUENCIES.WEEKLY,
                };

                // And a transaction with RTER violation dismissed by someone else
                const transaction = generateTransaction({
                    comment: {
                        dismissedViolations: {
                            [CONST.VIOLATIONS.RTER]: {
                                [OTHER_USER_EMAIL]: DateUtils.getDBTime(),
                            },
                        },
                    },
                });
                const violation = {type: CONST.VIOLATION_TYPES.WARNING, name: CONST.VIOLATIONS.RTER};

                // When current user checks if violation is dismissed
                const result = TransactionUtils.isViolationDismissed(transaction, violation, CURRENT_USER_EMAIL, CURRENT_USER_ID, undefined, undefined, policy);

                // Then it should return false because on non-instant submit, each person must dismiss separately
                expect(result).toBe(false);
            });

            it('should return false when non-RTER violation dismissed by anyone on instant submit policy', () => {
                // Given an instant submit policy
                const policy: Policy = {
                    ...createRandomPolicy(0, CONST.POLICY.TYPE.TEAM),
                    autoReporting: true,
                    autoReportingFrequency: CONST.POLICY.AUTO_REPORTING_FREQUENCIES.INSTANT,
                };

                // And a transaction with non-RTER violation dismissed by someone else
                const transaction = generateTransaction({
                    comment: {
                        dismissedViolations: {
                            [CONST.VIOLATIONS.DUPLICATED_TRANSACTION]: {
                                [OTHER_USER_EMAIL]: DateUtils.getDBTime(),
                            },
                        },
                    },
                });
                const violation = {type: CONST.VIOLATION_TYPES.WARNING, name: CONST.VIOLATIONS.DUPLICATED_TRANSACTION};

                // When current user checks if violation is dismissed
                const result = TransactionUtils.isViolationDismissed(transaction, violation, CURRENT_USER_EMAIL, CURRENT_USER_ID, undefined, undefined, policy);

                // Then it should return false because condition 3 only applies to RTER violations
                expect(result).toBe(false);
            });

            it('should return true when RTER violation dismissed by multiple people on instant submit policy', () => {
                // Given an instant submit policy
                const policy: Policy = {
                    ...createRandomPolicy(0, CONST.POLICY.TYPE.TEAM),
                    autoReporting: true,
                    autoReportingFrequency: CONST.POLICY.AUTO_REPORTING_FREQUENCIES.INSTANT,
                };

                // And a transaction with RTER violation dismissed by multiple people
                const transaction = generateTransaction({
                    comment: {
                        dismissedViolations: {
                            [CONST.VIOLATIONS.RTER]: {
                                [OTHER_USER_EMAIL]: DateUtils.getDBTime(),
                                [CURRENT_USER_EMAIL]: DateUtils.getDBTime(),
                            },
                        },
                    },
                });
                const violation = {type: CONST.VIOLATION_TYPES.WARNING, name: CONST.VIOLATIONS.RTER};

                // When current user checks if violation is dismissed
                const result = TransactionUtils.isViolationDismissed(transaction, violation, CURRENT_USER_EMAIL, CURRENT_USER_ID, undefined, undefined, policy);

                // Then it should return true
                expect(result).toBe(true);
            });
        });

        describe('Edge cases and data validation', () => {
            it('should return false when transaction is null', () => {
                const violation = {type: CONST.VIOLATION_TYPES.VIOLATION, name: CONST.VIOLATIONS.DUPLICATED_TRANSACTION};
                const result = TransactionUtils.isViolationDismissed(undefined, violation, CURRENT_USER_EMAIL, CURRENT_USER_ID, undefined, undefined, undefined);
                expect(result).toBe(false);
            });

            it('should return false when violation is null', () => {
                const transaction = generateTransaction({});
                const result = TransactionUtils.isViolationDismissed(transaction, undefined, CURRENT_USER_EMAIL, CURRENT_USER_ID, undefined, undefined, undefined);
                expect(result).toBe(false);
            });

            it('should return false when violation name does not exist in dismissedViolations', () => {
                const transaction = generateTransaction({
                    comment: {
                        dismissedViolations: {
                            [CONST.VIOLATIONS.SMARTSCAN_FAILED]: {
                                [CURRENT_USER_EMAIL]: DateUtils.getDBTime(),
                            },
                        },
                    },
                });
                const violation = {type: CONST.VIOLATION_TYPES.VIOLATION, name: CONST.VIOLATIONS.DUPLICATED_TRANSACTION};
                const result = TransactionUtils.isViolationDismissed(transaction, violation, CURRENT_USER_EMAIL, CURRENT_USER_ID, undefined, undefined, undefined);
                expect(result).toBe(false);
            });
        });
    });

    describe('shouldShowViolation', () => {
        it('should return false for auto approval limit violation when report is not open/processing report', () => {
            const iouReport: Report = {
                ...createRandomReport(0, undefined),
                type: CONST.REPORT.TYPE.EXPENSE,
                statusNum: CONST.REPORT.STATUS_NUM.APPROVED,
                stateNum: CONST.REPORT.STATE_NUM.APPROVED,
                ownerAccountID: 2,
            };

            const policy: Policy = {
                ...createRandomPolicy(0, CONST.POLICY.TYPE.TEAM),
                role: CONST.POLICY.ROLE.ADMIN,
            };

            expect(TransactionUtils.shouldShowViolation(iouReport, policy, CONST.VIOLATIONS.OVER_AUTO_APPROVAL_LIMIT, CURRENT_USER_EMAIL, CURRENT_USER_ID)).toBe(false);
        });

        it('should return true for auto approval limit violation when the submitter is also the approver of the processing report', () => {
            const iouReport: Report = {
                ...createRandomReport(0, undefined),
                type: CONST.REPORT.TYPE.EXPENSE,
                statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
                stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
                ownerAccountID: CURRENT_USER_ID,
                managerID: CURRENT_USER_ID,
            };

            const policy: Policy = {
                ...createRandomPolicy(0, CONST.POLICY.TYPE.TEAM),
                role: CONST.POLICY.ROLE.ADMIN,
            };

            expect(TransactionUtils.shouldShowViolation(iouReport, policy, CONST.VIOLATIONS.OVER_AUTO_APPROVAL_LIMIT, CURRENT_USER_EMAIL, CURRENT_USER_ID)).toBe(true);
        });

        it('should return false for auto approval limit violation when the submitter is not the approver of the processing report', () => {
            const iouReport: Report = {
                ...createRandomReport(0, undefined),
                type: CONST.REPORT.TYPE.EXPENSE,
                statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
                stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
                ownerAccountID: CURRENT_USER_ID,
                managerID: 2,
            };

            const policy: Policy = {
                ...createRandomPolicy(0, CONST.POLICY.TYPE.TEAM),
                role: CONST.POLICY.ROLE.ADMIN,
            };

            expect(TransactionUtils.shouldShowViolation(iouReport, policy, CONST.VIOLATIONS.OVER_AUTO_APPROVAL_LIMIT, CURRENT_USER_EMAIL, CURRENT_USER_ID)).toBe(false);
        });

        it('should return true for auto approval limit violation when the approver is not the submitter of the processing report', () => {
            const iouReport: Report = {
                ...createRandomReport(0, undefined),
                type: CONST.REPORT.TYPE.EXPENSE,
                statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
                stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
                ownerAccountID: 2,
                managerID: CURRENT_USER_ID,
            };

            const policy: Policy = {
                ...createRandomPolicy(0, CONST.POLICY.TYPE.TEAM),
                role: CONST.POLICY.ROLE.ADMIN,
            };

            expect(TransactionUtils.shouldShowViolation(iouReport, policy, CONST.VIOLATIONS.OVER_AUTO_APPROVAL_LIMIT, CURRENT_USER_EMAIL, CURRENT_USER_ID)).toBe(true);
        });

        describe('futureDate', () => {
            // The violation is not cached by the backend, so it is re-evaluated here against the NOW +14 hours rule.
            // The clock is pinned on each case, otherwise these pass or fail by time of day.
            afterEach(() => {
                jest.useRealTimers();
            });

            function shouldShowFutureDate(transaction?: Transaction) {
                const iouReport: Report = {...createRandomReport(0, undefined), type: CONST.REPORT.TYPE.EXPENSE};
                const policy: Policy = {...createRandomPolicy(0, CONST.POLICY.TYPE.CORPORATE), role: CONST.POLICY.ROLE.ADMIN};

                return TransactionUtils.shouldShowViolation(iouReport, policy, CONST.VIOLATIONS.FUTURE_DATE, CURRENT_USER_EMAIL, CURRENT_USER_ID, true, transaction);
            }

            it('should show the violation when there is no transaction to re-evaluate it against', () => {
                expect(shouldShowFutureDate(undefined)).toBe(true);
            });

            it('should show the violation when the date is still beyond the +14 hour window', () => {
                jest.useFakeTimers();
                jest.setSystemTime(new Date('2026-08-29T02:00:00Z'));

                expect(shouldShowFutureDate({...createRandomTransaction(0), created: '2026-08-30'})).toBe(true);
            });

            it('should hide a stale violation once the date is within the +14 hour window', () => {
                jest.useFakeTimers();
                jest.setSystemTime(new Date('2026-08-29T20:00:00Z'));

                expect(shouldShowFutureDate({...createRandomTransaction(0), created: '2026-08-30'})).toBe(false);
            });
        });
    });

    describe('hasViolation', () => {
        const futureDateViolations: TransactionViolation[] = [
            {
                name: CONST.VIOLATIONS.FUTURE_DATE,
                type: CONST.VIOLATION_TYPES.VIOLATION,
                showInReview: true,
            },
        ];
        const policy: Policy = createRandomPolicy(0, CONST.POLICY.TYPE.CORPORATE);

        afterEach(() => {
            jest.useRealTimers();
        });

        it('should return true for a futureDate violation when the date and time are beyond the +14 hour window', () => {
            // Given a futureDate violation on an expense that SmartScan dated today at UTC+14, with a time that hasn't happened yet at UTC+14
            jest.useFakeTimers();
            jest.setSystemTime(new Date('2026-10-27T17:18:00Z'));
            const transaction = generateTransaction({created: '2026-10-28', modifiedCreated: '2026-10-28 18:11:40'});

            // When checking whether the expense has a violation
            const result = TransactionUtils.hasViolation(transaction, futureDateViolations, CURRENT_USER_EMAIL, CURRENT_USER_ID, openReport, CURRENT_USER_EMAIL, policy);

            // Then the violation counts, because the backend still returns it and it is shown on the expense
            expect(result).toBe(true);
        });

        it('should return false for a stale futureDate violation once the date is within the +14 hour window', () => {
            // Given a futureDate violation saved earlier on a date-only expense dated the current UTC+14 date
            jest.useFakeTimers();
            jest.setSystemTime(new Date('2026-10-27T17:18:00Z'));
            const transaction = generateTransaction({created: '2026-10-28'});

            // When checking whether the expense has a violation
            const result = TransactionUtils.hasViolation(transaction, futureDateViolations, CURRENT_USER_EMAIL, CURRENT_USER_ID, openReport, CURRENT_USER_EMAIL, policy);

            // Then the violation doesn't count, because it is hidden and can't block Submit under strict rules
            expect(result).toBe(false);
        });

        it('should return false for a missingAttendees violation when attendee tracking is off', () => {
            // Given a missingAttendees violation on a Control workspace that has attendee tracking turned off, so the violation is hidden
            const missingAttendeesViolations: TransactionViolation[] = [{name: CONST.VIOLATIONS.MISSING_ATTENDEES, type: CONST.VIOLATION_TYPES.VIOLATION}];
            const trackingOffPolicy: Policy = {...policy, isAttendeeTrackingEnabled: false};

            // When checking whether the expense has a violation
            const result = TransactionUtils.hasViolation(
                generateTransaction(),
                missingAttendeesViolations,
                CURRENT_USER_EMAIL,
                CURRENT_USER_ID,
                openReport,
                CURRENT_USER_EMAIL,
                trackingOffPolicy,
            );

            // Then the violation doesn't count, because the user can't see it and has nothing to fix before submitting
            expect(result).toBe(false);
        });

        it('should return true for a missingCategory violation while Concierge AI picks a category', () => {
            // Given a missingCategory violation on a new expense that is still being created, so it is hidden while Concierge AI picks a category
            const missingCategoryViolations: TransactionViolation[] = [{name: CONST.VIOLATIONS.MISSING_CATEGORY, type: CONST.VIOLATION_TYPES.VIOLATION}];
            const transaction = generateTransaction({category: '', pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD});

            // When checking whether the expense has a violation
            const result = TransactionUtils.hasViolation(transaction, missingCategoryViolations, CURRENT_USER_EMAIL, CURRENT_USER_ID, openReport, CURRENT_USER_EMAIL, policy);

            // Then the violation still counts, so the report can't be submitted before the category is set
            expect(result).toBe(true);
        });
    });

    describe('hasNoticeTypeViolation', () => {
        const noticeViolations: TransactionViolation[] = [
            {
                name: CONST.VIOLATIONS.RECEIPT_NOT_SMART_SCANNED,
                type: CONST.VIOLATION_TYPES.NOTICE,
                showInReview: true,
            },
        ];

        it('should hide RECEIPT_NOT_SMART_SCANNED from the submitter', () => {
            const transaction = generateTransaction();
            const policy: Policy = {
                ...createRandomPolicy(0, CONST.POLICY.TYPE.TEAM),
                employeeList: {
                    [CURRENT_USER_EMAIL]: {email: CURRENT_USER_EMAIL, role: CONST.POLICY.ROLE.USER},
                },
            };

            expect(TransactionUtils.hasNoticeTypeViolation(transaction, noticeViolations, CURRENT_USER_EMAIL, CURRENT_USER_ID, processingReport, CURRENT_USER_EMAIL, policy, true)).toBe(
                false,
            );
        });

        it('should show RECEIPT_NOT_SMART_SCANNED to a non-submitter policy member on a processing report', () => {
            const transaction = generateTransaction();
            const policy: Policy = {
                ...createRandomPolicy(0, CONST.POLICY.TYPE.TEAM),
                employeeList: {
                    [CURRENT_USER_EMAIL]: {email: CURRENT_USER_EMAIL, role: CONST.POLICY.ROLE.ADMIN},
                },
            };
            const processingReportOwnedByOtherUser = {
                ...processingReport,
                ownerAccountID: SECOND_USER_ID,
            };

            expect(
                TransactionUtils.hasNoticeTypeViolation(transaction, noticeViolations, CURRENT_USER_EMAIL, CURRENT_USER_ID, processingReportOwnedByOtherUser, OTHER_USER_EMAIL, policy, true),
            ).toBe(true);
        });

        it('should still detect notices that remain visible to the submitter', () => {
            const transaction = generateTransaction();
            const policy: Policy = {
                ...createRandomPolicy(0, CONST.POLICY.TYPE.TEAM),
                employeeList: {
                    [CURRENT_USER_EMAIL]: {email: CURRENT_USER_EMAIL, role: CONST.POLICY.ROLE.USER},
                },
            };
            const visibleNoticeViolations: TransactionViolation[] = [
                {
                    name: CONST.VIOLATIONS.MODIFIED_AMOUNT,
                    type: CONST.VIOLATION_TYPES.NOTICE,
                    showInReview: true,
                },
            ];

            expect(
                TransactionUtils.hasNoticeTypeViolation(transaction, visibleNoticeViolations, CURRENT_USER_EMAIL, CURRENT_USER_ID, processingReport, CURRENT_USER_EMAIL, policy, true),
            ).toBe(true);
        });

        it('should not hide missing category violation for invoice report even when category is being analyzed', () => {
            const invoiceReport: Report = {
                ...createRandomReport(1, undefined),
                type: CONST.REPORT.TYPE.INVOICE,
            };

            const policy: Policy = createRandomPolicy(1, CONST.POLICY.TYPE.TEAM);

            const transaction = generateTransaction({
                category: '',
                merchant: 'Some Merchant',
                amount: 100,
                reportID: invoiceReport.reportID,
                pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
            });

            expect(TransactionUtils.shouldShowViolation(invoiceReport, policy, CONST.VIOLATIONS.MISSING_CATEGORY, 'test@example.com', CURRENT_USER_ID, true, transaction)).toBe(true);
        });

        it('should hide missing category violation for expense report when category is being analyzed', () => {
            const expenseReport: Report = {
                ...createRandomReport(1, undefined),
                type: CONST.REPORT.TYPE.EXPENSE,
            };

            const policy: Policy = createRandomPolicy(1, CONST.POLICY.TYPE.TEAM);

            const transaction = generateTransaction({
                category: '',
                merchant: 'Some Merchant',
                amount: 100,
                reportID: expenseReport.reportID,
                pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
            });

            expect(TransactionUtils.shouldShowViolation(expenseReport, policy, CONST.VIOLATIONS.MISSING_CATEGORY, 'test@example.com', CURRENT_USER_ID, true, transaction)).toBe(false);
        });

        it('should return false for duplicated transaction violation on an IOU report', () => {
            const iouReport: Report = {
                ...createRandomReport(2, undefined),
                type: CONST.REPORT.TYPE.IOU,
            };
            const policy: Policy = createRandomPolicy(2, CONST.POLICY.TYPE.PERSONAL);

            expect(TransactionUtils.shouldShowViolation(iouReport, policy, CONST.VIOLATIONS.DUPLICATED_TRANSACTION, CURRENT_USER_EMAIL, CURRENT_USER_ID)).toBe(false);
        });

        it('should return true for duplicated transaction violation on an expense report', () => {
            const expenseReport: Report = {
                ...createRandomReport(3, undefined),
                type: CONST.REPORT.TYPE.EXPENSE,
            };
            const policy: Policy = createRandomPolicy(3, CONST.POLICY.TYPE.TEAM);

            expect(TransactionUtils.shouldShowViolation(expenseReport, policy, CONST.VIOLATIONS.DUPLICATED_TRANSACTION, CURRENT_USER_EMAIL, CURRENT_USER_ID)).toBe(true);
        });
    });

    describe('getReportOwnerAsAttendee', () => {
        it('should return undefined when details has no login and display name', () => {
            const result = TransactionUtils.getReportOwnerAsAttendee({accountID: 1});
            expect(result).toBeUndefined();
        });

        it('should return report owner as attendee for reported expense', () => {
            const avatar = 'test';
            const result = TransactionUtils.getReportOwnerAsAttendee({accountID: SECOND_USER_ID, login: OTHER_USER_EMAIL, avatar});

            expect(result).toBeDefined();
            expect(result?.email).toBe(OTHER_USER_EMAIL);
            expect(result?.displayName).toBe(OTHER_USER_EMAIL);
            expect(result?.avatarUrl).toBe(avatar);
        });

        it('should return current user as attendee for unreported expense', () => {
            const result = TransactionUtils.getReportOwnerAsAttendee(currentUserPersonalDetails);

            expect(result).toBeDefined();
            expect(result?.email).toBe(CURRENT_USER_EMAIL);
            expect(result?.displayName).toBe(currentUserPersonalDetails.displayName);
            expect(result?.avatarUrl).toBe('');
        });

        it('should return an empty avatarUrl when avatar is not a string and avatarThumbnail is missing', () => {
            // Given personal details whose avatar is an SVG component rather than a URL string
            const avatar = () => null;

            // When building the report owner attendee without an avatarThumbnail
            const result = TransactionUtils.getReportOwnerAsAttendee({accountID: SECOND_USER_ID, login: OTHER_USER_EMAIL, avatar});

            // Then avatarUrl falls back to an empty string instead of storing the non-string component
            expect(result).toEqual({
                email: OTHER_USER_EMAIL,
                displayName: OTHER_USER_EMAIL,
                avatarUrl: '',
            });
        });
    });

    describe('getReportOwnerAccountIDAsAttendee', () => {
        it('should return undefined when transaction has no reportID', () => {
            const transaction = generateTransaction({
                reportID: undefined,
            });

            const result = TransactionUtils.getReportOwnerAccountIDAsAttendee(transaction, currentUserPersonalDetails.accountID, SECOND_USER_ID);

            expect(result).toBeUndefined();
        });

        it('should return report owner as attendee for reported expense', () => {
            // Given a reported card expense whose card holder differs from the report owner
            const transaction = generateTransaction({
                reportID: FAKE_OPEN_REPORT_SECOND_USER_ID,
            });

            // When resolving the default attendee with both owners available
            const result = TransactionUtils.getReportOwnerAccountIDAsAttendee(transaction, currentUserPersonalDetails.accountID, secondUserOpenReport.ownerAccountID, CURRENT_USER_ID);

            // Then the report owner still takes precedence over the card holder
            expect(result).toBe(SECOND_USER_ID);
        });

        it('should return the card holder instead of the viewing admin for an unreported card expense', () => {
            // Given another member's unreported card expense viewed by the current user
            const transaction = generateTransaction({
                reportID: CONST.REPORT.UNREPORTED_REPORT_ID,
            });

            // When resolving the default attendee with the card holder available
            const result = TransactionUtils.getReportOwnerAccountIDAsAttendee(transaction, CURRENT_USER_ID, undefined, SECOND_USER_ID);

            // Then the attendee is the card holder, not the admin viewing the expense
            expect(result).toBe(SECOND_USER_ID);
        });

        it('should return current user as attendee for unreported expense', () => {
            const transaction = generateTransaction({
                reportID: CONST.REPORT.UNREPORTED_REPORT_ID,
            });

            const result = TransactionUtils.getReportOwnerAccountIDAsAttendee(transaction, currentUserPersonalDetails.accountID, SECOND_USER_ID);

            expect(result).toBe(CURRENT_USER_ID);
        });
    });

    describe('getOriginalAttendees', () => {
        it('should return empty array when transaction has no attendees and no reportID', () => {
            const transaction = generateTransaction({
                reportID: undefined,
                comment: {
                    attendees: [],
                },
            });

            const result = TransactionUtils.getOriginalAttendees(transaction, undefined);

            expect(result).toEqual([]);
        });

        it('should return attendees from comment when they exist', () => {
            const attendees: Attendee[] = [
                {
                    email: 'attendee1@example.com',
                    displayName: 'Attendee One',
                    avatarUrl: '',
                },
                {
                    email: 'attendee2@example.com',
                    displayName: 'Attendee Two',
                    avatarUrl: '',
                },
            ];
            const transaction = generateTransaction({
                reportID: FAKE_OPEN_REPORT_ID,
                comment: {
                    attendees,
                },
            });

            const result = TransactionUtils.getOriginalAttendees(transaction, undefined);

            expect(result).toEqual(attendees);
            expect(result.length).toBe(2);
        });

        it('should return report owner as default attendee when attendees array is empty', () => {
            const transaction = generateTransaction({
                reportID: FAKE_OPEN_REPORT_ID,
                comment: {
                    attendees: [],
                },
            });

            const result = TransactionUtils.getOriginalAttendees(transaction, {email: CURRENT_USER_EMAIL, displayName: '', avatarUrl: ''});

            expect(result.length).toBe(1);
            expect(result.at(0)?.email).toBe(CURRENT_USER_EMAIL);
        });

        it('should normalize email-only attendees from comment', () => {
            const transaction = generateTransaction({
                reportID: FAKE_OPEN_REPORT_ID,
                comment: {
                    attendees: [{displayName: '   ', email: '  email-only@example.com  ', avatarUrl: ''}],
                },
            });

            const result = TransactionUtils.getOriginalAttendees(transaction, undefined);

            expect(result).toEqual([{displayName: 'email-only@example.com', email: 'email-only@example.com', avatarUrl: ''}]);
        });

        it('should handle attendees stored as a plain object', () => {
            const attendeesArray: Attendee[] = [
                {email: 'attendee1@example.com', displayName: 'Attendee One', avatarUrl: ''},
                {email: 'attendee2@example.com', displayName: 'Attendee Two', avatarUrl: ''},
            ];
            const transaction = generateTransaction({
                reportID: FAKE_OPEN_REPORT_ID,
                comment: {
                    // @ts-expect-error -- plain-object attendees intentionally exercise the legacy serialized shape.
                    attendees: Object.fromEntries(attendeesArray.entries()),
                },
            });

            const result = TransactionUtils.getOriginalAttendees(transaction, undefined);

            expect(result.length).toBe(2);
            expect(result.at(0)?.email).toBe('attendee1@example.com');
            expect(result.at(1)?.email).toBe('attendee2@example.com');
        });
    });

    describe('getAttendees', () => {
        it('should return modifiedAttendees when they exist', () => {
            const originalAttendees: Attendee[] = [
                {
                    email: 'original@example.com',
                    displayName: 'Original Attendee',
                    avatarUrl: '',
                },
            ];
            const modifiedAttendees: Attendee[] = [
                {
                    email: 'modified@example.com',
                    displayName: 'Modified Attendee',
                    avatarUrl: '',
                },
            ];
            const transaction = generateTransaction({
                reportID: FAKE_OPEN_REPORT_ID,
                comment: {
                    attendees: originalAttendees,
                },
                modifiedAttendees,
            });

            const result = TransactionUtils.getAttendees(transaction);

            expect(result).toEqual(modifiedAttendees);
            expect(result.length).toBe(1);
            expect(result.at(0)?.email).toBe('modified@example.com');
        });

        it('should return original attendees when modifiedAttendees does not exist', () => {
            const attendees: Attendee[] = [
                {
                    email: 'attendee@example.com',
                    displayName: 'Attendee',
                    avatarUrl: '',
                },
            ];
            const transaction = generateTransaction({
                reportID: FAKE_OPEN_REPORT_ID,
                comment: {
                    attendees,
                },
            });

            const result = TransactionUtils.getAttendees(transaction);

            expect(result).toEqual(attendees);
        });

        it('should return report owner as default attendee when both modifiedAttendees and attendees are empty', () => {
            const transaction = generateTransaction({
                reportID: FAKE_OPEN_REPORT_ID,
                comment: {
                    attendees: [],
                },
            });

            const result = TransactionUtils.getAttendees(transaction, {email: CURRENT_USER_EMAIL, avatarUrl: '', displayName: ''});

            expect(result.length).toBe(1);
            expect(result.at(0)?.email).toBe(CURRENT_USER_EMAIL);
        });

        it('should return empty array when transaction has no reportID and no attendees', () => {
            const transaction = generateTransaction({
                reportID: undefined,
                comment: {
                    attendees: [],
                },
            });

            const result = TransactionUtils.getAttendees(transaction);

            expect(result).toEqual([]);
        });

        it('should prefer modifiedAttendees even when empty if they are explicitly set', () => {
            const originalAttendees: Attendee[] = [
                {
                    email: 'original@example.com',
                    displayName: 'Original Attendee',
                    avatarUrl: '',
                },
            ];

            const transaction = generateTransaction({
                reportID: FAKE_OPEN_REPORT_ID,
                comment: {
                    attendees: originalAttendees,
                },
                modifiedAttendees: [],
            });

            const result = TransactionUtils.getAttendees(transaction, {email: CURRENT_USER_EMAIL, avatarUrl: '', displayName: ''});

            // When modifiedAttendees is empty array and no report owner fallback applies
            expect(result.length).toBe(1);
            expect(result.at(0)?.email).toBe(CURRENT_USER_EMAIL);
        });

        it('should normalize modified attendees with undefined email', () => {
            const transaction = generateTransaction({
                reportID: FAKE_OPEN_REPORT_ID,
                comment: {
                    attendees: [],
                },
                modifiedAttendees: [{displayName: '   ', email: '  edited@example.com  ', avatarUrl: ''}],
            });

            const result = TransactionUtils.getAttendees(transaction);

            expect(result).toEqual([{displayName: 'edited@example.com', email: 'edited@example.com', avatarUrl: ''}]);
        });

        it('should handle comment attendees stored as a plain object', () => {
            const attendeesArray: Attendee[] = [{email: 'attendee@example.com', displayName: 'Attendee', avatarUrl: ''}];
            const transaction = generateTransaction({
                reportID: FAKE_OPEN_REPORT_ID,
                comment: {
                    // @ts-expect-error -- plain-object attendees intentionally exercise the legacy serialized shape.
                    attendees: Object.fromEntries(attendeesArray.entries()),
                },
            });

            const result = TransactionUtils.getAttendees(transaction);

            expect(result.length).toBe(1);
            expect(result.at(0)?.email).toBe('attendee@example.com');
        });

        it('should handle modifiedAttendees stored as a plain object', () => {
            const modifiedAttendeesArray: Attendee[] = [{email: 'modified@example.com', displayName: 'Modified Attendee', avatarUrl: ''}];
            const transaction = generateTransaction({
                reportID: FAKE_OPEN_REPORT_ID,
                comment: {
                    attendees: [],
                },
                // @ts-expect-error -- plain-object attendees intentionally exercise the legacy serialized shape.
                modifiedAttendees: Object.fromEntries(modifiedAttendeesArray.entries()),
            });

            const result = TransactionUtils.getAttendees(transaction);

            expect(result.length).toBe(1);
            expect(result.at(0)?.email).toBe('modified@example.com');
        });

        it('should fall back to report owner when comment attendees is an empty plain object', () => {
            const transaction = generateTransaction({
                reportID: FAKE_OPEN_REPORT_ID,
                comment: {
                    // @ts-expect-error -- an empty object intentionally models legacy serialized attendees.
                    attendees: {},
                },
            });

            const result = TransactionUtils.getAttendees(transaction, {email: CURRENT_USER_EMAIL, avatarUrl: '', displayName: ''});

            expect(result.length).toBe(1);
            expect(result.at(0)?.email).toBe(CURRENT_USER_EMAIL);
        });

        it('should fall back to report owner when modifiedAttendees is an empty plain object', () => {
            const transaction = generateTransaction({
                reportID: FAKE_OPEN_REPORT_ID,
                comment: {
                    attendees: [],
                },
                // @ts-expect-error -- an empty object intentionally models legacy serialized attendees.
                modifiedAttendees: {},
            });

            const result = TransactionUtils.getAttendees(transaction, {email: CURRENT_USER_EMAIL, avatarUrl: '', displayName: ''});

            expect(result.length).toBe(1);
            expect(result.at(0)?.email).toBe(CURRENT_USER_EMAIL);
        });
    });

    describe('getAttendeesListDisplayString', () => {
        const localeCompare = (a: string, b: string) => a.localeCompare(b, undefined, {numeric: true, sensitivity: 'variant', caseFirst: 'upper'});

        it('preserves insertion order when no localeCompare is provided', () => {
            const attendees: Attendee[] = [
                {email: 'b@x.com', displayName: 'banana', avatarUrl: ''},
                {email: 'a@x.com', displayName: 'apple', avatarUrl: ''},
            ];
            expect(TransactionUtils.getAttendeesListDisplayString(attendees, formatPhoneNumber)).toBe('banana, apple');
        });

        it('returns attendees alphabetically regardless of insertion order (deploy blocker #89130)', () => {
            const attendees: Attendee[] = [
                {email: 'b@x.com', displayName: 'banana', avatarUrl: ''},
                {email: 'a@x.com', displayName: 'apple', avatarUrl: ''},
            ];
            expect(TransactionUtils.getAttendeesListDisplayString(attendees, formatPhoneNumber, localeCompare)).toBe('apple, banana');
        });

        it('uses numeric-aware sort so "User 9" comes before "User 10"', () => {
            const attendees: Attendee[] = [
                {email: '10@x.com', displayName: 'User 10', avatarUrl: ''},
                {email: '9@x.com', displayName: 'User 9', avatarUrl: ''},
            ];
            expect(TransactionUtils.getAttendeesListDisplayString(attendees, formatPhoneNumber, localeCompare)).toBe('User 9, User 10');
        });

        it('compares case-insensitively so the joined string matches pill order', () => {
            const attendees: Attendee[] = [
                {email: 'b@x.com', displayName: 'Bob', avatarUrl: ''},
                {email: 'a@x.com', displayName: 'alice', avatarUrl: ''},
            ];
            expect(TransactionUtils.getAttendeesListDisplayString(attendees, formatPhoneNumber, localeCompare)).toBe('alice, Bob');
        });

        it('formats phone-login attendees so they render the same as in pills', () => {
            const attendees: Attendee[] = [
                {displayName: '+15551234567@expensify.sms', avatarUrl: ''},
                {displayName: 'Alice', avatarUrl: ''},
            ];
            expect(TransactionUtils.getAttendeesListDisplayString(attendees, formatPhoneNumber, localeCompare)).toBe('+1 555-123-4567, Alice');
        });

        it('returns empty string for empty array', () => {
            expect(TransactionUtils.getAttendeesListDisplayString([], formatPhoneNumber, localeCompare)).toBe('');
        });

        it('does not mutate the input array', () => {
            const attendees: Attendee[] = [
                {email: 'b@x.com', displayName: 'banana', avatarUrl: ''},
                {email: 'a@x.com', displayName: 'apple', avatarUrl: ''},
            ];
            const snapshot = [...attendees];
            TransactionUtils.getAttendeesListDisplayString(attendees, formatPhoneNumber, localeCompare);
            expect(attendees).toEqual(snapshot);
        });
    });

    describe('isCategoryBeingAnalyzed', () => {
        it('should return false for undefined transaction', () => {
            expect(TransactionUtils.isCategoryBeingAnalyzed(undefined, undefined)).toBe(false);
        });

        it('should return false when category is not missing', () => {
            const transaction = generateTransaction({
                category: 'Food',
            });

            expect(TransactionUtils.isCategoryBeingAnalyzed(transaction, undefined)).toBe(false);
        });

        it('should return false for partial transactions (empty merchant and zero amount)', () => {
            const transaction = generateTransaction({
                category: '',
                merchant: CONST.TRANSACTION.PARTIAL_TRANSACTION_MERCHANT,
                amount: 0,
                pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
            });

            expect(TransactionUtils.isCategoryBeingAnalyzed(transaction, undefined)).toBe(false);
        });

        it('should return true when pendingAction is ADD and category is missing', () => {
            const transaction = generateTransaction({
                category: '',
                merchant: 'Some Merchant',
                amount: 100,
                pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
            });

            expect(TransactionUtils.isCategoryBeingAnalyzed(transaction, undefined)).toBe(true);
        });

        it('should return false when auto-categorize new expenses is disabled on the policy', () => {
            const transaction = generateTransaction({
                category: '',
                merchant: 'Some Merchant',
                amount: 100,
                pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
            });
            const policy = {...createRandomPolicy(0), autoCategorizeNewExpenses: false};

            expect(TransactionUtils.isCategoryBeingAnalyzed(transaction, undefined, policy)).toBe(false);
        });

        it('should return true when auto-categorize new expenses is enabled on the policy', () => {
            const transaction = generateTransaction({
                category: '',
                merchant: 'Some Merchant',
                amount: 100,
                pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
            });
            const policy = {...createRandomPolicy(0), autoCategorizeNewExpenses: true};

            expect(TransactionUtils.isCategoryBeingAnalyzed(transaction, undefined, policy)).toBe(true);
        });

        it('should return false when the expense was created while auto-categorize was off, even after it is turned on', () => {
            // Given an expense created offline while auto-categorize was off, which the workspace then turned on
            const transaction = generateTransaction({
                category: '',
                merchant: 'Starbucks',
                amount: 100,
                pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
                wasAutoCategorizeEnabledOnCreation: false,
            });
            const policy = {...createRandomPolicy(0), autoCategorizeNewExpenses: true};

            // When checking whether the category is being analyzed
            // Then it is not, because turning the setting on does not categorize an expense that already exists
            expect(TransactionUtils.isCategoryBeingAnalyzed(transaction, undefined, policy)).toBe(false);
        });

        it('should return true for an expense created while auto-categorize was already on', () => {
            // Given an expense created once auto-categorize was on
            const transaction = generateTransaction({
                category: '',
                merchant: 'Starbucks',
                amount: 100,
                pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
                wasAutoCategorizeEnabledOnCreation: true,
            });
            const policy = {...createRandomPolicy(0), autoCategorizeNewExpenses: true};

            // When checking whether the category is being analyzed
            // Then it is, because this expense will get a category
            expect(TransactionUtils.isCategoryBeingAnalyzed(transaction, undefined, policy)).toBe(true);
        });

        it('should record the auto-categorize value on a new expense', () => {
            // Given a workspace that does not auto-categorize new expenses
            const policy = {...createRandomPolicy(0), autoCategorizeNewExpenses: false};

            // When the expense is created optimistically
            const transaction = TransactionUtils.buildOptimisticTransaction({
                policy,
                transactionParams: {
                    amount: 100,
                    currency: 'USD',
                    reportID: '1',
                    merchant: 'Starbucks',
                    created: '2026-01-15',
                },
            });

            // Then the value is stored on the expense, which is what the category row reads later
            expect(transaction.wasAutoCategorizeEnabledOnCreation).toBe(false);
        });

        it('should omit the auto-categorize snapshot when the setting is on', () => {
            // Given a workspace that auto-categorizes new expenses
            const policy = {...createRandomPolicy(0), autoCategorizeNewExpenses: true};

            // When the expense is created optimistically
            const transaction = TransactionUtils.buildOptimisticTransaction({
                policy,
                transactionParams: {
                    amount: 100,
                    currency: 'USD',
                    reportID: '1',
                    merchant: 'Starbucks',
                    created: '2026-01-15',
                },
            });

            // Then the field is absent, because the category row treats a missing value as enabled
            expect(transaction.wasAutoCategorizeEnabledOnCreation).toBeUndefined();
        });

        it('should keep a recorded auto-categorize value when a rebuild has no policy', () => {
            // Given an expense created while auto-categorize was off, rebuilt the way a split does, with the original expense and no policy
            const existingTransaction = generateTransaction({
                merchant: 'Starbucks',
                wasAutoCategorizeEnabledOnCreation: false,
            });

            // When the expense is rebuilt
            const transaction = TransactionUtils.buildOptimisticTransaction({
                existingTransaction,
                transactionParams: {
                    amount: 50,
                    currency: 'USD',
                    reportID: '1',
                    merchant: 'Starbucks',
                    created: '2026-01-15',
                },
            });

            // Then the recorded value survives, so the category row still does not show Analyzing
            expect(transaction.wasAutoCategorizeEnabledOnCreation).toBe(false);
        });

        it('should return true when within auto-categorization grace period', () => {
            // Set pendingAutoCategorizationTime to 30 seconds ago (within 1 minute grace period)
            const thirtySecondsAgo = new Date(Date.now() - 30 * 1000);
            const pendingAutoCategorizationTime = thirtySecondsAgo.toISOString().replace('T', ' ').replace('Z', '');

            const transaction = generateTransaction({
                category: '',
                merchant: 'Some Merchant',
                amount: 100,
                comment: {
                    pendingAutoCategorizationTime,
                },
            });

            expect(TransactionUtils.isCategoryBeingAnalyzed(transaction, undefined)).toBe(true);
        });

        it('should return false during the grace period when auto-categorize new expenses is disabled', () => {
            const thirtySecondsAgo = new Date(Date.now() - 30 * 1000);
            const pendingAutoCategorizationTime = thirtySecondsAgo.toISOString().replace('T', ' ').replace('Z', '');
            const transaction = generateTransaction({
                category: '',
                merchant: 'Some Merchant',
                amount: 100,
                comment: {
                    pendingAutoCategorizationTime,
                },
            });
            const policy = {...createRandomPolicy(0), autoCategorizeNewExpenses: false};

            expect(TransactionUtils.isCategoryBeingAnalyzed(transaction, undefined, policy)).toBe(false);
        });

        it('should return false when auto-categorization grace period has passed', () => {
            // Set pendingAutoCategorizationTime to 2 minutes ago (outside 1 minute grace period)
            const twoMinutesAgo = new Date(Date.now() - 2 * 60 * 1000);
            const pendingAutoCategorizationTime = twoMinutesAgo.toISOString().replace('T', ' ').replace('Z', '');

            const transaction = generateTransaction({
                category: '',
                merchant: 'Some Merchant',
                amount: 100,
                pendingAction: undefined,
                comment: {
                    pendingAutoCategorizationTime,
                },
            });

            expect(TransactionUtils.isCategoryBeingAnalyzed(transaction, undefined)).toBe(false);
        });

        it('should return false when pendingAutoCategorizationTime is invalid', () => {
            const transaction = generateTransaction({
                category: '',
                merchant: 'Some Merchant',
                amount: 100,
                pendingAction: undefined,
                comment: {
                    pendingAutoCategorizationTime: 'invalid-date',
                },
            });

            expect(TransactionUtils.isCategoryBeingAnalyzed(transaction, undefined)).toBe(false);
        });

        it('should return false when category is Uncategorized but no pending action or auto-categorization', () => {
            const transaction = generateTransaction({
                category: 'Uncategorized',
                merchant: 'Some Merchant',
                amount: 100,
                pendingAction: undefined,
            });

            expect(TransactionUtils.isCategoryBeingAnalyzed(transaction, undefined)).toBe(false);
        });

        it('should return false for unreported expenses', () => {
            const transaction = generateTransaction({
                category: '',
                merchant: 'Some Merchant',
                amount: 100,
                reportID: CONST.REPORT.UNREPORTED_REPORT_ID,
                pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
            });

            expect(TransactionUtils.isCategoryBeingAnalyzed(transaction, undefined)).toBe(false);
        });

        it('should return true for expense report with pendingAction ADD', () => {
            const expenseReport = {
                reportID: 'expense123',
                type: CONST.REPORT.TYPE.EXPENSE,
            };

            const transaction = generateTransaction({
                category: '',
                merchant: 'Some Merchant',
                amount: 100,
                reportID: expenseReport.reportID,
                pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
            });

            expect(TransactionUtils.isCategoryBeingAnalyzed(transaction, expenseReport)).toBe(true);
        });

        it('should return false for invoice expenses', () => {
            const invoiceReport = {
                reportID: 'invoice123',
                type: CONST.REPORT.TYPE.INVOICE,
            };

            const transaction = generateTransaction({
                category: '',
                merchant: 'Some Merchant',
                amount: 100,
                reportID: invoiceReport.reportID,
                pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
            });

            expect(TransactionUtils.isCategoryBeingAnalyzed(transaction, invoiceReport)).toBe(false);
        });
    });

    describe('willFieldBeAutomaticallyFilled', () => {
        it('should promise an automatic category on a manual expense', () => {
            // Given a manually created expense, which carries no receipt to read a category off
            const transaction = generateTransaction({iouRequestType: CONST.IOU.REQUEST_TYPE.MANUAL, category: ''});

            // When asking whether the category will be filled in for the user
            // Then it is, because categorization runs once the expense is created rather than off a receipt
            expect(TransactionUtils.willFieldBeAutomaticallyFilled(transaction, 'category')).toBe(true);
        });

        it('should not promise anything but the category on a manual expense', () => {
            // Given the same manual expense
            const transaction = generateTransaction({iouRequestType: CONST.IOU.REQUEST_TYPE.MANUAL, category: ''});

            // When asking about the fields that are only ever read off a receipt
            // Then none of them is promised, since a manual expense has no receipt to read them from
            expect(TransactionUtils.willFieldBeAutomaticallyFilled(transaction, 'amount')).toBe(false);
            expect(TransactionUtils.willFieldBeAutomaticallyFilled(transaction, 'merchant')).toBe(false);
            expect(TransactionUtils.willFieldBeAutomaticallyFilled(transaction, 'date')).toBe(false);
        });

        it('should not promise an automatic category on a distance expense', () => {
            // Given a distance expense, whose fields are computed from the route rather than categorized on create
            const transaction = generateTransaction({iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE, category: ''});

            // When asking whether the category will be filled in for the user
            // Then it is not, so the row keeps showing what the workspace still needs from them
            expect(TransactionUtils.willFieldBeAutomaticallyFilled(transaction, 'category')).toBe(false);
        });

        it('should promise the scanned fields on a scan expense with a receipt', () => {
            // Given a scan expense that has a receipt for SmartScan to read
            const transaction = generateTransaction({
                iouRequestType: CONST.IOU.REQUEST_TYPE.SCAN,
                receipt: {receiptID: 1, source: 'source', state: CONST.IOU.RECEIPT_STATE.SCAN_READY},
                amount: 0,
                merchant: CONST.TRANSACTION.PARTIAL_TRANSACTION_MERCHANT,
            });

            // When asking about each field SmartScan fills in
            // Then all of them are promised, because they are read off that receipt
            expect(TransactionUtils.willFieldBeAutomaticallyFilled(transaction, 'amount')).toBe(true);
            expect(TransactionUtils.willFieldBeAutomaticallyFilled(transaction, 'merchant')).toBe(true);
            expect(TransactionUtils.willFieldBeAutomaticallyFilled(transaction, 'date')).toBe(true);
            expect(TransactionUtils.willFieldBeAutomaticallyFilled(transaction, 'category')).toBe(true);
        });

        it('should promise nothing when there is no transaction', () => {
            // Given no transaction at all, e.g. before the draft has been written
            // When asking whether a field will be filled in
            // Then nothing is promised, so no row claims a value it can't deliver
            expect(TransactionUtils.willFieldBeAutomaticallyFilled(undefined, 'category')).toBe(false);
        });
    });

    describe('shouldReuseInitialTransaction', () => {
        const initialTransaction = generateTransaction({
            transactionID: '1',
            receipt: {},
        });

        it('should return false if initialTransaction is missing', () => {
            expect(TransactionUtils.shouldReuseInitialTransaction(undefined, true, 0, true, [])).toBe(false);
        });

        it('should return true if shouldAcceptMultipleFiles is false regardless of index', () => {
            expect(TransactionUtils.shouldReuseInitialTransaction(initialTransaction, false, 1, true, [])).toBe(true);
        });

        it('should return false if index is not 0', () => {
            expect(TransactionUtils.shouldReuseInitialTransaction(initialTransaction, true, 1, true, [])).toBe(false);
        });

        it('should return true if isMultiScanEnabled is false', () => {
            expect(TransactionUtils.shouldReuseInitialTransaction(initialTransaction, true, 0, false, [])).toBe(true);
        });

        it('should return true if isMultiScanEnabled is true, transactions length is 1, and initialTransaction has no receipt source', () => {
            const transactionWithNoReceiptSource = generateTransaction({
                ...initialTransaction,
                receipt: {source: ''},
            });
            expect(TransactionUtils.shouldReuseInitialTransaction(transactionWithNoReceiptSource, true, 0, true, [initialTransaction])).toBe(true);
        });

        it('should return true if isMultiScanEnabled is true, transactions length is 1, and initialTransaction is a test receipt', () => {
            const testReceiptTransaction = generateTransaction({
                ...initialTransaction,
                receipt: {source: 'source', isTestReceipt: true},
            });
            expect(TransactionUtils.shouldReuseInitialTransaction(testReceiptTransaction, true, 0, true, [initialTransaction])).toBe(true);
        });

        it('should return false if isMultiScanEnabled is true and transactions length is not 1', () => {
            expect(TransactionUtils.shouldReuseInitialTransaction(initialTransaction, true, 0, true, [])).toBe(false);
            expect(TransactionUtils.shouldReuseInitialTransaction(initialTransaction, true, 0, true, [initialTransaction, initialTransaction])).toBe(false);
        });

        it('should return false if isMultiScanEnabled is true, transactions length is 1, and initialTransaction has a receipt source and is not a test receipt', () => {
            const transactionWithReceiptSource = generateTransaction({
                ...initialTransaction,
                receipt: {source: 'source'},
            });
            expect(TransactionUtils.shouldReuseInitialTransaction(transactionWithReceiptSource, true, 0, true, [initialTransaction])).toBe(false);
        });
    });

    describe('hasNonReimbursableTransactions', () => {
        it('returns false when transactions array is undefined', () => {
            expect(TransactionUtils.hasNonReimbursableTransactions(undefined)).toBe(false);
        });

        it('returns false when transactions array is empty', () => {
            expect(TransactionUtils.hasNonReimbursableTransactions([])).toBe(false);
        });

        it('returns false when all transactions are reimbursable by default', () => {
            const t1 = generateTransaction({reimbursable: undefined});
            const t2 = generateTransaction({reimbursable: true});
            expect(TransactionUtils.hasNonReimbursableTransactions([t1, t2])).toBe(false);
        });

        it('returns true when all transactions are non-reimbursable', () => {
            const transactions = [generateTransaction({reimbursable: false}), generateTransaction({reimbursable: false})];
            expect(TransactionUtils.hasNonReimbursableTransactions(transactions)).toBe(true);
        });

        it('returns true when any transaction is non-reimbursable', () => {
            const reimbursable = generateTransaction({reimbursable: true});
            const nonReimbursable = generateTransaction({reimbursable: false});
            expect(TransactionUtils.hasNonReimbursableTransactions([reimbursable, nonReimbursable])).toBe(true);
        });
    });

    describe('getChildTransactions', () => {
        const originalTransactionID = 'original-123';

        it('should return child transactions that have a valid report', () => {
            const childTransaction = generateTransaction({
                transactionID: 'child-1',
                reportID: FAKE_OPEN_REPORT_ID,
                comment: {
                    originalTransactionID,
                    source: CONST.IOU.TYPE.SPLIT,
                },
            });

            const transactions = {
                [`${ONYXKEYS.COLLECTION.TRANSACTION}child-1`]: childTransaction,
            };

            const result = TransactionUtils.getChildTransactions(transactions, originalTransactionID);

            expect(result).toHaveLength(1);
            expect(result.at(0)?.transactionID).toBe('child-1');
        });

        it('should return split child transactions even if their report was deleted', () => {
            const childTransaction = generateTransaction({
                transactionID: 'child-2',
                reportID: 'deleted-report-id',
                comment: {
                    originalTransactionID,
                    source: CONST.IOU.TYPE.SPLIT,
                },
            });

            const transactions = {
                [`${ONYXKEYS.COLLECTION.TRANSACTION}child-2`]: childTransaction,
            };

            // Report doesn't exist in reportCollectionDataSet
            const result = TransactionUtils.getChildTransactions(transactions, originalTransactionID);

            expect(result).toHaveLength(1);
            expect(result.at(0)?.transactionID).toBe('child-2');
        });

        it('should exclude transactions with pendingAction DELETE', () => {
            const deletingTransaction = generateTransaction({
                transactionID: 'deleting-1',
                reportID: FAKE_OPEN_REPORT_ID,
                pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE,
                comment: {
                    originalTransactionID,
                    source: CONST.IOU.TYPE.SPLIT,
                },
            });

            const transactions = {
                [`${ONYXKEYS.COLLECTION.TRANSACTION}deleting-1`]: deletingTransaction,
            };

            const result = TransactionUtils.getChildTransactions(transactions, originalTransactionID);

            expect(result).toHaveLength(0);
        });

        it('should only return transactions matching the originalTransactionID', () => {
            const matchingChild = generateTransaction({
                transactionID: 'matching-1',
                reportID: FAKE_OPEN_REPORT_ID,
                comment: {
                    originalTransactionID,
                    source: CONST.IOU.TYPE.SPLIT,
                },
            });

            const nonMatchingChild = generateTransaction({
                transactionID: 'non-matching-1',
                reportID: FAKE_OPEN_REPORT_ID,
                comment: {
                    originalTransactionID: 'different-original-id',
                    source: CONST.IOU.TYPE.SPLIT,
                },
            });

            const transactions = {
                [`${ONYXKEYS.COLLECTION.TRANSACTION}matching-1`]: matchingChild,
                [`${ONYXKEYS.COLLECTION.TRANSACTION}non-matching-1`]: nonMatchingChild,
            };

            const result = TransactionUtils.getChildTransactions(transactions, originalTransactionID);

            expect(result).toHaveLength(1);
            expect(result.at(0)?.transactionID).toBe('matching-1');
        });

        it('should include orphaned transactions when includeOrphaned=true', () => {
            const orphanedTransaction = generateTransaction({
                transactionID: 'orphaned-1',
                reportID: '0',
                comment: {
                    originalTransactionID,
                    source: CONST.IOU.TYPE.SPLIT,
                },
            });

            const transactions = {
                [`${ONYXKEYS.COLLECTION.TRANSACTION}orphaned-1`]: orphanedTransaction,
            };

            const result = TransactionUtils.getChildTransactions(transactions, originalTransactionID);

            expect(result).toHaveLength(1);
            expect(result.at(0)?.transactionID).toBe('orphaned-1');
        });
    });

    describe('getConvertedAmount', () => {
        it('should return the absolute amount if transaction is not from expense report, tracked expense and allowNegative is false', () => {
            const transaction = generateTransaction({
                convertedAmount: -100,
            });
            expect(TransactionUtils.getConvertedAmount(transaction)).toBe(100);
        });

        it('should return the opposite sign amount if the transaction is from the expense report and disableOppositeConversion is false', () => {
            const transaction = generateTransaction({
                convertedAmount: -100,
            });
            expect(TransactionUtils.getConvertedAmount(transaction, true, false, false, false)).toBe(100);
        });

        it('should return the current converted amount if the transaction is from the expense report and disableOppositeConversion is true', () => {
            const transaction = generateTransaction({
                convertedAmount: -100,
            });
            expect(TransactionUtils.getConvertedAmount(transaction, true, false, false, true)).toBe(-100);
        });
    });

    describe('getAmountWithDisplaySign', () => {
        it('shows an IOU amount as positive', () => {
            // Given an amount stored as negative on an IOU, which can never be negative
            const storedAmount = -100;

            // When it is signed for display outside an expense report or tracked expense
            const displayAmount = TransactionUtils.getAmountWithDisplaySign(storedAmount);

            // Then it shows as positive
            expect(displayAmount).toBe(100);
        });

        it('flips the stored sign for expense reports and tracked expenses', () => {
            // Given an expense stored with the opposite sign, as expense reports and tracked expenses store it
            const storedAmount = -100;

            // When it is signed for display on an expense report and as a tracked expense
            const expenseReportAmount = TransactionUtils.getAmountWithDisplaySign(storedAmount, true);
            const trackedExpenseAmount = TransactionUtils.getAmountWithDisplaySign(storedAmount, false, true);

            // Then both show the flipped sign, so a refund stored as positive would show as negative
            expect(expenseReportAmount).toBe(100);
            expect(trackedExpenseAmount).toBe(100);
            expect(TransactionUtils.getAmountWithDisplaySign(100, true)).toBe(-100);
        });

        it('shows zero without a negative sign', () => {
            // Given a zero amount on an expense report
            // When it is signed for display
            const displayAmount = TransactionUtils.getAmountWithDisplaySign(0, true);

            // Then it is plain zero, so the cell never shows -0
            expect(Object.is(displayAmount, 0)).toBe(true);
        });
    });

    describe('hasTaxRateWithMatchingValue', () => {
        const policy: Policy = {
            ...createRandomPolicy(0),
            taxRates: CONST.DEFAULT_TAX,
        };

        it('should return true when transaction has no taxValue and a matching tax rate exists', () => {
            const transaction = generateTransaction({
                taxCode: 'id_TAX_RATE_1',
                taxValue: undefined,
            });

            const result = TransactionUtils.hasTaxRateWithMatchingValue(policy, transaction);

            expect(result).toBe(true);
        });

        it('should return false when transaction has no taxValue and no matching tax rate exists', () => {
            const transaction = generateTransaction({
                taxCode: 'id_CUSTOM',
                taxValue: undefined,
            });

            const result = TransactionUtils.hasTaxRateWithMatchingValue(policy, transaction);

            expect(result).toBe(false);
        });

        it('should return true when transaction has taxValue and the tax rate value matches exactly', () => {
            const transaction = generateTransaction({
                taxCode: 'id_TAX_RATE_1',
                taxValue: '5%',
            });

            const result = TransactionUtils.hasTaxRateWithMatchingValue(policy, transaction);

            expect(result).toBe(true);
        });

        it('should return false when transaction has taxValue but the tax rate value does not match', () => {
            const transaction = generateTransaction({
                taxCode: 'id_TAX_RATE_1',
                taxValue: '15%',
            });

            const result = TransactionUtils.hasTaxRateWithMatchingValue(policy, transaction);

            expect(result).toBe(false);
        });

        it('should return false when policy is undefined', () => {
            const transaction = generateTransaction({
                taxCode: 'id_TAX_RATE_1',
                taxValue: '10%',
            });

            const result = TransactionUtils.hasTaxRateWithMatchingValue(undefined, transaction);

            expect(result).toBe(false);
        });

        it('should return false when transaction is undefined', () => {
            const result = TransactionUtils.hasTaxRateWithMatchingValue(policy, undefined);

            expect(result).toBe(false);
        });

        it('should return false when both policy and transaction are undefined', () => {
            const result = TransactionUtils.hasTaxRateWithMatchingValue(undefined, undefined);

            expect(result).toBe(false);
        });
    });

    it('formats the matched tax rate for a renamed code and preserves the recorded value on request', () => {
        // Given a renamed workspace default and an expense that still has the old code and value
        const policy = createMock<Policy>({
            outputCurrency: 'USD',
            taxRates: {
                defaultExternalID: 'sales',
                taxes: {sales: {name: 'Sales Tax (10%)', value: '10%', previousTaxCode: 'old-sales'}},
            },
        });
        const expense = generateTransaction({currency: 'USD', taxCode: 'old-sales', taxValue: '8%'});

        // When displaying the tax with and without the original-value fallback
        const displayName = TransactionUtils.getTaxName(translateLocal, policy, expense);
        const recordedValue = TransactionUtils.getTaxName(translateLocal, policy, expense, true);

        // Then the label includes the default suffix and the fallback retains the value saved on the expense
        expect(displayName).toBe(`Sales Tax (10%) ${CONST.DOT_SEPARATOR} Default`);
        expect(recordedValue).toBe('8%');
    });

    describe('getTaxRateTitle', () => {
        const policy: Policy = {
            ...createRandomPolicy(0),
            tax: {trackingEnabled: true},
            taxRates: CONST.DEFAULT_TAX,
        };

        const policyForMovingExpenses: Policy = {
            ...createRandomPolicy(1),
            taxRates: {
                ...CONST.DEFAULT_TAX,
                taxes: {
                    ...CONST.DEFAULT_TAX.taxes,
                    // eslint-disable-next-line @typescript-eslint/naming-convention
                    id_TAX_RATE_1: {
                        name: 'Tax Rate 1 - Default Policy',
                        value: '15%',
                        code: 'id_TAX_RATE_1',
                    },
                },
            },
        };

        it('should return tax name with fallback when tax exists and not moving from track expense', () => {
            const transaction = generateTransaction({
                taxCode: 'id_TAX_RATE_1',
                taxValue: '5%',
            });

            const result = TransactionUtils.getTaxRateTitle(translateLocal, policy, transaction, false, undefined);

            expect(result).toBe('Tax Rate 1 (5%)');
        });

        it('should return default policy tax name when moving from track expense', () => {
            const transaction = generateTransaction({
                taxCode: 'id_TAX_RATE_1',
                taxValue: '15%',
            });

            const result = TransactionUtils.getTaxRateTitle(translateLocal, policy, transaction, true, policyForMovingExpenses);

            expect(result).toBe('Tax Rate 1 - Default Policy (15%)');
        });

        it('should return chosen policy tax name with fallback when moving from track expense but tax rate value is the same', () => {
            const transaction = generateTransaction({
                taxCode: 'id_TAX_RATE_1',
                taxValue: '5%',
            });

            const result = TransactionUtils.getTaxRateTitle(translateLocal, policy, transaction, true, policyForMovingExpenses);

            expect(result).toBe('Tax Rate 1 (5%)');
        });

        it('should return default tax name when transaction has empty taxCode', () => {
            const transaction = generateTransaction({
                taxCode: '',
                taxValue: undefined,
            });

            const result = TransactionUtils.getTaxRateTitle(translateLocal, policy, transaction, false, undefined);

            expect(result).toBe('Tax exempt (0%) • Default');
        });

        it('should return empty string when trackingEnabled is false and transaction has no taxCode', () => {
            const policyWithTrackingDisabled: Policy = {
                ...createRandomPolicy(0),
                tax: {trackingEnabled: false},
                taxRates: CONST.DEFAULT_TAX,
            };
            const transaction = generateTransaction({
                taxCode: undefined,
                taxValue: undefined,
            });

            const result = TransactionUtils.getTaxRateTitle(translateLocal, policyWithTrackingDisabled, transaction, false, undefined);

            expect(result).toBe('');
        });

        it('should return empty string when policy is undefined', () => {
            const transaction = generateTransaction({
                taxCode: 'id_TAX_RATE_1',
                taxValue: '10%',
            });

            const result = TransactionUtils.getTaxRateTitle(translateLocal, undefined, transaction, false, undefined);

            expect(result).toBe('');
        });
    });

    describe('compareDuplicateTransactionFields', () => {
        const fakeReportID = 'fakeReportID';
        const fakeReport = {
            reportID: fakeReportID,
            policyID: 'fakePolicyID',
            ownerAccountID: CURRENT_USER_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            stateNum: CONST.REPORT.STATE_NUM.OPEN,
            statusNum: CONST.REPORT.STATUS_NUM.OPEN,
        };

        // Duplicates are compared only when their report is loaded, and generateTransaction defaults to report '1'.
        beforeAll(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${fakeReportID}`, fakeReport);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}1`, {...fakeReport, reportID: '1'});
            await waitForBatchedUpdates();
        });

        it('should return empty keep and change when reviewingTransaction or reportID is missing', () => {
            const result = compareDuplicateTransactionFields({}, undefined, [], undefined, undefined, undefined, undefined);
            expect(result.keep).toEqual({});
            expect(result.change).toEqual({});
        });

        it('should keep fields when all transactions have the same values', () => {
            const transaction1 = generateTransaction({
                transactionID: 'tx1',
                merchant: 'Merchant A',
                category: 'Food',
                tag: 'Tag1',
                reportID: fakeReportID,
            });
            const transaction2 = generateTransaction({
                transactionID: 'tx2',
                merchant: 'Merchant A',
                category: 'Food',
                tag: 'Tag1',
                reportID: fakeReportID,
            });

            const result = compareDuplicateTransactionFields({}, transaction1, [transaction2], fakeReport, undefined, undefined, undefined);

            expect(result.keep.merchant).toBe('Merchant A');
            expect(result.keep.category).toBe('Food');
            expect(result.keep.tag).toBe('Tag1');
            expect(result.change.merchant).toBeUndefined();
            expect(result.change.category).toBeUndefined();
            expect(result.change.tag).toBeUndefined();
        });

        it('should detect changes in merchant field when transactions differ', () => {
            const transaction1 = generateTransaction({
                transactionID: 'tx1',
                merchant: 'Merchant A',
                reportID: fakeReportID,
            });
            const transaction2 = generateTransaction({
                transactionID: 'tx2',
                merchant: 'Merchant B',
                reportID: fakeReportID,
            });

            const result = compareDuplicateTransactionFields({}, transaction1, [transaction2], fakeReport, undefined, undefined, undefined);

            expect(result.change.merchant).toContain('Merchant A');
            expect(result.change.merchant).toContain('Merchant B');
        });

        it('should use policyTags to filter available tags for single-level tags', () => {
            const singleLevelPolicyTags = {
                tagList1: {
                    name: 'Department',
                    required: false,
                    orderWeight: 0,
                    tags: {
                        tag1: {name: 'Engineering', enabled: true},
                        tag2: {name: 'Marketing', enabled: true},
                        tag3: {name: 'Disabled Tag', enabled: false},
                    },
                },
            };

            const transaction1 = generateTransaction({
                transactionID: 'tx1',
                tag: 'Engineering',
                reportID: fakeReportID,
            });
            const transaction2 = generateTransaction({
                transactionID: 'tx2',
                tag: 'Marketing',
                reportID: fakeReportID,
            });

            const fakePolicy = {...createRandomPolicy(0), id: 'fakePolicyID', areTagsEnabled: true};
            const result = compareDuplicateTransactionFields(singleLevelPolicyTags, transaction1, [transaction2], fakeReport, undefined, fakePolicy, undefined);

            expect(result.change.tag).toContain('Engineering');
            expect(result.change.tag).toContain('Marketing');
        });

        it('should not include disabled tags in change options', () => {
            const singleLevelPolicyTags = {
                tagList1: {
                    name: 'Department',
                    required: false,
                    orderWeight: 0,
                    tags: {
                        tag1: {name: 'Engineering', enabled: true},
                        tag2: {name: 'Disabled Tag', enabled: false},
                    },
                },
            };

            const transaction1 = generateTransaction({
                transactionID: 'tx1',
                tag: 'Engineering',
                reportID: fakeReportID,
            });
            const transaction2 = generateTransaction({
                transactionID: 'tx2',
                tag: 'Disabled Tag',
                reportID: fakeReportID,
            });

            const fakePolicy = {...createRandomPolicy(0), id: 'fakePolicyID', areTagsEnabled: true};
            const result = compareDuplicateTransactionFields(singleLevelPolicyTags, transaction1, [transaction2], fakeReport, undefined, fakePolicy, undefined);

            // Since only one enabled tag is available and empty is not included, tag should not be in change
            expect(result.change.tag).toBeUndefined();
        });

        const mockPolicy = createRandomPolicy(1);
        const mockReport = createRandomReport(1, undefined);

        describe('when all fields are equal', () => {
            it('should keep all fields when duplicate transactions are identical', () => {
                const reviewingTransaction = generateTransaction({
                    merchant: 'Starbucks',
                    category: 'Food',
                    tag: 'Project A',
                    comment: {comment: 'Team lunch'},
                    taxCode: 'id_TAX_EXEMPT',
                    billable: true,
                    reimbursable: true,
                });

                const duplicates = [
                    generateTransaction({
                        merchant: 'Starbucks',
                        category: 'Food',
                        tag: 'Project A',
                        comment: {comment: 'Team lunch'},
                        taxCode: 'id_TAX_EXEMPT',
                        billable: true,
                        reimbursable: true,
                    }),
                ];

                const result = compareDuplicateTransactionFields({}, reviewingTransaction, duplicates, mockReport, undefined, mockPolicy, undefined);

                expect(result.keep.merchant).toBe('Starbucks');
                expect(result.keep.category).toBe('Food');
                expect(result.keep.tag).toBe('Project A');
                expect(result.keep.description).toBe('Team lunch');
                expect(result.keep.taxCode).toBe('id_TAX_EXEMPT');
                expect(result.keep.billable).toBe(true);
                expect(result.keep.reimbursable).toBe(true);
                expect(result.change).toEqual({});
            });

            it('should handle empty descriptions as equal', () => {
                const reviewingTransaction = generateTransaction({
                    comment: {comment: ''},
                });

                const duplicates = [
                    generateTransaction({
                        comment: {comment: ''},
                    }),
                ];

                const result = compareDuplicateTransactionFields({}, reviewingTransaction, duplicates, mockReport, undefined, mockPolicy, undefined);

                expect(result.keep.description).toBe('');
                expect(result.change.description).toBeUndefined();
            });
        });

        describe('merchant field comparison', () => {
            it('should keep merchant when all merchants are the same', () => {
                const reviewingTransaction = generateTransaction({
                    merchant: 'Amazon',
                });

                const duplicates = [
                    generateTransaction({
                        merchant: 'Amazon',
                    }),
                ];

                const result = compareDuplicateTransactionFields({}, reviewingTransaction, duplicates, mockReport, undefined, mockPolicy, undefined);

                expect(result.keep.merchant).toBe('Amazon');
                expect(result.change.merchant).toBeUndefined();
            });

            it('should show different merchants in change field', () => {
                const reviewingTransaction = generateTransaction({
                    merchant: 'Amazon',
                });

                const duplicates = [
                    generateTransaction({
                        merchant: 'Best Buy',
                    }),
                    generateTransaction({
                        merchant: 'Target',
                    }),
                ];

                const result = compareDuplicateTransactionFields({}, reviewingTransaction, duplicates, mockReport, undefined, mockPolicy, undefined);

                expect(result.keep.merchant).toBeUndefined();
                expect(result.change.merchant).toEqual(expect.arrayContaining(['Amazon', 'Best Buy', 'Target']));
                expect(result.change.merchant?.length).toBe(3);
            });

            it('should prioritize modifiedMerchant over merchant', () => {
                const reviewingTransaction = generateTransaction({
                    merchant: 'Original Merchant',
                    modifiedMerchant: 'Modified Merchant',
                });

                const duplicates = [
                    generateTransaction({
                        merchant: 'Another Merchant',
                        modifiedMerchant: 'Modified Merchant',
                    }),
                ];

                const result = compareDuplicateTransactionFields({}, reviewingTransaction, duplicates, mockReport, undefined, mockPolicy, undefined);

                expect(result.keep.merchant).toBe('Modified Merchant');
                expect(result.change.merchant).toBeUndefined();
            });
        });

        describe('category field comparison', () => {
            it('should keep category when all categories are the same and policy has categories enabled', () => {
                const policy = {
                    ...mockPolicy,
                    areCategoriesEnabled: true,
                };

                const reviewingTransaction = generateTransaction({
                    category: 'Travel',
                });

                const duplicates = [
                    generateTransaction({
                        category: 'Travel',
                    }),
                ];

                const result = compareDuplicateTransactionFields({}, reviewingTransaction, duplicates, mockReport, undefined, policy, undefined);

                expect(result.keep.category).toBe('Travel');
                expect(result.change.category).toBeUndefined();
            });

            it('should show different categories when they differ and policy has categories enabled', () => {
                const policy = {
                    ...mockPolicy,
                    areCategoriesEnabled: true,
                };

                const policyCategories = {
                    Travel: {
                        name: 'Travel',
                        enabled: true,
                    },
                    Food: {
                        name: 'Food',
                        enabled: true,
                    },
                };

                const reviewingTransaction = generateTransaction({
                    category: 'Travel',
                });

                const duplicates = [
                    generateTransaction({
                        category: 'Food',
                    }),
                ];

                const result = compareDuplicateTransactionFields({}, reviewingTransaction, duplicates, mockReport, undefined, policy, policyCategories);

                expect(result.keep.category).toBeUndefined();
                expect(result.change.category).toEqual(expect.arrayContaining(['Travel', 'Food']));
            });

            it('should exclude disabled categories from changes', () => {
                const policy = {
                    ...mockPolicy,
                    areCategoriesEnabled: true,
                };

                const policyCategories = {
                    Travel: {
                        name: 'Travel',
                        enabled: true,
                    },
                    Food: {
                        name: 'Food',
                        enabled: false,
                    },
                };

                const reviewingTransaction = generateTransaction({
                    category: 'Travel',
                });

                const duplicates = [
                    generateTransaction({
                        category: 'Food',
                    }),
                ];

                const result = compareDuplicateTransactionFields({}, reviewingTransaction, duplicates, mockReport, undefined, policy, policyCategories);

                // When only one valid category exists and fields differ, keep preserves the first transaction's category
                expect(result.keep.category).toBe('Travel');
                expect(result.change.category).toBeUndefined();
            });

            it('should exclude deleted categories from changes', () => {
                const policy = {
                    ...mockPolicy,
                    areCategoriesEnabled: true,
                };

                const policyCategories = {
                    Travel: {
                        name: 'Travel',
                        enabled: true,
                    },
                    Food: {
                        name: 'Food',
                        enabled: true,
                        pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE,
                    },
                };

                const reviewingTransaction = generateTransaction({
                    category: 'Travel',
                });

                const duplicates = [
                    generateTransaction({
                        category: 'Food',
                    }),
                ];

                const result = compareDuplicateTransactionFields({}, reviewingTransaction, duplicates, mockReport, undefined, policy, policyCategories);

                // When only one valid category exists and fields differ, keep preserves the first transaction's category
                expect(result.keep.category).toBe('Travel');
                expect(result.change.category).toBeUndefined();
            });

            it('should not set keep or change when categories are not enabled and categories differ', () => {
                const policy = {
                    ...mockPolicy,
                    areCategoriesEnabled: false,
                };

                const reviewingTransaction = generateTransaction({
                    category: 'Travel',
                });

                const duplicates = [
                    generateTransaction({
                        category: 'Food',
                    }),
                ];

                const result = compareDuplicateTransactionFields({}, reviewingTransaction, duplicates, mockReport, undefined, policy, undefined);

                // When categories are not enabled and fields differ, keep preserves the first transaction's category
                expect(result.keep.category).toBe('Travel');
                expect(result.change.category).toBeUndefined();
            });

            it('should include empty string in changes when one transaction has no category', () => {
                const policy = {
                    ...mockPolicy,
                    areCategoriesEnabled: true,
                };

                const policyCategories = {
                    Travel: {
                        name: 'Travel',
                        enabled: true,
                    },
                };

                const reviewingTransaction = generateTransaction({
                    category: '',
                });

                const duplicates = [
                    generateTransaction({
                        category: 'Travel',
                    }),
                ];

                const result = compareDuplicateTransactionFields({}, reviewingTransaction, duplicates, mockReport, undefined, policy, policyCategories);

                expect(result.change.category).toEqual(['Travel', '']);
            });
        });

        describe('tag field comparison', () => {
            it('should keep tag when all tags are the same', () => {
                const reviewingTransaction = generateTransaction({
                    tag: 'Client A',
                });

                const duplicates = [
                    generateTransaction({
                        tag: 'Client A',
                    }),
                ];

                const result = compareDuplicateTransactionFields({}, reviewingTransaction, duplicates, mockReport, undefined, mockPolicy, undefined);

                expect(result.keep.tag).toBe('Client A');
                expect(result.change.tag).toBeUndefined();
            });

            it('should keep tag when tags are not enabled and tags are the same', () => {
                const policy = {
                    ...mockPolicy,
                    areTagsEnabled: false,
                };

                const reviewingTransaction = generateTransaction({
                    tag: 'Client A',
                });

                const duplicates = [
                    generateTransaction({
                        tag: 'Client A',
                    }),
                ];

                const result = compareDuplicateTransactionFields({}, reviewingTransaction, duplicates, mockReport, undefined, policy, undefined);

                expect(result.keep.tag).toBe('Client A');
                expect(result.change.tag).toBeUndefined();
            });
        });

        it('should handle multi-level tags by processing all different tag values', () => {
            const multiLevelPolicyTags = {
                tagList1: {
                    name: 'Department',
                    required: false,
                    orderWeight: 0,
                    tags: {
                        tag1: {name: 'Engineering', enabled: true},
                    },
                },
                tagList2: {
                    name: 'Project',
                    required: false,
                    orderWeight: 1,
                    tags: {
                        tag2: {name: 'Project A', enabled: true},
                    },
                },
            };

            const transaction1 = generateTransaction({
                transactionID: 'tx1',
                tag: 'Engineering:Project A',
                reportID: fakeReportID,
            });
            const transaction2 = generateTransaction({
                transactionID: 'tx2',
                tag: 'Engineering:Project B',
                reportID: fakeReportID,
            });

            const fakePolicy = {...createRandomPolicy(0), id: 'fakePolicyID', areTagsEnabled: true};
            const result = compareDuplicateTransactionFields(multiLevelPolicyTags, transaction1, [transaction2], fakeReport, undefined, fakePolicy, undefined);

            expect(result.change.tag).toContain('Engineering:Project A');
            expect(result.change.tag).toContain('Engineering:Project B');
        });

        it('should keep tag when all transactions have same tag in multi-level tags mode', () => {
            const multiLevelPolicyTags = {
                tagList1: {
                    name: 'Department',
                    required: false,
                    orderWeight: 0,
                    tags: {
                        tag1: {name: 'Engineering', enabled: true},
                    },
                },
                tagList2: {
                    name: 'Project',
                    required: false,
                    orderWeight: 1,
                    tags: {
                        tag2: {name: 'Project A', enabled: true},
                    },
                },
            };

            const transaction1 = generateTransaction({
                transactionID: 'tx1',
                tag: 'Engineering:Project A',
                reportID: fakeReportID,
            });
            const transaction2 = generateTransaction({
                transactionID: 'tx2',
                tag: 'Engineering:Project A',
                reportID: fakeReportID,
            });

            const result = compareDuplicateTransactionFields(multiLevelPolicyTags, transaction1, [transaction2], fakeReport, undefined, undefined, undefined);

            expect(result.keep.tag).toBe('Engineering:Project A');
            expect(result.change.tag).toBeUndefined();
        });

        it('should include empty tag in change options when one transaction has no tag', () => {
            const singleLevelPolicyTags = {
                tagList1: {
                    name: 'Department',
                    required: false,
                    orderWeight: 0,
                    tags: {
                        tag1: {name: 'Engineering', enabled: true},
                    },
                },
            };

            const transaction1 = generateTransaction({
                transactionID: 'tx1',
                tag: 'Engineering',
                reportID: fakeReportID,
            });
            const transaction2 = generateTransaction({
                transactionID: 'tx2',
                tag: '',
                reportID: fakeReportID,
            });

            const fakePolicy = {...createRandomPolicy(0), id: 'fakePolicyID', areTagsEnabled: true};
            const result = compareDuplicateTransactionFields(singleLevelPolicyTags, transaction1, [transaction2], fakeReport, undefined, fakePolicy, undefined);

            expect(result.change.tag).toEqual(['Engineering', '']);
        });

        it.each([
            {name: 'keeps valid choices when the other expense has missing fields', category: 'Travel', tag: 'Engineering'},
            {name: 'treats explicitly blank and missing fields as equal', category: '', tag: ''},
        ])('$name', ({category, tag}) => {
            // Given a workspace with valid category and tag choices and a duplicate with both fields missing
            const policy = {...mockPolicy, areCategoriesEnabled: true, areTagsEnabled: true};
            const policyCategories = {Travel: {name: 'Travel', enabled: true}};
            const policyTags = {
                Department: {
                    name: 'Department',
                    required: false,
                    orderWeight: 0,
                    tags: {Engineering: {name: 'Engineering', enabled: true}},
                },
            };
            const reviewingTransaction = generateTransaction({category, tag});
            const duplicate = generateTransaction({category: undefined, tag: undefined});

            // When deciding whether an omitted field should give the reviewer another choice
            const result = compareDuplicateTransactionFields(policyTags, reviewingTransaction, [duplicate], mockReport, undefined, policy, policyCategories);

            // Then missing values don't add a choice or replace the first expense's values
            expect(result.change.category).toBeUndefined();
            expect(result.change.tag).toBeUndefined();
            expect(result.keep.category).toBe(category);
            expect(result.keep.tag).toBe(tag);
        });

        describe('description field comparison', () => {
            it('normalizes and deduplicates description choices before review', () => {
                // Given API descriptions can contain numbers or missing text despite the declared string type
                const descriptions = [12345, '12345', 0, '0', undefined, null, '', 'Lunch', 'Lunch'];
                const [reviewingTransaction, ...duplicates] = descriptions.map((description): Transaction => Object.assign(generateTransaction(), {comment: {comment: description}}));
                duplicates.push(generateTransaction({comment: {}}), generateTransaction({comment: undefined}));

                // When different descriptions require a review step
                const result = compareDuplicateTransactionFields({}, reviewingTransaction, duplicates, mockReport, undefined, mockPolicy, undefined);

                // Then each normalized value appears once, with zero distinct from an empty description
                expect(result.change.description).toEqual(['12345', '0', '', 'Lunch']);
                expect(result.keep.description).toBeUndefined();
            });

            it.each([12345, 0])('keeps a normalized string when numeric %s matches a string description', (description) => {
                // Given the first transaction has a numeric API description and its duplicate has equivalent text
                const reviewingTransaction = Object.assign(generateTransaction(), {comment: {comment: description}});
                const duplicates = [generateTransaction({comment: {comment: description.toString()}})];

                // When matching descriptions bypass the review screen
                const result = compareDuplicateTransactionFields({}, reviewingTransaction, duplicates, mockReport, undefined, mockPolicy, undefined);

                // Then review state still receives a string rather than the raw number
                expect(result.keep.description).toBe(description.toString());
                expect(result.change.description).toBeUndefined();
            });

            it.each([undefined, {}, {comment: null}, {comment: ''}])('keeps an empty string for empty comment %j', (comment) => {
                // Given empty API comment variants should all mean no description
                const reviewingTransaction = Object.assign(generateTransaction(), {comment});
                const duplicates = [generateTransaction({comment: {comment: ''}})];

                // When the descriptions are compared
                const result = compareDuplicateTransactionFields({}, reviewingTransaction, duplicates, mockReport, undefined, mockPolicy, undefined);

                // Then an empty comment object cannot leak into review state
                expect(result.keep.description).toBe('');
                expect(result.change.description).toBeUndefined();
            });

            it('should keep description when all descriptions are the same', () => {
                const reviewingTransaction = generateTransaction({
                    comment: {comment: 'Business meeting'},
                });

                const duplicates = [
                    generateTransaction({
                        comment: {comment: 'Business meeting'},
                    }),
                ];

                const result = compareDuplicateTransactionFields({}, reviewingTransaction, duplicates, mockReport, undefined, mockPolicy, undefined);

                expect(result.keep.description).toBe('Business meeting');
                expect(result.change.description).toBeUndefined();
            });

            it('should show different descriptions in change field', () => {
                const reviewingTransaction = generateTransaction({
                    comment: {comment: 'Business meeting'},
                });

                const duplicates = [
                    generateTransaction({
                        comment: {comment: 'Team lunch'},
                    }),
                    generateTransaction({
                        comment: {comment: 'Client dinner'},
                    }),
                ];

                const result = compareDuplicateTransactionFields({}, reviewingTransaction, duplicates, mockReport, undefined, mockPolicy, undefined);

                expect(result.keep.description).toBeUndefined();
                expect(result.change.description).toHaveLength(3);
            });
        });

        describe('taxCode field comparison', () => {
            it.each([false, true])('deduplicates a renamed tax code when a different rate is present: %s', (hasDifferentRate) => {
                // Given expenses coded to the same tax rate before and after a rename
                const previousTaxCode = 'id_OLD_VAT';
                const currentTaxCode = 'id_VAT';
                const otherTaxCode = 'id_OTHER_VAT';
                const policy = {
                    ...mockPolicy,
                    taxRates: {
                        ...CONST.DEFAULT_TAX,
                        taxes: {
                            [currentTaxCode]: {name: 'Standard VAT', value: '5%', previousTaxCodes: [previousTaxCode]},
                            [otherTaxCode]: {name: 'Other VAT', value: '10%'},
                        },
                    },
                };
                const reviewingTransaction = generateTransaction({taxCode: previousTaxCode});
                const duplicates = [generateTransaction({taxCode: currentTaxCode})];
                if (hasDifferentRate) {
                    duplicates.push(generateTransaction({taxCode: otherTaxCode}));
                }

                // When deciding whether the old and current codes represent separate tax choices
                const result = compareDuplicateTransactionFields({}, reviewingTransaction, duplicates, mockReport, undefined, policy, undefined);

                // Then the renamed rate is kept under its current code or appears once alongside the other rate
                expect(result.keep.taxCode).toBe(hasDifferentRate ? undefined : currentTaxCode);
                expect(result.change.taxCode).toEqual(hasDifferentRate ? [currentTaxCode, otherTaxCode] : undefined);
            });

            it('should keep taxCode when all tax codes are the same', () => {
                const reviewingTransaction = generateTransaction({
                    taxCode: 'id_TAX_EXEMPT',
                });

                const duplicates = [
                    generateTransaction({
                        taxCode: 'id_TAX_EXEMPT',
                    }),
                ];

                const result = compareDuplicateTransactionFields({}, reviewingTransaction, duplicates, mockReport, undefined, mockPolicy, undefined);

                expect(result.keep.taxCode).toBe('id_TAX_EXEMPT');
                expect(result.change.taxCode).toBeUndefined();
            });

            it('should exclude disabled tax codes from changes', () => {
                const policy = {
                    ...mockPolicy,
                    taxRates: {
                        defaultExternalID: 'id_TAX_EXEMPT',
                        defaultValue: '0%',
                        foreignTaxDefault: 'id_TAX_EXEMPT',
                        name: 'Tax',
                        taxes: {
                            // eslint-disable-next-line @typescript-eslint/naming-convention
                            id_TAX_EXEMPT: {
                                name: 'Tax Exempt',
                                value: '0%',
                            },
                            // eslint-disable-next-line @typescript-eslint/naming-convention
                            id_TAX_DISABLED: {
                                name: 'Disabled Tax',
                                value: '10%',
                                isDisabled: true,
                            },
                        },
                    },
                };

                const reviewingTransaction = generateTransaction({
                    taxCode: 'id_TAX_EXEMPT',
                });

                const duplicates = [
                    generateTransaction({
                        taxCode: 'id_TAX_DISABLED',
                    }),
                ];

                const result = compareDuplicateTransactionFields({}, reviewingTransaction, duplicates, mockReport, undefined, policy, undefined);

                // When only one valid tax exists and fields differ, keep preserves the first transaction's taxCode
                expect(result.keep.taxCode).toBe('id_TAX_EXEMPT');
                expect(result.change.taxCode).toBeUndefined();
            });

            it('should exclude deleted tax codes from changes', () => {
                const policy = {
                    ...mockPolicy,
                    taxRates: {
                        defaultExternalID: 'id_TAX_EXEMPT',
                        defaultValue: '0%',
                        foreignTaxDefault: 'id_TAX_EXEMPT',
                        name: 'Tax',
                        taxes: {
                            // eslint-disable-next-line @typescript-eslint/naming-convention
                            id_TAX_EXEMPT: {
                                name: 'Tax Exempt',
                                value: '0%',
                            },
                            // eslint-disable-next-line @typescript-eslint/naming-convention
                            id_TAX_DELETED: {
                                name: 'Deleted Tax',
                                value: '10%',
                                pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE,
                            },
                        },
                    },
                };

                const reviewingTransaction = generateTransaction({
                    taxCode: 'id_TAX_EXEMPT',
                });

                const duplicates = [
                    generateTransaction({
                        taxCode: 'id_TAX_DELETED',
                    }),
                ];

                const result = compareDuplicateTransactionFields({}, reviewingTransaction, duplicates, mockReport, undefined, policy, undefined);

                // When only one valid tax exists and fields differ, keep preserves the first transaction's taxCode
                expect(result.keep.taxCode).toBe('id_TAX_EXEMPT');
                expect(result.change.taxCode).toBeUndefined();
            });
        });

        describe('billable field comparison', () => {
            it('should keep billable when all billable values are the same', () => {
                const reviewingTransaction = generateTransaction({
                    billable: true,
                });

                const duplicates = [
                    generateTransaction({
                        billable: true,
                    }),
                ];

                const result = compareDuplicateTransactionFields({}, reviewingTransaction, duplicates, mockReport, undefined, mockPolicy, undefined);

                expect(result.keep.billable).toBe(true);
                expect(result.change.billable).toBeUndefined();
            });

            it('should show different billable values in change field', () => {
                const reviewingTransaction = generateTransaction({
                    billable: true,
                });

                const duplicates = [
                    generateTransaction({
                        billable: false,
                    }),
                ];

                const result = compareDuplicateTransactionFields({}, reviewingTransaction, duplicates, mockReport, undefined, mockPolicy, undefined);

                expect(result.keep.billable).toBeUndefined();
                expect(result.change.billable).toEqual(expect.arrayContaining([true, false]));
            });
        });

        describe('reimbursable field comparison', () => {
            it('should keep reimbursable when all reimbursable values are the same', () => {
                const reviewingTransaction = generateTransaction({
                    reimbursable: true,
                });

                const duplicates = [
                    generateTransaction({
                        reimbursable: true,
                    }),
                ];

                const result = compareDuplicateTransactionFields({}, reviewingTransaction, duplicates, mockReport, undefined, mockPolicy, undefined);

                expect(result.keep.reimbursable).toBe(true);
                expect(result.change.reimbursable).toBeUndefined();
            });

            it('should show different reimbursable values in change field', () => {
                const reviewingTransaction = generateTransaction({
                    reimbursable: true,
                });

                const duplicates = [
                    generateTransaction({
                        reimbursable: false,
                    }),
                ];

                const result = compareDuplicateTransactionFields({}, reviewingTransaction, duplicates, mockReport, undefined, mockPolicy, undefined);

                expect(result.keep.reimbursable).toBeUndefined();
                expect(result.change.reimbursable).toEqual(expect.arrayContaining([true, false]));
            });

            it('should force reimbursable to false and not show the step when the reviewing (kept) transaction is a managed card', () => {
                // Given a company card expense imported with a forced non-reimbursable restriction
                const managedCardTransaction = generateTransaction({
                    reimbursable: false,
                    managedCard: true,
                    comment: {forceReimbursable: false},
                });

                const duplicates = [
                    generateTransaction({
                        reimbursable: true,
                        managedCard: false,
                    }),
                ];

                // When duplicates with different reimbursable values are compared
                const result = compareDuplicateTransactionFields({}, managedCardTransaction, duplicates, mockReport, undefined, mockPolicy, undefined);

                // Then duplicate resolution preserves the restriction without offering a choice
                expect(result.keep.reimbursable).toBe(false);
                expect(result.change.reimbursable).toBeUndefined();
            });

            it('should preserve an imported reimbursable=true value when the kept transaction is a managed card', () => {
                // Given a company card expense imported with a forced reimbursable restriction
                const managedCardTransaction = generateTransaction({reimbursable: true, managedCard: true, comment: {forceReimbursable: true}});
                const duplicates = [generateTransaction({reimbursable: false, managedCard: false})];

                // When duplicates with different reimbursable values are compared
                const result = compareDuplicateTransactionFields({}, managedCardTransaction, duplicates, mockReport, undefined, mockPolicy, undefined);

                // Then the forced reimbursable value survives duplicate resolution
                expect(result.keep.reimbursable).toBe(true);
                expect(result.change.reimbursable).toBeUndefined();
            });

            it('should default reimbursable to false when the kept managed card has no reimbursable value', () => {
                // Given a locked company card expense with an absent reimbursable value
                const managedCardTransaction = generateTransaction({managedCard: true, comment: {forceReimbursable: false}});
                delete managedCardTransaction.reimbursable;
                const duplicates = [generateTransaction({reimbursable: true, managedCard: false})];

                // When the expense is kept during duplicate resolution
                const result = compareDuplicateTransactionFields({}, managedCardTransaction, duplicates, mockReport, undefined, mockPolicy, undefined);

                // Then the missing value still defaults to non-reimbursable
                expect(result.keep.reimbursable).toBe(false);
            });

            it('should not force reimbursable to false when the reviewing (kept) transaction is a cash expense, even if a duplicate is a managed card', () => {
                const cashTransaction = generateTransaction({
                    reimbursable: true,
                    managedCard: false,
                });

                const duplicates = [
                    generateTransaction({
                        reimbursable: false,
                        managedCard: true,
                    }),
                ];

                const result = compareDuplicateTransactionFields({}, cashTransaction, duplicates, mockReport, undefined, mockPolicy, undefined);

                // The kept cash expense must not be silently converted to non-reimbursable; the differing values are
                // surfaced as a review step instead.
                expect(result.keep.reimbursable).toBeUndefined();
                expect(result.change.reimbursable).toEqual(expect.arrayContaining([true, false]));
            });

            it('should force reimbursable to false when the selected (kept) transaction is a managed card, even though the reviewing transaction is a cash expense', () => {
                // Given the back-navigation bug: the Review* pages recompute the step list from the thread's cash
                // transaction (reviewingTransaction) while the kept transaction is the managed card (selectedTransactionID).
                const managedCardTransactionID = 'managed-card-1';
                const reviewingCashTransaction = generateTransaction({
                    transactionID: 'cash-1',
                    reimbursable: true,
                    managedCard: false,
                });

                const duplicates = [
                    generateTransaction({
                        transactionID: managedCardTransactionID,
                        reimbursable: false,
                        managedCard: true,
                        comment: {forceReimbursable: false},
                    }),
                ];

                // When navigating back with the locked company card still selected
                const result = compareDuplicateTransactionFields({}, reviewingCashTransaction, duplicates, mockReport, managedCardTransactionID, mockPolicy, undefined);

                // Then the reimbursable step stays hidden
                expect(result.keep.reimbursable).toBe(false);
                expect(result.change.reimbursable).toBeUndefined();
            });

            it('should surface the reimbursable step when the selected (kept) transaction is a cash expense, even though a duplicate is a managed card', () => {
                const cashTransactionID = 'cash-1';
                const reviewingCashTransaction = generateTransaction({
                    transactionID: cashTransactionID,
                    reimbursable: true,
                    managedCard: false,
                });

                const duplicates = [
                    generateTransaction({
                        transactionID: 'managed-card-1',
                        reimbursable: false,
                        managedCard: true,
                    }),
                ];

                const result = compareDuplicateTransactionFields({}, reviewingCashTransaction, duplicates, mockReport, cashTransactionID, mockPolicy, undefined);

                expect(result.keep.reimbursable).toBeUndefined();
                expect(result.change.reimbursable).toEqual(expect.arrayContaining([true, false]));
            });

            it('should keep a "Force Yes" company card expense reimbursable and not show the step', () => {
                // Given a kept company card expense whose feed forces it to be reimbursable, and a non-reimbursable duplicate
                const companyCardTransaction = generateTransaction({
                    reimbursable: true,
                    managedCard: true,
                    comment: {forceReimbursable: true},
                });
                const duplicates = [generateTransaction({reimbursable: false, managedCard: false})];

                // When the duplicate fields are compared
                const result = compareDuplicateTransactionFields({}, companyCardTransaction, duplicates, mockReport, undefined, mockPolicy, undefined);

                // Then the forced value is kept, so resolving duplicates can't silently make the expense non-reimbursable
                expect(result.keep.reimbursable).toBe(true);
                expect(result.change.reimbursable).toBeUndefined();
            });

            it('should surface the reimbursable step when the kept company card expense uses a "Do Not Force" setting', () => {
                // Given a kept company card expense whose reimbursable value the user can change
                const companyCardTransaction = generateTransaction({
                    reimbursable: true,
                    managedCard: true,
                    comment: {forceReimbursable: null},
                });
                const duplicates = [generateTransaction({reimbursable: false, managedCard: false})];

                // When the duplicate fields are compared
                const result = compareDuplicateTransactionFields({}, companyCardTransaction, duplicates, mockReport, undefined, mockPolicy, undefined);

                // Then the user picks the reimbursable value in the review step
                expect(result.keep.reimbursable).toBeUndefined();
                expect(result.change.reimbursable).toEqual(expect.arrayContaining([true, false]));
            });

            it('should show the reimbursable step for a company card expense with no stamped restriction', () => {
                // Given a kept company card expense with no stamped value, and a non-reimbursable duplicate
                const companyCardTransaction = generateTransaction({reimbursable: true, managedCard: true});
                const duplicates = [generateTransaction({reimbursable: false, managedCard: false})];

                // When the duplicate fields are compared
                const result = compareDuplicateTransactionFields({}, companyCardTransaction, duplicates, mockReport, undefined, mockPolicy, undefined);

                // Then the user can choose, because a missing restriction means "Do Not Force"
                expect(result.keep.reimbursable).toBeUndefined();
                expect(result.change.reimbursable).toEqual(expect.arrayContaining([true, false]));
            });

            it('should force reimbursable to false when the kept transaction is an Expensify Card expense', () => {
                // Given a kept Expensify Card expense and a reimbursable duplicate
                const expensifyCardTransaction = generateTransaction({
                    reimbursable: false,
                    managedCard: true,
                    bank: CONST.EXPENSIFY_CARD.BANK,
                });
                const duplicates = [generateTransaction({reimbursable: true, managedCard: false})];

                // When the duplicate fields are compared
                const result = compareDuplicateTransactionFields({}, expensifyCardTransaction, duplicates, mockReport, undefined, mockPolicy, undefined);

                // Then Expensify Card expenses stay non-reimbursable
                expect(result.keep.reimbursable).toBe(false);
                expect(result.change.reimbursable).toBeUndefined();
            });
        });

        describe('selectedTransactionID parameter', () => {
            it('should include comment object in keep when selectedTransactionID is provided', () => {
                const selectedTransactionID = 'selected-transaction-123';
                const reviewingTransaction = generateTransaction({
                    transactionID: selectedTransactionID,
                    merchant: 'Starbucks',
                    comment: {
                        comment: 'Coffee',
                        customUnit: {
                            name: CONST.CUSTOM_UNITS.NAME_DISTANCE,
                        },
                    },
                });

                const duplicates = [
                    generateTransaction({
                        merchant: 'Starbucks',
                    }),
                ];

                const result = compareDuplicateTransactionFields({}, reviewingTransaction, duplicates, mockReport, selectedTransactionID, mockPolicy, undefined);

                expect(result.keep.comment).toBeDefined();
                expect(result.keep.comment?.customUnit?.name).toBe(CONST.CUSTOM_UNITS.NAME_DISTANCE);
            });

            it('should not include comment object in keep when selectedTransactionID is not provided', () => {
                const reviewingTransaction = generateTransaction({
                    merchant: 'Starbucks',
                    comment: {
                        comment: 'Coffee',
                        customUnit: {
                            name: CONST.CUSTOM_UNITS.NAME_DISTANCE,
                        },
                    },
                });

                const duplicates = [
                    generateTransaction({
                        merchant: 'Starbucks',
                    }),
                ];

                const result = compareDuplicateTransactionFields({}, reviewingTransaction, duplicates, mockReport, undefined, mockPolicy, undefined);

                expect(result.keep.comment).toBeUndefined();
            });
        });

        describe('edge cases and data validation', () => {
            it('should return empty keep and change when reviewingTransaction is undefined', () => {
                const result = compareDuplicateTransactionFields({}, undefined, [], mockReport, undefined, mockPolicy, undefined);

                expect(result.keep).toEqual({});
                expect(result.change).toEqual({});
            });

            it('should handle empty duplicates array', () => {
                const reviewingTransaction = generateTransaction({
                    merchant: 'Amazon',
                });

                const result = compareDuplicateTransactionFields({}, reviewingTransaction, [], mockReport, undefined, mockPolicy, undefined);

                expect(result.keep.merchant).toBe('Amazon');
                expect(result.change).toEqual({});
            });

            it('should handle undefined duplicates array', () => {
                const reviewingTransaction = generateTransaction({
                    merchant: 'Amazon',
                });

                const result = compareDuplicateTransactionFields({}, reviewingTransaction, undefined, mockReport, undefined, mockPolicy, undefined);

                expect(result.keep.merchant).toBe('Amazon');
                expect(result.change).toEqual({});
            });

            it('should filter out settled and approved transactions', () => {
                // Given duplicates on open, approved, and reimbursed reports
                const reviewingTransaction = generateTransaction({
                    merchant: 'Amazon',
                    reportID: FAKE_OPEN_REPORT_ID,
                });

                const duplicates = [
                    generateTransaction({
                        merchant: 'Best Buy',
                        reportID: FAKE_APPROVED_REPORT_ID,
                    }),
                    generateTransaction({
                        merchant: 'Target',
                        reportID: FAKE_OPEN_REPORT_ID,
                    }),
                    generateTransaction({
                        merchant: 'Costco',
                        reportID: FAKE_SETTLED_REPORT_ID,
                    }),
                ];

                // When deciding whether expenses on approved or reimbursed reports can contribute merchant choices
                const result = compareDuplicateTransactionFields({}, reviewingTransaction, duplicates, mockReport, undefined, mockPolicy, undefined);

                // Then only the merchants from open reports are offered as choices
                expect(result.change.merchant).toEqual(['Amazon', 'Target']);
            });

            it('should keep the review step order and show category choices in workspace order', () => {
                // Given duplicates that encounter categories in a different order from the workspace
                const reviewingTransaction = generateTransaction({
                    merchant: 'Starbucks',
                    category: 'Food',
                    billable: true,
                });

                const duplicates = [
                    generateTransaction({
                        merchant: 'Starbucks',
                        category: 'Travel',
                        billable: true,
                    }),
                    generateTransaction({
                        merchant: 'Starbucks',
                        category: 'Food',
                        billable: false,
                    }),
                ];

                const policy = {
                    ...mockPolicy,
                    areCategoriesEnabled: true,
                };

                const policyCategories = {
                    Travel: {name: 'Travel', enabled: true},
                    Food: {name: 'Food', enabled: true},
                };

                // When comparing the fields for review
                const result = compareDuplicateTransactionFields({}, reviewingTransaction, duplicates, mockReport, undefined, policy, policyCategories);

                // Then the review still visits category before billable and shows the workspace's category order
                expect(result.keep.merchant).toBe('Starbucks');
                expect(Object.keys(result.change)).toEqual(['category', 'billable']);
                expect(result.change.category).toEqual(['Travel', 'Food']);
                expect(result.change.billable).toEqual(expect.arrayContaining([true, false]));
            });
        });
    });

    describe('buildMergeDuplicatesParams', () => {
        const MERGE_KEPT_OPEN_REPORT_ID = 'mergeKeptOpenReport';
        const MERGE_SUBMITTED_REPORT_ID = 'mergeSubmittedReport';
        const MERGE_APPROVED_REPORT_ID = 'mergeApprovedReport';
        const MERGE_CLOSED_REPORT_ID = 'mergeClosedReport';
        const MERGE_REIMBURSED_REPORT_ID = 'mergeReimbursedReport';

        beforeAll(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${MERGE_KEPT_OPEN_REPORT_ID}`, {
                reportID: MERGE_KEPT_OPEN_REPORT_ID,
                type: CONST.REPORT.TYPE.EXPENSE,
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
            });
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${MERGE_SUBMITTED_REPORT_ID}`, {
                reportID: MERGE_SUBMITTED_REPORT_ID,
                type: CONST.REPORT.TYPE.EXPENSE,
                stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
                statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
            });
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${MERGE_APPROVED_REPORT_ID}`, {
                reportID: MERGE_APPROVED_REPORT_ID,
                type: CONST.REPORT.TYPE.EXPENSE,
                stateNum: CONST.REPORT.STATE_NUM.APPROVED,
                statusNum: CONST.REPORT.STATUS_NUM.APPROVED,
            });
            // Submit & Close workspaces leave the report approved but closed, the state from the reported bug.
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${MERGE_CLOSED_REPORT_ID}`, {
                reportID: MERGE_CLOSED_REPORT_ID,
                type: CONST.REPORT.TYPE.EXPENSE,
                stateNum: CONST.REPORT.STATE_NUM.APPROVED,
                statusNum: CONST.REPORT.STATUS_NUM.CLOSED,
            });
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${MERGE_REIMBURSED_REPORT_ID}`, {
                reportID: MERGE_REIMBURSED_REPORT_ID,
                type: CONST.REPORT.TYPE.EXPENSE,
                stateNum: CONST.REPORT.STATE_NUM.APPROVED,
                statusNum: CONST.REPORT.STATUS_NUM.REIMBURSED,
            });
            await waitForBatchedUpdates();
        });

        function buildReviewDuplicates(keptTransactionID: string, duplicateIDs: string[]): ReviewDuplicates {
            return {
                transactionID: keptTransactionID,
                duplicates: duplicateIDs,
                reportID: MERGE_KEPT_OPEN_REPORT_ID,
                merchant: '',
                category: '',
                tag: '',
                taxCode: '',
                taxAmount: 0,
                description: '',
                comment: {},
                reimbursable: true,
                billable: false,
            };
        }

        it('keeps only duplicates whose report is open or awaiting first approval', () => {
            const keptTransaction = generateTransaction({reportID: MERGE_KEPT_OPEN_REPORT_ID});
            const openDuplicate = generateTransaction({reportID: MERGE_KEPT_OPEN_REPORT_ID});
            const submittedDuplicate = generateTransaction({reportID: MERGE_SUBMITTED_REPORT_ID});
            const approvedDuplicate = generateTransaction({reportID: MERGE_APPROVED_REPORT_ID});
            const closedDuplicate = generateTransaction({reportID: MERGE_CLOSED_REPORT_ID});
            const reimbursedDuplicate = generateTransaction({reportID: MERGE_REIMBURSED_REPORT_ID});
            const duplicates = [openDuplicate, submittedDuplicate, approvedDuplicate, closedDuplicate, reimbursedDuplicate];

            const params = buildMergeDuplicatesParams(
                buildReviewDuplicates(
                    keptTransaction.transactionID,
                    duplicates.map((transaction) => transaction.transactionID),
                ),
                duplicates,
                keptTransaction,
                keptTransaction,
            );

            expect(params.transactionList.map((transaction) => transaction.transactionID)).toEqual([openDuplicate.transactionID, submittedDuplicate.transactionID]);
        });

        it('excludes a duplicate on a Submit & Close (approved and closed) report', () => {
            const keptTransaction = generateTransaction({reportID: MERGE_KEPT_OPEN_REPORT_ID});
            const closedDuplicate = generateTransaction({reportID: MERGE_CLOSED_REPORT_ID});

            const params = buildMergeDuplicatesParams(
                buildReviewDuplicates(keptTransaction.transactionID, [closedDuplicate.transactionID]),
                [closedDuplicate],
                keptTransaction,
                keptTransaction,
            );

            expect(params.transactionList).toEqual([]);
        });

        it('returns an empty transactionIDList when every duplicate is non-editable', () => {
            const keptTransaction = generateTransaction({reportID: MERGE_KEPT_OPEN_REPORT_ID});
            const approvedDuplicate = generateTransaction({reportID: MERGE_APPROVED_REPORT_ID});
            const reimbursedDuplicate = generateTransaction({reportID: MERGE_REIMBURSED_REPORT_ID});
            const duplicates = [approvedDuplicate, reimbursedDuplicate];

            const params = buildMergeDuplicatesParams(
                buildReviewDuplicates(
                    keptTransaction.transactionID,
                    duplicates.map((transaction) => transaction.transactionID),
                ),
                duplicates,
                keptTransaction,
                keptTransaction,
            );

            expect(params.transactionList).toEqual([]);
        });

        it('excludes a duplicate whose report is not loaded but keeps an unreported one', () => {
            // Given one duplicate on a report missing from Onyx, whose state could be approved or paid,
            // and one unreported duplicate that has no report at all
            const keptTransaction = generateTransaction({reportID: MERGE_KEPT_OPEN_REPORT_ID});
            const unloadedDuplicate = generateTransaction({reportID: 'unloadedDuplicateReport'});
            const unreportedDuplicate = generateTransaction({reportID: CONST.REPORT.UNREPORTED_REPORT_ID});
            const duplicates = [unloadedDuplicate, unreportedDuplicate];

            // When building the merge params
            const params = buildMergeDuplicatesParams(
                buildReviewDuplicates(
                    keptTransaction.transactionID,
                    duplicates.map((transaction) => transaction.transactionID),
                ),
                duplicates,
                keptTransaction,
                keptTransaction,
            );

            // Then only the unreported duplicate is sent, so Auth never receives a transaction it would reject
            expect(params.transactionList.map((transaction) => transaction.transactionID)).toEqual([unreportedDuplicate.transactionID]);
        });
    });

    describe('hasMultipleCardImports', () => {
        const buildCardTransaction = (id: number): Transaction => ({...createRandomTransaction(id), managedCard: true, bank: 'vcf', cardName: 'Visa'});
        const buildCashTransaction = (id: number): Transaction => ({
            ...createRandomTransaction(id),
            managedCard: false,
            bank: '',
            cardNumber: '',
            cardName: CONST.EXPENSE.TYPE.CASH_CARD_NAME,
        });

        it('flags two card expenses', () => {
            // Given two expenses imported from a card
            const transactions = [buildCardTransaction(1), buildCardTransaction(2)];

            // When checking whether the duplicates can be merged
            const isBlocked = hasMultipleCardImports(transactions);

            // Then the merge is flagged, because Auth rejects merging two card expenses
            expect(isBlocked).toBe(true);
        });

        it('does not flag a single card expense among cash duplicates', () => {
            // Given one card expense and two cash expenses
            const transactions = [buildCardTransaction(1), buildCashTransaction(2), buildCashTransaction(3)];

            // When checking whether the duplicates can be merged
            const isBlocked = hasMultipleCardImports(transactions);

            // Then the merge is allowed, because Auth accepts merging cash expenses into a card expense
            expect(isBlocked).toBe(false);
        });

        it('counts a card expense listed twice only once', () => {
            // Given one card expense that appears twice, as when the duplicate violation also lists the reviewed expense, and one cash expense
            const cardTransaction = buildCardTransaction(1);
            const transactions = [cardTransaction, {...cardTransaction}, buildCashTransaction(2)];

            // When checking whether the duplicates can be merged
            const isBlocked = hasMultipleCardImports(transactions);

            // Then the merge is allowed, because there is only one card expense
            expect(isBlocked).toBe(false);
        });
    });

    describe('wouldDeleteCardExpense', () => {
        const cardTransaction: Transaction = {...createRandomTransaction(1), transactionID: 'card', managedCard: true, bank: 'vcf', cardName: 'Visa'};
        const cashTransaction: Transaction = {
            ...createRandomTransaction(2),
            transactionID: 'cash',
            managedCard: false,
            bank: '',
            cardNumber: '',
            cardName: CONST.EXPENSE.TYPE.CASH_CARD_NAME,
        };

        it('is true when the cash expense of a card and cash pair is kept', () => {
            // Given a card expense and a cash expense
            const transactions = [cardTransaction, cashTransaction];

            // When the cash expense is kept
            const isBlocked = wouldDeleteCardExpense(cashTransaction.transactionID, transactions);

            // Then the merge is blocked, since Auth rejects a merge that deletes a card expense
            expect(isBlocked).toBe(true);
        });

        it('is false when the card expense of a card and cash pair is kept', () => {
            // Given a card expense and a cash expense
            const transactions = [cardTransaction, cashTransaction];

            // When the card expense is kept
            const isBlocked = wouldDeleteCardExpense(cardTransaction.transactionID, transactions);

            // Then the merge is allowed, since only the cash expense gets deleted
            expect(isBlocked).toBe(false);
        });
    });

    describe('canMergeDuplicates', () => {
        const DUPLICATE_IDS = ['1', '2'];

        function buildReportWithState(stateNum: Report['stateNum'], statusNum: Report['statusNum']): Report {
            return {...createRandomReport(1), stateNum, statusNum};
        }

        it('allows merging when the kept report is open and there are duplicates', () => {
            const report = buildReportWithState(CONST.REPORT.STATE_NUM.OPEN, CONST.REPORT.STATUS_NUM.OPEN);
            expect(canMergeDuplicates(report, report.reportID, DUPLICATE_IDS)).toBe(true);
        });

        it('allows merging when the kept report is awaiting first approval', () => {
            const report = buildReportWithState(CONST.REPORT.STATE_NUM.SUBMITTED, CONST.REPORT.STATUS_NUM.SUBMITTED);
            expect(canMergeDuplicates(report, report.reportID, DUPLICATE_IDS)).toBe(true);
        });

        it('allows merging when the kept expense is unreported (no resolvable report)', () => {
            expect(canMergeDuplicates(undefined, CONST.REPORT.UNREPORTED_REPORT_ID, DUPLICATE_IDS)).toBe(true);
        });

        it('allows merging when the kept expense has no report ID at all', () => {
            // Given a legacy unreported expense that carries no report ID instead of the unreported sentinel
            // When checking whether the merge can be sent
            const canMerge = canMergeDuplicates(undefined, undefined, DUPLICATE_IDS);

            // Then it is treated like an unreported expense, which Auth still lets you merge
            expect(canMerge).toBe(true);
        });

        it('blocks merging when the kept report is not loaded', () => {
            // Given a kept expense that sits on a report missing from Onyx, so its state is unknown
            const unloadedReportID = 'unloadedKeptReport';

            // When checking whether the merge can be sent
            const canMerge = canMergeDuplicates(undefined, unloadedReportID, DUPLICATE_IDS);

            // Then it is blocked, because the report may be approved or paid and Auth would reject the merge
            expect(canMerge).toBe(false);
        });

        it('blocks merging when the kept report is approved and closed (Submit & Close)', () => {
            const report = buildReportWithState(CONST.REPORT.STATE_NUM.APPROVED, CONST.REPORT.STATUS_NUM.CLOSED);
            expect(canMergeDuplicates(report, report.reportID, DUPLICATE_IDS)).toBe(false);
        });

        it('blocks merging when the kept report is reimbursed', () => {
            const report = buildReportWithState(CONST.REPORT.STATE_NUM.APPROVED, CONST.REPORT.STATUS_NUM.REIMBURSED);
            expect(canMergeDuplicates(report, report.reportID, DUPLICATE_IDS)).toBe(false);
        });

        it('blocks merging when there are no duplicates left to merge', () => {
            const report = buildReportWithState(CONST.REPORT.STATE_NUM.OPEN, CONST.REPORT.STATUS_NUM.OPEN);
            expect(canMergeDuplicates(report, report.reportID, [])).toBe(false);
        });
    });

    describe('doesReportKeepExpensesAfterMerge', () => {
        const DISCARDED_TRANSACTION_ID = 'discarded';
        const OTHER_TRANSACTION_ID = 'other';

        it('returns true when another expense stays on the report', () => {
            // Given a report with the discarded expense and another active expense
            const reportTransactions = [
                {...createRandomTransaction(1), transactionID: DISCARDED_TRANSACTION_ID},
                {...createRandomTransaction(2), transactionID: OTHER_TRANSACTION_ID},
            ];

            // When the merge discards one of them
            const doesKeepExpenses = doesReportKeepExpensesAfterMerge(reportTransactions, new Set([DISCARDED_TRANSACTION_ID]), 2);

            // Then the report still has the other one, so it isn't deleted
            expect(doesKeepExpenses).toBe(true);
        });

        it('returns false when the merge discards the only expense on the report', () => {
            // Given a report whose only expense is the one being discarded
            const reportTransactions = [{...createRandomTransaction(1), transactionID: DISCARDED_TRANSACTION_ID}];

            // When the merge discards it
            const doesKeepExpenses = doesReportKeepExpensesAfterMerge(reportTransactions, new Set([DISCARDED_TRANSACTION_ID]), 1);

            // Then the report has no expenses left, so it is deleted and going back to it would show "Not here"
            expect(doesKeepExpenses).toBe(false);
        });

        it('returns false when the only other expense is already pending deletion', () => {
            // Given a report with the discarded expense and another expense that is already being deleted
            const reportTransactions = [
                {...createRandomTransaction(1), transactionID: DISCARDED_TRANSACTION_ID},
                {...createRandomTransaction(2), transactionID: OTHER_TRANSACTION_ID, pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE},
            ];

            // When the merge discards the first one
            const doesKeepExpenses = doesReportKeepExpensesAfterMerge(reportTransactions, new Set([DISCARDED_TRANSACTION_ID]), 2);

            // Then the pending delete doesn't count, so the report has no expenses left
            expect(doesKeepExpenses).toBe(false);
        });

        it('returns true when the report transactions are not loaded', () => {
            // Given no transactions loaded for the report, so there is nothing to tell that it would be emptied

            // When the merge discards an expense
            const doesKeepExpenses = doesReportKeepExpensesAfterMerge([], new Set([DISCARDED_TRANSACTION_ID]), 1);

            // Then the report is treated as keeping its expenses, so the app goes back to it as before
            expect(doesKeepExpenses).toBe(true);
        });

        it('returns true when not every expense of the report is loaded', () => {
            // Given a report with two expenses, of which only the discarded one is loaded
            const reportTransactions = [{...createRandomTransaction(1), transactionID: DISCARDED_TRANSACTION_ID}];

            // When the merge discards it
            const doesKeepExpenses = doesReportKeepExpensesAfterMerge(reportTransactions, new Set([DISCARDED_TRANSACTION_ID]), 2);

            // Then the report is treated as keeping its expenses, because the expense that hasn't loaded stays on it
            expect(doesKeepExpenses).toBe(true);
        });
    });

    describe('buildNewTransactionAfterReviewingDuplicates', () => {
        it.each(['0', ''])('preserves selected description %j through confirmation and merge', (description) => {
            // Given a reviewed description must not fall back to the original text, even when it is empty
            const transaction = generateTransaction({comment: {comment: 'Original', customUnit: {name: 'Distance'}}});
            const reviewDuplicates = createMock<ReviewDuplicates>({description, comment: transaction.comment});

            // When confirmation and the merge request are built
            const updatedTransaction = buildNewTransactionAfterReviewingDuplicates(reviewDuplicates, transaction);
            const params = buildMergeDuplicatesParams(reviewDuplicates, [], updatedTransaction, transaction);

            // Then both retain the selected string without discarding comment metadata
            expect(updatedTransaction.comment).toEqual({...transaction.comment, comment: description});
            expect(params.comment).toBe(description);
        });

        it('preserves the kept transaction tax amount when the selected tax code matches the existing tax code', () => {
            const duplicatedTransaction = generateTransaction({
                transactionID: 'transaction1',
                reportID: 'report1',
                taxCode: 'id_TAX_RATE_1',
                taxAmount: -500,
                taxValue: '5%',
            });

            const reviewDuplicates = {
                duplicates: [],
                transactionID: 'transaction1',
                reportID: 'report1',
                merchant: 'Updated Merchant',
                category: 'Travel',
                tag: 'Project',
                taxCode: 'id_TAX_RATE_1',
                taxAmount: 900,
                description: 'Updated comment',
                comment: duplicatedTransaction.comment ?? {},
                reimbursable: false,
                billable: true,
            };

            const updatedTransaction = buildNewTransactionAfterReviewingDuplicates(reviewDuplicates, duplicatedTransaction);

            expect(updatedTransaction.taxCode).toBe('id_TAX_RATE_1');
            expect(updatedTransaction.taxAmount).toBe(-500);
            expect(updatedTransaction.taxValue).toBe('5%');
        });
    });

    describe('getTagArrayFromName', () => {
        it('splits simple tag by colon', () => {
            expect(TransactionUtils.getTagArrayFromName('tag1:tag2:tag3')).toEqual(['tag1', 'tag2', 'tag3']);
        });

        it('does not split escaped colons', () => {
            expect(TransactionUtils.getTagArrayFromName('tag1\\:name:tag2')).toEqual(['tag1\\:name', 'tag2']);
            expect(TransactionUtils.getTagArrayFromName('tag1\\\\:name:tag2')).toEqual(['tag1\\\\', 'name', 'tag2']);
        });

        it('handles multiple escaped colons', () => {
            expect(TransactionUtils.getTagArrayFromName('a\\:b\\:c:d')).toEqual(['a\\:b\\:c', 'd']);
        });

        it('returns single element for tag without colons', () => {
            expect(TransactionUtils.getTagArrayFromName('single tag')).toEqual(['single tag']);
        });

        it('returns empty strings for consecutive colons', () => {
            expect(TransactionUtils.getTagArrayFromName('tag1::tag2')).toEqual(['tag1', '', 'tag2']);
        });

        it('returns empty string array for empty string', () => {
            expect(TransactionUtils.getTagArrayFromName('')).toEqual(['']);
        });
    });

    describe('getExchangeRate', () => {
        it('returns groupExchangeRate string when groupExchangeRate is set and not 1', () => {
            const transaction = generateTransaction({
                currency: 'USD',
                groupExchangeRate: 1.25,
                groupCurrency: 'EUR',
                amount: -100,
                convertedAmount: -125,
            });

            expect(TransactionUtils.getExchangeRate(transaction)).toBe('1.25 USD/EUR');
        });

        it('returns empty string when groupExchangeRate is 1', () => {
            const transaction = generateTransaction({
                currency: 'USD',
                groupExchangeRate: 1,
                groupCurrency: 'EUR',
            });

            expect(TransactionUtils.getExchangeRate(transaction)).toBe('');
        });

        it('returns empty string when groupExchangeRate is undefined and no reportCurrency', () => {
            const transaction = generateTransaction({
                currency: 'USD',
                groupExchangeRate: undefined,
            });

            expect(TransactionUtils.getExchangeRate(transaction)).toBe('');
        });

        it('returns currencyConversionRate string when groupExchangeRate is missing but currencyConversionRate is set', () => {
            const transaction = generateTransaction({
                currency: 'USD',
                currencyConversionRate: '0.85',
                groupCurrency: 'EUR',
                amount: -100,
                convertedAmount: -85,
            });

            expect(TransactionUtils.getExchangeRate(transaction)).toBe('0.85 USD/EUR');
        });

        it('returns empty string when currencyConversionRate is 1', () => {
            const transaction = generateTransaction({
                currency: 'USD',
                currencyConversionRate: '1',
                groupCurrency: 'EUR',
            });

            expect(TransactionUtils.getExchangeRate(transaction)).toBe('');
        });

        it('returns empty string when currencyConversionRate is undefined and groupExchangeRate is missing', () => {
            const transaction = generateTransaction({
                currency: 'USD',
                currencyConversionRate: undefined,
            });

            expect(TransactionUtils.getExchangeRate(transaction)).toBe('');
        });

        it('returns empty string when groupCurrency is not set (no conversion context)', () => {
            const transaction = generateTransaction({
                currency: 'USD',
                groupExchangeRate: 2.5,
                groupCurrency: undefined,
            });

            // Without a different groupCurrency there is no conversion to show.
            expect(TransactionUtils.getExchangeRate(transaction)).toBe('');
        });

        it('prefers groupExchangeRate over currencyConversionRate when both are set', () => {
            const transaction = generateTransaction({
                currency: 'USD',
                groupExchangeRate: 1.25,
                currencyConversionRate: '0.85',
                groupCurrency: 'EUR',
                amount: -100,
                convertedAmount: -125,
            });

            expect(TransactionUtils.getExchangeRate(transaction)).toBe('1.25 USD/EUR');
        });

        it('returns empty string when groupExchangeRate is 0 and currencies are the same', () => {
            const transaction = generateTransaction({
                currency: 'USD',
                groupExchangeRate: 0,
                groupCurrency: 'USD',
            });

            expect(TransactionUtils.getExchangeRate(transaction)).toBe('');
        });

        it('shows groupExchangeRate even when rate is 0 if currencies differ and conversion happened', () => {
            const transaction = generateTransaction({
                currency: 'UZS',
                groupExchangeRate: 0,
                groupCurrency: 'USD',
                amount: -5000,
                convertedAmount: -1,
            });

            expect(TransactionUtils.getExchangeRate(transaction)).toBe('0 UZS/USD');
        });

        it('shows currencyConversionRate even when rate is 0 if report currency differs and conversion happened', () => {
            const transaction = generateTransaction({
                currency: 'UZS',
                currencyConversionRate: '0.0',
                amount: -5000,
                convertedAmount: -1,
            });

            expect(TransactionUtils.getExchangeRate(transaction, 'USD')).toBe('0.0 UZS/USD');
        });

        it('shows currencyConversionRate when modified currency differs from report currency even if convertedAmount rounds to amount', () => {
            // Repro: user modified an expense from USD to NZ$16.95. The NZD→USD conversion
            // (1695 * 0.5897 ≈ 999.5) rounds back to the original 1000 cents, so `convertedAmount`
            // and `amount` happen to match even though a real conversion occurred.
            const transaction = generateTransaction({
                currency: 'USD',
                modifiedCurrency: 'NZD',
                modifiedAmount: -1695,
                amount: -1000,
                convertedAmount: -1000,
                currencyConversionRate: '0.5897',
            });

            expect(TransactionUtils.getExchangeRate(transaction, 'USD')).toBe('0.5897 NZD/USD');
        });

        it('returns empty string when currencyConversionRate is set but fromCurrency equals reportCurrency', () => {
            const transaction = generateTransaction({
                currency: 'USD',
                currencyConversionRate: '0.85',
            });

            // Same currency — no meaningful conversion to show.
            expect(TransactionUtils.getExchangeRate(transaction, 'USD')).toBe('');
        });

        it('returns empty string on report view when fromCurrency equals reportCurrency even if groupCurrency differs', () => {
            // Repro: expense in a workspace whose currency (EUR) differs from the user's default workspace currency (USD).
            // Transaction is unconverted relative to the report, but groupExchangeRate targets groupCurrency (USD).
            const transaction = generateTransaction({
                currency: 'EUR',
                amount: -1000,
                convertedAmount: -1000,
                groupCurrency: 'USD',
                groupExchangeRate: 1.1,
            });

            expect(TransactionUtils.getExchangeRate(transaction, 'EUR')).toBe('');
        });

        describe('shouldFormatRate (display formatting to 4 decimals, matching Expensify Classic)', () => {
            it('rounds a rate with more than 4 decimals rather than truncating', () => {
                const transaction = generateTransaction({
                    currency: 'USD',
                    groupExchangeRate: 13768.5157822803,
                    groupCurrency: 'EUR',
                    amount: -100,
                    convertedAmount: -1376851,
                });

                // toFixed(4) rounds .51578… up to .5158 (truncation would give .5157).
                expect(TransactionUtils.getExchangeRate(transaction, undefined, true)).toBe('13768.5158 USD/EUR');
            });

            it('rounds, not truncates, on the values where the two rules differ', () => {
                const aed = generateTransaction({
                    currency: 'AED',
                    currencyConversionRate: '0.272294077603812',
                    amount: -100,
                    convertedAmount: -27,
                });
                const ron = generateTransaction({
                    currency: 'RON',
                    currencyConversionRate: '0.220361392684002',
                    amount: -100,
                    convertedAmount: -22,
                });

                // Classic renders 0.2723 and 0.2204; truncation would give 0.2722 and 0.2203.
                expect(TransactionUtils.getExchangeRate(aed, 'USD', true)).toBe('0.2723 AED/USD');
                expect(TransactionUtils.getExchangeRate(ron, 'USD', true)).toBe('0.2204 RON/USD');
            });

            it('formats an exponential rate to 0.0000 instead of mangling it', () => {
                const transaction = generateTransaction({
                    currency: 'IRR',
                    groupExchangeRate: 7.27431439586819e-7,
                    groupCurrency: 'USD',
                    amount: -100,
                    convertedAmount: -1,
                });

                // Classic renders 0.0000; the string-split truncation approach returned 7.2743 here.
                expect(TransactionUtils.getExchangeRate(transaction, undefined, true)).toBe('0.0000 IRR/USD');
            });

            it('formats an exponential rate string to 0.0000', () => {
                // The reported bug arrived through currencyConversionRate (typed string), so the real input is the
                // zero-padded exponent string rather than the number the groupExchangeRate case above covers.
                const transaction = generateTransaction({
                    currency: 'IRR',
                    currencyConversionRate: '7.27431439586819e-07',
                    amount: -100,
                    convertedAmount: -1,
                });

                expect(TransactionUtils.getExchangeRate(transaction, 'USD', true)).toBe('0.0000 IRR/USD');
            });

            it('pads a rate with fewer than 4 decimals to exactly 4', () => {
                const transaction = generateTransaction({
                    currency: 'USD',
                    groupExchangeRate: 1.5,
                    groupCurrency: 'EUR',
                    amount: -100,
                    convertedAmount: -150,
                });

                expect(TransactionUtils.getExchangeRate(transaction, undefined, true)).toBe('1.5000 USD/EUR');
            });

            it('formats the "0.0" string the backend can return to 0.0000', () => {
                const transaction = generateTransaction({
                    currency: 'UZS',
                    currencyConversionRate: '0.0',
                    amount: -5000,
                    convertedAmount: -1,
                });

                expect(TransactionUtils.getExchangeRate(transaction, 'USD', true)).toBe('0.0000 UZS/USD');
            });

            it('renders a non-numeric rate verbatim instead of NaN', () => {
                const transaction = generateTransaction({
                    currency: 'USD',
                    currencyConversionRate: 'invalid',
                    groupCurrency: 'EUR',
                    amount: -100,
                    convertedAmount: -85,
                });

                // Number('invalid') is NaN, so the finite guard falls back to the raw string.
                expect(TransactionUtils.getExchangeRate(transaction, undefined, true)).toBe('invalid USD/EUR');
            });

            it('leaves the rate untouched without the flag, so the sorts and the emptiness predicate are unaffected', () => {
                const transaction = generateTransaction({
                    currency: 'AED',
                    currencyConversionRate: '0.272294077603812',
                    amount: -100,
                    convertedAmount: -27,
                });

                expect(TransactionUtils.getExchangeRate(transaction, 'USD')).toBe('0.272294077603812 AED/USD');
            });
        });
    });

    describe('mergeProhibitedViolations', () => {
        it('should preserve showInReview as true when at least one source violation has showInReview: true', () => {
            const violations: TransactionViolation[] = [
                {
                    name: CONST.VIOLATIONS.PROHIBITED_EXPENSE,
                    type: CONST.VIOLATION_TYPES.VIOLATION,
                    data: {prohibitedExpenseRule: 'alcohol'},
                    showInReview: true,
                },
                {
                    name: CONST.VIOLATIONS.PROHIBITED_EXPENSE,
                    type: CONST.VIOLATION_TYPES.VIOLATION,
                    data: {prohibitedExpenseRule: 'gambling'},
                    showInReview: false,
                },
                {
                    name: CONST.VIOLATIONS.PROHIBITED_EXPENSE,
                    type: CONST.VIOLATION_TYPES.VIOLATION,
                    data: {prohibitedExpenseRule: 'tobacco'},
                },
            ];

            const result = TransactionUtils.mergeProhibitedViolations(violations);

            expect(result).toHaveLength(1);
            expect(result.at(0)?.name).toBe(CONST.VIOLATIONS.PROHIBITED_EXPENSE);
            expect(result.at(0)?.data?.prohibitedExpenseRule).toEqual(['alcohol', 'gambling', 'tobacco']);
            expect(result.at(0)?.showInReview).toBe(true);
        });

        it('should set showInReview to false when no source violation has showInReview: true', () => {
            const violations: TransactionViolation[] = [
                {
                    name: CONST.VIOLATIONS.PROHIBITED_EXPENSE,
                    type: CONST.VIOLATION_TYPES.VIOLATION,
                    data: {prohibitedExpenseRule: 'alcohol'},
                    showInReview: false,
                },
                {
                    name: CONST.VIOLATIONS.PROHIBITED_EXPENSE,
                    type: CONST.VIOLATION_TYPES.VIOLATION,
                    data: {prohibitedExpenseRule: 'gambling'},
                },
            ];

            const result = TransactionUtils.mergeProhibitedViolations(violations);

            expect(result).toHaveLength(1);
            expect(result.at(0)?.showInReview).toBeFalsy();
        });

        it('should not modify non-prohibited violations', () => {
            const violations: TransactionViolation[] = [
                {
                    name: CONST.VIOLATIONS.DUPLICATED_TRANSACTION,
                    type: CONST.VIOLATION_TYPES.VIOLATION,
                },
                {
                    name: CONST.VIOLATIONS.PROHIBITED_EXPENSE,
                    type: CONST.VIOLATION_TYPES.VIOLATION,
                    data: {prohibitedExpenseRule: 'alcohol'},
                    showInReview: true,
                },
            ];

            const result = TransactionUtils.mergeProhibitedViolations(violations);

            expect(result).toHaveLength(2);
            const duplicateViolation = result.find((v) => v.name === CONST.VIOLATIONS.DUPLICATED_TRANSACTION);
            const prohibitedViolation = result.find((v) => v.name === CONST.VIOLATIONS.PROHIBITED_EXPENSE);
            expect(duplicateViolation).toBeDefined();
            expect(prohibitedViolation?.showInReview).toBe(true);
            expect(prohibitedViolation?.data?.prohibitedExpenseRule).toEqual(['alcohol']);
        });

        it('should return violations unchanged when there are no prohibited violations', () => {
            const violations: TransactionViolation[] = [
                {
                    name: CONST.VIOLATIONS.DUPLICATED_TRANSACTION,
                    type: CONST.VIOLATION_TYPES.VIOLATION,
                },
            ];

            const result = TransactionUtils.mergeProhibitedViolations(violations);

            expect(result).toEqual(violations);
        });
    });

    describe('isPending', () => {
        it('returns true for a BYOC pending transaction (non-Expensify Card with status Pending)', () => {
            const transaction = generateTransaction({
                status: CONST.TRANSACTION.STATUS.PENDING,
                bank: 'chase',
            });
            expect(TransactionUtils.isPending(transaction)).toBe(true);
        });

        it('returns true for an Expensify Card pending transaction', () => {
            const transaction = generateTransaction({
                status: CONST.TRANSACTION.STATUS.PENDING,
                bank: CONST.EXPENSIFY_CARD.BANK,
            });
            expect(TransactionUtils.isPending(transaction)).toBe(true);
        });

        it('returns false for a posted transaction', () => {
            const transaction = generateTransaction({
                status: CONST.TRANSACTION.STATUS.POSTED,
                bank: 'chase',
            });
            expect(TransactionUtils.isPending(transaction)).toBe(false);
        });

        it('returns false for a transaction with no status', () => {
            const transaction = generateTransaction();
            expect(TransactionUtils.isPending(transaction)).toBe(false);
        });

        it('returns false for undefined transaction', () => {
            expect(TransactionUtils.isPending(undefined)).toBe(false);
        });
    });

    describe('shouldClearConvertedAmount', () => {
        it('returns false when destinationCurrency is undefined', () => {
            const transaction = generateTransaction({currency: 'USD'});
            expect(TransactionUtils.shouldClearConvertedAmount(transaction, 'EUR', undefined)).toBe(false);
        });

        it('returns false when sourceCurrency equals destinationCurrency', () => {
            const transaction = generateTransaction({currency: 'USD'});
            expect(TransactionUtils.shouldClearConvertedAmount(transaction, 'EUR', 'EUR')).toBe(false);
        });

        it('returns false when transactionCurrency equals destinationCurrency', () => {
            const transaction = generateTransaction({currency: 'EUR'});
            expect(TransactionUtils.shouldClearConvertedAmount(transaction, 'USD', 'EUR')).toBe(false);
        });

        it('returns true when both sourceCurrency and transactionCurrency differ from destinationCurrency', () => {
            const transaction = generateTransaction({currency: 'GBP'});
            expect(TransactionUtils.shouldClearConvertedAmount(transaction, 'USD', 'EUR')).toBe(true);
        });

        it('falls back to transactionCurrency when sourceCurrency is undefined and currencies differ', () => {
            const transaction = generateTransaction({currency: 'GBP'});
            expect(TransactionUtils.shouldClearConvertedAmount(transaction, undefined, 'EUR')).toBe(true);
        });

        it('returns false when sourceCurrency is undefined and transactionCurrency matches destinationCurrency', () => {
            const transaction = generateTransaction({currency: 'EUR'});
            expect(TransactionUtils.shouldClearConvertedAmount(transaction, undefined, 'EUR')).toBe(false);
        });
    });

    describe('isDistanceRequest', () => {
        describe.each([
            CONST.IOU.REQUEST_TYPE.DISTANCE,
            CONST.IOU.REQUEST_TYPE.DISTANCE_MAP,
            CONST.IOU.REQUEST_TYPE.DISTANCE_MANUAL,
            CONST.IOU.REQUEST_TYPE.DISTANCE_GPS,
            CONST.IOU.REQUEST_TYPE.DISTANCE_ODOMETER,
        ])('when iouRequestType is "%s"', (iouRequestType) => {
            it('returns true', () => {
                const transaction = generateTransaction({iouRequestType});
                expect(TransactionUtils.isDistanceRequest(transaction)).toBe(true);
            });
        });

        describe('when iouRequestType is a non-distance type', () => {
            it('returns false', () => {
                const transaction = generateTransaction({iouRequestType: CONST.IOU.REQUEST_TYPE.SCAN});
                expect(TransactionUtils.isDistanceRequest(transaction)).toBe(false);
            });
        });

        describe('when iouRequestType is null', () => {
            it('returns false', () => {
                const transaction = {...generateTransaction(), iouRequestType: null};
                // @ts-expect-error -- null intentionally models a legacy runtime value.
                expect(TransactionUtils.isDistanceRequest(transaction)).toBe(false);
            });
        });

        describe('when iouRequestType is undefined', () => {
            it('returns false', () => {
                const transaction = generateTransaction({iouRequestType: undefined});
                expect(TransactionUtils.isDistanceRequest(transaction)).toBe(false);
            });
        });

        describe('when the transaction is undefined', () => {
            it('returns false', () => {
                expect(TransactionUtils.isDistanceRequest(undefined)).toBe(false);
            });
        });
    });

    describe.each([
        {name: 'isDistanceTypeRequest', fn: isDistanceTypeRequest, match: CONST.IOU.REQUEST_TYPE.DISTANCE, other: CONST.IOU.REQUEST_TYPE.DISTANCE_MAP},
        {name: 'isMapDistanceRequest', fn: isMapDistanceRequest, match: CONST.IOU.REQUEST_TYPE.DISTANCE_MAP, other: CONST.IOU.REQUEST_TYPE.DISTANCE_GPS},
        {name: 'isGPSDistanceRequest', fn: isGPSDistanceRequest, match: CONST.IOU.REQUEST_TYPE.DISTANCE_GPS, other: CONST.IOU.REQUEST_TYPE.DISTANCE_MAP},
        {name: 'isManualDistanceRequest', fn: isManualDistanceRequest, match: CONST.IOU.REQUEST_TYPE.DISTANCE_MANUAL, other: CONST.IOU.REQUEST_TYPE.DISTANCE_MAP},
        {name: 'isOdometerDistanceRequest', fn: isOdometerDistanceRequest, match: CONST.IOU.REQUEST_TYPE.DISTANCE_ODOMETER, other: CONST.IOU.REQUEST_TYPE.DISTANCE_MAP},
        {name: 'isScanRequest', fn: isScanRequest, match: CONST.IOU.REQUEST_TYPE.SCAN, other: CONST.IOU.REQUEST_TYPE.MANUAL},
        {name: 'isPerDiemRequest', fn: isPerDiemRequest, match: CONST.IOU.REQUEST_TYPE.PER_DIEM, other: CONST.IOU.REQUEST_TYPE.TIME},
        {name: 'isTimeRequest', fn: isTimeRequest, match: CONST.IOU.REQUEST_TYPE.TIME, other: CONST.IOU.REQUEST_TYPE.PER_DIEM},
    ] as const)('$name', ({fn, match, other}) => {
        describe(`when iouRequestType matches`, () => {
            it('returns true', () => {
                const transaction = generateTransaction({iouRequestType: match});
                expect(fn(transaction)).toBe(true);
            });
        });

        describe('when iouRequestType is a different request type', () => {
            it('returns false', () => {
                const transaction = generateTransaction({iouRequestType: other});
                expect(fn(transaction)).toBe(false);
            });
        });

        describe('when iouRequestType is null', () => {
            it('returns false', () => {
                const transaction = {...generateTransaction(), iouRequestType: null};
                // @ts-expect-error -- null intentionally models a legacy runtime value.
                expect(fn(transaction)).toBe(false);
            });
        });

        describe('when iouRequestType is undefined', () => {
            it('returns false', () => {
                const transaction = generateTransaction({iouRequestType: undefined});
                expect(fn(transaction)).toBe(false);
            });
        });
    });

    describe('getRequestType', () => {
        describe.each([
            CONST.IOU.REQUEST_TYPE.DISTANCE,
            CONST.IOU.REQUEST_TYPE.DISTANCE_MAP,
            CONST.IOU.REQUEST_TYPE.DISTANCE_MANUAL,
            CONST.IOU.REQUEST_TYPE.DISTANCE_GPS,
            CONST.IOU.REQUEST_TYPE.DISTANCE_ODOMETER,
            CONST.IOU.REQUEST_TYPE.SCAN,
            CONST.IOU.REQUEST_TYPE.PER_DIEM,
            CONST.IOU.REQUEST_TYPE.TIME,
            CONST.IOU.REQUEST_TYPE.MANUAL,
        ])('when iouRequestType is "%s"', (iouRequestType) => {
            it('returns the iouRequestType value', () => {
                const transaction = generateTransaction({iouRequestType});
                expect(TransactionUtils.getRequestType(transaction)).toBe(iouRequestType);
            });
        });

        describe('when iouRequestType is null', () => {
            it('returns manual as the fallback', () => {
                const transaction = {...generateTransaction(), iouRequestType: null};
                // @ts-expect-error -- null intentionally models a legacy runtime value.
                expect(TransactionUtils.getRequestType(transaction)).toBe(CONST.IOU.REQUEST_TYPE.MANUAL);
            });
        });

        describe('when iouRequestType is undefined', () => {
            it('returns manual as the fallback', () => {
                const transaction = generateTransaction({iouRequestType: undefined});
                expect(TransactionUtils.getRequestType(transaction)).toBe(CONST.IOU.REQUEST_TYPE.MANUAL);
            });
        });

        describe('when the transaction is undefined', () => {
            it('returns manual as the fallback', () => {
                expect(TransactionUtils.getRequestType(undefined)).toBe(CONST.IOU.REQUEST_TYPE.MANUAL);
            });
        });
    });

    describe('isMapBasedDistanceRequest', () => {
        it('returns false for undefined transaction', () => {
            expect(TransactionUtils.isMapBasedDistanceRequest(undefined)).toBe(false);
        });

        it('returns false for a non-distance (scan) request', () => {
            const transaction = generateTransaction({iouRequestType: CONST.IOU.REQUEST_TYPE.SCAN});
            expect(TransactionUtils.isMapBasedDistanceRequest(transaction)).toBe(false);
        });

        it('returns false for an odometer distance request', () => {
            const transaction = generateTransaction({iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE_ODOMETER});
            expect(TransactionUtils.isMapBasedDistanceRequest(transaction)).toBe(false);
        });

        it('returns true for a map distance request', () => {
            const transaction = generateTransaction({iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE_MAP});
            expect(TransactionUtils.isMapBasedDistanceRequest(transaction)).toBe(true);
        });

        it('returns true for a GPS distance request', () => {
            const transaction = generateTransaction({iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE_GPS});
            expect(TransactionUtils.isMapBasedDistanceRequest(transaction)).toBe(true);
        });

        it('returns true for a manual distance request that carries waypoints', () => {
            const transaction = generateTransaction({
                iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE_MANUAL,
                comment: {waypoints: {waypoint0: {lat: 0, lng: 0}, waypoint1: {lat: 1, lng: 1}}},
            });
            expect(TransactionUtils.isMapBasedDistanceRequest(transaction)).toBe(true);
        });

        it('returns false for a manual distance request with no waypoints', () => {
            const transaction = generateTransaction({
                iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE_MANUAL,
                comment: {waypoints: {}},
            });
            expect(TransactionUtils.isMapBasedDistanceRequest(transaction)).toBe(false);
        });
    });

    describe('isSplitContainerTransaction', () => {
        it('returns true when the transaction lives in SPLIT_REPORT_ID (hidden container)', () => {
            const transaction = generateTransaction({reportID: CONST.REPORT.SPLIT_REPORT_ID});
            expect(TransactionUtils.isSplitContainerTransaction(transaction)).toBe(true);
        });

        it('returns false for a transaction in a normal report (e.g. restored original)', () => {
            const transaction = generateTransaction({reportID: '123456'});
            expect(TransactionUtils.isSplitContainerTransaction(transaction)).toBe(false);
        });

        it('returns false for an unreported transaction', () => {
            const transaction = generateTransaction({reportID: CONST.REPORT.UNREPORTED_REPORT_ID});
            expect(TransactionUtils.isSplitContainerTransaction(transaction)).toBe(false);
        });

        it('returns false for undefined', () => {
            expect(TransactionUtils.isSplitContainerTransaction(undefined)).toBe(false);
        });
    });

    describe('isUnreportedTransactionOwnedByCurrentUser', () => {
        it('returns true for an expense that is not on a managed card, whoever holds the card', () => {
            // Given an unreported expense that is not on a managed card, which only its owner can see
            const transaction = generateTransaction({reportID: CONST.REPORT.UNREPORTED_REPORT_ID, managedCard: false});

            // When ownership is decided without an IOU action
            // Then it belongs to the current user, even though no card of theirs matches
            expect(TransactionUtils.isUnreportedTransactionOwnedByCurrentUser(transaction, false)).toBe(true);
        });

        it('returns true for an expense with no managedCard flag', () => {
            // Given a legacy unreported expense that has no managedCard flag, which means it is not on a managed card
            const transaction = generateTransaction({reportID: CONST.REPORT.UNREPORTED_REPORT_ID, managedCard: undefined});

            // When ownership is decided without an IOU action
            // Then it belongs to the current user
            expect(TransactionUtils.isUnreportedTransactionOwnedByCurrentUser(transaction, false)).toBe(true);
        });

        it('returns true for a managed card expense when the current user holds the card', () => {
            // Given an unreported expense on a managed card that the current user holds
            const transaction = generateTransaction({reportID: CONST.REPORT.UNREPORTED_REPORT_ID, managedCard: true});

            // When ownership is decided without an IOU action
            // Then it belongs to the current user
            expect(TransactionUtils.isUnreportedTransactionOwnedByCurrentUser(transaction, true)).toBe(true);
        });

        it('returns false for a managed card expense when another member holds the card', () => {
            // Given an unreported expense on another member's managed card, which an admin can see on their card feed
            const transaction = generateTransaction({reportID: CONST.REPORT.UNREPORTED_REPORT_ID, managedCard: true});

            // When ownership is decided without an IOU action
            // Then it doesn't belong to the current user, so it isn't opened in their self DM
            expect(TransactionUtils.isUnreportedTransactionOwnedByCurrentUser(transaction, false)).toBe(false);
        });
    });
});

describe('getSupersededPendingCardTransactionIDs', () => {
    function buildCardTransaction(transactionID: string, status: Transaction['status'], parentTransactionID = ''): Transaction {
        return generateTransaction({
            transactionID,
            bank: CONST.EXPENSIFY_CARD.BANK,
            status,
            parentTransactionID,
        });
    }

    it('marks the pending auth as superseded when its posted counterpart is present', () => {
        const pending = buildCardTransaction('auth1', CONST.TRANSACTION.STATUS.PENDING);
        const posted = buildCardTransaction('clear1', CONST.TRANSACTION.STATUS.POSTED, 'auth1');

        const result = TransactionUtils.getSupersededPendingCardTransactionIDs([pending, posted]);

        expect([...result]).toEqual(['auth1']);
    });

    it('returns an empty set for a pending auth with no posted counterpart', () => {
        const pending = buildCardTransaction('auth1', CONST.TRANSACTION.STATUS.PENDING);

        const result = TransactionUtils.getSupersededPendingCardTransactionIDs([pending]);

        expect(result.size).toBe(0);
    });

    it('marks every pending auth in a chain as superseded', () => {
        const rootAuth = buildCardTransaction('auth1', CONST.TRANSACTION.STATUS.PENDING);
        const incrementalAuth = buildCardTransaction('auth1b', CONST.TRANSACTION.STATUS.PENDING, 'auth1');
        const posted = buildCardTransaction('clear1', CONST.TRANSACTION.STATUS.POSTED, 'auth1');

        const result = TransactionUtils.getSupersededPendingCardTransactionIDs([rootAuth, incrementalAuth, posted]);

        expect([...result].sort()).toEqual(['auth1', 'auth1b']);
    });

    it('does not supersede an unrelated non-card pending transaction', () => {
        const cardPending = buildCardTransaction('auth1', CONST.TRANSACTION.STATUS.PENDING);
        const cardPosted = buildCardTransaction('clear1', CONST.TRANSACTION.STATUS.POSTED, 'auth1');
        const manualPending = generateTransaction({transactionID: 'manual1', bank: '', status: CONST.TRANSACTION.STATUS.PENDING});

        const result = TransactionUtils.getSupersededPendingCardTransactionIDs([cardPending, cardPosted, manualPending]);

        expect([...result]).toEqual(['auth1']);
    });

    it('ignores split transactions linked via comment.originalTransactionID rather than parentTransactionID', () => {
        const splitParent = generateTransaction({
            transactionID: 'splitParent',
            bank: CONST.EXPENSIFY_CARD.BANK,
            status: CONST.TRANSACTION.STATUS.PENDING,
            comment: {originalTransactionID: 'splitParent'},
        });
        const splitChild = generateTransaction({
            transactionID: 'splitChild',
            bank: CONST.EXPENSIFY_CARD.BANK,
            status: CONST.TRANSACTION.STATUS.POSTED,
            comment: {originalTransactionID: 'splitParent'},
        });

        const result = TransactionUtils.getSupersededPendingCardTransactionIDs([splitParent, splitChild]);

        expect(result.size).toBe(0);
    });

    it('does not mix unrelated card auth chains', () => {
        const cardAPending = buildCardTransaction('authA', CONST.TRANSACTION.STATUS.PENDING);
        const cardAPosted = buildCardTransaction('clearA', CONST.TRANSACTION.STATUS.POSTED, 'authA');
        const cardBPending = buildCardTransaction('authB', CONST.TRANSACTION.STATUS.PENDING);

        const result = TransactionUtils.getSupersededPendingCardTransactionIDs([cardAPending, cardAPosted, cardBPending]);

        expect([...result]).toEqual(['authA']);
    });
});

describe('doesMoneyRequestDraftHaveUserInput', () => {
    it('returns false for an empty draft', () => {
        expect(doesMoneyRequestDraftHaveUserInput(undefined)).toBe(false);
        expect(doesMoneyRequestDraftHaveUserInput(generateTransaction())).toBe(false);
    });

    it('returns false when the draft only has empty waypoint placeholders', () => {
        const transaction = generateTransaction({comment: {waypoints: {waypoint0: {}, waypoint1: {}}}});
        expect(doesMoneyRequestDraftHaveUserInput(transaction)).toBe(false);
    });

    it('returns true when the user entered a waypoint', () => {
        const transaction = generateTransaction({comment: {waypoints: {waypoint0: {address: '350 5th Ave, New York', lat: 40.7484, lng: -73.9857}, waypoint1: {}}}});
        expect(doesMoneyRequestDraftHaveUserInput(transaction)).toBe(true);
    });
});

describe('hasAllManuallyEnteredScanFields', () => {
    function generateScanDraft(values: Partial<Transaction> = {}): Transaction {
        return generateTransaction({iouRequestType: CONST.IOU.REQUEST_TYPE.SCAN, ...values});
    }

    it('returns false while any of the three fields is still left to SmartScan', () => {
        expect(TransactionUtils.hasAllManuallyEnteredScanFields(undefined)).toBe(false);
        expect(TransactionUtils.hasAllManuallyEnteredScanFields(generateScanDraft())).toBe(false);
        expect(TransactionUtils.hasAllManuallyEnteredScanFields(generateScanDraft({isAmountSet: true, isMerchantSet: true}))).toBe(false);
    });

    it('returns true once every one of them has been entered', () => {
        expect(TransactionUtils.hasAllManuallyEnteredScanFields(generateScanDraft({isAmountSet: true, isMerchantSet: true, isCreatedSet: true}))).toBe(true);
    });

    it('returns false for expense types that populate those fields programmatically', () => {
        const values = {isAmountSet: true, isMerchantSet: true, isCreatedSet: true};
        expect(TransactionUtils.hasAllManuallyEnteredScanFields(generateTransaction({iouRequestType: CONST.IOU.REQUEST_TYPE.MANUAL, ...values}))).toBe(false);
        expect(TransactionUtils.hasAllManuallyEnteredScanFields(generateTransaction({iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE, ...values}))).toBe(false);
    });

    it('does not need the merchant when the destination does not require one', () => {
        // Given a Scan draft with the amount and date entered but no merchant
        const transaction = generateScanDraft({isAmountSet: true, isCreatedSet: true});

        // When it goes to a P2P chat or self DM, where the manual flow doesn't require a merchant either
        const result = TransactionUtils.hasAllManuallyEnteredScanFields(transaction, false);

        // Then it counts as complete, so it is submitted as entered instead of being scanned over
        expect(result).toBe(true);
        expect(TransactionUtils.hasAllManuallyEnteredScanFields(transaction, true)).toBe(false);
    });
});

describe('isFailedScanAmountPlaceholder for zero-amount Scans', () => {
    const openScan = {
        amount: 0,
        iouRequestType: CONST.IOU.REQUEST_TYPE.SCAN,
        modifiedAmount: '',
        receipt: {source: 'https://example.com/receipt.jpg', state: CONST.IOU.RECEIPT_STATE.OPEN},
    } as const;

    it('shows an explicitly entered zero after the submitted transaction is reloaded without draft flags', () => {
        const transaction = generateTransaction({...openScan, merchant: 'Test Merchant', created: '2026-09-17'});

        expect(TransactionUtils.isFailedScanAmountPlaceholder(transaction)).toBe(false);
        expect(TransactionUtils.isAmountMissing(transaction)).toBe(false);
    });

    it('still treats a failed Scan with no entered amount as missing', () => {
        const transaction = generateTransaction({...openScan, receipt: {...openScan.receipt, state: CONST.IOU.RECEIPT_STATE.SCAN_FAILED}});

        expect(TransactionUtils.isFailedScanAmountPlaceholder(transaction)).toBe(true);
    });

    it('shows the zero amount after the report is settled', () => {
        // Given a failed Scan whose zero amount is still represented as a placeholder on the transaction
        const transaction = generateTransaction({...openScan, receipt: {...openScan.receipt, state: CONST.IOU.RECEIPT_STATE.SCAN_FAILED}});

        // When the transaction is rendered from a settled report
        const result = TransactionUtils.isFailedScanAmountPlaceholder(transaction, true);

        // Then the zero accepted by the backend is no longer hidden as a missing amount
        expect(result).toBe(false);
    });

    it.each([
        ['merchant', {modifiedMerchant: 'Updated Merchant'}],
        ['created', {modifiedCreated: '2026-09-18'}],
        ['currency', {modifiedCurrency: 'EUR'}],
    ])('keeps an existing failed Scan missing while its %s edit makes the receipt OPEN', (field, changes) => {
        const transaction = generateTransaction({...openScan, ...changes, pendingFields: {[field]: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE}});

        expect(TransactionUtils.isFailedScanAmountPlaceholder(transaction)).toBe(true);
    });

    it('keeps an entered zero visible after a later merchant edit is confirmed', () => {
        const transaction = generateTransaction({...openScan, modifiedMerchant: 'Updated Merchant'});

        expect(TransactionUtils.isFailedScanAmountPlaceholder(transaction)).toBe(false);
    });

    it('keeps a partially filled Scan draft missing when the merchant is entered before the amount', () => {
        const transaction = generateTransaction({...openScan, isMerchantSet: true});

        expect(TransactionUtils.isFailedScanAmountPlaceholder(transaction)).toBe(true);
    });

    it('keeps a cleared Scan amount missing while its receipt is OPEN', () => {
        const transaction = generateTransaction({...openScan, isAmountSet: false});

        expect(TransactionUtils.isFailedScanAmountPlaceholder(transaction)).toBe(true);
    });
});

describe('hasAnyManuallyEnteredScanField / isPartiallyEnteredScanExpense', () => {
    function generateScanDraft(values: Partial<Transaction> = {}): Transaction {
        return generateTransaction({iouRequestType: CONST.IOU.REQUEST_TYPE.SCAN, ...values});
    }

    it('reports nothing entered while all three fields are left to SmartScan', () => {
        expect(TransactionUtils.hasAnyManuallyEnteredScanField(generateScanDraft())).toBe(false);
        expect(TransactionUtils.isPartiallyEnteredScanExpense(generateScanDraft(), true)).toBe(false);
    });

    it.each([
        ['amount', {isAmountSet: true}],
        ['merchant', {isMerchantSet: true}],
        ['date', {isCreatedSet: true}],
    ])('treats the expense as partially filled once only the %s is entered', (_field, values) => {
        expect(TransactionUtils.hasAnyManuallyEnteredScanField(generateScanDraft(values))).toBe(true);
        expect(TransactionUtils.isPartiallyEnteredScanExpense(generateScanDraft(values), true)).toBe(true);
    });

    it('stops reporting a partially filled expense once all three are entered', () => {
        const complete = generateScanDraft({isAmountSet: true, isMerchantSet: true, isCreatedSet: true});
        expect(TransactionUtils.hasAnyManuallyEnteredScanField(complete)).toBe(true);
        expect(TransactionUtils.isPartiallyEnteredScanExpense(complete, true)).toBe(false);
    });

    it('holds no surface to the rule unless it actually offers the three fields', () => {
        // Splits, moved tracked expenses and test receipts carry the same flags without ever having shown them.
        expect(TransactionUtils.isPartiallyEnteredScanExpense(generateScanDraft({isAmountSet: true}), false)).toBe(false);
    });

    it('does not block a P2P Scan whose merchant is left blank', () => {
        // Given a Scan draft with the amount and date entered but no merchant (#101147)
        const transaction = generateScanDraft({isAmountSet: true, isCreatedSet: true});

        // When the destination doesn't require a merchant
        const result = TransactionUtils.isPartiallyEnteredScanExpense(transaction, true, false);

        // Then the expense isn't partially filled, while a workspace chat still requires the merchant
        expect(result).toBe(false);
        expect(TransactionUtils.isPartiallyEnteredScanExpense(transaction, true, true)).toBe(true);
    });

    it('still requires the amount and date of a P2P Scan once one field is entered', () => {
        // Given a Scan draft with only the merchant entered
        const transaction = generateScanDraft({isMerchantSet: true});

        // When the destination doesn't require a merchant
        const result = TransactionUtils.isPartiallyEnteredScanExpense(transaction, true, false);

        // Then the amount and date are still all-or-nothing
        expect(result).toBe(true);
    });
});

describe('buildOptimisticTransaction receipt state', () => {
    const receipt = {source: 'https://example.com/receipt.jpg', name: 'receipt.jpg', state: CONST.IOU.RECEIPT_STATE.SCAN_READY};

    it('keeps the receipt state the caller validated when no override is given', () => {
        const transaction = TransactionUtils.buildOptimisticTransaction({
            transactionParams: {amount: 100, currency: 'USD', reportID: '1', comment: '', created: '2023-10-01', receipt},
        });
        expect(transaction.receipt?.state).toBe(CONST.IOU.RECEIPT_STATE.SCAN_READY);
    });

    it('prefers the override so a scan the user filled in never reads as "Scanning..."', () => {
        const transaction = TransactionUtils.buildOptimisticTransaction({
            transactionParams: {amount: 100, currency: 'USD', reportID: '1', comment: '', created: '2023-10-01', receipt, receiptState: CONST.IOU.RECEIPT_STATE.OPEN},
        });
        expect(transaction.receipt?.state).toBe(CONST.IOU.RECEIPT_STATE.OPEN);
        expect(TransactionUtils.isReceiptBeingScanned(transaction)).toBe(false);
    });
});

describe('isTransactionSubmittable', () => {
    it('returns true for a transaction that is on hold', () => {
        const transaction = generateTransaction({comment: {hold: 'holdID'}});

        expect(TransactionUtils.isTransactionSubmittable(transaction, undefined, undefined, undefined, undefined, undefined, undefined)).toBe(true);
    });

    it('returns true for a transaction that is not on hold', () => {
        const transaction = generateTransaction();

        expect(TransactionUtils.isTransactionSubmittable(transaction, undefined, undefined, undefined, undefined, undefined, undefined)).toBe(true);
    });
});

describe('isCardTransactionReimbursableEditable', () => {
    it('returns true for a cash expense', () => {
        // Given a cash expense, which follows the workspace cash expense rules instead of a card feed
        const transaction = generateTransaction();

        // When checking whether the card restriction permits editing
        const isEditable = TransactionUtils.isCardTransactionReimbursableEditable(transaction);

        // Then the reimbursable value can be changed
        expect(isEditable).toBe(true);
    });

    it('returns false for an Expensify Card expense', () => {
        // Given an Expensify Card expense, which can never be reimbursable, even with a "Do Not Force" value
        const transaction = generateTransaction({managedCard: true, bank: CONST.EXPENSIFY_CARD.BANK, comment: {forceReimbursable: null}});

        // When checking whether the card restriction permits editing
        const isEditable = TransactionUtils.isCardTransactionReimbursableEditable(transaction);

        // Then the reimbursable value can't be changed
        expect(isEditable).toBe(false);
    });

    it.each([
        [null, true],
        [undefined, true],
        [true, false],
        [false, false],
    ])('uses the stamped %s value of a company card expense', (forceReimbursable, expected) => {
        // Given a company card expense stamped with the feed setting at import
        const transaction = generateTransaction({managedCard: true, comment: {forceReimbursable}});

        // When checking whether the card restriction permits editing
        const isEditable = TransactionUtils.isCardTransactionReimbursableEditable(transaction);

        // Then either boolean locks the value, while null and missing restrictions allow changes
        expect(isEditable).toBe(expected);
    });

    it('returns true for a company card expense with no comment', () => {
        // Given a company card expense with no stamped value. The current feed setting is ignored, because feed changes only affect new expenses
        const transaction = generateTransaction({managedCard: true});

        delete transaction.comment;

        // When checking whether the card restriction permits editing
        const isEditable = TransactionUtils.isCardTransactionReimbursableEditable(transaction);

        // Then the absent comment does not introduce a restriction
        expect(isEditable).toBe(true);
    });
});

describe('showSubmitBlockModal', () => {
    const mockTranslate: LocaleContextProps['translate'] = (path, ...parameters) => translateWithLocale(CONST.LOCALES.EN, path, ...parameters);

    it('shows a confirm modal explaining that a report with only held expenses cannot be submitted', () => {
        // Given a report blocked because every expense is held
        const showConfirmModal = jest.fn();

        // When showing the block modal for a Submit button
        TransactionUtils.showSubmitBlockModal(CONST.REPORT.SUBMIT_BLOCK_REASON.ALL_HELD, showConfirmModal, mockTranslate);

        // Then the modal uses the Submit copy for held expenses
        expect(showConfirmModal).toHaveBeenCalledWith({
            title: mockTranslate('iou.error.unableToSubmitReport'),
            prompt: mockTranslate('iou.error.allExpensesOnHoldDescription'),
            confirmText: mockTranslate('common.buttonConfirm'),
            shouldShowCancelButton: false,
        });
    });

    it('uses the mark as done copy for held corporate card expenses on a statement report', () => {
        // Given a statement report blocked by a held corporate card expense
        const showConfirmModal = jest.fn();

        // When showing the block modal for a Mark as done button
        TransactionUtils.showSubmitBlockModal(CONST.REPORT.SUBMIT_BLOCK_REASON.HELD_CORPORATE_CARD_ON_STATEMENT, showConfirmModal, mockTranslate, true);

        // Then the modal matches the button's Mark as done copy
        expect(showConfirmModal).toHaveBeenCalledWith({
            title: mockTranslate('iou.error.unableToMarkAsDone'),
            prompt: mockTranslate('iou.error.heldCorporateCardExpensesMarkAsDoneDescription'),
            confirmText: mockTranslate('common.buttonConfirm'),
            shouldShowCancelButton: false,
        });
    });
});

describe('shouldSplitScanFailedTransactions', () => {
    const report = {...createRandomReport(1), type: CONST.REPORT.TYPE.EXPENSE, currency: 'USD'} as Report;
    const scanFailedTransaction = generateTransaction({
        amount: 0,
        merchant: CONST.TRANSACTION.PARTIAL_TRANSACTION_MERCHANT,
        iouRequestType: CONST.IOU.REQUEST_TYPE.SCAN,
        receipt: {state: CONST.IOU.RECEIPT_STATE.SCAN_FAILED, source: 'receipt.jpg'},
    });
    const scanFailedTransactionWithAmount = generateTransaction({
        amount: -5000,
        merchant: CONST.TRANSACTION.PARTIAL_TRANSACTION_MERCHANT,
        iouRequestType: CONST.IOU.REQUEST_TYPE.SCAN,
        receipt: {state: CONST.IOU.RECEIPT_STATE.SCAN_FAILED, source: 'receipt.jpg'},
    });
    const validTransaction = generateTransaction({merchant: 'Valid merchant'});

    it('returns true when a scan-failed expense can be moved out and another expense stays behind', () => {
        expect(TransactionUtils.shouldSplitScanFailedTransactions([validTransaction, scanFailedTransaction], report)).toBe(true);
    });

    it('returns false when every expense in the report is scan-failed', () => {
        expect(TransactionUtils.shouldSplitScanFailedTransactions([scanFailedTransaction], report)).toBe(false);
    });

    it('returns false when the report has no scan-failed expense', () => {
        expect(TransactionUtils.shouldSplitScanFailedTransactions([validTransaction], report)).toBe(false);
    });

    it('returns false for an empty report', () => {
        expect(TransactionUtils.shouldSplitScanFailedTransactions([], report)).toBe(false);
    });

    it('returns false when the scan-failed expense has an amount, because the backend leaves it in the report', () => {
        expect(TransactionUtils.shouldSplitScanFailedTransactions([validTransaction, scanFailedTransactionWithAmount], report)).toBe(false);
    });
});

describe('isScanFailedTransactionMovedOnPayment', () => {
    const report = {...createRandomReport(1), type: CONST.REPORT.TYPE.EXPENSE, currency: 'USD'} as Report;
    const buildScanFailedTransaction = (values: Partial<Transaction>) =>
        generateTransaction({
            amount: 0,
            merchant: CONST.TRANSACTION.PARTIAL_TRANSACTION_MERCHANT,
            iouRequestType: CONST.IOU.REQUEST_TYPE.SCAN,
            receipt: {state: CONST.IOU.RECEIPT_STATE.SCAN_FAILED, source: 'receipt.jpg'},
            ...values,
        });

    it('returns true when both the merchant and the amount are unset', () => {
        expect(TransactionUtils.isScanFailedTransactionMovedOnPayment(buildScanFailedTransaction({}), report)).toBe(true);
    });

    it('returns false when the expense has an amount', () => {
        expect(TransactionUtils.isScanFailedTransactionMovedOnPayment(buildScanFailedTransaction({amount: -5000}), report)).toBe(false);
    });

    it('returns false when the expense has a modified amount', () => {
        expect(TransactionUtils.isScanFailedTransactionMovedOnPayment(buildScanFailedTransaction({modifiedAmount: -5000}), report)).toBe(false);
    });

    it('returns false when the expense has a merchant', () => {
        expect(TransactionUtils.isScanFailedTransactionMovedOnPayment(buildScanFailedTransaction({modifiedMerchant: 'Modified merchant'}), report)).toBe(false);
    });

    it('returns false when the scan did not fail', () => {
        expect(
            TransactionUtils.isScanFailedTransactionMovedOnPayment(buildScanFailedTransaction({receipt: {state: CONST.IOU.RECEIPT_STATE.SCAN_COMPLETE, source: 'receipt.jpg'}}), report),
        ).toBe(false);
    });
});

describe('getSelectedRouteDistance', () => {
    const routes: Routes = {
        route0: {distance: 1000, geometry: {type: 'LineString', coordinates: [[0, 0]]}},
        route1: {distance: 1500, geometry: {type: 'LineString', coordinates: [[1, 1]]}},
    };

    it('returns the selected route distance in meters when an alternate route is selected', () => {
        const transaction = generateTransaction({iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE_MAP, comment: {selectedRouteKey: 'route1'}, routes});
        expect(TransactionUtils.getSelectedRouteDistance(transaction)).toBe(1500);
    });

    it('returns the default route distance when the default route is selected or no route is selected', () => {
        const transaction = generateTransaction({iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE_MAP, comment: {selectedRouteKey: 'route0'}, routes});
        expect(TransactionUtils.getSelectedRouteDistance(transaction)).toBe(1000);
        expect(TransactionUtils.getSelectedRouteDistance(generateTransaction({iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE_MAP, routes}))).toBe(1000);
    });

    it('falls back to the default route when the selected route is no longer available', () => {
        const transaction = generateTransaction({iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE_MAP, comment: {selectedRouteKey: 'route1'}, routes: {route0: routes.route0}});
        expect(TransactionUtils.getSelectedRouteDistance(transaction)).toBe(1000);
    });

    it('returns undefined when the selected route has no distance', () => {
        const nullDistance = generateTransaction({
            iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE_MAP,
            comment: {selectedRouteKey: 'route1'},
            routes: {route1: {...routes.route1, distance: null}},
        });
        expect(TransactionUtils.getSelectedRouteDistance(nullDistance)).toBeUndefined();
    });

    it('returns undefined when the transaction has no routes', () => {
        expect(TransactionUtils.getSelectedRouteDistance(generateTransaction({iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE_MAP}))).toBeUndefined();
    });

    it('returns the selected route distance for the legacy distance request type', () => {
        const transaction = generateTransaction({iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE, comment: {selectedRouteKey: 'route1'}, routes});
        expect(TransactionUtils.getSelectedRouteDistance(transaction)).toBe(1500);
        expect(TransactionUtils.getSelectedRouteDistance(generateTransaction({iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE, routes}))).toBe(1000);
    });

    it('returns undefined for distance requests that are not map based', () => {
        const transaction = generateTransaction({iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE_MANUAL, comment: {selectedRouteKey: 'route1'}, routes});
        expect(TransactionUtils.getSelectedRouteDistance(transaction)).toBeUndefined();
        expect(TransactionUtils.getSelectedRouteDistance(undefined)).toBeUndefined();
    });

    it('returns the route distance a reused route was taken with, since it is not routed again', () => {
        // Given a draft seeded from a reused route, which carries the route distance of the expense it was reused from
        const transaction = generateTransaction({iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE_MAP, isReusedRoute: true, comment: {customUnit: {routeDistanceMeters: 1500}}});

        // When getting the distance to send for the selected route
        // Then it is the reused route's, so the backend takes the same route alternative
        expect(TransactionUtils.getSelectedRouteDistance(transaction)).toBe(1500);
    });

    it('selects the alternative a reused route was taken with when its routes are fetched', () => {
        // Given a reused route draft whose routes were fetched anyway, with the source expense on the longer alternative
        const transaction = generateTransaction({iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE_MAP, isReusedRoute: true, comment: {customUnit: {routeDistanceMeters: 1500}}, routes});

        // When getting the distance to send for the selected route
        // Then it is the alternative closest to the reused route's distance, not the primary route
        expect(TransactionUtils.getSelectedRouteDistance(transaction)).toBe(1500);
    });

    it('ignores the stored route distance of an expense that was not reused', () => {
        // Given a saved expense being moved, which carries its route distance but has no routes and wasn't reused
        const transaction = generateTransaction({iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE_MAP, comment: {customUnit: {routeDistanceMeters: 1500}}});

        // When getting the distance to send for the selected route
        // Then there is none, as before, so moving the expense doesn't change how its route is picked
        expect(TransactionUtils.getSelectedRouteDistance(transaction)).toBeUndefined();
    });
});

describe('getSelectedRouteKey', () => {
    const routes: Routes = {
        route0: {distance: 1000, geometry: {type: 'LineString', coordinates: [[0, 0]]}},
        route1: {distance: 1500, geometry: {type: 'LineString', coordinates: [[1, 1]]}},
    };

    it('returns the explicitly selected route', () => {
        const transaction = generateTransaction({comment: {selectedRouteKey: 'route1', customUnit: {routeDistanceMeters: 1000}}, routes});
        expect(TransactionUtils.getSelectedRouteKey(transaction)).toBe('route1');
    });

    it('derives the selection from the saved route distance when there is no explicit selection', () => {
        const transaction = generateTransaction({comment: {customUnit: {routeDistanceMeters: 1500}}, routes});
        expect(TransactionUtils.getSelectedRouteKey(transaction)).toBe('route1');
    });

    it('picks the closest route when the saved distance does not match exactly', () => {
        const transaction = generateTransaction({comment: {customUnit: {routeDistanceMeters: 1493.27}}, routes});
        expect(TransactionUtils.getSelectedRouteKey(transaction)).toBe('route1');
    });

    it('derives the selection from the route distance even when a manual distance override is set', () => {
        const transaction = generateTransaction({comment: {customUnit: {quantity: 42, distanceUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES, routeDistanceMeters: 1500}}, routes});
        expect(TransactionUtils.getSelectedRouteKey(transaction)).toBe('route1');
    });

    it('keeps the default route for an exact tie', () => {
        const transaction = generateTransaction({comment: {customUnit: {routeDistanceMeters: 1000}}, routes: {...routes, route1: {...routes.route1, distance: 1000}}});
        expect(TransactionUtils.getSelectedRouteKey(transaction)).toBe('route0');
    });

    it('falls back to the default route when there is nothing to derive the selection from', () => {
        expect(TransactionUtils.getSelectedRouteKey(generateTransaction({routes}))).toBe('route0');
        expect(TransactionUtils.getSelectedRouteKey(generateTransaction({comment: {customUnit: {routeDistanceMeters: 1500}}}))).toBe('route0');
        expect(TransactionUtils.getSelectedRouteKey(generateTransaction({comment: {customUnit: {routeDistanceMeters: 1500}}, routes: {route0: {...routes.route0, distance: null}}}))).toBe(
            'route0',
        );
        expect(TransactionUtils.getSelectedRouteKey(undefined)).toBe('route0');
    });
});

describe('hasManualDistanceOverride', () => {
    // 1 mi = 1609.344 m, so these are exactly 1 mi and 2 mi.
    const routes: Routes = {
        route0: {distance: 1609.344, geometry: {type: 'LineString', coordinates: [[0, 0]]}},
        route1: {distance: 3218.688, geometry: {type: 'LineString', coordinates: [[1, 1]]}},
    };
    const withQuantity = (quantity: number | null, comment: Transaction['comment'] = {}) =>
        generateTransaction({
            comment: {...comment, customUnit: {...comment?.customUnit, distanceUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES, quantity}},
            routes,
        });

    it('detects a quantity that does not match the selected route', () => {
        expect(TransactionUtils.hasManualDistanceOverride(withQuantity(50))).toBe(true);
    });

    it('does not flag a quantity that matches the primary route', () => {
        expect(TransactionUtils.hasManualDistanceOverride(withQuantity(1))).toBe(false);
    });

    it('does not flag a route-derived quantity when the re-fetched route distance drifted', () => {
        // The expense was created from a 1 mi route (`routeDistanceMeters`), but the re-fetch returned 1.01 mi for
        // the same route. The quantity still matches the creation-time distance, so it is not a manual override.
        const transaction = generateTransaction({
            comment: {customUnit: {distanceUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES, quantity: 1, routeDistanceMeters: 1609.344}},
            routes: {route0: {distance: 1625.4, geometry: {type: 'LineString', coordinates: [[0, 0]]}}},
        });
        expect(TransactionUtils.hasManualDistanceOverride(transaction)).toBe(false);
    });

    it('compares against the selected alternate route, not the primary one', () => {
        // 2 mi is route1's own distance — an alternate route selection, not an override.
        expect(TransactionUtils.hasManualDistanceOverride(withQuantity(2, {selectedRouteKey: 'route1'}))).toBe(false);
        // 1 mi matches route0, but route1 is the selected route, so it is an override of it.
        expect(TransactionUtils.hasManualDistanceOverride(withQuantity(1, {selectedRouteKey: 'route1'}))).toBe(true);
    });

    it('recovers the selection from routeDistanceMeters when the expense has no local pick', () => {
        expect(TransactionUtils.hasManualDistanceOverride(withQuantity(2, {customUnit: {routeDistanceMeters: 3218.688}}))).toBe(false);
        expect(TransactionUtils.hasManualDistanceOverride(withQuantity(50, {customUnit: {routeDistanceMeters: 3218.688}}))).toBe(true);
    });

    it('returns false when there is nothing to compare', () => {
        expect(TransactionUtils.hasManualDistanceOverride(withQuantity(null))).toBe(false);
        expect(TransactionUtils.hasManualDistanceOverride(generateTransaction({comment: {customUnit: {quantity: 50}}}))).toBe(false);
        expect(TransactionUtils.hasManualDistanceOverride(undefined)).toBe(false);
    });
});

describe('getDistanceInMeters', () => {
    const routes: Routes = {
        route0: {distance: 1000, geometry: {type: 'LineString', coordinates: [[0, 0]]}},
        route1: {distance: 1500, geometry: {type: 'LineString', coordinates: [[1, 1]]}},
    };

    it('returns the selected route distance', () => {
        const transaction = generateTransaction({comment: {selectedRouteKey: 'route1'}, routes});
        expect(TransactionUtils.getDistanceInMeters(transaction, CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES)).toBe(1500);
    });

    it('falls back to route0 when the selected route is no longer available', () => {
        const transaction = generateTransaction({comment: {selectedRouteKey: 'route1'}, routes: {route0: routes.route0}});
        expect(TransactionUtils.getDistanceInMeters(transaction, CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES)).toBe(1000);
    });

    it('falls back to routeDistanceMeters when the routes are gone and the quantity is not written yet', () => {
        const transaction = generateTransaction({
            comment: {customUnit: {quantity: 0, distanceUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES, routeDistanceMeters: 4680656}},
            routes: undefined,
        });
        expect(TransactionUtils.getDistanceInMeters(transaction, CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES)).toBe(4680656);
    });

    it('prefers the quantity over routeDistanceMeters once the quantity is written', () => {
        const transaction = generateTransaction({
            comment: {customUnit: {quantity: 10, distanceUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES, routeDistanceMeters: 4680656}},
            routes: undefined,
        });
        expect(TransactionUtils.getDistanceInMeters(transaction, CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES)).not.toBe(4680656);
    });
});

describe('getReservationNights', () => {
    const originalTimezone = process.env.TZ;

    afterEach(() => {
        process.env.TZ = originalTimezone;
    });

    it('returns 0 when the receipt has no reservation dates', () => {
        expect(TransactionUtils.getReservationNights(generateTransaction({receipt: {}}))).toBe(0);
        expect(TransactionUtils.getReservationNights(generateTransaction({receipt: {hotelReservationStartDate: '2026-03-01'}}))).toBe(0);
    });

    it('returns 0 when the reservation ends on or before it starts', () => {
        expect(TransactionUtils.getReservationNights(generateTransaction({receipt: {hotelReservationStartDate: '2026-03-06', hotelReservationEndDate: '2026-03-06'}}))).toBe(0);
        expect(TransactionUtils.getReservationNights(generateTransaction({receipt: {hotelReservationStartDate: '2026-03-06', hotelReservationEndDate: '2026-03-01'}}))).toBe(0);
    });

    it('counts the calendar days between check-in and check-out', () => {
        expect(TransactionUtils.getReservationNights(generateTransaction({receipt: {hotelReservationStartDate: '2026-03-01', hotelReservationEndDate: '2026-03-06'}}))).toBe(5);
    });

    it('counts a one-night stay that crosses a DST change west of UTC', () => {
        // Los Angeles falls back on 2026-11-01, so anchoring these dates to UTC would put check-out an hour before check-in
        process.env.TZ = 'America/Los_Angeles';
        expect(TransactionUtils.getReservationNights(generateTransaction({receipt: {hotelReservationStartDate: '2026-11-01', hotelReservationEndDate: '2026-11-02'}}))).toBe(1);
    });
});

describe('buildOptimisticTransaction distance customUnit', () => {
    const existingRateID = 'existingRateID';

    function buildManualDistanceDraft(): Transaction {
        return generateTransaction({
            iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE_MANUAL,
            comment: {customUnit: {customUnitRateID: existingRateID, quantity: 10, name: CONST.CUSTOM_UNITS.NAME_DISTANCE}},
        });
    }

    it('keeps the existing rate ID when no rate is passed in', () => {
        const existingTransaction = buildManualDistanceDraft();

        const optimisticTransaction = TransactionUtils.buildOptimisticTransaction({
            existingTransaction,
            transactionParams: {amount: 1000, currency: CONST.CURRENCY.USD, reportID: '1', comment: '', created: '2026-09-08', distance: 10},
        });

        expect(optimisticTransaction.comment?.customUnit?.customUnitRateID).toBe(existingRateID);
    });

    it('does not mutate the existing transaction customUnit', () => {
        const existingTransaction = buildManualDistanceDraft();

        const optimisticTransaction = TransactionUtils.buildOptimisticTransaction({
            existingTransaction,
            transactionParams: {amount: 1000, currency: CONST.CURRENCY.USD, reportID: '1', comment: '', created: '2026-09-08', distance: 25, customUnitRateID: 'newRateID'},
        });

        expect(optimisticTransaction.comment?.customUnit?.customUnitRateID).toBe('newRateID');
        expect(existingTransaction.comment?.customUnit?.customUnitRateID).toBe(existingRateID);
        expect(existingTransaction.comment?.customUnit?.quantity).toBe(10);
    });
});

describe('getTransactionsByID', () => {
    it('returns the transaction find would return for every ID', () => {
        // Given two transactions sharing an ID, because callers replaced transactions.find with this index and find returns the first match
        const first = {...createRandomTransaction(1), transactionID: 'shared', amount: 100};
        const duplicate = {...createRandomTransaction(2), transactionID: 'shared', amount: 200};
        const other = {...createRandomTransaction(3), transactionID: 'other'};
        const transactions = [first, duplicate, other];

        // When indexing the transactions
        const transactionsByID = TransactionUtils.getTransactionsByID(transactions);

        // Then each ID, including a missing one, gives the same transaction as find
        for (const transactionID of ['shared', 'other', 'missing']) {
            expect(transactionsByID.get(transactionID)).toBe(transactions.find((transaction) => transaction.transactionID === transactionID));
        }
        expect(transactionsByID.get('shared')?.amount).toBe(100);
    });
});

describe('removeSettledAndApprovedTransactions', () => {
    const DRAFT_ONLY_REPORT_ID = '700';

    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
        return waitForBatchedUpdates();
    });

    afterAll(() => Onyx.clear());

    it('ignores the REPORT_DRAFT collection when deciding whether an expense is still mergeable', async () => {
        // Given an open report that exists only in REPORT_DRAFT, and an expense pointing at it. Expense reports are
        // never drafts, so reading one here would mean the resolution went to the collection behind the caller's back.
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_DRAFT}${DRAFT_ONLY_REPORT_ID}`, {
            reportID: DRAFT_ONLY_REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            stateNum: CONST.REPORT.STATE_NUM.OPEN,
            statusNum: CONST.REPORT.STATUS_NUM.OPEN,
        });
        await waitForBatchedUpdates();

        // When filtering that expense down to the ones Auth's MergeTransactions command would accept
        const transaction = {...createRandomTransaction(1), transactionID: 'tx1', reportID: DRAFT_ONLY_REPORT_ID};
        const mergeable = removeSettledAndApprovedTransactions([transaction]);

        // Then the draft's open status does not make the expense mergeable: the report counts as not loaded, which Auth
        // would reject anyway, so REPORT_DRAFT can no longer let a merge through (https://github.com/Expensify/App/issues/66414)
        expect(mergeable).toEqual([]);
    });
});

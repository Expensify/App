import {beforeEach} from '@jest/globals';

import Permissions from '@libs/Permissions';
import {getTransactionViolations, hasWarningTypeViolation, isViolationDismissed} from '@libs/TransactionUtils';
import {hasVisibleViolationsForUser} from '@libs/TransactionUtils/violations';
import ViolationsUtils, {
    filterReceiptViolations,
    getIsViolationFixed,
    isHardViolationOrRateDateWarning,
    removeStaleDistanceViolations,
    syncCustomUnitOutOfPolicyViolation,
    syncCustomUnitRateOutOfDateRangeViolation,
} from '@libs/Violations/ViolationsUtils';

import CONST from '@src/CONST';
import IntlStore from '@src/languages/IntlStore';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Beta, BetaOverrides, Policy, PolicyCategories, PolicyTagLists, PolicyVendors, Report, ReportAction, Transaction, TransactionViolation} from '@src/types/onyx';
import type {SageIntacctExportConfig} from '@src/types/onyx/Policy';
import type {RuleFilterComparison, RuleFilterNode} from '@src/types/onyx/RuleFilters';
import type {TransactionCollectionDataSet} from '@src/types/onyx/Transaction';

import Onyx from 'react-native-onyx';

import createMock from '../utils/createMock';
import {convertToDisplayString, translateLocal} from '../utils/TestHelper';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

// Mock getCurrentUserEmail from Report actions
const MOCK_CURRENT_USER_EMAIL = 'test@expensify.com';
jest.mock('@libs/actions/Report', () => ({
    getCurrentUserEmail: jest.fn(() => MOCK_CURRENT_USER_EMAIL),
}));

jest.mock('@expensify/react-native-hybrid-app', () => ({
    isHybridApp: jest.fn(() => false),
}));

const categoryOutOfPolicyViolation = {
    name: CONST.VIOLATIONS.CATEGORY_OUT_OF_POLICY,
    type: CONST.VIOLATION_TYPES.VIOLATION,
    showInReview: true,
};

const restrictedCategoryViolation = {
    name: CONST.VIOLATIONS.CATEGORY_NOT_ALLOWED,
    type: CONST.VIOLATION_TYPES.VIOLATION,
    showInReview: true,
};

const missingCategoryViolation = {
    name: CONST.VIOLATIONS.MISSING_CATEGORY,
    type: CONST.VIOLATION_TYPES.VIOLATION,
    showInReview: true,
};

const futureDateViolation = {
    name: CONST.VIOLATIONS.FUTURE_DATE,
    type: CONST.VIOLATION_TYPES.VIOLATION,
    showInReview: true,
};

const receiptRequiredViolation = {
    name: CONST.VIOLATIONS.RECEIPT_REQUIRED,
    type: CONST.VIOLATION_TYPES.VIOLATION,
    showInReview: true,
    data: {
        amount: CONST.POLICY.DEFAULT_MAX_AMOUNT_NO_RECEIPT,
        currency: CONST.CURRENCY.USD,
    },
};

const categoryReceiptRequiredViolation = {
    name: CONST.VIOLATIONS.RECEIPT_REQUIRED,
    type: CONST.VIOLATION_TYPES.VIOLATION,
    showInReview: true,
    data: undefined,
};

const overLimitViolation = {
    name: CONST.VIOLATIONS.OVER_LIMIT,
    type: CONST.VIOLATION_TYPES.VIOLATION,
    showInReview: true,
    data: {
        amount: CONST.POLICY.DEFAULT_MAX_EXPENSE_AMOUNT,
        currency: CONST.CURRENCY.USD,
    },
};

const categoryOverLimitViolation = {
    name: CONST.VIOLATIONS.OVER_CATEGORY_LIMIT,
    type: CONST.VIOLATION_TYPES.VIOLATION,
    showInReview: true,
    data: {
        amount: CONST.POLICY.DEFAULT_MAX_EXPENSE_AMOUNT,
        currency: CONST.CURRENCY.USD,
    },
};

const overTripLimitViolation = {
    name: CONST.VIOLATIONS.OVER_TRIP_LIMIT,
    type: CONST.VIOLATION_TYPES.VIOLATION,
    showInReview: true,
    data: {
        amount: 400,
        currency: CONST.CURRENCY.USD,
    },
};

const categoryMissingCommentViolation = {
    name: CONST.VIOLATIONS.MISSING_COMMENT,
    type: CONST.VIOLATION_TYPES.VIOLATION,
    showInReview: true,
};

const customUnitOutOfPolicyViolation = {
    name: CONST.VIOLATIONS.CUSTOM_UNIT_OUT_OF_POLICY,
    type: CONST.VIOLATION_TYPES.VIOLATION,
};

const missingTagViolation = {
    name: CONST.VIOLATIONS.MISSING_TAG,
    type: CONST.VIOLATION_TYPES.VIOLATION,
};

const tagOutOfPolicyViolation = {
    name: CONST.VIOLATIONS.TAG_OUT_OF_POLICY,
    type: CONST.VIOLATION_TYPES.VIOLATION,
    showInReview: true,
};

const inactiveVendorViolation = {
    name: CONST.VIOLATIONS.INACTIVE_VENDOR,
    type: CONST.VIOLATION_TYPES.VIOLATION,
    showInReview: true,
};

const smartScanFailedViolation = {
    name: CONST.VIOLATIONS.SMARTSCAN_FAILED,
    type: CONST.VIOLATION_TYPES.WARNING,
};

const duplicatedTransactionViolation = {
    name: CONST.VIOLATIONS.DUPLICATED_TRANSACTION,
    type: CONST.VIOLATION_TYPES.WARNING,
};

function getTransactionViolationsFromResult(result: ReturnType<typeof ViolationsUtils.getViolationsOnyxData>) {
    if (result.onyxMethod !== Onyx.METHOD.SET) {
        throw new Error('Expected a SET transaction violation update with a value');
    }

    if (result.value === null || result.value === undefined) {
        throw new Error('Expected a SET transaction violation update with a value');
    }

    return result.value;
}

describe('getEnabledTagsByListName', () => {
    it('treats unloaded lists and lists without tags as empty and ignores inherited tags', () => {
        // Given lists in the partial shapes Onyx can hold while tags load, plus an enabled tag that is only inherited, because a loop over keys could count it by mistake
        const tags = {Travel: {name: 'Travel', enabled: false}};
        Object.setPrototypeOf(tags, {Meals: {name: 'Meals', enabled: true}});
        const lists = createMock<PolicyTagLists>({Department: {tags}, Region: {}});

        // When the lookup is built before any list has loaded and again from the partial lists
        const lookupWithoutLists = ViolationsUtils.getEnabledTagsByListName(undefined, false);
        const lookup = ViolationsUtils.getEnabledTagsByListName(lists, false);

        // Then no list counts as having an enabled tag, because a wrong true would flag expenses for a tag nobody can select
        expect(lookupWithoutLists.size).toBe(0);
        expect(lookup).toEqual(
            new Map([
                ['Department', false],
                ['Region', false],
            ]),
        );
    });

    it('skips dependent levels but still checks a single loaded list', () => {
        // Given two levels where the second depends on the first
        const department = {name: 'Department', orderWeight: 0, required: true, tags: {Sales: {name: 'Sales', enabled: true}}};
        const region = {name: 'Region', orderWeight: 1, required: true, tags: {EU: {name: 'EU', enabled: true, parentTagsFilter: '^Sales$'}}};

        // When the lookup is built for both levels and for one level alone
        const dependentLookup = ViolationsUtils.getEnabledTagsByListName({Department: department, Region: region}, true);
        const singleListLookup = ViolationsUtils.getEnabledTagsByListName({Region: region}, true);

        // Then dependent levels are left out because they are validated by their own path, while a single list still uses the lookup
        expect(dependentLookup.size).toBe(0);
        expect(singleListLookup.get('Region')).toBe(true);
    });
});

describe('getViolationsOnyxData', () => {
    let transaction: Transaction;
    let transactionViolations: TransactionViolation[];
    let policy: Policy;
    let policyTags: PolicyTagLists;
    let policyCategories: PolicyCategories;

    beforeEach(() => {
        transaction = {
            transactionID: '123',
            reportID: '1234',
            amount: 100,
            comment: {attendees: [{email: 'text@expensify.com', displayName: 'Test User', avatarUrl: ''}]},
            created: '2023-07-24 13:46:20',
            merchant: 'United Airlines',
            currency: CONST.CURRENCY.USD,
        };
        transactionViolations = [];
        policy = createMock<Policy>({requiresTag: false, requiresCategory: false});
        policyTags = {};
        policyCategories = {};
    });

    it('flags a stale selected value at a level with missing tags as out of policy', () => {
        // Given independent levels with a valid selection followed by an empty list.
        policyTags = createMock<PolicyTagLists>({
            Department: {name: 'Department', orderWeight: 0, required: false, tags: {Sales: {name: 'Sales', enabled: true}}},
            Broken: {name: 'Broken', orderWeight: 99},
        });
        transaction.tag = 'Sales:Previous selection';

        // When an expense edit recalculates violations.
        const result = ViolationsUtils.getViolationsOnyxData({
            isVendorMatchingBetaEnabled: false,
            ownerLogin: undefined,
            updatedTransaction: transaction,
            transactionViolations,
            policy,
            policyTagList: policyTags,
            policyCategories,
            hasDependentTags: false,
            isInvoiceTransaction: false,
        });

        // Then the empty map invalidates its stale selection without crashing or shifting levels.
        expect(getTransactionViolationsFromResult(result)).toContainEqual({...tagOutOfPolicyViolation, data: {tagName: 'Broken'}});
    });

    it('should return an object with correct shape and with empty transactionViolations array', () => {
        const result = ViolationsUtils.getViolationsOnyxData({
            isVendorMatchingBetaEnabled: false,
            ownerLogin: undefined,
            updatedTransaction: transaction,
            transactionViolations,
            policy,
            policyTagList: policyTags,
            policyCategories,
            hasDependentTags: false,
            isInvoiceTransaction: false,
        });

        expect(result).toEqual({
            onyxMethod: Onyx.METHOD.SET,
            key: `${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transaction.transactionID}`,
            value: transactionViolations,
        });
    });

    it('should handle multiple violations', () => {
        policy.type = 'corporate';
        policy.maxExpenseAmountNoReceipt = 25;
        transaction.amount = 100;
        transactionViolations = [
            {name: 'duplicatedTransaction', type: CONST.VIOLATION_TYPES.VIOLATION},
            {name: 'receiptRequired', type: CONST.VIOLATION_TYPES.VIOLATION},
        ];
        const result = ViolationsUtils.getViolationsOnyxData({
            isVendorMatchingBetaEnabled: false,
            ownerLogin: undefined,
            updatedTransaction: transaction,
            transactionViolations,
            policy,
            policyTagList: policyTags,
            policyCategories,
            hasDependentTags: false,
            isInvoiceTransaction: false,
        });
        expect(result.value).toEqual(expect.arrayContaining(transactionViolations));
    });

    describe('distance rate was modified', () => {
        beforeEach(() => {
            transactionViolations = [customUnitOutOfPolicyViolation];

            const customUnitRateID = 'rate_id';
            transaction.comment = {
                ...transaction.comment,
                customUnit: {
                    ...(transaction?.comment?.customUnit ?? {}),
                    customUnitRateID,
                },
            };
            policy.customUnits = {
                unitId: {
                    attributes: {unit: 'mi'},
                    customUnitID: 'unitId',
                    defaultCategory: 'Car',
                    enabled: true,
                    name: 'Distance',
                    rates: {
                        [customUnitRateID]: {
                            currency: 'USD',
                            customUnitRateID,
                            enabled: true,
                            name: 'Default Rate',
                            rate: 65.5,
                        },
                    },
                },
            };
        });

        it('should remove the customUnitOutOfPolicy violation if the modified one belongs to the policy', () => {
            const result = ViolationsUtils.getViolationsOnyxData({
                isVendorMatchingBetaEnabled: false,
                ownerLogin: undefined,
                updatedTransaction: transaction,
                transactionViolations,
                policy,
                policyTagList: policyTags,
                policyCategories,
                hasDependentTags: false,
                isInvoiceTransaction: false,
            });

            expect(result.value).not.toContainEqual(customUnitOutOfPolicyViolation);
        });

        it('should add the customUnitOutOfPolicy violation if the distance rate exists but is disabled', () => {
            const customUnitRateID = 'rate_id';
            transaction.iouRequestType = CONST.IOU.REQUEST_TYPE.DISTANCE;
            policy.customUnits = {
                unitId: {
                    attributes: {unit: 'mi'},
                    customUnitID: 'unitId',
                    defaultCategory: 'Car',
                    enabled: true,
                    name: 'Distance',
                    rates: {
                        [customUnitRateID]: {
                            currency: 'USD',
                            customUnitRateID,
                            enabled: false,
                            name: 'Default Rate',
                            rate: 65.5,
                        },
                    },
                },
            };
            const result = ViolationsUtils.getViolationsOnyxData({
                isVendorMatchingBetaEnabled: false,
                ownerLogin: undefined,
                updatedTransaction: transaction,
                transactionViolations,
                policy,
                policyTagList: policyTags,
                policyCategories,
                hasDependentTags: false,
                isInvoiceTransaction: false,
            });

            expect(result.value).toContainEqual(
                expect.objectContaining({
                    name: CONST.VIOLATIONS.CUSTOM_UNIT_OUT_OF_POLICY,
                    type: CONST.VIOLATION_TYPES.VIOLATION,
                    showInReview: true,
                }),
            );
        });

        it('should not add customUnitOutOfPolicy for an unreported distance expense with a disabled rate', () => {
            const customUnitRateID = 'rate_id';
            transaction.iouRequestType = CONST.IOU.REQUEST_TYPE.DISTANCE;
            transaction.reportID = CONST.REPORT.UNREPORTED_REPORT_ID;
            transactionViolations = [customUnitOutOfPolicyViolation];
            policy.customUnits = {
                unitId: {
                    attributes: {unit: 'mi'},
                    customUnitID: 'unitId',
                    defaultCategory: 'Car',
                    enabled: true,
                    name: 'Distance',
                    rates: {
                        [customUnitRateID]: {
                            currency: 'USD',
                            customUnitRateID,
                            enabled: false,
                            name: 'Default Rate',
                            rate: 65.5,
                        },
                    },
                },
            };
            const result = ViolationsUtils.getViolationsOnyxData({
                isVendorMatchingBetaEnabled: false,
                ownerLogin: undefined,
                updatedTransaction: transaction,
                transactionViolations,
                policy,
                policyTagList: policyTags,
                policyCategories,
                hasDependentTags: false,
                isInvoiceTransaction: false,
            });

            expect(result.value).not.toContainEqual(expect.objectContaining({name: CONST.VIOLATIONS.CUSTOM_UNIT_OUT_OF_POLICY}));
        });
    });

    describe('distance rate out of date range validation', () => {
        const customUnitRateID = 'rate_id';

        beforeEach(() => {
            transactionViolations = [];
            transaction.iouRequestType = CONST.IOU.REQUEST_TYPE.DISTANCE;
            transaction.created = '2025-06-15';
            transaction.comment = {
                ...transaction.comment,
                customUnit: {
                    ...(transaction?.comment?.customUnit ?? {}),
                    customUnitRateID,
                },
            };
            policy.customUnits = {
                unitId: {
                    attributes: {unit: 'mi'},
                    customUnitID: 'unitId',
                    defaultCategory: 'Car',
                    enabled: true,
                    name: 'Distance',
                    rates: {
                        [customUnitRateID]: {
                            currency: 'USD',
                            customUnitRateID,
                            enabled: true,
                            name: '2025 mileage',
                            rate: 65.5,
                            startDate: '2025-01-01',
                            endDate: '2025-12-31',
                        },
                    },
                },
            };
        });

        it('should add the customUnitRateOutOfDateRange violation when the expense date is outside the rate bounds', () => {
            transaction.created = '2026-06-15';

            const result = ViolationsUtils.getViolationsOnyxData({
                isVendorMatchingBetaEnabled: false,
                ownerLogin: undefined,
                updatedTransaction: transaction,
                transactionViolations,
                policy,
                policyTagList: policyTags,
                policyCategories,
                hasDependentTags: false,
                isInvoiceTransaction: false,
            });

            expect(result.value).toContainEqual(
                expect.objectContaining({
                    name: CONST.VIOLATIONS.CUSTOM_UNIT_RATE_OUT_OF_DATE_RANGE,
                    type: CONST.VIOLATION_TYPES.WARNING,
                    showInReview: true,
                    data: {
                        startDate: '2025-01-01',
                        endDate: '2025-12-31',
                    },
                }),
            );
        });

        it('should remove the customUnitRateOutOfDateRange violation when the expense date is within the rate bounds', () => {
            transactionViolations = [
                {
                    name: CONST.VIOLATIONS.CUSTOM_UNIT_RATE_OUT_OF_DATE_RANGE,
                    type: CONST.VIOLATION_TYPES.WARNING,
                    showInReview: true,
                    data: {
                        startDate: '2025-01-01',
                        endDate: '2025-12-31',
                    },
                },
            ];

            const result = ViolationsUtils.getViolationsOnyxData({
                isVendorMatchingBetaEnabled: false,
                ownerLogin: undefined,
                updatedTransaction: transaction,
                transactionViolations,
                policy,
                policyTagList: policyTags,
                policyCategories,
                hasDependentTags: false,
                isInvoiceTransaction: false,
            });

            expect(result.value).not.toContainEqual(
                expect.objectContaining({
                    name: CONST.VIOLATIONS.CUSTOM_UNIT_RATE_OUT_OF_DATE_RANGE,
                }),
            );
        });

        it('should not add the customUnitRateOutOfDateRange violation when the rate has no date bounds', () => {
            policy.customUnits = {
                unitId: {
                    attributes: {unit: 'mi'},
                    customUnitID: 'unitId',
                    defaultCategory: 'Car',
                    enabled: true,
                    name: 'Distance',
                    rates: {
                        [customUnitRateID]: {
                            currency: 'USD',
                            customUnitRateID,
                            enabled: true,
                            name: 'Default Rate',
                            rate: 65.5,
                        },
                    },
                },
            };
            transaction.created = '2026-06-15';

            const result = ViolationsUtils.getViolationsOnyxData({
                isVendorMatchingBetaEnabled: false,
                ownerLogin: undefined,
                updatedTransaction: transaction,
                transactionViolations,
                policy,
                policyTagList: policyTags,
                policyCategories,
                hasDependentTags: false,
                isInvoiceTransaction: false,
            });

            expect(result.value).not.toContainEqual(
                expect.objectContaining({
                    name: CONST.VIOLATIONS.CUSTOM_UNIT_RATE_OUT_OF_DATE_RANGE,
                }),
            );
        });

        it('should remove the customUnitRateOutOfDateRange violation when the rate is out of policy', () => {
            transactionViolations = [
                {
                    name: CONST.VIOLATIONS.CUSTOM_UNIT_RATE_OUT_OF_DATE_RANGE,
                    type: CONST.VIOLATION_TYPES.WARNING,
                    showInReview: true,
                    data: {
                        startDate: '2025-01-01',
                        endDate: '2025-12-31',
                    },
                },
            ];
            policy.customUnits = {
                unitId: {
                    attributes: {unit: 'mi'},
                    customUnitID: 'unitId',
                    defaultCategory: 'Car',
                    enabled: true,
                    name: 'Distance',
                    rates: {
                        [customUnitRateID]: {
                            currency: 'USD',
                            customUnitRateID,
                            enabled: false,
                            pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE,
                            name: '2025 mileage',
                            rate: 65.5,
                            startDate: '2025-01-01',
                            endDate: '2025-12-31',
                        },
                    },
                },
            };
            transaction.created = '2026-06-15';

            const result = ViolationsUtils.getViolationsOnyxData({
                isVendorMatchingBetaEnabled: false,
                ownerLogin: undefined,
                updatedTransaction: transaction,
                transactionViolations,
                policy,
                policyTagList: policyTags,
                policyCategories,
                hasDependentTags: false,
                isInvoiceTransaction: false,
            });

            expect(result.value).not.toContainEqual(
                expect.objectContaining({
                    name: CONST.VIOLATIONS.CUSTOM_UNIT_RATE_OUT_OF_DATE_RANGE,
                }),
            );
            expect(result.value).toContainEqual(expect.objectContaining({name: CONST.VIOLATIONS.CUSTOM_UNIT_OUT_OF_POLICY}));
        });

        it('should keep the customUnitOutOfPolicy violation when the distance rate is pending deletion', () => {
            transactionViolations = [customUnitOutOfPolicyViolation];
            policy.customUnits = {
                unitId: {
                    attributes: {unit: 'mi'},
                    customUnitID: 'unitId',
                    defaultCategory: 'Car',
                    enabled: true,
                    name: 'Distance',
                    rates: {
                        [customUnitRateID]: {
                            currency: 'USD',
                            customUnitRateID,
                            enabled: false,
                            pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE,
                            name: '2025 mileage',
                            rate: 65.5,
                        },
                    },
                },
            };

            const result = ViolationsUtils.getViolationsOnyxData({
                isVendorMatchingBetaEnabled: false,
                ownerLogin: undefined,
                updatedTransaction: transaction,
                transactionViolations,
                policy,
                policyTagList: policyTags,
                policyCategories,
                hasDependentTags: false,
                isInvoiceTransaction: false,
            });

            expect(result.value).toContainEqual(expect.objectContaining({name: CONST.VIOLATIONS.CUSTOM_UNIT_OUT_OF_POLICY}));
        });

        it('should keep the customUnitOutOfPolicy violation when the distance rate is not on the policy at all', () => {
            transactionViolations = [customUnitOutOfPolicyViolation];
            policy.customUnits = {
                unitId: {
                    attributes: {unit: 'mi'},
                    customUnitID: 'unitId',
                    defaultCategory: 'Car',
                    enabled: true,
                    name: 'Distance',
                    rates: {},
                },
            };

            const result = ViolationsUtils.getViolationsOnyxData({
                isVendorMatchingBetaEnabled: false,
                ownerLogin: undefined,
                updatedTransaction: transaction,
                transactionViolations,
                policy,
                policyTagList: policyTags,
                policyCategories,
                hasDependentTags: false,
                isInvoiceTransaction: false,
            });

            expect(result.value).toContainEqual(expect.objectContaining({name: CONST.VIOLATIONS.CUSTOM_UNIT_OUT_OF_POLICY}));
        });

        it('should add the customUnitRateOutOfDateRange violation for distance requests on self DM reports', () => {
            transaction.created = '2026-06-15';

            const result = ViolationsUtils.getViolationsOnyxData({
                isVendorMatchingBetaEnabled: false,
                ownerLogin: undefined,
                updatedTransaction: transaction,
                transactionViolations,
                policy,
                policyTagList: policyTags,
                policyCategories,
                hasDependentTags: false,
                isInvoiceTransaction: false,
                isSelfDM: true,
            });

            expect(result.value).toContainEqual(
                expect.objectContaining({
                    name: CONST.VIOLATIONS.CUSTOM_UNIT_RATE_OUT_OF_DATE_RANGE,
                    type: CONST.VIOLATION_TYPES.WARNING,
                }),
            );
        });

        it('should resolve the distance rate from its owning policy on self DM reports and not add customUnitOutOfPolicy', () => {
            transaction.created = '2026-06-15';
            transactionViolations = [customUnitOutOfPolicyViolation];
            const wrongPolicy = {...policy, customUnits: {}};

            const result = ViolationsUtils.getViolationsOnyxData({
                isVendorMatchingBetaEnabled: false,
                ownerLogin: undefined,
                updatedTransaction: transaction,
                transactionViolations,
                policy: wrongPolicy,
                policyTagList: policyTags,
                policyCategories,
                hasDependentTags: false,
                isInvoiceTransaction: false,
                isSelfDM: true,
                distanceOriginalPolicy: policy,
            });

            expect(result.value).not.toContainEqual(expect.objectContaining({name: CONST.VIOLATIONS.CUSTOM_UNIT_OUT_OF_POLICY}));
            expect(result.value).toContainEqual(
                expect.objectContaining({
                    name: CONST.VIOLATIONS.CUSTOM_UNIT_RATE_OUT_OF_DATE_RANGE,
                    type: CONST.VIOLATION_TYPES.WARNING,
                }),
            );
        });

        it('should not add customUnitOutOfPolicy for self DM distance requests when the rate cannot be resolved', () => {
            transaction.created = '2026-06-15';
            transactionViolations = [customUnitOutOfPolicyViolation];
            const wrongPolicy = {...policy, customUnits: {}};

            const result = ViolationsUtils.getViolationsOnyxData({
                isVendorMatchingBetaEnabled: false,
                ownerLogin: undefined,
                updatedTransaction: transaction,
                transactionViolations,
                policy: wrongPolicy,
                policyTagList: policyTags,
                policyCategories,
                hasDependentTags: false,
                isInvoiceTransaction: false,
                isSelfDM: true,
            });

            expect(result.value).not.toContainEqual(expect.objectContaining({name: CONST.VIOLATIONS.CUSTOM_UNIT_OUT_OF_POLICY}));
            expect(result.value).not.toContainEqual(expect.objectContaining({name: CONST.VIOLATIONS.CUSTOM_UNIT_RATE_OUT_OF_DATE_RANGE}));
        });

        it('should remove the customUnitRateOutOfDateRange violation for non-distance requests', () => {
            transactionViolations = [
                {
                    name: CONST.VIOLATIONS.CUSTOM_UNIT_RATE_OUT_OF_DATE_RANGE,
                    type: CONST.VIOLATION_TYPES.WARNING,
                    showInReview: true,
                },
            ];
            transaction.iouRequestType = CONST.IOU.REQUEST_TYPE.PER_DIEM;

            const result = ViolationsUtils.getViolationsOnyxData({
                isVendorMatchingBetaEnabled: false,
                ownerLogin: undefined,
                updatedTransaction: transaction,
                transactionViolations,
                policy,
                policyTagList: policyTags,
                policyCategories,
                hasDependentTags: false,
                isInvoiceTransaction: false,
            });

            expect(result.value).not.toContainEqual(
                expect.objectContaining({
                    name: CONST.VIOLATIONS.CUSTOM_UNIT_RATE_OUT_OF_DATE_RANGE,
                }),
            );
        });
    });

    describe('isHardViolationOrRateDateWarning', () => {
        it('returns true for violation type violations', () => {
            expect(
                isHardViolationOrRateDateWarning({
                    name: CONST.VIOLATIONS.MISSING_CATEGORY,
                    type: CONST.VIOLATION_TYPES.VIOLATION,
                }),
            ).toBe(true);
        });

        it('returns true for customUnitRateOutOfDateRange warnings', () => {
            expect(
                isHardViolationOrRateDateWarning({
                    name: CONST.VIOLATIONS.CUSTOM_UNIT_RATE_OUT_OF_DATE_RANGE,
                    type: CONST.VIOLATION_TYPES.WARNING,
                }),
            ).toBe(true);
        });

        it('returns false for other warning violations', () => {
            expect(
                isHardViolationOrRateDateWarning({
                    name: CONST.VIOLATIONS.MODIFIED_AMOUNT,
                    type: CONST.VIOLATION_TYPES.WARNING,
                }),
            ).toBe(false);
        });
    });

    describe('removeStaleDistanceViolations', () => {
        const dateRange = {name: CONST.VIOLATIONS.CUSTOM_UNIT_RATE_OUT_OF_DATE_RANGE, type: CONST.VIOLATION_TYPES.WARNING};
        const distanceAmount = {name: CONST.VIOLATIONS.MODIFIED_AMOUNT, type: CONST.VIOLATION_TYPES.WARNING, data: {type: CONST.MODIFIED_AMOUNT_VIOLATION_DATA.DISTANCE}};
        const cardAmount = {name: CONST.VIOLATIONS.MODIFIED_AMOUNT, type: CONST.VIOLATION_TYPES.WARNING, data: {type: CONST.MODIFIED_AMOUNT_VIOLATION_DATA.CARD}};
        const increasedDistance = {name: CONST.VIOLATIONS.INCREASED_DISTANCE, type: CONST.VIOLATION_TYPES.WARNING};
        const missingCategory = {name: CONST.VIOLATIONS.MISSING_CATEGORY, type: CONST.VIOLATION_TYPES.VIOLATION};
        const violations: TransactionViolation[] = [dateRange, distanceAmount, cardAmount, increasedDistance, missingCategory];

        it.each([
            ['a new rate', {hasModifiedRate: true, hasModifiedTrip: false}, [cardAmount, missingCategory]],
            ['a new trip', {hasModifiedRate: false, hasModifiedTrip: true}, [dateRange, cardAmount, missingCategory]],
            ['no distance change', {hasModifiedRate: false, hasModifiedTrip: false}, violations],
        ])('keeps only the violations %s leaves valid', (_, changes, expected) => {
            // Given a distance expense with violations about its rate, amount and distance
            // When an edit to it drops the ones it makes stale
            const result = removeStaleDistanceViolations(violations, changes);

            // Then only the violations about what changed go, and the server adds back any that still apply
            expect(result).toEqual(expected);
        });
    });

    describe('syncCustomUnitRateOutOfDateRangeViolation', () => {
        const customUnitRateID = 'rate_id';

        beforeEach(() => {
            transactionViolations = [];
            transaction.iouRequestType = CONST.IOU.REQUEST_TYPE.DISTANCE;
            transaction.created = '2026-06-15';
            transaction.comment = {
                ...transaction.comment,
                customUnit: {
                    ...(transaction?.comment?.customUnit ?? {}),
                    customUnitRateID,
                },
            };
            policy.customUnits = {
                unitId: {
                    attributes: {unit: 'mi'},
                    customUnitID: 'unitId',
                    defaultCategory: 'Car',
                    enabled: true,
                    name: 'Distance',
                    rates: {
                        [customUnitRateID]: {
                            currency: 'USD',
                            customUnitRateID,
                            enabled: true,
                            name: '2025 mileage',
                            rate: 65.5,
                            startDate: '2025-01-01',
                            endDate: '2025-12-31',
                        },
                    },
                },
            };
        });

        it('should add the customUnitRateOutOfDateRange violation when the expense date is outside the rate bounds', () => {
            const result = syncCustomUnitRateOutOfDateRangeViolation(transactionViolations, transaction, policy);

            expect(result).toContainEqual(
                expect.objectContaining({
                    name: CONST.VIOLATIONS.CUSTOM_UNIT_RATE_OUT_OF_DATE_RANGE,
                    type: CONST.VIOLATION_TYPES.WARNING,
                    data: {
                        startDate: '2025-01-01',
                        endDate: '2025-12-31',
                    },
                }),
            );
        });

        it('should remove the customUnitRateOutOfDateRange violation when the expense date is within the rate bounds', () => {
            transaction.created = '2025-06-15';
            transactionViolations = [
                {
                    name: CONST.VIOLATIONS.CUSTOM_UNIT_RATE_OUT_OF_DATE_RANGE,
                    type: CONST.VIOLATION_TYPES.WARNING,
                    showInReview: true,
                    data: {
                        startDate: '2025-01-01',
                        endDate: '2025-12-31',
                    },
                },
            ];

            const result = syncCustomUnitRateOutOfDateRangeViolation(transactionViolations, transaction, policy);

            expect(result).not.toContainEqual(
                expect.objectContaining({
                    name: CONST.VIOLATIONS.CUSTOM_UNIT_RATE_OUT_OF_DATE_RANGE,
                }),
            );
        });

        it('should update violation data when switching to a different out-of-bounds rate', () => {
            const otherRateID = 'other_rate_id';
            policy.customUnits = {
                unitId: {
                    attributes: {unit: 'mi'},
                    customUnitID: 'unitId',
                    defaultCategory: 'Car',
                    enabled: true,
                    name: 'Distance',
                    rates: {
                        [otherRateID]: {
                            currency: 'USD',
                            customUnitRateID: otherRateID,
                            enabled: true,
                            name: '2024 mileage',
                            rate: 60,
                            startDate: '2024-01-01',
                            endDate: '2024-12-31',
                        },
                    },
                },
            };
            transaction.comment = {
                ...transaction.comment,
                customUnit: {
                    ...(transaction?.comment?.customUnit ?? {}),
                    customUnitRateID: otherRateID,
                },
            };
            transactionViolations = [
                {
                    name: CONST.VIOLATIONS.CUSTOM_UNIT_RATE_OUT_OF_DATE_RANGE,
                    type: CONST.VIOLATION_TYPES.WARNING,
                    showInReview: true,
                    data: {
                        startDate: '2025-01-01',
                        endDate: '2025-12-31',
                    },
                },
            ];

            const result = syncCustomUnitRateOutOfDateRangeViolation(transactionViolations, transaction, policy);

            expect(result).toContainEqual(
                expect.objectContaining({
                    name: CONST.VIOLATIONS.CUSTOM_UNIT_RATE_OUT_OF_DATE_RANGE,
                    data: {
                        startDate: '2024-01-01',
                        endDate: '2024-12-31',
                    },
                }),
            );
        });
    });

    describe('syncCustomUnitOutOfPolicyViolation', () => {
        const customUnitRateID = 'rate_id';

        beforeEach(() => {
            transactionViolations = [];
            transaction.iouRequestType = CONST.IOU.REQUEST_TYPE.DISTANCE;
            transaction.comment = {
                ...transaction.comment,
                customUnit: {
                    ...(transaction?.comment?.customUnit ?? {}),
                    customUnitRateID,
                },
            };
            policy.customUnits = {
                unitId: {
                    attributes: {unit: 'mi'},
                    customUnitID: 'unitId',
                    defaultCategory: 'Car',
                    enabled: true,
                    name: 'Distance',
                    rates: {
                        [customUnitRateID]: {
                            currency: 'USD',
                            customUnitRateID,
                            enabled: true,
                            name: 'Default Rate',
                            rate: 65.5,
                        },
                    },
                },
            };
        });

        it('should add the customUnitOutOfPolicy violation when the distance rate is disabled', () => {
            const rate = policy.customUnits?.unitId.rates[customUnitRateID];
            if (rate) {
                rate.enabled = false;
            }

            const result = syncCustomUnitOutOfPolicyViolation(transactionViolations, transaction, policy);

            expect(result).toContainEqual(
                expect.objectContaining({
                    name: CONST.VIOLATIONS.CUSTOM_UNIT_OUT_OF_POLICY,
                    type: CONST.VIOLATION_TYPES.VIOLATION,
                    showInReview: true,
                }),
            );
        });

        it('should not add customUnitOutOfPolicy for an unreported self-DM distance expense with a disabled workspace rate', () => {
            const rate = policy.customUnits?.unitId.rates[customUnitRateID];
            if (rate) {
                rate.enabled = false;
            }
            // Self-DM Track expenses are stored unreported. Passing a boolean hid the broken report lookup.
            transaction.reportID = CONST.REPORT.UNREPORTED_REPORT_ID;

            const result = syncCustomUnitOutOfPolicyViolation(transactionViolations, transaction, policy);

            expect(result).not.toContainEqual(expect.objectContaining({name: CONST.VIOLATIONS.CUSTOM_UNIT_OUT_OF_POLICY}));
        });

        it('should keep a server customUnitOutOfPolicy violation when the resolved rate is enabled', () => {
            transactionViolations = [
                {
                    name: CONST.VIOLATIONS.CUSTOM_UNIT_OUT_OF_POLICY,
                    type: CONST.VIOLATION_TYPES.VIOLATION,
                    showInReview: true,
                },
            ];

            const result = syncCustomUnitOutOfPolicyViolation(transactionViolations, transaction, policy);

            expect(result).toContainEqual(expect.objectContaining({name: CONST.VIOLATIONS.CUSTOM_UNIT_OUT_OF_POLICY}));
        });

        it('should leave per-diem customUnitOutOfPolicy violations untouched', () => {
            transaction.iouRequestType = CONST.IOU.REQUEST_TYPE.PER_DIEM;
            transaction.comment = {
                ...transaction.comment,
                customUnit: {
                    ...(transaction?.comment?.customUnit ?? {}),
                    name: CONST.CUSTOM_UNITS.NAME_PER_DIEM_INTERNATIONAL,
                    customUnitRateID: 'per_diem_rate_id',
                },
            };
            transactionViolations = [
                {
                    name: CONST.VIOLATIONS.CUSTOM_UNIT_OUT_OF_POLICY,
                    type: CONST.VIOLATION_TYPES.VIOLATION,
                    showInReview: true,
                },
            ];

            const result = syncCustomUnitOutOfPolicyViolation(transactionViolations, transaction, policy);

            expect(result).toContainEqual(expect.objectContaining({name: CONST.VIOLATIONS.CUSTOM_UNIT_OUT_OF_POLICY}));
        });

        it('should keep customUnitOutOfPolicy for non-distance non-per-diem transactions', () => {
            transaction.iouRequestType = CONST.IOU.REQUEST_TYPE.MANUAL;
            transaction.comment = {...transaction.comment, customUnit: undefined};
            transactionViolations = [
                {
                    name: CONST.VIOLATIONS.CUSTOM_UNIT_OUT_OF_POLICY,
                    type: CONST.VIOLATION_TYPES.VIOLATION,
                    showInReview: true,
                },
            ];

            const result = syncCustomUnitOutOfPolicyViolation(transactionViolations, transaction, policy);

            expect(result).toContainEqual(expect.objectContaining({name: CONST.VIOLATIONS.CUSTOM_UNIT_OUT_OF_POLICY}));
        });

        it('should keep customUnitOutOfPolicy for a P2P rate when participants is missing', () => {
            transaction.comment = {
                ...transaction.comment,
                customUnit: {
                    ...(transaction?.comment?.customUnit ?? {}),
                    customUnitRateID: CONST.CUSTOM_UNITS.FAKE_P2P_ID,
                },
            };
            transaction.participants = undefined;
            transactionViolations = [
                {
                    name: CONST.VIOLATIONS.CUSTOM_UNIT_OUT_OF_POLICY,
                    type: CONST.VIOLATION_TYPES.VIOLATION,
                    showInReview: true,
                },
            ];

            const result = syncCustomUnitOutOfPolicyViolation(transactionViolations, transaction, policy);

            expect(result).toContainEqual(expect.objectContaining({name: CONST.VIOLATIONS.CUSTOM_UNIT_OUT_OF_POLICY}));
        });

        it('should not add customUnitOutOfPolicy when the rate cannot be resolved (Track unresolvable-rate case)', () => {
            // Self-DM / Track distance expenses often have no resolvable workspace rate.
            // Sync must not invent a false "Rate not valid" violation in that case.
            policy.customUnits = {};

            const result = syncCustomUnitOutOfPolicyViolation(transactionViolations, transaction, policy);

            expect(result).not.toContainEqual(expect.objectContaining({name: CONST.VIOLATIONS.CUSTOM_UNIT_OUT_OF_POLICY}));
        });

        it('should preserve customUnitOutOfPolicy when the workspace rate was deleted', () => {
            transactionViolations = [
                {
                    name: CONST.VIOLATIONS.CUSTOM_UNIT_OUT_OF_POLICY,
                    type: CONST.VIOLATION_TYPES.VIOLATION,
                    showInReview: true,
                },
            ];
            transaction.participants = [{accountID: 1, login: 'admin@expensify.com', isPolicyExpenseChat: true}];
            policy.customUnits = {};

            const result = syncCustomUnitOutOfPolicyViolation(transactionViolations, transaction, policy);

            expect(result).toContainEqual(expect.objectContaining({name: CONST.VIOLATIONS.CUSTOM_UNIT_OUT_OF_POLICY}));
        });

        it('should preserve customUnitOutOfPolicy for FAKE_P2P_ID on a policy expense chat', () => {
            transactionViolations = [
                {
                    name: CONST.VIOLATIONS.CUSTOM_UNIT_OUT_OF_POLICY,
                    type: CONST.VIOLATION_TYPES.VIOLATION,
                    showInReview: true,
                },
            ];
            transaction.comment = {
                ...transaction.comment,
                customUnit: {
                    ...(transaction?.comment?.customUnit ?? {}),
                    customUnitRateID: CONST.CUSTOM_UNITS.FAKE_P2P_ID,
                },
            };
            transaction.participants = [{accountID: 1, login: 'admin@expensify.com', isPolicyExpenseChat: true}];

            const result = syncCustomUnitOutOfPolicyViolation(transactionViolations, transaction, policy);

            expect(result).toContainEqual(expect.objectContaining({name: CONST.VIOLATIONS.CUSTOM_UNIT_OUT_OF_POLICY}));
        });
    });

    describe('per diem rate validation', () => {
        beforeEach(() => {
            transactionViolations = [customUnitOutOfPolicyViolation];

            const customUnitRateID = 'per_diem_rate_id';
            transaction.comment = {
                ...transaction.comment,
                customUnit: {
                    ...(transaction?.comment?.customUnit ?? {}),
                    customUnitRateID,
                },
            };
            transaction.iouRequestType = CONST.IOU.REQUEST_TYPE.PER_DIEM;
            policy.customUnits = {
                perDiemUnitId: {
                    customUnitID: 'perDiemUnitId',
                    defaultCategory: '',
                    enabled: true,
                    name: CONST.CUSTOM_UNITS.NAME_PER_DIEM_INTERNATIONAL,
                    rates: {
                        [customUnitRateID]: {
                            currency: 'USD',
                            customUnitRateID,
                            enabled: true,
                            name: 'Spain',
                            rate: 0,
                        },
                    },
                },
            };
        });

        it('should remove the customUnitOutOfPolicy violation if the per diem rate is valid for the policy', () => {
            const result = ViolationsUtils.getViolationsOnyxData({
                isVendorMatchingBetaEnabled: false,
                ownerLogin: undefined,
                updatedTransaction: transaction,
                transactionViolations,
                policy,
                policyTagList: policyTags,
                policyCategories,
                hasDependentTags: false,
                isInvoiceTransaction: false,
            });

            expect(result.value).not.toContainEqual(customUnitOutOfPolicyViolation);
        });
    });

    describe('controlPolicyViolations', () => {
        beforeEach(() => {
            policy.type = 'corporate';
            policy.outputCurrency = CONST.CURRENCY.USD;
        });

        it('should not add futureDate violation if the policy is not corporate', () => {
            transaction.created = '9999-12-31T23:59:59Z';
            policy.type = 'personal';
            const result = ViolationsUtils.getViolationsOnyxData({
                isVendorMatchingBetaEnabled: false,
                ownerLogin: undefined,
                updatedTransaction: transaction,
                transactionViolations,
                policy,
                policyTagList: policyTags,
                policyCategories,
                hasDependentTags: false,
                isInvoiceTransaction: false,
            });
            expect(result.value).toEqual(transactionViolations);
        });

        it('should add futureDate violation if the transaction has a future date and policy is corporate', () => {
            transaction.created = '9999-12-31T23:59:59Z';
            const result = ViolationsUtils.getViolationsOnyxData({
                isVendorMatchingBetaEnabled: false,
                ownerLogin: undefined,
                updatedTransaction: transaction,
                transactionViolations,
                policy,
                policyTagList: policyTags,
                policyCategories,
                hasDependentTags: false,
                isInvoiceTransaction: false,
            });
            expect(result.value).toEqual(expect.arrayContaining([futureDateViolation, ...transactionViolations]));
        });

        describe('futureDate boundary', () => {
            // The backend allows a transaction date up to NOW +14 hours, so whether "tomorrow" is a violation depends on
            // the current UTC time. The clock is pinned on each case, otherwise these pass or fail by time of day.
            afterEach(() => {
                jest.useRealTimers();
            });

            function getFutureDateResult() {
                return ViolationsUtils.getViolationsOnyxData({
                    isVendorMatchingBetaEnabled: false,
                    ownerLogin: undefined,
                    updatedTransaction: transaction,
                    transactionViolations,
                    policy,
                    policyTagList: policyTags,
                    policyCategories,
                    hasDependentTags: false,
                    isInvoiceTransaction: false,
                });
            }

            it("should not add futureDate violation for today's date", () => {
                jest.useFakeTimers();
                jest.setSystemTime(new Date('2026-08-29T02:00:00Z'));
                transaction.created = '2026-08-29';

                expect(getFutureDateResult().value).not.toContainEqual(futureDateViolation);
            });

            it('should not add futureDate violation for tomorrow when it is still within the +14 hour window', () => {
                jest.useFakeTimers();
                jest.setSystemTime(new Date('2026-08-29T20:00:00Z'));
                transaction.created = '2026-08-30';

                expect(getFutureDateResult().value).not.toContainEqual(futureDateViolation);
            });

            it('should add futureDate violation for tomorrow when it is beyond the +14 hour window', () => {
                jest.useFakeTimers();
                jest.setSystemTime(new Date('2026-08-29T02:00:00Z'));
                transaction.created = '2026-08-30';

                expect(getFutureDateResult().value).toContainEqual(futureDateViolation);
            });

            it('should add futureDate violation for a time later than the +14 hour window on the latest date', () => {
                // Given SmartScan saved today's UTC+14 date with a time that hasn't happened yet at UTC+14
                jest.useFakeTimers();
                jest.setSystemTime(new Date('2026-08-29T20:00:00Z'));
                transaction.modifiedCreated = '2026-08-30 18:11:40';

                // When the violations are calculated
                // Then the time is compared like the backend does, so the violation is added
                expect(getFutureDateResult().value).toContainEqual(futureDateViolation);
            });

            it('should not add futureDate violation for a time within the +14 hour window on the latest date', () => {
                // Given SmartScan saved today's UTC+14 date with a time that has already happened at UTC+14
                jest.useFakeTimers();
                jest.setSystemTime(new Date('2026-08-29T20:00:00Z'));
                transaction.modifiedCreated = '2026-08-30 09:30:00';

                // When the violations are calculated
                // Then the violation isn't added
                expect(getFutureDateResult().value).not.toContainEqual(futureDateViolation);
            });

            it('should add futureDate violation for a time later than the +14 hour window on the current UTC date', () => {
                // Given SmartScan saved the current UTC date with a time later than now + 14 hours
                jest.useFakeTimers();
                jest.setSystemTime(new Date('2026-08-29T02:00:00Z'));
                transaction.modifiedCreated = '2026-08-29 18:00:00';

                // When the violations are calculated
                // Then the violation is added, because the date alone is within the window and only the time is beyond it
                expect(getFutureDateResult().value).toContainEqual(futureDateViolation);
            });

            it('should not add futureDate violation for a time within the +14 hour window on the current UTC date', () => {
                // Given SmartScan saved the current UTC date with a time earlier than now + 14 hours
                jest.useFakeTimers();
                jest.setSystemTime(new Date('2026-08-29T02:00:00Z'));
                transaction.modifiedCreated = '2026-08-29 15:00:00';

                // When the violations are calculated
                // Then the violation isn't added
                expect(getFutureDateResult().value).not.toContainEqual(futureDateViolation);
            });

            it('should add futureDate violation from created when modifiedCreated is an empty string', () => {
                jest.useFakeTimers();
                jest.setSystemTime(new Date('2026-08-29T02:00:00Z'));
                transaction.created = '2026-08-31';
                transaction.modifiedCreated = '';

                expect(getFutureDateResult().value).toContainEqual(futureDateViolation);
            });
        });

        it('should remove futureDate violation if the policy is downgraded', () => {
            transaction.created = '9999-12-31T23:59:59Z';
            policy.type = 'personal';
            transactionViolations = [futureDateViolation];
            const result = ViolationsUtils.getViolationsOnyxData({
                isVendorMatchingBetaEnabled: false,
                ownerLogin: undefined,
                updatedTransaction: transaction,
                transactionViolations,
                policy,
                policyTagList: policyTags,
                policyCategories,
                hasDependentTags: false,
                isInvoiceTransaction: false,
            });
            expect(result.value).not.toContainEqual(futureDateViolation);
        });

        it('should add receiptRequired violation if the transaction has no receipt', () => {
            transaction.amount = -1000000;
            policy.maxExpenseAmountNoReceipt = 2500;
            const result = ViolationsUtils.getViolationsOnyxData({
                isVendorMatchingBetaEnabled: false,
                ownerLogin: undefined,
                updatedTransaction: transaction,
                transactionViolations,
                policy,
                policyTagList: policyTags,
                policyCategories,
                hasDependentTags: false,
                isInvoiceTransaction: false,
            });
            expect(result.value).toEqual(expect.arrayContaining([receiptRequiredViolation, ...transactionViolations]));
        });

        it('should not add receiptRequired violation if the transaction has different currency than the workspace currency', () => {
            transaction.amount = -1000000;
            transaction.modifiedCurrency = CONST.CURRENCY.CAD;
            policy.maxExpenseAmountNoReceipt = 2500;
            const result = ViolationsUtils.getViolationsOnyxData({
                isVendorMatchingBetaEnabled: false,
                ownerLogin: undefined,
                updatedTransaction: transaction,
                transactionViolations,
                policy,
                policyTagList: policyTags,
                policyCategories,
                hasDependentTags: false,
                isInvoiceTransaction: false,
            });
            expect(result.value).toEqual([]);
        });

        it('should add overLimit violation if the transaction amount is over the policy limit', () => {
            transaction.amount = -1000000;
            policy.maxExpenseAmount = 200000;
            const result = ViolationsUtils.getViolationsOnyxData({
                isVendorMatchingBetaEnabled: false,
                ownerLogin: undefined,
                updatedTransaction: transaction,
                transactionViolations,
                policy,
                policyTagList: policyTags,
                policyCategories,
                hasDependentTags: false,
                isInvoiceTransaction: false,
            });
            expect(result.value).toEqual(expect.arrayContaining([overLimitViolation, ...transactionViolations]));
        });

        it('should not add overLimit violation if the transaction currency is different from the workspace currency', () => {
            transaction.amount = -1000000;
            transaction.modifiedCurrency = CONST.CURRENCY.NZD;
            policy.maxExpenseAmount = 200000;
            const result = ViolationsUtils.getViolationsOnyxData({
                isVendorMatchingBetaEnabled: false,
                ownerLogin: undefined,
                updatedTransaction: transaction,
                transactionViolations,
                policy,
                policyTagList: policyTags,
                policyCategories,
                hasDependentTags: false,
                isInvoiceTransaction: false,
            });
            expect(result.value).toEqual([]);
        });

        it('should add itemizedReceiptRequired violation if the transaction exceeds itemized receipt threshold and has no receipt', () => {
            policy.type = CONST.POLICY.TYPE.CORPORATE;
            policy.outputCurrency = CONST.CURRENCY.USD;
            transaction.amount = -10000;
            policy.maxExpenseAmountNoItemizedReceipt = 7500;
            const result = ViolationsUtils.getViolationsOnyxData({
                isVendorMatchingBetaEnabled: false,
                ownerLogin: undefined,
                updatedTransaction: transaction,
                transactionViolations,
                policy,
                policyTagList: policyTags,
                policyCategories,
                hasDependentTags: false,
                isInvoiceTransaction: false,
            });
            const violations = getTransactionViolationsFromResult(result);
            const itemizedReceiptViolation = violations.find((v: TransactionViolation) => v.name === CONST.VIOLATIONS.ITEMIZED_RECEIPT_REQUIRED);
            expect(itemizedReceiptViolation).toBeDefined();
            expect(itemizedReceiptViolation?.type).toBe(CONST.VIOLATION_TYPES.VIOLATION);
        });

        it('should not add receiptRequired violation if the transaction has a receipt attached', () => {
            policy.type = CONST.POLICY.TYPE.CORPORATE;
            policy.outputCurrency = CONST.CURRENCY.USD;
            transaction.amount = -10000;
            transaction.receipt = {state: CONST.IOU.RECEIPT_STATE.SCAN_READY, source: 'https://example.com/receipt.jpg'};
            policy.maxExpenseAmountNoReceipt = 2500;
            const result = ViolationsUtils.getViolationsOnyxData({
                isVendorMatchingBetaEnabled: false,
                ownerLogin: undefined,
                updatedTransaction: transaction,
                transactionViolations,
                policy,
                policyTagList: policyTags,
                policyCategories,
                hasDependentTags: false,
                isInvoiceTransaction: false,
            });
            const violations = getTransactionViolationsFromResult(result);
            const foundReceiptRequiredViolation = violations.find((v: TransactionViolation) => v.name === CONST.VIOLATIONS.RECEIPT_REQUIRED);
            expect(foundReceiptRequiredViolation).toBeUndefined();
        });

        it('should not show regular receiptRequired violation when itemizedReceiptRequired applies', () => {
            policy.type = CONST.POLICY.TYPE.CORPORATE;
            policy.outputCurrency = CONST.CURRENCY.USD;
            transaction.amount = -10000;
            policy.maxExpenseAmountNoReceipt = 2500; // Regular receipt required over $25
            policy.maxExpenseAmountNoItemizedReceipt = 7500; // Itemized receipt required over $75
            const result = ViolationsUtils.getViolationsOnyxData({
                isVendorMatchingBetaEnabled: false,
                ownerLogin: undefined,
                updatedTransaction: transaction,
                transactionViolations,
                policy,
                policyTagList: policyTags,
                policyCategories,
                hasDependentTags: false,
                isInvoiceTransaction: false,
            });
            const violations = getTransactionViolationsFromResult(result);
            const receiptViolation = violations.find((v: TransactionViolation) => v.name === CONST.VIOLATIONS.RECEIPT_REQUIRED);
            const itemizedReceiptViolation = violations.find((v: TransactionViolation) => v.name === CONST.VIOLATIONS.ITEMIZED_RECEIPT_REQUIRED);
            // Should have itemized receipt violation but NOT regular receipt violation
            expect(itemizedReceiptViolation).toBeDefined();
            expect(receiptViolation).toBeUndefined();
        });

        it('should not add itemizedReceiptRequired violation if the amount is below the threshold', () => {
            policy.type = CONST.POLICY.TYPE.CORPORATE;
            policy.outputCurrency = CONST.CURRENCY.USD;
            transaction.amount = -5000;
            transaction.receipt = {state: CONST.IOU.RECEIPT_STATE.SCAN_READY, source: 'https://example.com/receipt.jpg'};
            policy.maxExpenseAmountNoItemizedReceipt = 7500;
            const result = ViolationsUtils.getViolationsOnyxData({
                isVendorMatchingBetaEnabled: false,
                ownerLogin: undefined,
                updatedTransaction: transaction,
                transactionViolations,
                policy,
                policyTagList: policyTags,
                policyCategories,
                hasDependentTags: false,
                isInvoiceTransaction: false,
            });
            const violations = getTransactionViolationsFromResult(result);
            const itemizedReceiptViolation = violations.find((v: TransactionViolation) => v.name === CONST.VIOLATIONS.ITEMIZED_RECEIPT_REQUIRED);
            expect(itemizedReceiptViolation).toBeUndefined();
        });

        it('should not add itemizedReceiptRequired violation if the transaction has different currency than the workspace currency', () => {
            policy.type = CONST.POLICY.TYPE.CORPORATE;
            policy.outputCurrency = CONST.CURRENCY.USD;
            transaction.amount = -10000;
            transaction.modifiedCurrency = CONST.CURRENCY.CAD;
            policy.maxExpenseAmountNoItemizedReceipt = 7500;
            const result = ViolationsUtils.getViolationsOnyxData({
                isVendorMatchingBetaEnabled: false,
                ownerLogin: undefined,
                updatedTransaction: transaction,
                transactionViolations,
                policy,
                policyTagList: policyTags,
                policyCategories,
                hasDependentTags: false,
                isInvoiceTransaction: false,
            });
            const violations = getTransactionViolationsFromResult(result);
            const itemizedReceiptViolation = violations.find((v: TransactionViolation) => v.name === CONST.VIOLATIONS.ITEMIZED_RECEIPT_REQUIRED);
            expect(itemizedReceiptViolation).toBeUndefined();
        });

        describe('multi-day reservations are measured against the nightly rate', () => {
            const getViolations = (): TransactionViolation[] => {
                const result = ViolationsUtils.getViolationsOnyxData({
                    isVendorMatchingBetaEnabled: false,
                    ownerLogin: undefined,
                    updatedTransaction: transaction,
                    transactionViolations,
                    policy,
                    policyTagList: policyTags,
                    policyCategories,
                    hasDependentTags: false,
                    isInvoiceTransaction: false,
                });
                return Array.isArray(result.value) ? result.value : [];
            };

            const findOverLimit = (violations: TransactionViolation[]) => violations.find((violation) => violation.name === CONST.VIOLATIONS.OVER_LIMIT);

            it('should add overLimit violation when the total amount exceeds the workspace limit, regardless of nightly average', () => {
                // 5 nights: nightly average equals the limit, but the total is 5x over it
                transaction.amount = -1000000;
                transaction.receipt = {
                    hotelReservationStartDate: '2026-03-01',
                    hotelReservationEndDate: '2026-03-06',
                };
                policy.maxExpenseAmount = 200000;

                expect(findOverLimit(getViolations())).toBeDefined();
            });

            it('should add overLimit violation for a one-night stay over the limit without a night count', () => {
                transaction.amount = -200001;
                transaction.receipt = {
                    hotelReservationStartDate: '2026-03-01',
                    hotelReservationEndDate: '2026-03-02',
                };
                policy.maxExpenseAmount = 200000;

                const overLimit = findOverLimit(getViolations());
                expect(overLimit).toBeDefined();
                expect(overLimit?.data?.nights).toBeUndefined();
            });

            it('should flag the full amount and omit the night count when the receipt has no reservation dates', () => {
                transaction.amount = -1000000;
                policy.maxExpenseAmount = 200000;

                const overLimit = findOverLimit(getViolations());
                expect(overLimit).toBeDefined();
                expect(overLimit?.data?.nights).toBeUndefined();
            });

            it('should flag the full amount when only one of the two reservation dates is present', () => {
                transaction.amount = -1000000;
                transaction.receipt = {
                    hotelReservationStartDate: '2026-03-01',
                };
                policy.maxExpenseAmount = 200000;

                const overLimit = findOverLimit(getViolations());
                expect(overLimit).toBeDefined();
                expect(overLimit?.data?.nights).toBeUndefined();
            });

            it('should flag the full amount when the reservation ends on or before it starts', () => {
                transaction.amount = -1000000;
                policy.maxExpenseAmount = 200000;

                transaction.receipt = {
                    hotelReservationStartDate: '2026-03-06',
                    hotelReservationEndDate: '2026-03-06',
                };
                const sameDay = findOverLimit(getViolations());
                expect(sameDay).toBeDefined();
                expect(sameDay?.data?.nights).toBeUndefined();

                transaction.receipt = {
                    hotelReservationStartDate: '2026-03-06',
                    hotelReservationEndDate: '2026-03-01',
                };
                const inverted = findOverLimit(getViolations());
                expect(inverted).toBeDefined();
                expect(inverted?.data?.nights).toBeUndefined();
            });

            it('should keep using the full amount for the receipt-required threshold', () => {
                // 5 nights, so the nightly average (200000) is under the threshold while the total (1000000) is over it
                transaction.amount = -1000000;
                transaction.receipt = {
                    hotelReservationStartDate: '2026-03-01',
                    hotelReservationEndDate: '2026-03-06',
                };
                policy.maxExpenseAmountNoReceipt = 500000;

                expect(getViolations().find((violation) => violation.name === CONST.VIOLATIONS.RECEIPT_REQUIRED)).toBeDefined();
            });

            it('should keep using the full amount for the itemized-receipt-required threshold', () => {
                // Same 5-night stay: the nightly average is under the threshold, the total is over it
                transaction.amount = -1000000;
                transaction.receipt = {
                    hotelReservationStartDate: '2026-03-01',
                    hotelReservationEndDate: '2026-03-06',
                };
                policy.maxExpenseAmountNoItemizedReceipt = 500000;

                expect(getViolations().find((violation) => violation.name === CONST.VIOLATIONS.ITEMIZED_RECEIPT_REQUIRED)).toBeDefined();
            });
        });

        describe('multi-day reservations are measured against the category nightly rate', () => {
            const getViolations = (): TransactionViolation[] => {
                const result = ViolationsUtils.getViolationsOnyxData({
                    isVendorMatchingBetaEnabled: false,
                    ownerLogin: undefined,
                    updatedTransaction: transaction,
                    transactionViolations,
                    policy,
                    policyTagList: policyTags,
                    policyCategories,
                    hasDependentTags: false,
                    isInvoiceTransaction: false,
                });
                return Array.isArray(result.value) ? result.value : [];
            };

            const findCategoryOverLimit = (violations: TransactionViolation[]) => violations.find((violation) => violation.name === CONST.VIOLATIONS.OVER_CATEGORY_LIMIT);

            beforeEach(() => {
                transaction.category = 'Hotel';
                policyCategories = {
                    Hotel: {
                        name: 'Hotel',
                        enabled: true,
                        maxExpenseAmount: 150000,
                    },
                };
            });

            it('should add overCategoryLimit violation when the nightly rate exceeds the category limit', () => {
                // 5 nights: nightly average (200000) exceeds category limit (150000)
                transaction.amount = -1000000;
                transaction.receipt = {
                    hotelReservationStartDate: '2026-03-01',
                    hotelReservationEndDate: '2026-03-06',
                };

                const violation = findCategoryOverLimit(getViolations());
                expect(violation).toBeDefined();
                expect(violation?.data?.nights).toBe(5);
            });

            it('should not add overCategoryLimit violation when the nightly rate is within the category limit', () => {
                // 5 nights: nightly average (120000) is under category limit (150000), even though total (600000) exceeds it
                transaction.amount = -600000;
                transaction.receipt = {
                    hotelReservationStartDate: '2026-03-01',
                    hotelReservationEndDate: '2026-03-06',
                };

                expect(findCategoryOverLimit(getViolations())).toBeUndefined();
            });

            it('should flag the full amount and omit the night count when the receipt has no reservation dates', () => {
                // No hotel dates: full amount (200000) is compared, exceeds category limit (150000)
                transaction.amount = -200000;

                const violation = findCategoryOverLimit(getViolations());
                expect(violation).toBeDefined();
                expect(violation?.data?.nights).toBeUndefined();
            });

            it('should replace a stale overCategoryLimit violation when the night count changes', () => {
                // Existing violation recorded 3 nights; receipt now reflects a 5-night stay
                transactionViolations = [
                    {
                        name: CONST.VIOLATIONS.OVER_CATEGORY_LIMIT,
                        type: CONST.VIOLATION_TYPES.VIOLATION,
                        showInReview: true,
                        data: {amount: 150000, currency: CONST.CURRENCY.USD, nights: 3},
                    },
                ];
                transaction.amount = -1000000;
                transaction.receipt = {
                    hotelReservationStartDate: '2026-03-01',
                    hotelReservationEndDate: '2026-03-06',
                };

                const violations = getViolations();
                const violation = findCategoryOverLimit(violations);
                expect(violation).toBeDefined();
                expect(violation?.data?.nights).toBe(5);
                expect(violations.filter((v) => v.name === CONST.VIOLATIONS.OVER_CATEGORY_LIMIT)).toHaveLength(1);
            });
        });
    });

    describe('policyCategoryRules', () => {
        beforeEach(() => {
            policy.type = CONST.POLICY.TYPE.CORPORATE;
            policy.outputCurrency = CONST.CURRENCY.USD;
            policyCategories = {
                Food: {
                    name: 'Food',
                    enabled: true,
                    areCommentsRequired: true,
                    maxAmountNoReceipt: 0,
                    maxExpenseAmount: CONST.POLICY.DEFAULT_MAX_EXPENSE_AMOUNT,
                },
            };
            transaction.category = 'Food';
            transaction.amount = -CONST.POLICY.DEFAULT_MAX_EXPENSE_AMOUNT - 1;
            transaction.comment = {comment: ''};
        });

        it('should add category specific violations', () => {
            policy.areRulesEnabled = true;
            const result = ViolationsUtils.getViolationsOnyxData({
                isVendorMatchingBetaEnabled: false,
                ownerLogin: undefined,
                updatedTransaction: transaction,
                transactionViolations,
                policy,
                policyTagList: policyTags,
                policyCategories,
                hasDependentTags: false,
                isInvoiceTransaction: false,
            });
            expect(result.value).toEqual(expect.arrayContaining([categoryOverLimitViolation, categoryReceiptRequiredViolation, categoryMissingCommentViolation, ...transactionViolations]));
        });

        it('should add category-level itemizedReceiptRequired violation when category is set to always', () => {
            policyCategories.Food.maxAmountNoItemizedReceipt = 0; // Category set to "Always"
            transaction.amount = -10000;
            const result = ViolationsUtils.getViolationsOnyxData({
                isVendorMatchingBetaEnabled: false,
                ownerLogin: undefined,
                updatedTransaction: transaction,
                transactionViolations,
                policy,
                policyTagList: policyTags,
                policyCategories,
                hasDependentTags: false,
                isInvoiceTransaction: false,
            });
            const violations = getTransactionViolationsFromResult(result);
            const itemizedReceiptViolation = violations.find((v: TransactionViolation) => v.name === CONST.VIOLATIONS.ITEMIZED_RECEIPT_REQUIRED);
            expect(itemizedReceiptViolation).toBeDefined();
            expect(itemizedReceiptViolation?.data).toBeUndefined(); // Category-level violations don't have data
        });

        it('should not add itemizedReceiptRequired violation when category is set to never', () => {
            policy.maxExpenseAmountNoItemizedReceipt = 7500; // Policy requires itemized receipt over $75
            policyCategories.Food.maxAmountNoItemizedReceipt = CONST.DISABLED_MAX_EXPENSE_VALUE; // Category set to "Never"
            transaction.amount = -10000; // $100 expense - would trigger policy-level but category overrides
            const result = ViolationsUtils.getViolationsOnyxData({
                isVendorMatchingBetaEnabled: false,
                ownerLogin: undefined,
                updatedTransaction: transaction,
                transactionViolations,
                policy,
                policyTagList: policyTags,
                policyCategories,
                hasDependentTags: false,
                isInvoiceTransaction: false,
            });
            const violations = getTransactionViolationsFromResult(result);
            const itemizedReceiptViolation = violations.find((v: TransactionViolation) => v.name === CONST.VIOLATIONS.ITEMIZED_RECEIPT_REQUIRED);
            expect(itemizedReceiptViolation).toBeUndefined(); // Category "Never" should override policy
        });

        it('should use policy-level threshold when category is set to default', () => {
            policy.maxExpenseAmountNoItemizedReceipt = 7500; // Policy requires itemized receipt over $75
            // policyCategories.Food.maxAmountNoItemizedReceipt is undefined (Default - follow policy)
            transaction.amount = -10000; // $100 expense - exceeds policy threshold
            const result = ViolationsUtils.getViolationsOnyxData({
                isVendorMatchingBetaEnabled: false,
                ownerLogin: undefined,
                updatedTransaction: transaction,
                transactionViolations,
                policy,
                policyTagList: policyTags,
                policyCategories,
                hasDependentTags: false,
                isInvoiceTransaction: false,
            });
            const violations = getTransactionViolationsFromResult(result);
            const itemizedReceiptViolation = violations.find((v: TransactionViolation) => v.name === CONST.VIOLATIONS.ITEMIZED_RECEIPT_REQUIRED);
            expect(itemizedReceiptViolation).toBeDefined(); // Should follow policy threshold
        });

        it('should add receiptRequired when itemizedReceiptRequired existed but category changed to never require itemized', () => {
            // Given a transaction that previously had an itemizedReceiptRequired violation because the policy requires itemized receipts
            policy.maxExpenseAmountNoReceipt = 100; // $1.00
            policy.maxExpenseAmountNoItemizedReceipt = 100; // $1.00
            policyCategories.Food.maxAmountNoReceipt = undefined;
            policyCategories.Food.maxAmountNoItemizedReceipt = CONST.DISABLED_MAX_EXPENSE_VALUE;
            transaction.amount = -300; // $3.00
            const existingViolations: TransactionViolation[] = [{name: CONST.VIOLATIONS.ITEMIZED_RECEIPT_REQUIRED, type: CONST.VIOLATION_TYPES.VIOLATION, showInReview: true}];

            // When the category is changed to "never require itemized receipt"
            const result = ViolationsUtils.getViolationsOnyxData({
                isVendorMatchingBetaEnabled: false,
                ownerLogin: undefined,
                updatedTransaction: transaction,
                transactionViolations: existingViolations,
                policy,
                policyTagList: policyTags,
                policyCategories,
                hasDependentTags: false,
                isInvoiceTransaction: false,
            });
            const violations = getTransactionViolationsFromResult(result);

            // Then the itemized violation should be removed and replaced with receiptRequired because the policy still requires receipts
            const itemizedViolation = violations.find((v: TransactionViolation) => v.name === CONST.VIOLATIONS.ITEMIZED_RECEIPT_REQUIRED);
            const receiptViolation = violations.find((v: TransactionViolation) => v.name === CONST.VIOLATIONS.RECEIPT_REQUIRED);
            expect(itemizedViolation).toBeUndefined();
            expect(receiptViolation).toBeDefined();
        });

        it('should update itemizedReceiptRequired violation data when threshold changes', () => {
            // Given a transaction with an existing itemizedReceiptRequired violation that has stale threshold data
            policy.maxExpenseAmountNoItemizedReceipt = 7500; // $75.00
            transaction.amount = -10000; // $100.00
            const existingViolations: TransactionViolation[] = [
                {name: CONST.VIOLATIONS.ITEMIZED_RECEIPT_REQUIRED, type: CONST.VIOLATION_TYPES.VIOLATION, showInReview: true, data: {amount: 5000, currency: CONST.CURRENCY.USD}},
            ];

            // When violations are recalculated after the policy threshold changed
            const result = ViolationsUtils.getViolationsOnyxData({
                isVendorMatchingBetaEnabled: false,
                ownerLogin: undefined,
                updatedTransaction: transaction,
                transactionViolations: existingViolations,
                policy,
                policyTagList: policyTags,
                policyCategories,
                hasDependentTags: false,
                isInvoiceTransaction: false,
            });
            const violations = getTransactionViolationsFromResult(result);

            // Then the violation should have updated threshold data to reflect the current policy settings
            const itemizedViolation = violations.find((v: TransactionViolation) => v.name === CONST.VIOLATIONS.ITEMIZED_RECEIPT_REQUIRED);
            expect(itemizedViolation).toBeDefined();
            expect(itemizedViolation?.data?.amount).toBe(7500);
            expect(itemizedViolation?.data?.currency).toBe(CONST.CURRENCY.USD);
            expect(itemizedViolation?.data?.amount).not.toBe(5000);
        });

        it('should replace receiptRequired with itemizedReceiptRequired when category changes to always require itemized', () => {
            // Given a transaction with a receiptRequired violation from the policy threshold
            policy.maxExpenseAmountNoReceipt = 2500; // $25.00
            policyCategories.Food.maxAmountNoReceipt = undefined;
            policyCategories.Food.maxAmountNoItemizedReceipt = 0;
            transaction.amount = -5000; // $50.00
            const existingViolations: TransactionViolation[] = [{name: CONST.VIOLATIONS.RECEIPT_REQUIRED, type: CONST.VIOLATION_TYPES.VIOLATION, showInReview: true}];

            // When the category is changed to "always require itemized receipts"
            const result = ViolationsUtils.getViolationsOnyxData({
                isVendorMatchingBetaEnabled: false,
                ownerLogin: undefined,
                updatedTransaction: transaction,
                transactionViolations: existingViolations,
                policy,
                policyTagList: policyTags,
                policyCategories,
                hasDependentTags: false,
                isInvoiceTransaction: false,
            });
            const violations = getTransactionViolationsFromResult(result);

            // Then itemized should supersede receipt because itemized is more restrictive
            const receiptViolation = violations.find((v: TransactionViolation) => v.name === CONST.VIOLATIONS.RECEIPT_REQUIRED);
            const itemizedViolation = violations.find((v: TransactionViolation) => v.name === CONST.VIOLATIONS.ITEMIZED_RECEIPT_REQUIRED);
            expect(receiptViolation).toBeUndefined();
            expect(itemizedViolation).toBeDefined();
        });

        it('should remove both violations when category is set to never for both receipt and itemized', () => {
            // Given a transaction with an itemizedReceiptRequired violation from the policy
            policy.maxExpenseAmountNoReceipt = 100; // $1.00
            policy.maxExpenseAmountNoItemizedReceipt = 100; // $1.00
            policyCategories.Food.maxAmountNoReceipt = CONST.DISABLED_MAX_EXPENSE_VALUE;
            policyCategories.Food.maxAmountNoItemizedReceipt = CONST.DISABLED_MAX_EXPENSE_VALUE;
            transaction.amount = -10000; // $100.00
            const existingViolations: TransactionViolation[] = [{name: CONST.VIOLATIONS.ITEMIZED_RECEIPT_REQUIRED, type: CONST.VIOLATION_TYPES.VIOLATION, showInReview: true}];

            // When the category is set to "never" for both receipt types
            const result = ViolationsUtils.getViolationsOnyxData({
                isVendorMatchingBetaEnabled: false,
                ownerLogin: undefined,
                updatedTransaction: transaction,
                transactionViolations: existingViolations,
                policy,
                policyTagList: policyTags,
                policyCategories,
                hasDependentTags: false,
                isInvoiceTransaction: false,
            });
            const violations = getTransactionViolationsFromResult(result);

            // Then no receipt violations should exist because category overrides take precedence over policy settings
            const itemizedViolation = violations.find((v: TransactionViolation) => v.name === CONST.VIOLATIONS.ITEMIZED_RECEIPT_REQUIRED);
            const receiptViolation = violations.find((v: TransactionViolation) => v.name === CONST.VIOLATIONS.RECEIPT_REQUIRED);
            expect(itemizedViolation).toBeUndefined();
            expect(receiptViolation).toBeUndefined();
        });
    });

    describe('policyRequiresCategories', () => {
        beforeEach(() => {
            policy.requiresCategory = true;
            policyCategories = {Food: {name: 'Food', unencodedName: '', enabled: true, areCommentsRequired: false, externalID: '1234', origin: '12345'}};
            transaction.category = 'Food';
            transaction.amount = 100;
        });

        it('should add missingCategory violation if no category is included', () => {
            transaction.category = undefined;
            const result = ViolationsUtils.getViolationsOnyxData({
                isVendorMatchingBetaEnabled: false,
                ownerLogin: undefined,
                updatedTransaction: transaction,
                transactionViolations,
                policy,
                policyTagList: policyTags,
                policyCategories,
                hasDependentTags: false,
                isInvoiceTransaction: false,
            });
            expect(result.value).toEqual(expect.arrayContaining([missingCategoryViolation, ...transactionViolations]));
        });

        it('should add categoryOutOfPolicy violation when category is not in policy', () => {
            transaction.category = 'Bananas';
            const result = ViolationsUtils.getViolationsOnyxData({
                isVendorMatchingBetaEnabled: false,
                ownerLogin: undefined,
                updatedTransaction: transaction,
                transactionViolations,
                policy,
                policyTagList: policyTags,
                policyCategories,
                hasDependentTags: false,
                isInvoiceTransaction: false,
            });
            expect(result.value).toEqual(expect.arrayContaining([categoryOutOfPolicyViolation, ...transactionViolations]));
        });

        it('should remove the categoryNotAllowed violation when the owner can use the new category', () => {
            // Given an expense with categoryNotAllowed, recoded to a category the owner can see
            const ownerAccountID = 1;
            policyCategories = {Food: {name: 'Food', enabled: true, visibleTo: {[ownerAccountID]: true}}};
            const iouReport = createMock<Report>({reportID: '1234', type: CONST.REPORT.TYPE.EXPENSE, ownerAccountID});

            // When the violations are recalculated
            const result = ViolationsUtils.getViolationsOnyxData({
                isVendorMatchingBetaEnabled: false,
                ownerLogin: undefined,
                updatedTransaction: transaction,
                transactionViolations: [restrictedCategoryViolation],
                policy,
                policyTagList: policyTags,
                policyCategories,
                hasDependentTags: false,
                isInvoiceTransaction: false,
                iouReport,
            });

            // Then the violation is removed
            expect(result.value).not.toContainEqual(restrictedCategoryViolation);
        });

        it.each([
            [false, ''],
            [false, undefined],
            [false, CONST.SEARCH.CATEGORY_DEFAULT_VALUE],
            [false, CONST.SEARCH.CATEGORY_EMPTY_VALUE],
            [true, ''],
            [true, undefined],
            [true, CONST.SEARCH.CATEGORY_DEFAULT_VALUE],
            [true, CONST.SEARCH.CATEGORY_EMPTY_VALUE],
        ])('should clear categoryNotAllowed when requiresCategory is %s and category is %s', (requiresCategory, category) => {
            // Given an expense with a restricted category warning and no owner account ID available
            policy.requiresCategory = requiresCategory;
            transaction.category = category;

            // When the category is cleared, its restriction no longer applies
            const result = ViolationsUtils.getViolationsOnyxData({
                isVendorMatchingBetaEnabled: false,
                ownerLogin: undefined,
                updatedTransaction: transaction,
                transactionViolations: [restrictedCategoryViolation],
                policy,
                policyTagList: policyTags,
                policyCategories,
                hasDependentTags: false,
                isInvoiceTransaction: false,
            });

            // Then only the required category warning depends on the policy setting
            expect(result.value).not.toContainEqual(restrictedCategoryViolation);
            if (requiresCategory) {
                expect(result.value).toContainEqual(missingCategoryViolation);
            } else {
                expect(result.value).not.toContainEqual(missingCategoryViolation);
            }
        });

        it('should keep the categoryNotAllowed violation when the owner still cannot use the category', () => {
            // Given an expense with categoryNotAllowed, coded to a category only another member can see
            const ownerAccountID = 1;
            const otherAccountID = 2;
            policyCategories = {Food: {name: 'Food', enabled: true, visibleTo: {[otherAccountID]: true}}};
            const iouReport = createMock<Report>({reportID: '1234', type: CONST.REPORT.TYPE.EXPENSE, ownerAccountID});

            // When the violations are recalculated
            const result = ViolationsUtils.getViolationsOnyxData({
                isVendorMatchingBetaEnabled: false,
                ownerLogin: undefined,
                updatedTransaction: transaction,
                transactionViolations: [restrictedCategoryViolation],
                policy,
                policyTagList: policyTags,
                policyCategories,
                hasDependentTags: false,
                isInvoiceTransaction: false,
                iouReport,
            });

            // Then the violation stays
            expect(result.value).toContainEqual(restrictedCategoryViolation);
        });

        it('should not include a categoryOutOfPolicy violation when category is in policy', () => {
            const result = ViolationsUtils.getViolationsOnyxData({
                isVendorMatchingBetaEnabled: false,
                ownerLogin: undefined,
                updatedTransaction: transaction,
                transactionViolations,
                policy,
                policyTagList: policyTags,
                policyCategories,
                hasDependentTags: false,
                isInvoiceTransaction: false,
            });
            expect(result.value).not.toContainEqual(categoryOutOfPolicyViolation);
        });

        it('should not add a category violation when the transaction is scanning', () => {
            const partialTransaction = {
                ...transaction,
                amount: 0,
                merchant: CONST.TRANSACTION.PARTIAL_TRANSACTION_MERCHANT,
                category: undefined,
                receipt: {state: CONST.IOU.RECEIPT_STATE.SCANNING},
            };
            const result = ViolationsUtils.getViolationsOnyxData({
                isVendorMatchingBetaEnabled: false,
                ownerLogin: undefined,
                updatedTransaction: partialTransaction,
                transactionViolations,
                policy,
                policyTagList: policyTags,
                policyCategories,
                hasDependentTags: false,
                isInvoiceTransaction: false,
            });
            expect(result.value).not.toContainEqual(missingCategoryViolation);
        });

        it('should not add categoryOutOfPolicy violation when category is Uncategorized', () => {
            transaction.category = 'Uncategorized';
            const result = ViolationsUtils.getViolationsOnyxData({
                isVendorMatchingBetaEnabled: false,
                ownerLogin: undefined,
                updatedTransaction: transaction,
                transactionViolations,
                policy,
                policyTagList: policyTags,
                policyCategories,
                hasDependentTags: false,
                isInvoiceTransaction: false,
            });
            expect(result.value).not.toContainEqual(categoryOutOfPolicyViolation);
        });

        it('should add missingCategory violation when category is the Uncategorized placeholder and categories are required', () => {
            transaction.category = CONST.SEARCH.CATEGORY_DEFAULT_VALUE;
            const result = ViolationsUtils.getViolationsOnyxData({
                isVendorMatchingBetaEnabled: false,
                updatedTransaction: transaction,
                transactionViolations,
                policy,
                policyTagList: policyTags,
                policyCategories,
                hasDependentTags: false,
                isInvoiceTransaction: false,
                ownerLogin: undefined,
            });
            expect(result.value).toEqual(expect.arrayContaining([missingCategoryViolation, ...transactionViolations]));
        });

        it('should not add categoryOutOfPolicy violation when category is none', () => {
            transaction.category = 'none';
            const result = ViolationsUtils.getViolationsOnyxData({
                isVendorMatchingBetaEnabled: false,
                ownerLogin: undefined,
                updatedTransaction: transaction,
                transactionViolations,
                policy,
                policyTagList: policyTags,
                policyCategories,
                hasDependentTags: false,
                isInvoiceTransaction: false,
            });
            expect(result.value).not.toContainEqual(categoryOutOfPolicyViolation);
        });

        it('should add categoryOutOfPolicy violation to existing violations if they exist', () => {
            transaction.category = 'Bananas';
            transaction.amount = 1000000;
            transactionViolations = [{name: 'duplicatedTransaction', type: CONST.VIOLATION_TYPES.VIOLATION}];

            const result = ViolationsUtils.getViolationsOnyxData({
                isVendorMatchingBetaEnabled: false,
                ownerLogin: undefined,
                updatedTransaction: transaction,
                transactionViolations,
                policy,
                policyTagList: policyTags,
                policyCategories,
                hasDependentTags: false,
                isInvoiceTransaction: false,
            });

            expect(result.value).toEqual(expect.arrayContaining([categoryOutOfPolicyViolation, ...transactionViolations]));
        });

        it('should add missingCategory violation to existing violations if they exist', () => {
            transaction.category = undefined;
            transaction.amount = 1000000;
            transactionViolations = [{name: 'duplicatedTransaction', type: CONST.VIOLATION_TYPES.VIOLATION}];

            const result = ViolationsUtils.getViolationsOnyxData({
                isVendorMatchingBetaEnabled: false,
                ownerLogin: undefined,
                updatedTransaction: transaction,
                transactionViolations,
                policy,
                policyTagList: policyTags,
                policyCategories,
                hasDependentTags: false,
                isInvoiceTransaction: false,
            });

            expect(result.value).toEqual(expect.arrayContaining([missingCategoryViolation, ...transactionViolations]));
        });

        it('should keep other violations while adding smartscanFailed for smart scan failed transactions', () => {
            const partialTransaction = {
                ...transaction,
                amount: 0,
                merchant: CONST.TRANSACTION.PARTIAL_TRANSACTION_MERCHANT,
                category: undefined,
                iouRequestType: CONST.IOU.REQUEST_TYPE.SCAN,
                receipt: {state: CONST.IOU.RECEIPT_STATE.SCAN_FAILED},
            };
            const iouReport = {reportID: '1234', type: CONST.REPORT.TYPE.EXPENSE} as Report;
            const result = ViolationsUtils.getViolationsOnyxData({
                isVendorMatchingBetaEnabled: false,
                ownerLogin: undefined,
                updatedTransaction: partialTransaction,
                transactionViolations,
                policy,
                policyTagList: policyTags,
                policyCategories,
                hasDependentTags: false,
                isInvoiceTransaction: false,
                isSelfDM: false,
                iouReport,
            });
            expect(result.value).toEqual(
                expect.arrayContaining([{name: CONST.VIOLATIONS.SMARTSCAN_FAILED, type: CONST.VIOLATION_TYPES.WARNING, showInReview: true}, missingCategoryViolation]),
            );
        });

        it('should not add smartscanFailed when scan failed but required fields are filled', () => {
            const transactionWithEnteredDetails = {
                ...transaction,
                amount: 10000,
                merchant: 'Coffee Shop',
                iouRequestType: CONST.IOU.REQUEST_TYPE.SCAN,
                receipt: {state: CONST.IOU.RECEIPT_STATE.SCAN_FAILED},
            };
            const result = ViolationsUtils.getViolationsOnyxData({
                isVendorMatchingBetaEnabled: false,
                ownerLogin: undefined,
                updatedTransaction: transactionWithEnteredDetails,
                transactionViolations,
                policy,
                policyTagList: policyTags,
                policyCategories,
                hasDependentTags: false,
                isInvoiceTransaction: false,
            });
            expect(result.value).not.toContainEqual(expect.objectContaining({name: CONST.VIOLATIONS.SMARTSCAN_FAILED}));
        });

        it('should not add smartscanFailed when scan failed but modified fields are filled (amount and merchant)', () => {
            const transactionWithModifiedDetails = {
                ...transaction,
                amount: 0,
                modifiedAmount: 12345,
                merchant: '',
                modifiedMerchant: 'Manual Merchant',
                iouRequestType: CONST.IOU.REQUEST_TYPE.SCAN,
                receipt: {state: CONST.IOU.RECEIPT_STATE.SCAN_FAILED},
            };
            const result = ViolationsUtils.getViolationsOnyxData({
                isVendorMatchingBetaEnabled: false,
                ownerLogin: undefined,
                updatedTransaction: createMock<Transaction>(transactionWithModifiedDetails),
                transactionViolations,
                policy,
                policyTagList: policyTags,
                policyCategories,
                hasDependentTags: false,
                isInvoiceTransaction: false,
            });
            expect(result.value).not.toContainEqual(expect.objectContaining({name: CONST.VIOLATIONS.SMARTSCAN_FAILED}));
        });
    });

    describe('policy does not require Categories', () => {
        beforeEach(() => {
            policy.requiresCategory = false;
        });

        it('should not add any violations when categories are not required', () => {
            const result = ViolationsUtils.getViolationsOnyxData({
                isVendorMatchingBetaEnabled: false,
                ownerLogin: undefined,
                updatedTransaction: transaction,
                transactionViolations,
                policy,
                policyTagList: policyTags,
                policyCategories,
                hasDependentTags: false,
                isInvoiceTransaction: false,
            });

            expect(result.value).not.toContainEqual(categoryOutOfPolicyViolation);
            expect(result.value).not.toContainEqual(missingCategoryViolation);
        });

        it('should add categoryOutOfPolicy when the transaction has a category that is not in policy', () => {
            transaction.category = 'Office Supplies';
            policyCategories = {Food: {name: 'Food', enabled: true}};

            const result = ViolationsUtils.getViolationsOnyxData({
                isVendorMatchingBetaEnabled: false,
                ownerLogin: undefined,
                updatedTransaction: transaction,
                transactionViolations,
                policy,
                policyTagList: policyTags,
                policyCategories,
                hasDependentTags: false,
                isInvoiceTransaction: false,
            });

            expect(result.value).toContainEqual(categoryOutOfPolicyViolation);
        });

        it('should remove a stale missingCategory violation when categories are not required', () => {
            // e.g. after the workspace disables categories: a leftover missingCategory must clear optimistically.
            const result = ViolationsUtils.getViolationsOnyxData({
                isVendorMatchingBetaEnabled: false,
                ownerLogin: undefined,
                updatedTransaction: transaction,
                transactionViolations: [missingCategoryViolation],
                policy,
                policyTagList: policyTags,
                policyCategories,
                hasDependentTags: false,
                isInvoiceTransaction: false,
            });

            expect(result.value).not.toContainEqual(missingCategoryViolation);
        });
    });

    describe('policyRequiresTags', () => {
        beforeEach(() => {
            policy.requiresTag = true;
            policyTags = {
                Meals: {
                    name: 'Meals',
                    required: true,
                    tags: {
                        Lunch: {name: 'Lunch', enabled: true},
                        Dinner: {name: 'Dinner', enabled: true},
                    },
                    orderWeight: 1,
                },
            };
            transaction.tag = 'Lunch';
        });

        it("shouldn't update the transactionViolations if the policy requires tags and the transaction has a tag from the policy", () => {
            const result = ViolationsUtils.getViolationsOnyxData({
                isVendorMatchingBetaEnabled: false,
                ownerLogin: undefined,
                updatedTransaction: transaction,
                transactionViolations,
                policy,
                policyTagList: policyTags,
                policyCategories,
                hasDependentTags: false,
                isInvoiceTransaction: false,
            });

            expect(result.value).toEqual(transactionViolations);
        });

        it('should add a missingTag violation if none is provided and policy requires tags', () => {
            transaction.tag = undefined;

            const result = ViolationsUtils.getViolationsOnyxData({
                isVendorMatchingBetaEnabled: false,
                ownerLogin: undefined,
                updatedTransaction: transaction,
                transactionViolations,
                policy,
                policyTagList: policyTags,
                policyCategories,
                hasDependentTags: false,
                isInvoiceTransaction: false,
            });

            expect(result.value).toEqual(expect.arrayContaining([{...missingTagViolation, showInReview: true, data: {tagName: 'Meals'}}]));
        });

        it('should not add missingTag or tagOutOfPolicy violations when policy requires tags but no tags are enabled', () => {
            policyTags = {};
            transaction.tag = undefined;

            const result = ViolationsUtils.getViolationsOnyxData({
                isVendorMatchingBetaEnabled: false,
                ownerLogin: undefined,
                updatedTransaction: transaction,
                transactionViolations,
                policy,
                policyTagList: policyTags,
                policyCategories,
                hasDependentTags: false,
                isInvoiceTransaction: false,
            });

            expect(result.value).toEqual([]);
        });

        it('should remove an existing missingTag violation when policy requires tags but no tags are enabled', () => {
            policyTags = {};
            transaction.tag = undefined;
            transactionViolations = [missingTagViolation, {name: 'duplicatedTransaction', type: CONST.VIOLATION_TYPES.VIOLATION}];

            const result = ViolationsUtils.getViolationsOnyxData({
                isVendorMatchingBetaEnabled: false,
                ownerLogin: undefined,
                updatedTransaction: transaction,
                transactionViolations,
                policy,
                policyTagList: policyTags,
                policyCategories,
                hasDependentTags: false,
                isInvoiceTransaction: false,
            });

            expect(result.value).toEqual([{name: 'duplicatedTransaction', type: CONST.VIOLATION_TYPES.VIOLATION}]);
        });

        it('should remove existing tagOutOfPolicy when tag is cleared to empty string', () => {
            transaction.tag = '';
            transactionViolations = [tagOutOfPolicyViolation, duplicatedTransactionViolation];

            const result = ViolationsUtils.getViolationsOnyxData({
                isVendorMatchingBetaEnabled: false,
                ownerLogin: undefined,
                updatedTransaction: transaction,
                transactionViolations,
                policy,
                policyTagList: policyTags,
                policyCategories,
                hasDependentTags: false,
                isInvoiceTransaction: false,
            });

            expect(result.value).not.toContainEqual(tagOutOfPolicyViolation);
            expect(result.value).toContainEqual(duplicatedTransactionViolation);
            expect(result.value).toContainEqual({...missingTagViolation, showInReview: true, data: {tagName: 'Meals'}});
        });

        it('should remove existing tagOutOfPolicy when policy requires tags, no tags are enabled, and tag is empty string', () => {
            policyTags = {};
            transaction.tag = '';
            transactionViolations = [tagOutOfPolicyViolation, duplicatedTransactionViolation];

            const result = ViolationsUtils.getViolationsOnyxData({
                isVendorMatchingBetaEnabled: false,
                ownerLogin: undefined,
                updatedTransaction: transaction,
                transactionViolations,
                policy,
                policyTagList: policyTags,
                policyCategories,
                hasDependentTags: false,
                isInvoiceTransaction: false,
            });

            expect(result.value).toEqual([duplicatedTransactionViolation]);
        });

        it('should not add a tag violation when the transaction is scanning', () => {
            const partialTransaction = {
                ...transaction,
                amount: 0,
                merchant: CONST.TRANSACTION.PARTIAL_TRANSACTION_MERCHANT,
                tag: undefined,
                receipt: {state: CONST.IOU.RECEIPT_STATE.SCANNING},
            };
            const result = ViolationsUtils.getViolationsOnyxData({
                isVendorMatchingBetaEnabled: false,
                ownerLogin: undefined,
                updatedTransaction: partialTransaction,
                transactionViolations,
                policy,
                policyTagList: policyTags,
                policyCategories,
                hasDependentTags: false,
                isInvoiceTransaction: false,
            });
            expect(result.value).not.toContainEqual(missingTagViolation);
        });

        it('should add tagOutOfPolicy violation to existing violations if transaction has tag that is not in the policy', () => {
            transaction.tag = 'Bananas';
            transactionViolations = [{name: 'duplicatedTransaction', type: CONST.VIOLATION_TYPES.VIOLATION}];

            const result = ViolationsUtils.getViolationsOnyxData({
                isVendorMatchingBetaEnabled: false,
                ownerLogin: undefined,
                updatedTransaction: transaction,
                transactionViolations,
                policy,
                policyTagList: policyTags,
                policyCategories,
                hasDependentTags: false,
                isInvoiceTransaction: false,
            });

            expect(result.value).toEqual(expect.arrayContaining([{...tagOutOfPolicyViolation, data: {tagName: 'Meals'}}, ...transactionViolations]));
        });

        it('should add missingTag violation to existing violations if transaction does not have a tag', () => {
            transaction.tag = undefined;
            transactionViolations = [{name: 'duplicatedTransaction', type: CONST.VIOLATION_TYPES.VIOLATION}];

            const result = ViolationsUtils.getViolationsOnyxData({
                isVendorMatchingBetaEnabled: false,
                ownerLogin: undefined,
                updatedTransaction: transaction,
                transactionViolations,
                policy,
                policyTagList: policyTags,
                policyCategories,
                hasDependentTags: false,
                isInvoiceTransaction: false,
            });

            expect(result.value).toEqual(expect.arrayContaining([{...missingTagViolation, showInReview: true, data: {tagName: 'Meals'}}, ...transactionViolations]));
        });
    });

    describe('policy does not require Tags', () => {
        beforeEach(() => {
            policy.requiresTag = false;
        });

        it('should not add any violations when tags are not required', () => {
            const result = ViolationsUtils.getViolationsOnyxData({
                isVendorMatchingBetaEnabled: false,
                ownerLogin: undefined,
                updatedTransaction: transaction,
                transactionViolations,
                policy,
                policyTagList: policyTags,
                policyCategories,
                hasDependentTags: false,
                isInvoiceTransaction: false,
            });

            expect(result.value).not.toContainEqual(tagOutOfPolicyViolation);
            expect(result.value).not.toContainEqual(missingTagViolation);
        });

        it('should add tagOutOfPolicy when transaction has a stale tag and no tags are enabled', () => {
            policyTags = {
                Meals: {
                    name: 'Meals',
                    required: false,
                    tags: {
                        Lunch: {name: 'Lunch', enabled: false},
                        Dinner: {name: 'Dinner', enabled: false},
                    },
                    orderWeight: 1,
                },
            };
            transaction.tag = 'Lunch';

            const result = ViolationsUtils.getViolationsOnyxData({
                isVendorMatchingBetaEnabled: false,
                ownerLogin: undefined,
                updatedTransaction: transaction,
                transactionViolations,
                policy,
                policyTagList: policyTags,
                policyCategories,
                hasDependentTags: false,
                isInvoiceTransaction: false,
            });

            expect(result.value).toContainEqual({...tagOutOfPolicyViolation, data: {tagName: 'Meals'}});
        });

        it('should keep existing tagOutOfPolicy when transaction has a stale tag and no tags are enabled', () => {
            policyTags = {
                Meals: {
                    name: 'Meals',
                    required: false,
                    tags: {
                        Lunch: {name: 'Lunch', enabled: false},
                        Dinner: {name: 'Dinner', enabled: false},
                    },
                    orderWeight: 1,
                },
            };
            transaction.tag = 'Lunch';
            transactionViolations = [tagOutOfPolicyViolation, duplicatedTransactionViolation];

            const result = ViolationsUtils.getViolationsOnyxData({
                isVendorMatchingBetaEnabled: false,
                ownerLogin: undefined,
                updatedTransaction: transaction,
                transactionViolations,
                policy,
                policyTagList: policyTags,
                policyCategories,
                hasDependentTags: false,
                isInvoiceTransaction: false,
            });

            expect(result.value).toContainEqual(tagOutOfPolicyViolation);
            expect(result.value).toContainEqual(duplicatedTransactionViolation);
        });
    });

    describe('policy has multi level tags', () => {
        beforeEach(() => {
            policy.requiresTag = true;
            policyTags = {
                Department: {
                    name: 'Department',
                    tags: {
                        Accounting: {
                            name: 'Accounting',
                            enabled: true,
                        },
                    },
                    required: true,
                    orderWeight: 2,
                },
                Region: {
                    name: 'Region',
                    tags: {
                        Africa: {
                            name: 'Africa',
                            enabled: true,
                        },
                    },
                    required: true,
                    orderWeight: 1,
                },
                Project: {
                    name: 'Project',
                    tags: {
                        Project1: {
                            name: 'Project1',
                            enabled: true,
                        },
                    },
                    required: true,
                    orderWeight: 3,
                },
            };
        });
        it('should return someTagLevelsRequired when a required tag is missing', () => {
            const someTagLevelsRequiredViolation = {
                name: 'someTagLevelsRequired',
                type: CONST.VIOLATION_TYPES.VIOLATION,
                showInReview: true,
                data: {
                    errorIndexes: [0, 1, 2],
                },
            };

            // Test case where transaction has no tags
            let result = ViolationsUtils.getViolationsOnyxData({
                isVendorMatchingBetaEnabled: false,
                ownerLogin: undefined,
                updatedTransaction: transaction,
                transactionViolations,
                policy,
                policyTagList: policyTags,
                policyCategories,
                hasDependentTags: false,
                isInvoiceTransaction: false,
            });
            expect(result.value).toEqual([someTagLevelsRequiredViolation]);

            // Test case where transaction has 1 tag
            transaction.tag = 'Africa';
            someTagLevelsRequiredViolation.data = {errorIndexes: [1, 2]};
            result = ViolationsUtils.getViolationsOnyxData({
                isVendorMatchingBetaEnabled: false,
                ownerLogin: undefined,
                updatedTransaction: transaction,
                transactionViolations,
                policy,
                policyTagList: policyTags,
                policyCategories,
                hasDependentTags: false,
                isInvoiceTransaction: false,
            });
            expect(result.value).toEqual([someTagLevelsRequiredViolation]);

            // Test case where transaction has 2 tags
            transaction.tag = 'Africa::Project1';
            someTagLevelsRequiredViolation.data = {errorIndexes: [1]};
            result = ViolationsUtils.getViolationsOnyxData({
                isVendorMatchingBetaEnabled: false,
                ownerLogin: undefined,
                updatedTransaction: transaction,
                transactionViolations,
                policy,
                policyTagList: policyTags,
                policyCategories,
                hasDependentTags: false,
                isInvoiceTransaction: false,
            });
            expect(result.value).toEqual([someTagLevelsRequiredViolation]);

            // Test case where transaction has all tags
            transaction.tag = 'Africa:Accounting:Project1';
            result = ViolationsUtils.getViolationsOnyxData({
                isVendorMatchingBetaEnabled: false,
                ownerLogin: undefined,
                updatedTransaction: transaction,
                transactionViolations,
                policy,
                policyTagList: policyTags,
                policyCategories,
                hasDependentTags: false,
                isInvoiceTransaction: false,
            });
            expect(result.value).toEqual([]);
        });
        it('should return tagOutOfPolicy when the selected tag is disabled and its level has no enabled tags left', () => {
            policyTags.Department.tags.Accounting.enabled = false;
            transaction.tag = 'Africa:Accounting:Project1';

            const result = ViolationsUtils.getViolationsOnyxData({
                isVendorMatchingBetaEnabled: false,
                ownerLogin: undefined,
                updatedTransaction: transaction,
                transactionViolations,
                policy,
                policyTagList: policyTags,
                policyCategories,
                hasDependentTags: false,
                isInvoiceTransaction: false,
            });

            expect(result.value).toEqual([{...tagOutOfPolicyViolation, data: {tagName: 'Department'}}]);
        });

        it('should return tagOutOfPolicy when selected tag is disabled and another tag in that level is enabled', () => {
            policyTags.Department.tags.Engineering = {
                name: 'Engineering',
                enabled: true,
            };
            policyTags.Department.tags.Accounting.enabled = false;
            transaction.tag = 'Africa:Accounting:Project1';

            const result = ViolationsUtils.getViolationsOnyxData({
                isVendorMatchingBetaEnabled: false,
                ownerLogin: undefined,
                updatedTransaction: transaction,
                transactionViolations,
                policy,
                policyTagList: policyTags,
                policyCategories,
                hasDependentTags: false,
                isInvoiceTransaction: false,
            });
            const violation = {...tagOutOfPolicyViolation, data: {tagName: 'Department'}};

            expect(result.value).toEqual([violation]);
        });
        it('should return a single tagOutOfPolicy for the first stale level when the Tags feature is disabled and no tags are enabled', () => {
            // The backend emits one tagOutOfPolicy for the whole multi-level tag (the first out-of-policy level by
            // orderWeight), so the optimistic recompute must match it instead of flagging every level.
            policyTags.Department.tags.Accounting.enabled = false;
            policyTags.Region.tags.Africa.enabled = false;
            policyTags.Project.tags.Project1.enabled = false;
            transaction.tag = 'Africa:Accounting:Project1';

            const result = ViolationsUtils.getViolationsOnyxData({
                isVendorMatchingBetaEnabled: false,
                ownerLogin: undefined,
                updatedTransaction: transaction,
                transactionViolations,
                policy,
                policyTagList: policyTags,
                policyCategories,
                hasDependentTags: false,
                isInvoiceTransaction: false,
            });

            // Region has the lowest orderWeight (1), so it is the level the violation is reported on.
            expect(result.value).toEqual([{...tagOutOfPolicyViolation, data: {tagName: 'Region'}}]);
        });
        it('should not return allTagLevelsRequired when only non-required dependent tag levels are empty', () => {
            // Make Department non-required
            policyTags.Department.required = false;
            // Transaction has only Region and Project filled, Department (non-required) is empty
            transaction.tag = 'Africa::Project1';

            // hasDependentTags = true to exercise getTagViolationsForDependentTags
            const result = ViolationsUtils.getViolationsOnyxData({
                isVendorMatchingBetaEnabled: false,
                ownerLogin: undefined,
                updatedTransaction: transaction,
                transactionViolations,
                policy,
                policyTagList: policyTags,
                policyCategories,
                hasDependentTags: true,
                isInvoiceTransaction: false,
            });

            expect(result.value).not.toContainEqual(expect.objectContaining({name: CONST.VIOLATIONS.ALL_TAG_LEVELS_REQUIRED}));
        });

        it('should return allTagLevelsRequired when a required dependent tag level is empty', () => {
            // Make Project non-required, keep Region and Department required
            policyTags.Project.required = false;
            // Transaction has only Region filled, Department (required) is empty
            transaction.tag = 'Africa';

            // hasDependentTags = true to exercise getTagViolationsForDependentTags
            const result = ViolationsUtils.getViolationsOnyxData({
                isVendorMatchingBetaEnabled: false,
                ownerLogin: undefined,
                updatedTransaction: transaction,
                transactionViolations,
                policy,
                policyTagList: policyTags,
                policyCategories,
                hasDependentTags: true,
                isInvoiceTransaction: false,
            });

            expect(result.value).toContainEqual(expect.objectContaining({name: CONST.VIOLATIONS.ALL_TAG_LEVELS_REQUIRED}));
        });

        it('should return missingTag when all dependent tags are enabled in the policy but are not set in the transaction', () => {
            const missingDepartmentTag = {...missingTagViolation, data: {tagName: 'Department'}};
            const missingRegionTag = {...missingTagViolation, data: {tagName: 'Region'}};
            const missingProjectTag = {...missingTagViolation, data: {tagName: 'Project'}};
            transaction.tag = undefined;
            const result = ViolationsUtils.getViolationsOnyxData({
                isVendorMatchingBetaEnabled: false,
                ownerLogin: undefined,
                updatedTransaction: transaction,
                transactionViolations,
                policy,
                policyTagList: policyTags,
                policyCategories,
                hasDependentTags: true,
                isInvoiceTransaction: false,
            });
            expect(result.value).toEqual(expect.arrayContaining([missingDepartmentTag, missingRegionTag, missingProjectTag]));
        });

        it('produces identical violations with and without precomputed enabledTagsByListName across randomized single-level, multi-level, dependent-tag, and category fixtures', () => {
            // Given many generated tag, category and violation combinations, because hand-picked cases could miss one where the shared lookup changes the result.
            // The generator is seeded so a failure can be reproduced.
            let seed = 0x51a7c0de;
            const nextRand = () => {
                seed = (seed * 1664525 + 1013904223) % 0x100000000;
                return seed / 0x100000000;
            };
            const pick = <T>(items: T[]): T => items[Math.floor(nextRand() * items.length)];

            const modes = ['single', 'multiIndependent', 'dependent'] as const;
            for (let i = 0; i < 120; i++) {
                const mode = modes[i % modes.length];
                const requiresTag = nextRand() < 0.7;
                const requiresCategory = nextRand() < 0.6;
                const categoriesFixture: PolicyCategories = {
                    Travel: {name: 'Travel', enabled: nextRand() < 0.6},
                    Meals: {name: 'Meals', enabled: nextRand() < 0.6},
                };

                let tagListFixture: PolicyTagLists;
                let txTag: string | undefined;
                if (mode === 'single') {
                    const t1Enabled = nextRand() < 0.5;
                    const t2Enabled = nextRand() < 0.5;
                    tagListFixture = {
                        Tag: {
                            name: 'Tag',
                            orderWeight: 0,
                            required: requiresTag,
                            tags: {
                                Alpha: {name: 'Alpha', enabled: t1Enabled},
                                Beta: {name: 'Beta', enabled: t2Enabled},
                            },
                        },
                    };
                    txTag = pick([undefined, '', 'Alpha', 'Beta', 'DeletedTag']);
                } else {
                    tagListFixture = {
                        Region: {
                            name: 'Region',
                            orderWeight: 0,
                            required: nextRand() < 0.7,
                            tags: {
                                US: {name: 'US', enabled: nextRand() < 0.5},
                                EU: {name: 'EU', enabled: nextRand() < 0.5},
                            },
                        },
                        Department: {
                            name: 'Department',
                            orderWeight: 1,
                            required: nextRand() < 0.7,
                            tags: {
                                Eng: {name: 'Eng', enabled: nextRand() < 0.5},
                                Sales: {name: 'Sales', enabled: nextRand() < 0.5},
                            },
                        },
                        Project: {
                            name: 'Project',
                            orderWeight: 2,
                            required: nextRand() < 0.5,
                            tags: {
                                Core: {name: 'Core', enabled: nextRand() < 0.5},
                            },
                        },
                    };
                    txTag = pick([undefined, '', 'US', 'US:Eng', 'US::Core', 'US:Eng:Core', 'EU:Sales:Core', 'Stale:Eng:Core', ':Eng:']);
                }

                // Verify hasEnabledTags matches naive Object.values().some() on every tag list
                for (const list of Object.values(tagListFixture)) {
                    const expected = Object.values(list.tags).some((tag) => !!tag.enabled);
                    expect(ViolationsUtils.hasEnabledTags(list.tags)).toBe(expected);
                }

                const existingViolationsFixture: TransactionViolation[] = [];
                if (nextRand() < 0.35) {
                    existingViolationsFixture.push({name: CONST.VIOLATIONS.MISSING_TAG, type: CONST.VIOLATION_TYPES.VIOLATION, showInReview: true});
                }
                if (nextRand() < 0.35) {
                    existingViolationsFixture.push({name: CONST.VIOLATIONS.TAG_OUT_OF_POLICY, type: CONST.VIOLATION_TYPES.VIOLATION, showInReview: true});
                }
                if (nextRand() < 0.35) {
                    existingViolationsFixture.push({name: CONST.VIOLATIONS.CATEGORY_OUT_OF_POLICY, type: CONST.VIOLATION_TYPES.VIOLATION, showInReview: true});
                }
                if (nextRand() < 0.35) {
                    existingViolationsFixture.push({name: CONST.VIOLATIONS.MISSING_CATEGORY, type: CONST.VIOLATION_TYPES.VIOLATION, showInReview: true});
                }

                const txFixture: Transaction = {
                    ...transaction,
                    transactionID: `rand-${i}`,
                    category: pick(['', 'Travel', 'Meals', 'OldCategory']),
                    tag: txTag,
                };
                const policyFixture: Policy = {
                    ...policy,
                    requiresTag,
                    requiresCategory,
                    hasMultipleTagLists: mode !== 'single',
                };
                const baseParams = {
                    updatedTransaction: txFixture,
                    transactionViolations: existingViolationsFixture,
                    policy: policyFixture,
                    policyTagList: tagListFixture,
                    policyCategories: categoriesFixture,
                    hasDependentTags: mode === 'dependent',
                    isInvoiceTransaction: false,
                    ownerLogin: undefined,
                    isVendorMatchingBetaEnabled: false,
                };

                // When violations are calculated with and without the shared lookup
                const withoutPrecomputed = ViolationsUtils.getViolationsOnyxData(baseParams);
                const enabledTagsByListName = ViolationsUtils.getEnabledTagsByListName(tagListFixture, baseParams.hasDependentTags);
                const withPrecomputed = ViolationsUtils.getViolationsOnyxData({...baseParams, enabledTagsByListName});

                // Then both results match, because the lookup is only an optimization and must never change what the user sees
                expect(withPrecomputed).toEqual(withoutPrecomputed);
            }
        });
    });

    describe('missingAttendees violation', () => {
        const missingAttendeesViolation = {
            name: CONST.VIOLATIONS.MISSING_ATTENDEES,
            type: CONST.VIOLATION_TYPES.VIOLATION,
            showInReview: true,
        };

        const ownerAccountID = 123;

        let iouReport: Report;

        beforeEach(() => {
            policy.type = CONST.POLICY.TYPE.CORPORATE;
            policy.isAttendeeTrackingEnabled = true;
            policyCategories = {
                Meals: {
                    name: 'Meals',
                    enabled: true,
                    areAttendeesRequired: true,
                },
            };
            transaction.category = 'Meals';
            iouReport = createMock<Report>({
                reportID: '1234',
                ownerAccountID,
            });
        });

        it('should add missingAttendees violation when no attendees are present', () => {
            transaction.comment = {attendees: []};
            const result = ViolationsUtils.getViolationsOnyxData({
                isVendorMatchingBetaEnabled: false,
                ownerLogin: undefined,
                updatedTransaction: transaction,
                transactionViolations,
                policy,
                policyTagList: policyTags,
                policyCategories,
                hasDependentTags: false,
                isInvoiceTransaction: false,
                isSelfDM: false,
                iouReport,
            });
            expect(result.value).toEqual(expect.arrayContaining([missingAttendeesViolation]));
        });

        it('should add missingAttendees violation when only owner is an attendee', () => {
            transaction.comment = {
                attendees: [{email: 'owner@example.com', displayName: 'Owner', avatarUrl: ''}],
            };
            const result = ViolationsUtils.getViolationsOnyxData({
                isVendorMatchingBetaEnabled: false,
                ownerLogin: undefined,
                updatedTransaction: transaction,
                transactionViolations,
                policy,
                policyTagList: policyTags,
                policyCategories,
                hasDependentTags: false,
                isInvoiceTransaction: false,
                isSelfDM: false,
                iouReport,
            });
            expect(result.value).toEqual(expect.arrayContaining([missingAttendeesViolation]));
        });

        it('should not add missingAttendees violation when there is at least one non-owner attendee', () => {
            transaction.comment = {
                attendees: [
                    {email: 'owner@example.com', displayName: 'Owner', avatarUrl: ''},
                    {email: 'other@example.com', displayName: 'Other', avatarUrl: ''},
                ],
            };
            const result = ViolationsUtils.getViolationsOnyxData({
                isVendorMatchingBetaEnabled: false,
                ownerLogin: undefined,
                updatedTransaction: transaction,
                transactionViolations,
                policy,
                policyTagList: policyTags,
                policyCategories,
                hasDependentTags: false,
                isInvoiceTransaction: false,
                isSelfDM: false,
                iouReport,
            });
            expect(result.value).not.toEqual(expect.arrayContaining([missingAttendeesViolation]));
        });

        it('should remove missingAttendees violation when attendees are added', () => {
            transactionViolations = [missingAttendeesViolation];
            transaction.comment = {
                attendees: [
                    {email: 'owner@example.com', displayName: 'Owner', avatarUrl: ''},
                    {email: 'other@example.com', displayName: 'Other', avatarUrl: ''},
                ],
            };
            const result = ViolationsUtils.getViolationsOnyxData({
                isVendorMatchingBetaEnabled: false,
                ownerLogin: undefined,
                updatedTransaction: transaction,
                transactionViolations,
                policy,
                policyTagList: policyTags,
                policyCategories,
                hasDependentTags: false,
                isInvoiceTransaction: false,
                isSelfDM: false,
                iouReport,
            });
            expect(result.value).not.toEqual(expect.arrayContaining([missingAttendeesViolation]));
        });

        it('should not add missingAttendees violation when attendee tracking is disabled', () => {
            policy.isAttendeeTrackingEnabled = false;
            transaction.comment = {attendees: []};
            const result = ViolationsUtils.getViolationsOnyxData({
                isVendorMatchingBetaEnabled: false,
                ownerLogin: undefined,
                updatedTransaction: transaction,
                transactionViolations,
                policy,
                policyTagList: policyTags,
                policyCategories,
                hasDependentTags: false,
                isInvoiceTransaction: false,
                isSelfDM: false,
                iouReport,
            });
            expect(result.value).not.toEqual(expect.arrayContaining([missingAttendeesViolation]));
        });

        it('should not add missingAttendees violation when category does not require attendees', () => {
            policyCategories.Meals.areAttendeesRequired = false;
            transaction.comment = {attendees: []};
            const result = ViolationsUtils.getViolationsOnyxData({
                isVendorMatchingBetaEnabled: false,
                ownerLogin: undefined,
                updatedTransaction: transaction,
                transactionViolations,
                policy,
                policyTagList: policyTags,
                policyCategories,
                hasDependentTags: false,
                isInvoiceTransaction: false,
                isSelfDM: false,
                iouReport,
            });
            expect(result.value).not.toEqual(expect.arrayContaining([missingAttendeesViolation]));
        });

        describe('owner identified via report ownerAccountID', () => {
            const ownerLogin = 'owner@example.com';

            beforeEach(async () => {
                // Seed personal details so the report owner's accountID resolves to a login via getLoginByAccountID.
                // This populates the allPersonalDetails cache that PersonalDetailsUtils reads from.
                await Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, {[ownerAccountID]: {accountID: ownerAccountID, login: ownerLogin}});
                await waitForBatchedUpdates();
            });

            it('should not add missingAttendees violation for a single non-owner attendee when the owner is resolved from ownerAccountID', () => {
                // The report owner (owner@example.com) is NOT in the attendee list, so the single attendee is a genuine
                // non-owner. Without owner-aware identification, the count-based fallback would wrongly flag this as missing.
                transactionViolations = [];
                transaction.comment = {
                    attendees: [{email: 'other@example.com', displayName: 'Other', avatarUrl: ''}],
                };
                const result = ViolationsUtils.getViolationsOnyxData({
                    isVendorMatchingBetaEnabled: false,
                    ownerLogin,
                    updatedTransaction: transaction,
                    transactionViolations,
                    policy,
                    policyTagList: policyTags,
                    policyCategories,
                    hasDependentTags: false,
                    isInvoiceTransaction: false,
                    isSelfDM: false,
                    iouReport,
                });
                expect(result.value).not.toEqual(expect.arrayContaining([missingAttendeesViolation]));
            });

            it('should add missingAttendees violation when the only attendee is the report owner resolved from ownerAccountID', () => {
                transactionViolations = [];
                transaction.comment = {
                    attendees: [{email: ownerLogin, displayName: 'Owner', avatarUrl: ''}],
                };
                const result = ViolationsUtils.getViolationsOnyxData({
                    isVendorMatchingBetaEnabled: false,
                    ownerLogin: undefined,
                    updatedTransaction: transaction,
                    transactionViolations,
                    policy,
                    policyTagList: policyTags,
                    policyCategories,
                    hasDependentTags: false,
                    isInvoiceTransaction: false,
                    isSelfDM: false,
                    iouReport,
                });
                expect(result.value).toEqual(expect.arrayContaining([missingAttendeesViolation]));
            });
        });

        describe('optimistic / offline scenarios (iouReport is undefined)', () => {
            // In offline scenarios, iouReport is undefined so we can't get ownerAccountID.
            // The code falls back to using getCurrentUserEmail() to identify the owner by login/email.
            it('should correctly calculate violation when iouReport is undefined but attendees have matching email', () => {
                // When iouReport is undefined, we use getCurrentUserEmail() as fallback
                // If only the current user (matching MOCK_CURRENT_USER_EMAIL) is an attendee, violation should show
                transactionViolations = [];
                transaction.comment = {
                    attendees: [{email: MOCK_CURRENT_USER_EMAIL, displayName: 'Test User', avatarUrl: ''}],
                };
                const result = ViolationsUtils.getViolationsOnyxData({
                    isVendorMatchingBetaEnabled: false,
                    ownerLogin: undefined,
                    updatedTransaction: transaction,
                    transactionViolations,
                    policy,
                    policyTagList: policyTags,
                    policyCategories,
                    hasDependentTags: false,
                    isInvoiceTransaction: false,
                    isSelfDM: false,
                });
                // Violation should be added since the only attendee is the current user (owner)
                expect(result.value).toEqual(expect.arrayContaining([missingAttendeesViolation]));
            });

            it('should not add violation when iouReport is undefined but there are non-owner attendees (by email)', () => {
                // When there are attendees with different emails than the current user, no violation
                transactionViolations = [];
                transaction.comment = {
                    attendees: [
                        {email: MOCK_CURRENT_USER_EMAIL, displayName: 'Test User', avatarUrl: ''},
                        {email: 'other@example.com', displayName: 'Other User', avatarUrl: ''},
                    ],
                };
                const result = ViolationsUtils.getViolationsOnyxData({
                    isVendorMatchingBetaEnabled: false,
                    ownerLogin: undefined,
                    updatedTransaction: transaction,
                    transactionViolations,
                    policy,
                    policyTagList: policyTags,
                    policyCategories,
                    hasDependentTags: false,
                    isInvoiceTransaction: false,
                    isSelfDM: false,
                });
                // Violation should NOT be added since there's a non-owner attendee
                expect(result.value).not.toEqual(expect.arrayContaining([missingAttendeesViolation]));
            });

            it('should remove violation when non-owner attendee is added (offline)', () => {
                // If violation existed and a non-owner attendee is added, violation should be removed
                transactionViolations = [missingAttendeesViolation];
                transaction.comment = {
                    attendees: [
                        {email: MOCK_CURRENT_USER_EMAIL, displayName: 'Test User', avatarUrl: ''},
                        {email: 'other@example.com', displayName: 'Other User', avatarUrl: ''},
                    ],
                };
                const result = ViolationsUtils.getViolationsOnyxData({
                    isVendorMatchingBetaEnabled: false,
                    ownerLogin: undefined,
                    updatedTransaction: transaction,
                    transactionViolations,
                    policy,
                    policyTagList: policyTags,
                    policyCategories,
                    hasDependentTags: false,
                    isInvoiceTransaction: false,
                    isSelfDM: false,
                });
                // Violation should be removed
                expect(result.value).not.toEqual(expect.arrayContaining([missingAttendeesViolation]));
            });

            it('should preserve violation when only owner attendee remains (offline)', () => {
                // If violation existed and only owner attendee remains, violation stays
                transactionViolations = [missingAttendeesViolation];
                transaction.comment = {
                    attendees: [{email: MOCK_CURRENT_USER_EMAIL, displayName: 'Test User', avatarUrl: ''}],
                };
                const result = ViolationsUtils.getViolationsOnyxData({
                    isVendorMatchingBetaEnabled: false,
                    ownerLogin: undefined,
                    updatedTransaction: transaction,
                    transactionViolations,
                    policy,
                    policyTagList: policyTags,
                    policyCategories,
                    hasDependentTags: false,
                    isInvoiceTransaction: false,
                    isSelfDM: false,
                });
                // Violation should be preserved
                expect(result.value).toEqual(expect.arrayContaining([missingAttendeesViolation]));
            });
        });

        describe('fallback case (iouReport undefined AND getCurrentUserEmail returns falsy)', () => {
            // This tests the edge case where we cannot identify the owner at all:
            // - ownerAccountID is undefined (iouReport unavailable)
            // - getCurrentUserEmail() returns falsy (no current user email)
            // In this case, we assume owner is one of the attendees, so we need at least 2 attendees
            // for there to be a non-owner attendee.

            beforeEach(() => {
                // Mock getCurrentUserEmail to return empty string
                jest.spyOn(require('@libs/actions/Report'), 'getCurrentUserEmail').mockReturnValue('');
            });

            afterEach(() => {
                jest.restoreAllMocks();
            });

            it("should add missingAttendees violation when no attendees are present (can't identify owner)", () => {
                transactionViolations = [];
                transaction.comment = {attendees: []};
                const result = ViolationsUtils.getViolationsOnyxData({
                    isVendorMatchingBetaEnabled: false,
                    ownerLogin: undefined,
                    updatedTransaction: transaction,
                    transactionViolations,
                    policy,
                    policyTagList: policyTags,
                    policyCategories,
                    hasDependentTags: false,
                    isInvoiceTransaction: false,
                    isSelfDM: false,
                });
                // With 0 attendees, attendeesMinusOwnerCount = Math.max(0, 0 - 1) = 0, violation should be added
                expect(result.value).toEqual(expect.arrayContaining([missingAttendeesViolation]));
            });

            it('should add missingAttendees violation when only 1 attendee exists (assumed to be owner)', () => {
                transactionViolations = [];
                transaction.comment = {
                    attendees: [{email: 'anyone@example.com', displayName: 'Someone', avatarUrl: ''}],
                };
                const result = ViolationsUtils.getViolationsOnyxData({
                    isVendorMatchingBetaEnabled: false,
                    ownerLogin: undefined,
                    updatedTransaction: transaction,
                    transactionViolations,
                    policy,
                    policyTagList: policyTags,
                    policyCategories,
                    hasDependentTags: false,
                    isInvoiceTransaction: false,
                    isSelfDM: false,
                });
                // With 1 attendee, attendeesMinusOwnerCount = Math.max(0, 1 - 1) = 0, violation should be added
                expect(result.value).toEqual(expect.arrayContaining([missingAttendeesViolation]));
            });

            it('should not add missingAttendees violation when 2+ attendees exist (assumes owner is one of them)', () => {
                transactionViolations = [];
                transaction.comment = {
                    attendees: [
                        {email: 'person1@example.com', displayName: 'Person 1', avatarUrl: ''},
                        {email: 'person2@example.com', displayName: 'Person 2', avatarUrl: ''},
                    ],
                };
                const result = ViolationsUtils.getViolationsOnyxData({
                    isVendorMatchingBetaEnabled: false,
                    ownerLogin: undefined,
                    updatedTransaction: transaction,
                    transactionViolations,
                    policy,
                    policyTagList: policyTags,
                    policyCategories,
                    hasDependentTags: false,
                    isInvoiceTransaction: false,
                    isSelfDM: false,
                });
                // With 2 attendees, attendeesMinusOwnerCount = Math.max(0, 2 - 1) = 1, no violation
                expect(result.value).not.toEqual(expect.arrayContaining([missingAttendeesViolation]));
            });

            it('should remove missingAttendees violation when second attendee is added', () => {
                transactionViolations = [missingAttendeesViolation];
                transaction.comment = {
                    attendees: [
                        {email: 'person1@example.com', displayName: 'Person 1', avatarUrl: ''},
                        {email: 'person2@example.com', displayName: 'Person 2', avatarUrl: ''},
                    ],
                };
                const result = ViolationsUtils.getViolationsOnyxData({
                    isVendorMatchingBetaEnabled: false,
                    ownerLogin: undefined,
                    updatedTransaction: transaction,
                    transactionViolations,
                    policy,
                    policyTagList: policyTags,
                    policyCategories,
                    hasDependentTags: false,
                    isInvoiceTransaction: false,
                    isSelfDM: false,
                });
                // Violation should be removed since we now have 2 attendees
                expect(result.value).not.toEqual(expect.arrayContaining([missingAttendeesViolation]));
            });
        });
    });

    describe('taxOutOfPolicy violation', () => {
        const taxOutOfPolicyViolation = {
            name: CONST.VIOLATIONS.TAX_OUT_OF_POLICY,
            type: CONST.VIOLATION_TYPES.VIOLATION,
            showInReview: true,
        };

        describe('when tax tracking is enabled', () => {
            beforeEach(() => {
                policy.tax = {trackingEnabled: true};
            });

            it('should add taxOutOfPolicy violation when taxCode is not in policy tax rates', () => {
                transaction.taxCode = 'UNKNOWN_TAX';
                policy.taxRates = {name: 'Taxes', defaultExternalID: 'TAX_10', defaultValue: '10%', foreignTaxDefault: 'TAX_10', taxes: {TAX_10: {name: '10%', value: '10%'}}};
                const result = ViolationsUtils.getViolationsOnyxData({
                    isVendorMatchingBetaEnabled: false,
                    ownerLogin: undefined,
                    updatedTransaction: transaction,
                    transactionViolations,
                    policy,
                    policyTagList: policyTags,
                    policyCategories,
                    hasDependentTags: false,
                    isInvoiceTransaction: false,
                });
                expect(result.value).toContainEqual(taxOutOfPolicyViolation);
            });

            it('should not add taxOutOfPolicy violation when taxCode is in policy tax rates', () => {
                transaction.taxCode = 'TAX_10';
                policy.taxRates = {name: 'Taxes', defaultExternalID: 'TAX_10', defaultValue: '10%', foreignTaxDefault: 'TAX_10', taxes: {TAX_10: {name: '10%', value: '10%'}}};
                const result = ViolationsUtils.getViolationsOnyxData({
                    isVendorMatchingBetaEnabled: false,
                    ownerLogin: undefined,
                    updatedTransaction: transaction,
                    transactionViolations,
                    policy,
                    policyTagList: policyTags,
                    policyCategories,
                    hasDependentTags: false,
                    isInvoiceTransaction: false,
                });
                expect(result.value).not.toContainEqual(taxOutOfPolicyViolation);
            });

            it('should remove taxOutOfPolicy violation when taxCode becomes valid', () => {
                transaction.taxCode = 'TAX_10';
                policy.taxRates = {name: 'Taxes', defaultExternalID: 'TAX_10', defaultValue: '10%', foreignTaxDefault: 'TAX_10', taxes: {TAX_10: {name: '10%', value: '10%'}}};
                transactionViolations = [taxOutOfPolicyViolation];
                const result = ViolationsUtils.getViolationsOnyxData({
                    isVendorMatchingBetaEnabled: false,
                    ownerLogin: undefined,
                    updatedTransaction: transaction,
                    transactionViolations,
                    policy,
                    policyTagList: policyTags,
                    policyCategories,
                    hasDependentTags: false,
                    isInvoiceTransaction: false,
                });
                expect(result.value).not.toContainEqual(taxOutOfPolicyViolation);
            });

            it('should not add taxOutOfPolicy violation when the transaction has no tax code', () => {
                // An expense whose tax was deleted has an empty tax code; re-enabling tax tracking must not flag it.
                transaction.taxCode = '';
                policy.taxRates = {name: 'Taxes', defaultExternalID: 'TAX_10', defaultValue: '10%', foreignTaxDefault: 'TAX_10', taxes: {TAX_10: {name: '10%', value: '10%'}}};
                const result = ViolationsUtils.getViolationsOnyxData({
                    isVendorMatchingBetaEnabled: false,
                    ownerLogin: undefined,
                    updatedTransaction: transaction,
                    transactionViolations,
                    policy,
                    policyTagList: policyTags,
                    policyCategories,
                    hasDependentTags: false,
                    isInvoiceTransaction: false,
                });
                expect(result.value).not.toContainEqual(taxOutOfPolicyViolation);
            });

            it('should remove a stale taxOutOfPolicy violation when the tax code has been cleared', () => {
                transaction.taxCode = '';
                policy.taxRates = {name: 'Taxes', defaultExternalID: 'TAX_10', defaultValue: '10%', foreignTaxDefault: 'TAX_10', taxes: {TAX_10: {name: '10%', value: '10%'}}};
                transactionViolations = [taxOutOfPolicyViolation];
                const result = ViolationsUtils.getViolationsOnyxData({
                    isVendorMatchingBetaEnabled: false,
                    ownerLogin: undefined,
                    updatedTransaction: transaction,
                    transactionViolations,
                    policy,
                    policyTagList: policyTags,
                    policyCategories,
                    hasDependentTags: false,
                    isInvoiceTransaction: false,
                });
                expect(result.value).not.toContainEqual(taxOutOfPolicyViolation);
            });

            it('should keep taxOutOfPolicy violation when the tax rate is disabled but still present in the policy', () => {
                // Disabling a tax rate keeps its key in the policy with `isDisabled: true` - it is no longer valid,
                // so an unrelated client-side recompute (e.g. deleting a tag offline) must not drop the violation.
                transaction.taxCode = 'TAX_10';
                policy.taxRates = {
                    name: 'Taxes',
                    defaultExternalID: 'TAX_10',
                    defaultValue: '10%',
                    foreignTaxDefault: 'TAX_10',
                    taxes: {TAX_10: {name: '10%', value: '10%', isDisabled: true}},
                };
                transactionViolations = [taxOutOfPolicyViolation];
                const result = ViolationsUtils.getViolationsOnyxData({
                    isVendorMatchingBetaEnabled: false,
                    updatedTransaction: transaction,
                    transactionViolations,
                    policy,
                    policyTagList: policyTags,
                    policyCategories,
                    hasDependentTags: false,
                    isInvoiceTransaction: false,
                    ownerLogin: undefined,
                });
                expect(result.value).toContainEqual(taxOutOfPolicyViolation);
            });
        });

        describe('when tax tracking is disabled', () => {
            beforeEach(() => {
                policy.tax = {trackingEnabled: false};
            });

            it('should add taxOutOfPolicy violation when transaction has taxCode', () => {
                transaction.taxCode = 'SOME_TAX';
                const result = ViolationsUtils.getViolationsOnyxData({
                    isVendorMatchingBetaEnabled: false,
                    ownerLogin: undefined,
                    updatedTransaction: transaction,
                    transactionViolations,
                    policy,
                    policyTagList: policyTags,
                    policyCategories,
                    hasDependentTags: false,
                    isInvoiceTransaction: false,
                });
                expect(result.value).toContainEqual(taxOutOfPolicyViolation);
            });

            it('should add taxOutOfPolicy violation when transaction has taxAmount', () => {
                transaction.taxAmount = 500;
                const result = ViolationsUtils.getViolationsOnyxData({
                    isVendorMatchingBetaEnabled: false,
                    ownerLogin: undefined,
                    updatedTransaction: transaction,
                    transactionViolations,
                    policy,
                    policyTagList: policyTags,
                    policyCategories,
                    hasDependentTags: false,
                    isInvoiceTransaction: false,
                });
                expect(result.value).toContainEqual(taxOutOfPolicyViolation);
            });

            it('should add taxOutOfPolicy violation when transaction has taxValue', () => {
                transaction.taxValue = '10%';
                const result = ViolationsUtils.getViolationsOnyxData({
                    isVendorMatchingBetaEnabled: false,
                    ownerLogin: undefined,
                    updatedTransaction: transaction,
                    transactionViolations,
                    policy,
                    policyTagList: policyTags,
                    policyCategories,
                    hasDependentTags: false,
                    isInvoiceTransaction: false,
                });
                expect(result.value).toContainEqual(taxOutOfPolicyViolation);
            });

            it('should not add taxOutOfPolicy violation when transaction has no tax data', () => {
                transaction.taxCode = undefined;
                transaction.taxAmount = undefined;
                transaction.taxValue = undefined;
                const result = ViolationsUtils.getViolationsOnyxData({
                    isVendorMatchingBetaEnabled: false,
                    ownerLogin: undefined,
                    updatedTransaction: transaction,
                    transactionViolations,
                    policy,
                    policyTagList: policyTags,
                    policyCategories,
                    hasDependentTags: false,
                    isInvoiceTransaction: false,
                });
                expect(result.value).not.toContainEqual(taxOutOfPolicyViolation);
            });

            it('should not add taxOutOfPolicy violation when tax fields are falsy (empty string, 0)', () => {
                transaction.taxCode = '';
                transaction.taxAmount = 0;
                transaction.taxValue = '';
                const result = ViolationsUtils.getViolationsOnyxData({
                    isVendorMatchingBetaEnabled: false,
                    ownerLogin: undefined,
                    updatedTransaction: transaction,
                    transactionViolations,
                    policy,
                    policyTagList: policyTags,
                    policyCategories,
                    hasDependentTags: false,
                    isInvoiceTransaction: false,
                });
                expect(result.value).not.toContainEqual(taxOutOfPolicyViolation);
            });

            it('should remove taxOutOfPolicy violation when tax data is cleared', () => {
                transaction.taxCode = undefined;
                transaction.taxAmount = undefined;
                transaction.taxValue = undefined;
                transactionViolations = [taxOutOfPolicyViolation];
                const result = ViolationsUtils.getViolationsOnyxData({
                    isVendorMatchingBetaEnabled: false,
                    ownerLogin: undefined,
                    updatedTransaction: transaction,
                    transactionViolations,
                    policy,
                    policyTagList: policyTags,
                    policyCategories,
                    hasDependentTags: false,
                    isInvoiceTransaction: false,
                });
                expect(result.value).not.toContainEqual(taxOutOfPolicyViolation);
            });
        });

        describe('time and per diem requests', () => {
            it('should not add taxOutOfPolicy violation for time requests even with tax data and tax tracking disabled', () => {
                policy.tax = {trackingEnabled: false};
                transaction.taxCode = 'SOME_TAX';
                transaction.iouRequestType = CONST.IOU.REQUEST_TYPE.TIME;
                transaction.comment = {...transaction.comment, type: CONST.TRANSACTION.TYPE.TIME};
                const result = ViolationsUtils.getViolationsOnyxData({
                    isVendorMatchingBetaEnabled: false,
                    ownerLogin: undefined,
                    updatedTransaction: transaction,
                    transactionViolations,
                    policy,
                    policyTagList: policyTags,
                    policyCategories,
                    hasDependentTags: false,
                    isInvoiceTransaction: false,
                });
                expect(result.value).not.toContainEqual(taxOutOfPolicyViolation);
            });

            it('should not add taxOutOfPolicy violation for per diem requests even with tax data and tax tracking disabled', () => {
                policy.tax = {trackingEnabled: false};
                transaction.taxCode = 'SOME_TAX';
                transaction.iouRequestType = CONST.IOU.REQUEST_TYPE.PER_DIEM;
                transaction.comment = {...transaction.comment, type: CONST.TRANSACTION.TYPE.CUSTOM_UNIT, customUnit: {name: CONST.CUSTOM_UNITS.NAME_PER_DIEM_INTERNATIONAL}};
                const result = ViolationsUtils.getViolationsOnyxData({
                    isVendorMatchingBetaEnabled: false,
                    ownerLogin: undefined,
                    updatedTransaction: transaction,
                    transactionViolations,
                    policy,
                    policyTagList: policyTags,
                    policyCategories,
                    hasDependentTags: false,
                    isInvoiceTransaction: false,
                });
                expect(result.value).not.toContainEqual(taxOutOfPolicyViolation);
            });

            it('should not add taxOutOfPolicy violation for time requests even with invalid taxCode and tax tracking enabled', () => {
                policy.tax = {trackingEnabled: true};
                transaction.taxCode = 'UNKNOWN_TAX';
                transaction.iouRequestType = CONST.IOU.REQUEST_TYPE.TIME;
                transaction.comment = {...transaction.comment, type: CONST.TRANSACTION.TYPE.TIME};
                policy.taxRates = {name: 'Taxes', defaultExternalID: 'TAX_10', defaultValue: '10%', foreignTaxDefault: 'TAX_10', taxes: {TAX_10: {name: '10%', value: '10%'}}};
                const result = ViolationsUtils.getViolationsOnyxData({
                    isVendorMatchingBetaEnabled: false,
                    ownerLogin: undefined,
                    updatedTransaction: transaction,
                    transactionViolations,
                    policy,
                    policyTagList: policyTags,
                    policyCategories,
                    hasDependentTags: false,
                    isInvoiceTransaction: false,
                });
                expect(result.value).not.toContainEqual(taxOutOfPolicyViolation);
            });
        });
    });

    describe('overTripLimit violation', () => {
        it('should add overTripLimit violation if the modified transaction amount is over the original transaction amount', () => {
            policy.outputCurrency = CONST.CURRENCY.USD;
            transaction.amount = -400;
            transaction.modifiedAmount = -600;
            transaction.receipt = {
                reservationList: [
                    {
                        start: {date: '2023-07-24'},
                        end: {date: '2023-07-25'},
                        type: 'train',
                    },
                ],
            };
            const result = ViolationsUtils.getViolationsOnyxData({
                isVendorMatchingBetaEnabled: false,
                ownerLogin: undefined,
                updatedTransaction: transaction,
                transactionViolations,
                policy,
                policyTagList: policyTags,
                policyCategories,
                hasDependentTags: false,
                isInvoiceTransaction: false,
            });
            expect(result.value).toEqual(expect.arrayContaining([overTripLimitViolation, ...transactionViolations]));
        });

        it('should not add overTripLimit violation if the modified transaction currency is different from the original transaction currency', () => {
            policy.outputCurrency = CONST.CURRENCY.USD;
            transaction.amount = -400;
            transaction.modifiedAmount = -600;
            transaction.currency = CONST.CURRENCY.USD;
            transaction.modifiedCurrency = CONST.CURRENCY.GBP;
            transaction.receipt = {
                reservationList: [
                    {
                        start: {date: '2023-07-24'},
                        end: {date: '2023-07-25'},
                        type: 'train',
                    },
                ],
            };
            const result = ViolationsUtils.getViolationsOnyxData({
                isVendorMatchingBetaEnabled: false,
                ownerLogin: undefined,
                updatedTransaction: transaction,
                transactionViolations,
                policy,
                policyTagList: policyTags,
                policyCategories,
                hasDependentTags: false,
                isInvoiceTransaction: false,
            });
            expect(result.value).toEqual([]);
        });

        it('should remove overTripLimit violation if the modified transaction amount is not over the original transaction amount', () => {
            policy.outputCurrency = CONST.CURRENCY.USD;
            transaction.amount = -400;
            transaction.modifiedAmount = -300;
            transaction.receipt = {
                reservationList: [
                    {
                        start: {date: '2023-07-24'},
                        end: {date: '2023-07-25'},
                        type: 'train',
                    },
                ],
            };
            const modifiedTransactionViolations = [overTripLimitViolation, ...transactionViolations];
            const result = ViolationsUtils.getViolationsOnyxData({
                isVendorMatchingBetaEnabled: false,
                ownerLogin: undefined,
                updatedTransaction: transaction,
                transactionViolations: modifiedTransactionViolations,
                policy,
                policyTagList: policyTags,
                policyCategories,
                hasDependentTags: false,
                isInvoiceTransaction: false,
            });
            expect(result.value).toEqual([]);
        });
    });

    describe('inactiveVendor violation', () => {
        let isBetaEnabledSpy: jest.SpyInstance;

        // Pass a `vendors` array to control the synced list, or `null` to simulate the list still
        // hydrating (`data.vendors` absent, so `isMatchingVendorListLoaded` returns false).
        const policyWithQBOVendorFeature = (vendors: Array<{id: string; name: string; currency: string}> | null = [{id: 'vActive', name: 'Acme Co', currency: 'USD'}]) =>
            createMock<Policy>({
                requiresTag: false,
                requiresCategory: false,
                connections: {
                    [CONST.POLICY.CONNECTIONS.NAME.QBO]: {
                        config: {nonReimbursableExpensesExportDestination: CONST.QUICKBOOKS_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.CREDIT_CARD},
                        data: vendors ? {vendors} : {},
                    },
                },
            });

        beforeEach(async () => {
            // Default to beta-enabled so the four branches of the violation logic are reachable.
            // The "beta disabled" test overrides this below.
            isBetaEnabledSpy = jest.spyOn(Permissions, 'isBetaEnabled').mockImplementation((beta) => beta === CONST.BETAS.VENDOR_MATCHING);
            // Seed ONYXKEYS.BETAS so the module-level `allBetas` in ViolationsUtils transitions
            // from undefined (startup) to defined. The production code skips the reconcile block
            // entirely when `allBetas === undefined` to avoid stripping valid server-set violations
            // during the startup window; without seeding here the tests would never reach the
            // branches they're trying to exercise. The actual contents don't matter — the spy on
            // `Permissions.isBetaEnabled` decides the beta result — we just need `allBetas` defined.
            await Onyx.set(ONYXKEYS.BETAS, [CONST.BETAS.VENDOR_MATCHING]);
            await waitForBatchedUpdates();
        });

        afterEach(() => {
            isBetaEnabledSpy.mockRestore();
        });

        it('adds the violation when the transaction vendor is not in the policy vendor list', () => {
            policy = policyWithQBOVendorFeature();
            transaction.comment = {...transaction.comment, vendor: {externalID: 'v-missing', wasManuallySet: true}};
            const result = ViolationsUtils.getViolationsOnyxData({
                isVendorMatchingBetaEnabled: true,
                ownerLogin: undefined,
                updatedTransaction: transaction,
                transactionViolations,
                policy,
                policyTagList: policyTags,
                policyCategories,
                hasDependentTags: false,
                isInvoiceTransaction: false,
            });
            expect(result.value).toEqual(expect.arrayContaining([inactiveVendorViolation]));
        });

        it('does not duplicate the violation when one is already present and the vendor is still missing', () => {
            policy = policyWithQBOVendorFeature();
            transaction.comment = {...transaction.comment, vendor: {externalID: 'v-missing', wasManuallySet: true}};
            const result = ViolationsUtils.getViolationsOnyxData({
                isVendorMatchingBetaEnabled: true,
                ownerLogin: undefined,
                updatedTransaction: transaction,
                transactionViolations: [inactiveVendorViolation],
                policy,
                policyTagList: policyTags,
                policyCategories,
                hasDependentTags: false,
                isInvoiceTransaction: false,
            });
            const violations = getTransactionViolationsFromResult(result);
            expect(violations.filter((v) => v.name === CONST.VIOLATIONS.INACTIVE_VENDOR)).toHaveLength(1);
        });

        it('removes an existing violation when the vendor is restored in the policy list', () => {
            policy = policyWithQBOVendorFeature();
            transaction.comment = {...transaction.comment, vendor: {externalID: 'vActive', wasManuallySet: true}};
            const result = ViolationsUtils.getViolationsOnyxData({
                isVendorMatchingBetaEnabled: true,
                ownerLogin: undefined,
                updatedTransaction: transaction,
                transactionViolations: [inactiveVendorViolation],
                policy,
                policyTagList: policyTags,
                policyCategories,
                hasDependentTags: false,
                isInvoiceTransaction: false,
                policyVendors: {
                    vActive: {
                        externalID: 'vActive',
                        name: 'Acme Co',
                        enabled: true,
                    },
                },
            });
            expect(result.value).not.toContainEqual(inactiveVendorViolation);
        });

        it('preserves an existing violation when policyVendors is not provided even if the vendor is in the raw integration list', () => {
            policy = policyWithQBOVendorFeature();
            transaction.comment = {...transaction.comment, vendor: {externalID: 'vActive', wasManuallySet: true}};
            const result = ViolationsUtils.getViolationsOnyxData({
                isVendorMatchingBetaEnabled: true,
                ownerLogin: undefined,
                updatedTransaction: transaction,
                transactionViolations: [inactiveVendorViolation],
                policy,
                policyTagList: policyTags,
                policyCategories,
                hasDependentTags: false,
                isInvoiceTransaction: false,
            });
            expect(result.value).toContainEqual(inactiveVendorViolation);
        });

        it('adds the violation when the vendor remains in the raw integration list but is disabled in policyVendors', () => {
            const activeVendorID = 'vActive';
            policy = policyWithQBOVendorFeature();
            transaction.comment = {...transaction.comment, vendor: {externalID: activeVendorID, wasManuallySet: true}};
            const policyVendors: PolicyVendors = {
                [activeVendorID]: {
                    externalID: activeVendorID,
                    name: 'Acme Co',
                    enabled: false,
                },
            };
            const result = ViolationsUtils.getViolationsOnyxData({
                isVendorMatchingBetaEnabled: true,
                ownerLogin: undefined,
                updatedTransaction: transaction,
                transactionViolations: [],
                policy,
                policyTagList: policyTags,
                policyCategories,
                hasDependentTags: false,
                isInvoiceTransaction: false,
                policyVendors,
            });
            expect(result.value).toEqual(expect.arrayContaining([inactiveVendorViolation]));
        });

        it('retains an existing violation through an optimistic update while the vendor remains disabled in policyVendors', () => {
            const activeVendorID = 'vActive';
            policy = policyWithQBOVendorFeature();
            transaction.comment = {...transaction.comment, vendor: {externalID: activeVendorID, wasManuallySet: true}};
            const policyVendors: PolicyVendors = {
                [activeVendorID]: {
                    externalID: activeVendorID,
                    name: 'Acme Co',
                    enabled: false,
                },
            };
            const result = ViolationsUtils.getViolationsOnyxData({
                isVendorMatchingBetaEnabled: true,
                ownerLogin: undefined,
                updatedTransaction: transaction,
                transactionViolations: [inactiveVendorViolation],
                policy,
                policyTagList: policyTags,
                policyCategories,
                hasDependentTags: false,
                isInvoiceTransaction: false,
                policyVendors,
            });
            expect(result.value).toContainEqual(inactiveVendorViolation);
        });

        it('removes an existing violation when the vendor is re-enabled in policyVendors', () => {
            const activeVendorID = 'vActive';
            policy = policyWithQBOVendorFeature();
            transaction.comment = {...transaction.comment, vendor: {externalID: activeVendorID, wasManuallySet: true}};
            const policyVendors: PolicyVendors = {
                [activeVendorID]: {
                    externalID: activeVendorID,
                    name: 'Acme Co',
                    enabled: true,
                },
            };
            const result = ViolationsUtils.getViolationsOnyxData({
                isVendorMatchingBetaEnabled: true,
                ownerLogin: undefined,
                updatedTransaction: transaction,
                transactionViolations: [inactiveVendorViolation],
                policy,
                policyTagList: policyTags,
                policyCategories,
                hasDependentTags: false,
                isInvoiceTransaction: false,
                policyVendors,
            });
            expect(result.value).not.toContainEqual(inactiveVendorViolation);
        });

        it('leaves the violation untouched when the active integration vendor list is not loaded yet even if policyVendors is present', () => {
            const activeVendorID = 'vActive';
            policy = policyWithQBOVendorFeature(null);
            transaction.comment = {...transaction.comment, vendor: {externalID: activeVendorID, wasManuallySet: true}};
            const policyVendors: PolicyVendors = {
                [activeVendorID]: {
                    externalID: activeVendorID,
                    name: 'Acme Co',
                    enabled: false,
                },
            };
            const result = ViolationsUtils.getViolationsOnyxData({
                isVendorMatchingBetaEnabled: true,
                ownerLogin: undefined,
                updatedTransaction: transaction,
                transactionViolations: [inactiveVendorViolation],
                policy,
                policyTagList: policyTags,
                policyCategories,
                hasDependentTags: false,
                isInvoiceTransaction: false,
                policyVendors,
            });
            expect(result.value).toContainEqual(inactiveVendorViolation);
        });

        it('removes an existing violation when the user clears the vendor while the feature is still active', () => {
            policy = policyWithQBOVendorFeature();
            // transaction.comment has no vendor key — represents a cleared selection
            const result = ViolationsUtils.getViolationsOnyxData({
                isVendorMatchingBetaEnabled: true,
                ownerLogin: undefined,
                updatedTransaction: transaction,
                transactionViolations: [inactiveVendorViolation],
                policy,
                policyTagList: policyTags,
                policyCategories,
                hasDependentTags: false,
                isInvoiceTransaction: false,
            });
            expect(result.value).not.toContainEqual(inactiveVendorViolation);
        });

        it('removes an existing violation when the vendor feature is disabled (QBO export type changed)', () => {
            policy = createMock<Policy>({
                requiresTag: false,
                requiresCategory: false,
                connections: {
                    [CONST.POLICY.CONNECTIONS.NAME.QBO]: {
                        config: {nonReimbursableExpensesExportDestination: CONST.QUICKBOOKS_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.VENDOR_BILL},
                        data: {vendors: [{id: 'vActive', name: 'Acme Co', currency: 'USD'}]},
                    },
                },
            });
            transaction.comment = {...transaction.comment, vendor: {externalID: 'vActive', wasManuallySet: true}};
            const result = ViolationsUtils.getViolationsOnyxData({
                isVendorMatchingBetaEnabled: true,
                ownerLogin: undefined,
                updatedTransaction: transaction,
                transactionViolations: [inactiveVendorViolation],
                policy,
                policyTagList: policyTags,
                policyCategories,
                hasDependentTags: false,
                isInvoiceTransaction: false,
            });
            expect(result.value).not.toContainEqual(inactiveVendorViolation);
        });

        it('does not add the violation when the feature is inactive (no QBO connection)', () => {
            transaction.comment = {...transaction.comment, vendor: {externalID: 'v-anything', wasManuallySet: true}};
            const result = ViolationsUtils.getViolationsOnyxData({
                isVendorMatchingBetaEnabled: true,
                ownerLogin: undefined,
                updatedTransaction: transaction,
                transactionViolations,
                policy,
                policyTagList: policyTags,
                policyCategories,
                hasDependentTags: false,
                isInvoiceTransaction: false,
            });
            expect(result.value).not.toContainEqual(inactiveVendorViolation);
        });

        it('adds the violation when the vendorMatching beta is disabled but QBO is configured, because QBO (R1) is generally available', () => {
            isBetaEnabledSpy.mockImplementation(() => false);
            policy = policyWithQBOVendorFeature();
            transaction.comment = {...transaction.comment, vendor: {externalID: 'v-missing', wasManuallySet: true}};
            const result = ViolationsUtils.getViolationsOnyxData({
                isVendorMatchingBetaEnabled: false,
                ownerLogin: undefined,
                updatedTransaction: transaction,
                transactionViolations,
                policy,
                policyTagList: policyTags,
                policyCategories,
                hasDependentTags: false,
                isInvoiceTransaction: false,
            });
            expect(result.value).toEqual(expect.arrayContaining([inactiveVendorViolation]));
        });

        it('does not add the violation while the QBO vendor list is still hydrating (vendors undefined)', () => {
            // Given a QBO-configured workspace whose vendor list has not yet synced (data.vendors is undefined)
            policy = policyWithQBOVendorFeature(null);
            transaction.comment = {...transaction.comment, vendor: {externalID: 'v-anything', wasManuallySet: true}};

            // When violations are recomputed
            const result = ViolationsUtils.getViolationsOnyxData({
                isVendorMatchingBetaEnabled: true,
                ownerLogin: undefined,
                updatedTransaction: transaction,
                transactionViolations,
                policy,
                policyTagList: policyTags,
                policyCategories,
                hasDependentTags: false,
                isInvoiceTransaction: false,
            });

            // Then no inactive-vendor violation is added — we can't know whether the assigned vendor is missing until the list loads
            expect(result.value).not.toContainEqual(inactiveVendorViolation);
        });

        it('preserves an existing violation while the QBO vendor list is still hydrating', () => {
            // Given the vendor list is still hydrating but an inactive-vendor violation already exists from a prior real check
            policy = policyWithQBOVendorFeature(null);
            transaction.comment = {...transaction.comment, vendor: {externalID: 'vActive', wasManuallySet: true}};

            // When violations are recomputed
            const result = ViolationsUtils.getViolationsOnyxData({
                isVendorMatchingBetaEnabled: true,
                ownerLogin: undefined,
                updatedTransaction: transaction,
                transactionViolations: [inactiveVendorViolation],
                policy,
                policyTagList: policyTags,
                policyCategories,
                hasDependentTags: false,
                isInvoiceTransaction: false,
            });

            // Then the existing violation is not stripped — stripping it pre-hydration would briefly hide a legitimate violation
            expect(result.value).toContainEqual(inactiveVendorViolation);
        });

        describe('Sage Intacct (R2)', () => {
            // Pass a `vendors` array to control the synced list, or `null` to simulate the list still
            // hydrating. Intacct vendors carry the display name in `value`.
            const policyWithIntacctVendorFeature = (
                nonReimbursable: SageIntacctExportConfig['nonReimbursable'] = CONST.SAGE_INTACCT_NON_REIMBURSABLE_EXPENSE_TYPE.CREDIT_CARD_CHARGE,
                vendors: Array<{id: string; name: string; value: string}> | null = [{id: 'ivActive', name: 'V001', value: 'Acme Intacct'}],
            ) =>
                createMock<Policy>({
                    requiresTag: false,
                    requiresCategory: false,
                    connections: {
                        [CONST.POLICY.CONNECTIONS.NAME.SAGE_INTACCT]: {
                            config: {export: {nonReimbursable}},
                            data: vendors ? {vendors} : {},
                        },
                    },
                });

            it('adds the violation when the vendorMatching beta is disabled but Intacct is configured, because Intacct (R2) is generally available', () => {
                isBetaEnabledSpy.mockImplementation(() => false);
                policy = policyWithIntacctVendorFeature();
                transaction.comment = {...transaction.comment, vendor: {externalID: 'iv-missing', wasManuallySet: true}};
                const result = ViolationsUtils.getViolationsOnyxData({
                    ownerLogin: undefined,
                    isVendorMatchingBetaEnabled: false,
                    updatedTransaction: transaction,
                    transactionViolations,
                    policy,
                    policyTagList: policyTags,
                    policyCategories,
                    hasDependentTags: false,
                    isInvoiceTransaction: false,
                });
                expect(result.value).toEqual(expect.arrayContaining([inactiveVendorViolation]));
            });

            it('does not add the violation when the Intacct vendor is in the synced list', () => {
                isBetaEnabledSpy.mockImplementation(() => false);
                policy = policyWithIntacctVendorFeature();
                transaction.comment = {...transaction.comment, vendor: {externalID: 'ivActive', wasManuallySet: true}};
                const result = ViolationsUtils.getViolationsOnyxData({
                    ownerLogin: undefined,
                    isVendorMatchingBetaEnabled: false,
                    updatedTransaction: transaction,
                    transactionViolations,
                    policy,
                    policyTagList: policyTags,
                    policyCategories,
                    hasDependentTags: false,
                    isInvoiceTransaction: false,
                });
                expect(result.value).not.toContainEqual(inactiveVendorViolation);
            });

            it('does not add the violation while the Intacct vendor list is still hydrating (vendors undefined)', () => {
                isBetaEnabledSpy.mockImplementation(() => false);
                policy = policyWithIntacctVendorFeature(CONST.SAGE_INTACCT_NON_REIMBURSABLE_EXPENSE_TYPE.CREDIT_CARD_CHARGE, null);
                transaction.comment = {...transaction.comment, vendor: {externalID: 'iv-anything', wasManuallySet: true}};
                const result = ViolationsUtils.getViolationsOnyxData({
                    ownerLogin: undefined,
                    isVendorMatchingBetaEnabled: false,
                    updatedTransaction: transaction,
                    transactionViolations,
                    policy,
                    policyTagList: policyTags,
                    policyCategories,
                    hasDependentTags: false,
                    isInvoiceTransaction: false,
                });
                expect(result.value).not.toContainEqual(inactiveVendorViolation);
            });

            it('removes an existing violation when the Intacct export switches to Vendor Bill with the beta disabled', () => {
                isBetaEnabledSpy.mockImplementation(() => false);
                policy = policyWithIntacctVendorFeature(CONST.SAGE_INTACCT_NON_REIMBURSABLE_EXPENSE_TYPE.VENDOR_BILL);
                transaction.comment = {...transaction.comment, vendor: {externalID: 'iv-missing', wasManuallySet: true}};
                const result = ViolationsUtils.getViolationsOnyxData({
                    ownerLogin: undefined,
                    isVendorMatchingBetaEnabled: false,
                    updatedTransaction: transaction,
                    transactionViolations: [inactiveVendorViolation],
                    policy,
                    policyTagList: policyTags,
                    policyCategories,
                    hasDependentTags: false,
                    isInvoiceTransaction: false,
                });
                expect(result.value).not.toContainEqual(inactiveVendorViolation);
            });
        });

        describe('Xero (R4)', () => {
            // Placeholder for "Xero connected, contacts not yet synced". Explicit symbol avoids the
            // default-parameter trap where `undefined` would fall back to the populated default.
            const XERO_CONTACTS_UNSYNCED = Symbol('XERO_CONTACTS_UNSYNCED');
            const policyWithXeroVendorFeature = (
                contacts: Record<string, {id: string; name: string; email: string}> | typeof XERO_CONTACTS_UNSYNCED = {
                    xcActive: {id: 'xcActive', name: 'Acme Xero', email: 'acme@example.com'},
                },
            ) =>
                createMock<Policy>({
                    requiresTag: false,
                    requiresCategory: false,
                    connections: {
                        [CONST.POLICY.CONNECTIONS.NAME.XERO]: {
                            config: {isConfigured: true},
                            data: contacts === XERO_CONTACTS_UNSYNCED ? {} : {contacts},
                        },
                    },
                });

            it('adds the violation when the Xero supplier ID is not in the synced contacts list', () => {
                // Given a Xero workspace and a transaction whose vendor is missing from the synced contacts
                policy = policyWithXeroVendorFeature();
                transaction.comment = {...transaction.comment, vendor: {externalID: 'xcMissing', wasManuallySet: true}};

                // When violations are recomputed
                const result = ViolationsUtils.getViolationsOnyxData({
                    isVendorMatchingBetaEnabled: true,
                    ownerLogin: undefined,
                    updatedTransaction: transaction,
                    transactionViolations,
                    policy,
                    policyTagList: policyTags,
                    policyCategories,
                    hasDependentTags: false,
                    isInvoiceTransaction: false,
                });

                // Then the plain inactive vendor violation is added, the same as for every other integration
                expect(result.value).toEqual(expect.arrayContaining([inactiveVendorViolation]));
            });

            it('removes an existing violation when the Xero supplier is restored in the contacts list', () => {
                policy = policyWithXeroVendorFeature();
                transaction.comment = {...transaction.comment, vendor: {externalID: 'xcActive', wasManuallySet: true}};
                const result = ViolationsUtils.getViolationsOnyxData({
                    isVendorMatchingBetaEnabled: true,
                    ownerLogin: undefined,
                    updatedTransaction: transaction,
                    transactionViolations: [inactiveVendorViolation],
                    policy,
                    policyTagList: policyTags,
                    policyCategories,
                    hasDependentTags: false,
                    isInvoiceTransaction: false,
                    policyVendors: {
                        xcActive: {
                            externalID: 'xcActive',
                            name: 'Acme Xero',
                            enabled: true,
                        },
                    },
                });
                expect(result.value).not.toContainEqual(inactiveVendorViolation);
            });

            it('does NOT add the violation when Xero contacts have not synced yet (data.contacts undefined) — the guardrail', () => {
                // Integration-Server hasn't populated suppliers for the workspace yet. We don't
                // know the supplier list, so we must not flag the existing transaction vendor as
                // missing. Otherwise every matched transaction would falsely flag inactive between
                // the Xero connection and the first supplier sync.
                policy = policyWithXeroVendorFeature(XERO_CONTACTS_UNSYNCED);
                transaction.comment = {...transaction.comment, vendor: {externalID: 'xcAnything', wasManuallySet: true}};
                const result = ViolationsUtils.getViolationsOnyxData({
                    isVendorMatchingBetaEnabled: true,
                    ownerLogin: undefined,
                    updatedTransaction: transaction,
                    transactionViolations,
                    policy,
                    policyTagList: policyTags,
                    policyCategories,
                    hasDependentTags: false,
                    isInvoiceTransaction: false,
                });
                expect(result.value).not.toContainEqual(inactiveVendorViolation);
            });

            it('does NOT remove a server-fired violation while Xero contacts are unsynced (avoids stripping the server signal during the sync gap)', () => {
                // Mirror of the prior test from the inverse angle: when contacts are unknown and a
                // server-fired inactiveVendor violation is already on the transaction, the App
                // must preserve it rather than wiping it during the sync gap.
                policy = policyWithXeroVendorFeature(XERO_CONTACTS_UNSYNCED);
                transaction.comment = {...transaction.comment, vendor: {externalID: 'xcActive', wasManuallySet: true}};
                const result = ViolationsUtils.getViolationsOnyxData({
                    isVendorMatchingBetaEnabled: true,
                    ownerLogin: undefined,
                    updatedTransaction: transaction,
                    transactionViolations: [inactiveVendorViolation],
                    policy,
                    policyTagList: policyTags,
                    policyCategories,
                    hasDependentTags: false,
                    isInvoiceTransaction: false,
                });
                expect(result.value).toEqual(expect.arrayContaining([inactiveVendorViolation]));
            });

            it('adds the violation when the vendorMatching beta is disabled but Xero is configured, because Xero (R3) is generally available', () => {
                // Given a configured Xero workspace and a transaction whose supplier is missing from the synced contacts
                isBetaEnabledSpy.mockImplementation(() => false);
                policy = policyWithXeroVendorFeature();
                transaction.comment = {...transaction.comment, vendor: {externalID: 'xcMissing', wasManuallySet: true}};

                // When violations are recomputed without the vendorMatching beta
                const result = ViolationsUtils.getViolationsOnyxData({
                    isVendorMatchingBetaEnabled: false,
                    ownerLogin: undefined,
                    updatedTransaction: transaction,
                    transactionViolations,
                    policy,
                    policyTagList: policyTags,
                    policyCategories,
                    hasDependentTags: false,
                    isInvoiceTransaction: false,
                });

                // Then the violation is added because Xero does not depend on the beta
                expect(result.value).toEqual(expect.arrayContaining([inactiveVendorViolation]));
            });

            it('removes an existing violation when the Xero connection is not configured with the beta disabled', () => {
                // Given a Xero connection in the middle of a tenant switch and a transaction that already carries the violation
                isBetaEnabledSpy.mockImplementation(() => false);
                policy = createMock<Policy>({
                    requiresTag: false,
                    requiresCategory: false,
                    connections: {
                        [CONST.POLICY.CONNECTIONS.NAME.XERO]: {
                            config: {isConfigured: false},
                            data: {contacts: {xcActive: {id: 'xcActive', name: 'Acme Xero', email: 'acme@example.com'}}},
                        },
                    },
                });
                transaction.comment = {...transaction.comment, vendor: {externalID: 'xcMissing', wasManuallySet: true}};

                // When violations are recomputed without the vendorMatching beta
                const result = ViolationsUtils.getViolationsOnyxData({
                    isVendorMatchingBetaEnabled: false,
                    ownerLogin: undefined,
                    updatedTransaction: transaction,
                    transactionViolations: [inactiveVendorViolation],
                    policy,
                    policyTagList: policyTags,
                    policyCategories,
                    hasDependentTags: false,
                    isInvoiceTransaction: false,
                });

                // Then the violation is cleared because general availability did not widen the configuration gate
                expect(result.value).not.toEqual(expect.arrayContaining([expect.objectContaining({name: CONST.VIOLATIONS.INACTIVE_VENDOR})]));
            });

            it('still fires for a missing QBO vendor when both QBO and Xero are connected but Xero contacts are unsynced (regression — dual-connection state)', () => {
                // QBO is the active matching source (Credit Card export). Xero is also connected —
                // e.g. an admin started setting up Xero but Integration-Server hasn't synced
                // contacts yet. The guardrail must only fire when Xero is the active source; here
                // QBO owns the vendor list, so a QBO vendor ID that isn't in the QBO vendor list
                // must still flag inactive.
                policy = createMock<Policy>({
                    requiresTag: false,
                    requiresCategory: false,
                    connections: {
                        [CONST.POLICY.CONNECTIONS.NAME.QBO]: {
                            config: {nonReimbursableExpensesExportDestination: CONST.QUICKBOOKS_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.CREDIT_CARD},
                            data: {vendors: [{id: 'vActive', name: 'Acme QBO', currency: 'USD'}]},
                        },
                        [CONST.POLICY.CONNECTIONS.NAME.XERO]: {
                            config: {},
                            data: {},
                        },
                    },
                });
                transaction.comment = {...transaction.comment, vendor: {externalID: 'v-missing', wasManuallySet: true}};
                const result = ViolationsUtils.getViolationsOnyxData({
                    isVendorMatchingBetaEnabled: true,
                    ownerLogin: undefined,
                    updatedTransaction: transaction,
                    transactionViolations,
                    policy,
                    policyTagList: policyTags,
                    policyCategories,
                    hasDependentTags: false,
                    isInvoiceTransaction: false,
                });
                expect(result.value).toEqual(expect.arrayContaining([inactiveVendorViolation]));
            });
        });
    });

    // ViolationsUtils takes the resolved beta as a boolean from its caller. These tests go through
    // the real Permissions.isBetaEnabled so the override precedence that produces that boolean stays
    // covered. QuickBooks Desktop still requires the vendor matching beta.
    describe('vendorMatching beta overrides', () => {
        const policyWithQBDVendorFeature = () =>
            createMock<Policy>({
                requiresTag: false,
                requiresCategory: false,
                connections: {
                    [CONST.POLICY.CONNECTIONS.NAME.QBD]: {
                        config: createMock({
                            apiProvider: CONST.QUICKBOOKS_DESKTOP_CONFIG.API_PROVIDER.CODAT,
                            export: {nonReimbursable: CONST.QUICKBOOKS_DESKTOP_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.CREDIT_CARD},
                        }),
                        data: {vendors: [{id: 'qbdActive', name: 'Contoso Supplies', currency: 'USD', email: ''}]},
                    },
                },
            });

        const resolveVendorMatchingBeta = (betas: Beta[], betaOverrides: BetaOverrides) =>
            Permissions.isBetaEnabled(CONST.BETAS.VENDOR_MATCHING, betas, undefined, betaOverrides, CONST.ENVIRONMENT.DEV);

        const getViolationsForMissingVendor = (isVendorMatchingBetaEnabled: boolean | undefined) =>
            ViolationsUtils.getViolationsOnyxData({
                isVendorMatchingBetaEnabled,
                ownerLogin: undefined,
                updatedTransaction: {...transaction, comment: {...transaction.comment, vendor: {externalID: 'qbdMissing', wasManuallySet: true}}},
                transactionViolations,
                policy: policyWithQBDVendorFeature(),
                policyTagList: policyTags,
                policyCategories,
                hasDependentTags: false,
                isInvoiceTransaction: false,
            });

        const getViolationsForExistingInactiveVendor = (isVendorMatchingBetaEnabled: boolean | undefined) =>
            ViolationsUtils.getViolationsOnyxData({
                isVendorMatchingBetaEnabled,
                ownerLogin: undefined,
                updatedTransaction: {...transaction, comment: {...transaction.comment, vendor: {externalID: 'qbdMissing', wasManuallySet: true}}},
                transactionViolations: [inactiveVendorViolation],
                policy: policyWithQBDVendorFeature(),
                policyTagList: policyTags,
                policyCategories,
                hasDependentTags: false,
                isInvoiceTransaction: false,
            });

        afterEach(async () => {
            await Onyx.set(ONYXKEYS.BETA_OVERRIDES, null);
            await waitForBatchedUpdates();
        });

        it('applies the violation when the beta is off on the account but pinned on locally', async () => {
            // Given an account without the beta that pinned it on locally
            await Onyx.set(ONYXKEYS.BETAS, []);
            await Onyx.set(ONYXKEYS.BETA_OVERRIDES, {[CONST.BETAS.VENDOR_MATCHING]: true});
            await waitForBatchedUpdates();

            // When violations are recomputed for a transaction whose vendor is missing
            const result = getViolationsForMissingVendor(resolveVendorMatchingBeta([], {[CONST.BETAS.VENDOR_MATCHING]: true}));

            // Then the override wins and the violation is added
            expect(result.value).toEqual(expect.arrayContaining([inactiveVendorViolation]));
        });

        it('skips the violation when the beta is on for the account but pinned off locally', async () => {
            // Given an account with the beta that pinned it off locally
            await Onyx.set(ONYXKEYS.BETAS, [CONST.BETAS.VENDOR_MATCHING]);
            await Onyx.set(ONYXKEYS.BETA_OVERRIDES, {[CONST.BETAS.VENDOR_MATCHING]: false});
            await waitForBatchedUpdates();

            // When violations are recomputed for a transaction whose vendor is missing
            const result = getViolationsForMissingVendor(resolveVendorMatchingBeta([CONST.BETAS.VENDOR_MATCHING], {[CONST.BETAS.VENDOR_MATCHING]: false}));

            // Then the override wins and the violation is left out
            expect(result.value).not.toEqual(expect.arrayContaining([expect.objectContaining({name: CONST.VIOLATIONS.INACTIVE_VENDOR})]));
        });

        it('leaves an existing violation alone while the account betas have not loaded yet, and clears it once they load with the beta off', () => {
            // Given a transaction that already carries a server-fired violation
            // When violations are recomputed before the betas are known
            const beforeBetasLoad = getViolationsForExistingInactiveVendor(undefined);

            // Then the violation survives, because treating an unknown beta as off would strip it
            expect(beforeBetasLoad.value).toEqual(expect.arrayContaining([inactiveVendorViolation]));

            // And once the betas have loaded and the beta really is off, the same call clears it.
            // Matching on the name alone, so that changing the violation's flags cannot pass for removing it
            const afterBetasLoad = getViolationsForExistingInactiveVendor(false);
            expect(afterBetasLoad.value).not.toEqual(expect.arrayContaining([expect.objectContaining({name: CONST.VIOLATIONS.INACTIVE_VENDOR})]));
        });
    });

    describe('shouldRemoveRejectedExpenseViolation (move transaction / explicit removal)', () => {
        const autoRejectedViolation: TransactionViolation = {
            name: CONST.VIOLATIONS.AUTO_REPORTED_REJECTED_EXPENSE,
            type: CONST.VIOLATION_TYPES.VIOLATION,
            showInReview: true,
        };

        it('removes AUTO_REPORTED_REJECTED_EXPENSE from output when shouldRemoveRejectedExpenseViolation is true', () => {
            const result = ViolationsUtils.getViolationsOnyxData({
                isVendorMatchingBetaEnabled: false,
                ownerLogin: undefined,
                updatedTransaction: transaction,
                transactionViolations: [autoRejectedViolation],
                policy,
                policyTagList: policyTags,
                policyCategories,
                hasDependentTags: false,
                isInvoiceTransaction: false,
                shouldRemoveRejectedExpenseViolation: true,
            });
            const violations = getTransactionViolationsFromResult(result);
            expect(violations.some((v) => v.name === CONST.VIOLATIONS.AUTO_REPORTED_REJECTED_EXPENSE)).toBe(false);
        });

        it('keeps AUTO_REPORTED_REJECTED_EXPENSE when the 11th param is omitted and submitter-edit branch does not apply', () => {
            const result = ViolationsUtils.getViolationsOnyxData({
                isVendorMatchingBetaEnabled: false,
                ownerLogin: undefined,
                updatedTransaction: transaction,
                transactionViolations: [autoRejectedViolation],
                policy,
                policyTagList: policyTags,
                policyCategories,
                hasDependentTags: false,
                isInvoiceTransaction: false,
            });
            const violations = getTransactionViolationsFromResult(result);
            expect(violations.some((v) => v.name === CONST.VIOLATIONS.AUTO_REPORTED_REJECTED_EXPENSE)).toBe(true);
        });
    });
});

const getFakeTransaction = (transactionID: string, comment?: Transaction['comment']) => ({
    transactionID,
    attendees: [{email: 'text@expensify.com'}],
    reportID: '1234',
    amount: 100,
    comment: comment ?? {},
    created: '2023-07-24 13:46:20',
    merchant: 'United Airlines',
    currency: 'USD',
});

const CARLOS_EMAIL = 'cmartins@expensifail.com';
const CARLOS_ACCOUNT_ID = 1;

describe('getViolations', () => {
    beforeAll(() => {
        Onyx.init({
            keys: ONYXKEYS,
            initialKeyStates: {
                [ONYXKEYS.SESSION]: {
                    email: CARLOS_EMAIL,
                    accountID: CARLOS_ACCOUNT_ID,
                },
            },
        });
    });

    afterEach(() => Onyx.clear());

    it('should check if violation is dismissed or not', async () => {
        const transaction = getFakeTransaction('123', {
            dismissedViolations: {smartscanFailed: {[CARLOS_EMAIL]: CARLOS_ACCOUNT_ID.toString()}},
        });

        const transactionCollectionDataSet: TransactionCollectionDataSet = {
            [`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`]: transaction,
        };

        await Onyx.multiSet({...transactionCollectionDataSet});

        const isSmartScanDismissed = isViolationDismissed(transaction, smartScanFailedViolation, CARLOS_EMAIL, CARLOS_ACCOUNT_ID, undefined, undefined, undefined);
        const isDuplicateViolationDismissed = isViolationDismissed(transaction, duplicatedTransactionViolation, CARLOS_EMAIL, CARLOS_ACCOUNT_ID, undefined, undefined, undefined);

        expect(isSmartScanDismissed).toBeTruthy();
        expect(isDuplicateViolationDismissed).toBeFalsy();
    });

    it('should check if violation is dismissed or not (with report and policy params)', async () => {
        const policy: Policy = {
            id: 'test-policy-id',
            name: 'Test Policy',
            type: CONST.POLICY.TYPE.TEAM,
            role: CONST.POLICY.ROLE.ADMIN,
            owner: CARLOS_EMAIL,
            autoReporting: true,
            autoReportingFrequency: CONST.POLICY.AUTO_REPORTING_FREQUENCIES.WEEKLY,
            outputCurrency: CONST.CURRENCY.USD,
        };

        const report: Report = {
            reportID: 'test-report-id',
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: CARLOS_ACCOUNT_ID,
            policyID: policy.id,
            stateNum: CONST.REPORT.STATE_NUM.OPEN,
            statusNum: CONST.REPORT.STATUS_NUM.OPEN,
        };

        const transaction = getFakeTransaction('123', {
            dismissedViolations: {smartscanFailed: {[CARLOS_EMAIL]: CARLOS_ACCOUNT_ID.toString()}},
        });

        const transactionCollectionDataSet: TransactionCollectionDataSet = {
            [`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`]: transaction,
        };

        await Onyx.multiSet({...transactionCollectionDataSet});

        const isSmartScanDismissed = isViolationDismissed(transaction, smartScanFailedViolation, CARLOS_EMAIL, CARLOS_ACCOUNT_ID, report, undefined, policy);
        const isDuplicateViolationDismissed = isViolationDismissed(transaction, duplicatedTransactionViolation, CARLOS_EMAIL, CARLOS_ACCOUNT_ID, report, undefined, policy);

        expect(isSmartScanDismissed).toBeTruthy();
        expect(isDuplicateViolationDismissed).toBeFalsy();
    });

    it('should return filtered out dismissed violations', async () => {
        const transaction = getFakeTransaction('123', {
            dismissedViolations: {smartscanFailed: {[CARLOS_EMAIL]: CARLOS_ACCOUNT_ID.toString()}},
        });

        const transactionCollectionDataSet: TransactionCollectionDataSet = {
            [`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`]: transaction,
        };

        const transactionViolationsCollection = {
            [`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transaction.transactionID}`]: [duplicatedTransactionViolation, smartScanFailedViolation, tagOutOfPolicyViolation],
        };

        await Onyx.multiSet({...transactionCollectionDataSet});

        // Should filter out the smartScanFailedViolation
        const filteredViolations = getTransactionViolations(transaction, transactionViolationsCollection, CARLOS_EMAIL, CARLOS_ACCOUNT_ID, undefined, undefined, undefined);
        expect(filteredViolations).toEqual([duplicatedTransactionViolation, tagOutOfPolicyViolation]);
    });

    it('should return filtered out dismissed violations (with report and policy params)', async () => {
        const policy: Policy = {
            id: 'test-policy-id',
            name: 'Test Policy',
            type: CONST.POLICY.TYPE.TEAM,
            role: CONST.POLICY.ROLE.ADMIN,
            owner: CARLOS_EMAIL,
            autoReporting: true,
            autoReportingFrequency: CONST.POLICY.AUTO_REPORTING_FREQUENCIES.INSTANT,
            outputCurrency: CONST.CURRENCY.USD,
        };

        const report: Report = {
            reportID: 'test-report-id',
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: CARLOS_ACCOUNT_ID,
            policyID: policy.id,
            stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
            statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
        };

        const transaction = getFakeTransaction('123', {
            dismissedViolations: {smartscanFailed: {[CARLOS_EMAIL]: CARLOS_ACCOUNT_ID.toString()}},
        });

        const transactionCollectionDataSet: TransactionCollectionDataSet = {
            [`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`]: transaction,
        };

        const transactionViolationsCollection = {
            [`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transaction.transactionID}`]: [duplicatedTransactionViolation, smartScanFailedViolation, tagOutOfPolicyViolation],
        };

        await Onyx.multiSet({...transactionCollectionDataSet});

        // Should filter out the smartScanFailedViolation
        const filteredViolations = getTransactionViolations(transaction, transactionViolationsCollection, CARLOS_EMAIL, CARLOS_ACCOUNT_ID, report, CARLOS_EMAIL, policy);
        expect(filteredViolations).toEqual([duplicatedTransactionViolation, tagOutOfPolicyViolation]);
    });

    it('checks if transaction has warning type violation after filtering dismissed violations', async () => {
        const transaction = getFakeTransaction('123', {
            dismissedViolations: {smartscanFailed: {[CARLOS_EMAIL]: CARLOS_ACCOUNT_ID.toString()}},
        });

        const transactionCollectionDataSet: TransactionCollectionDataSet = {
            [`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`]: transaction,
        };

        const transactionViolationsCollection = {
            [`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transaction.transactionID}`]: [duplicatedTransactionViolation, smartScanFailedViolation, tagOutOfPolicyViolation],
        };

        await Onyx.multiSet({...transactionCollectionDataSet});
        const hasWarningTypeViolationRes = hasWarningTypeViolation(transaction, transactionViolationsCollection, '', CONST.DEFAULT_NUMBER_ID, undefined, undefined, undefined);
        expect(hasWarningTypeViolationRes).toBeTruthy();
    });

    it('checks if transaction has warning type violation after filtering dismissed violations (with report and policy params)', async () => {
        const policy: Policy = {
            id: 'test-policy-id',
            name: 'Test Policy',
            type: CONST.POLICY.TYPE.TEAM,
            role: CONST.POLICY.ROLE.ADMIN,
            owner: CARLOS_EMAIL,
            autoReporting: true,
            autoReportingFrequency: CONST.POLICY.AUTO_REPORTING_FREQUENCIES.MONTHLY,
            outputCurrency: CONST.CURRENCY.USD,
            pendingAction: undefined,
        };

        const report: Report = {
            reportID: 'test-report-id',
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: CARLOS_ACCOUNT_ID,
            policyID: policy.id,
            stateNum: CONST.REPORT.STATE_NUM.OPEN,
            statusNum: CONST.REPORT.STATUS_NUM.OPEN,
        };

        const transaction = getFakeTransaction('123', {
            dismissedViolations: {smartscanFailed: {[CARLOS_EMAIL]: CARLOS_ACCOUNT_ID.toString()}},
        });

        const transactionCollectionDataSet: TransactionCollectionDataSet = {
            [`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`]: transaction,
        };

        const transactionViolationsCollection = {
            [`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transaction.transactionID}`]: [duplicatedTransactionViolation, smartScanFailedViolation, tagOutOfPolicyViolation],
        };

        await Onyx.multiSet({...transactionCollectionDataSet});
        const hasWarningTypeViolationRes = hasWarningTypeViolation(transaction, transactionViolationsCollection, CARLOS_EMAIL, CARLOS_ACCOUNT_ID, report, CARLOS_EMAIL, policy);
        expect(hasWarningTypeViolationRes).toBeTruthy();
    });
});

const brokenCardConnectionViolation: TransactionViolation = {
    name: CONST.VIOLATIONS.RTER,
    type: CONST.VIOLATION_TYPES.VIOLATION,
    data: {
        brokenBankConnection: true,
        isAdmin: true,
        rterType: CONST.RTER_VIOLATION_TYPES.BROKEN_CARD_CONNECTION,
    },
};

const brokenCardConnection530Violation: TransactionViolation = {
    name: CONST.VIOLATIONS.RTER,
    type: CONST.VIOLATION_TYPES.VIOLATION,
    data: {
        brokenBankConnection: true,
        isAdmin: false,
        rterType: CONST.RTER_VIOLATION_TYPES.BROKEN_CARD_CONNECTION_530,
    },
};

const brokenCardConnection531Violation: TransactionViolation = {
    name: CONST.VIOLATIONS.RTER,
    type: CONST.VIOLATION_TYPES.VIOLATION,
    data: {
        rterType: CONST.RTER_VIOLATION_TYPES.BROKEN_CARD_CONNECTION_531,
    },
};

const brokenCardConnectionReauthViolation: TransactionViolation = {
    name: CONST.VIOLATIONS.RTER,
    type: CONST.VIOLATION_TYPES.VIOLATION,
    data: {
        isAdmin: true,
        rterType: CONST.RTER_VIOLATION_TYPES.BROKEN_CARD_CONNECTION_REAUTH,
    },
};

describe('getViolationTranslation', () => {
    beforeEach(() => IntlStore.load(CONST.LOCALES.EN));

    const createComparison = (left: string, operator: RuleFilterComparison['operator'], right: RuleFilterComparison['right']): RuleFilterComparison => ({left, operator, right});
    const createAndFilter = (left: RuleFilterNode, right: RuleFilterNode): RuleFilterNode => ({left, operator: CONST.SEARCH.SYNTAX_OPERATORS.AND, right});

    const ruleViolationTestCases: Array<{description: string; filters: RuleFilterNode; expectedMessage: string}> = [
        {
            description: 'an uncategorized expense',
            filters: createComparison(CONST.SEARCH.SYNTAX_FILTER_KEYS.CATEGORY, CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO, CONST.SEARCH.CATEGORY_EMPTY_VALUE),
            expectedMessage: 'Expense without a category',
        },
        {
            description: 'an expense with either tag',
            filters: createComparison(CONST.SEARCH.SYNTAX_FILTER_KEYS.TAG, CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO, ['Client', 'Internal']),
            expectedMessage: 'Expense tagged Client or Internal',
        },
        {
            description: 'any expense',
            filters: createComparison(CONST.SEARCH.SYNTAX_FILTER_KEYS.MERCHANT, CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO, '.'),
            expectedMessage: 'Any expense',
        },
        {
            description: 'a merchant that does not contain a value',
            filters: createComparison(CONST.SEARCH.SYNTAX_FILTER_KEYS.MERCHANT, CONST.SEARCH.SYNTAX_OPERATORS.NOT_CONTAINS, 'Personal'),
            expectedMessage: 'Expense not from merchants containing Personal',
        },
        {
            description: 'an amount at or above a limit',
            filters: createComparison(CONST.SEARCH.SYNTAX_FILTER_KEYS.AMOUNT, CONST.SEARCH.SYNTAX_OPERATORS.GREATER_THAN_OR_EQUAL_TO, 1234),
            expectedMessage: 'Expense $12.34 or more',
        },
        {
            description: 'an amount within a range',
            filters: createAndFilter(
                createComparison(CONST.SEARCH.SYNTAX_FILTER_KEYS.AMOUNT, CONST.SEARCH.SYNTAX_OPERATORS.GREATER_THAN, 10000),
                createComparison(CONST.SEARCH.SYNTAX_FILTER_KEYS.AMOUNT, CONST.SEARCH.SYNTAX_OPERATORS.LOWER_THAN, 20000),
            ),
            expectedMessage: 'Expense over $100.00 under $200.00',
        },
        {
            description: 'a merchant category code',
            filters: createComparison(CONST.SEARCH.SYNTAX_FILTER_KEYS.MCC, CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO, 5812),
            expectedMessage: 'Expense at MCC 5812',
        },
        {
            description: 'an expense without a receipt',
            filters: createComparison(CONST.SEARCH.SYNTAX_FILTER_KEYS.HAS, CONST.SEARCH.SYNTAX_OPERATORS.NOT_EQUAL_TO, CONST.SEARCH.HAS_VALUES.RECEIPT),
            expectedMessage: 'Expense without a receipt',
        },
        {
            description: 'an expense with an attachment',
            filters: createComparison(CONST.SEARCH.SYNTAX_FILTER_KEYS.HAS, CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO, CONST.SEARCH.HAS_VALUES.ATTACHMENT),
            expectedMessage: 'Expense with an attachment',
        },
        {
            description: 'a vendor',
            filters: createComparison(CONST.SEARCH.SYNTAX_FILTER_KEYS.VENDOR, CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO, 'vendor-office-depot'),
            expectedMessage: 'Expense from vendor-office-depot',
        },
        {
            description: 'one of several expense types',
            filters: createComparison(CONST.SEARCH.SYNTAX_FILTER_KEYS.EXPENSE_TYPE, CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO, [
                CONST.SEARCH.TRANSACTION_TYPE.PER_DIEM,
                CONST.SEARCH.TRANSACTION_TYPE.CASH,
                CONST.SEARCH.TRANSACTION_TYPE.CARD,
            ]),
            expectedMessage: 'Per diem or cash or card expense',
        },
        {
            description: 'a non-matching purchase currency',
            filters: createComparison(CONST.SEARCH.SYNTAX_FILTER_KEYS.PURCHASE_CURRENCY, CONST.SEARCH.SYNTAX_OPERATORS.NOT_EQUAL_TO, 'EUR'),
            expectedMessage: 'Expense not paid in EUR',
        },
        {
            description: 'a billable expense',
            filters: createComparison(CONST.SEARCH.SYNTAX_FILTER_KEYS.BILLABLE, CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO, CONST.SEARCH.BOOLEAN.YES),
            expectedMessage: 'Billable expense',
        },
        {
            description: 'a non-reimbursable expense',
            filters: createComparison(CONST.SEARCH.SYNTAX_FILTER_KEYS.REIMBURSABLE, CONST.SEARCH.SYNTAX_OPERATORS.NOT_EQUAL_TO, CONST.SEARCH.BOOLEAN.YES),
            expectedMessage: 'Non-reimbursable expense',
        },
        {
            description: 'a merchant without a receipt',
            filters: createAndFilter(
                createComparison(CONST.SEARCH.SYNTAX_FILTER_KEYS.MERCHANT, CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO, 'Uber'),
                createComparison(CONST.SEARCH.SYNTAX_FILTER_KEYS.HAS, CONST.SEARCH.SYNTAX_OPERATORS.NOT_EQUAL_TO, CONST.SEARCH.HAS_VALUES.RECEIPT),
            ),
            expectedMessage: 'Expense from Uber without a receipt',
        },
        {
            description: 'a categorized, tagged expense above a limit',
            filters: createAndFilter(
                createComparison(CONST.SEARCH.SYNTAX_FILTER_KEYS.CATEGORY, CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO, 'Meals'),
                createAndFilter(
                    createComparison(CONST.SEARCH.SYNTAX_FILTER_KEYS.AMOUNT, CONST.SEARCH.SYNTAX_OPERATORS.GREATER_THAN_OR_EQUAL_TO, 1234),
                    createComparison(CONST.SEARCH.SYNTAX_FILTER_KEYS.TAG, CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO, 'Client'),
                ),
            ),
            expectedMessage: 'Meals expense $12.34 or more tagged Client',
        },
        {
            description: 'a billable travel expense from a merchant',
            filters: createAndFilter(
                createAndFilter(
                    createComparison(CONST.SEARCH.SYNTAX_FILTER_KEYS.BILLABLE, CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO, CONST.SEARCH.BOOLEAN.YES),
                    createComparison(CONST.SEARCH.SYNTAX_FILTER_KEYS.CATEGORY, CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO, 'Travel'),
                ),
                createComparison(CONST.SEARCH.SYNTAX_FILTER_KEYS.MERCHANT, CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO, 'Airbnb'),
            ),
            expectedMessage: 'Billable Travel expense from Airbnb',
        },
        {
            description: 'a tagged expense above a limit without a receipt',
            filters: createAndFilter(
                createComparison(CONST.SEARCH.SYNTAX_FILTER_KEYS.TAG, CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO, 'Client'),
                createAndFilter(
                    createComparison(CONST.SEARCH.SYNTAX_FILTER_KEYS.AMOUNT, CONST.SEARCH.SYNTAX_OPERATORS.GREATER_THAN_OR_EQUAL_TO, 10000),
                    createComparison(CONST.SEARCH.SYNTAX_FILTER_KEYS.HAS, CONST.SEARCH.SYNTAX_OPERATORS.NOT_EQUAL_TO, CONST.SEARCH.HAS_VALUES.RECEIPT),
                ),
            ),
            expectedMessage: 'Expense $100.00 or more tagged Client without a receipt',
        },
        {
            description: 'a merchant expense above a limit without a receipt',
            filters: createAndFilter(
                createComparison(CONST.SEARCH.SYNTAX_FILTER_KEYS.MERCHANT, CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO, 'Airbnb'),
                createAndFilter(
                    createComparison(CONST.SEARCH.SYNTAX_FILTER_KEYS.AMOUNT, CONST.SEARCH.SYNTAX_OPERATORS.GREATER_THAN_OR_EQUAL_TO, 25000),
                    createComparison(CONST.SEARCH.SYNTAX_FILTER_KEYS.HAS, CONST.SEARCH.SYNTAX_OPERATORS.NOT_EQUAL_TO, CONST.SEARCH.HAS_VALUES.RECEIPT),
                ),
            ),
            expectedMessage: 'Expense from Airbnb $250.00 or more without a receipt',
        },
    ];

    it.each(ruleViolationTestCases)('should build a rule violation message for $description', ({filters, expectedMessage}) => {
        // Given a rule violation that was generated from an Auth filter tree
        const violation: TransactionViolation = {
            name: CONST.VIOLATIONS.RULE_VIOLATION,
            type: CONST.VIOLATION_TYPES.VIOLATION,
            data: {filters},
        };

        // When the client formats the violation for display
        const message = ViolationsUtils.getViolationTranslation({dateFnsLocale: undefined, violation, translate: translateLocal, convertToDisplayString});

        // Then it should preserve every rule criterion so members can understand why the expense violates the policy
        expect(message).toBe(expectedMessage);
    });

    it('should resolve vendor filter IDs to policy vendor names', () => {
        // Given a rule violation with a vendor filter stored as an external ID
        const vendorExternalID = 'vendor-office-depot';
        const violation: TransactionViolation = {
            name: CONST.VIOLATIONS.RULE_VIOLATION,
            type: CONST.VIOLATION_TYPES.VIOLATION,
            data: {filters: createComparison(CONST.SEARCH.SYNTAX_FILTER_KEYS.VENDOR, CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO, vendorExternalID)},
        };
        const policyVendors: PolicyVendors = {
            [vendorExternalID]: {externalID: vendorExternalID, name: 'Office Depot', enabled: true},
        };

        // When the client formats the violation with the workspace vendors
        const message = ViolationsUtils.getViolationTranslation({dateFnsLocale: undefined, violation, translate: translateLocal, convertToDisplayString, policyVendors});

        // Then it should display the workspace vendor name instead of the external ID
        expect(message).toBe('Expense from Office Depot');
    });

    it('should use the transaction currency for amount filters', () => {
        // Given a rule violation whose data omits the transaction currency
        const violation: TransactionViolation = {
            name: CONST.VIOLATIONS.RULE_VIOLATION,
            type: CONST.VIOLATION_TYPES.VIOLATION,
            data: {filters: createComparison(CONST.SEARCH.SYNTAX_FILTER_KEYS.AMOUNT, CONST.SEARCH.SYNTAX_OPERATORS.GREATER_THAN, 10000)},
        };

        // When the client formats the violation for a EUR transaction
        const message = ViolationsUtils.getViolationTranslation({
            dateFnsLocale: undefined,
            violation,
            translate: translateLocal,
            convertToDisplayString,
            transactionCurrency: CONST.CURRENCY.EUR,
        });

        // Then it should format the amount in the transaction currency rather than the USD fallback
        expect(message).toBe('Expense over €100.00');
    });

    it('should return the correct message for broken card connection violation', () => {
        const testPolicyID = 'test-policy-123';
        const companyCardPageURL = `workspaces/${testPolicyID}/company-cards`;
        const brokenCardConnectionViolationExpected = translateLocal('violations.rter', true, true, false, undefined, CONST.RTER_VIOLATION_TYPES.BROKEN_CARD_CONNECTION, companyCardPageURL);
        expect(
            ViolationsUtils.getViolationTranslation({
                dateFnsLocale: undefined,
                violation: brokenCardConnectionViolation,
                translate: translateLocal,
                convertToDisplayString,
                companyCardPageURL,
            }),
        ).toBe(brokenCardConnectionViolationExpected);
        const brokenCardConnection530ViolationExpected = translateLocal(
            'violations.rter',
            true,
            false,
            false,
            undefined,
            CONST.RTER_VIOLATION_TYPES.BROKEN_CARD_CONNECTION_530,
            companyCardPageURL,
        );
        expect(ViolationsUtils.getViolationTranslation({dateFnsLocale: undefined, violation: brokenCardConnection530Violation, translate: translateLocal, convertToDisplayString})).toBe(
            brokenCardConnection530ViolationExpected,
        );
    });

    it('should return the correct message for a re-auth broken card connection violation', () => {
        const testPolicyID = 'test-policy-123';
        const companyCardPageURL = `workspaces/${testPolicyID}/company-cards`;
        const brokenCardConnectionReauthViolationExpected = translateLocal(
            'violations.rter',
            false,
            true,
            false,
            undefined,
            CONST.RTER_VIOLATION_TYPES.BROKEN_CARD_CONNECTION_REAUTH,
            companyCardPageURL,
        );
        expect(
            ViolationsUtils.getViolationTranslation({
                dateFnsLocale: undefined,
                violation: brokenCardConnectionReauthViolation,
                translate: translateLocal,
                convertToDisplayString,
                companyCardPageURL,
            }),
        ).toBe(brokenCardConnectionReauthViolationExpected);
    });

    describe('per-night over limit messages', () => {
        const limit = {amount: 200000, currency: CONST.CURRENCY.USD};
        const formattedLimit = convertToDisplayString(limit.amount, limit.currency);

        it.each([[CONST.VIOLATIONS.OVER_CATEGORY_LIMIT, 'violations.overCategoryLimitPerNight', 'violations.overCategoryLimit'] as const])(
            'should use the per-night copy for %s only when the violation carries a night count',
            (name, perNightKey, defaultKey) => {
                const withNights: TransactionViolation = {name, type: CONST.VIOLATION_TYPES.VIOLATION, data: {...limit, nights: 3}};
                const withoutNights: TransactionViolation = {name, type: CONST.VIOLATION_TYPES.VIOLATION, data: limit};

                expect(ViolationsUtils.getViolationTranslation({dateFnsLocale: undefined, violation: withNights, translate: translateLocal, convertToDisplayString})).toBe(
                    translateLocal(perNightKey, formattedLimit),
                );
                expect(ViolationsUtils.getViolationTranslation({dateFnsLocale: undefined, violation: withoutNights, translate: translateLocal, convertToDisplayString})).toBe(
                    translateLocal(defaultKey, formattedLimit),
                );
            },
        );
    });

    it('should return the temporary retry-later message for a 531 broken card connection', async () => {
        IntlStore.load(CONST.LOCALES.EN);
        await waitForBatchedUpdates();
        expect(ViolationsUtils.getViolationTranslation({dateFnsLocale: undefined, violation: brokenCardConnection531Violation, translate: translateLocal, convertToDisplayString})).toBe(
            "Can't auto-match receipt due to a temporary bank issue. Please try again later.",
        );
    });

    describe('increasedDistance violation', () => {
        const increasedDistanceViolation: TransactionViolation = {
            name: CONST.VIOLATIONS.INCREASED_DISTANCE,
            type: CONST.VIOLATION_TYPES.VIOLATION,
        };

        const metersToKm = 0.001;
        const metersToMiles = 0.000621371;
        const routeDistanceMeters = 16840;
        const routeDistanceKm = `${(routeDistanceMeters * metersToKm).toFixed(2)} km`;
        const routeDistanceMi = `${(routeDistanceMeters * metersToMiles).toFixed(2)} mi`;

        beforeEach(() => {
            IntlStore.load(CONST.LOCALES.EN);
            return waitForBatchedUpdates();
        });

        it('should return formatted message with route distance in km', () => {
            const result = ViolationsUtils.getViolationTranslation({
                dateFnsLocale: undefined,
                violation: increasedDistanceViolation,
                translate: translateLocal,
                convertToDisplayString,
                canEdit: true,
                routeDistanceMeters,
                distanceUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_KILOMETERS,
            });
            expect(result).toBe(`Distance exceeds the calculated route of ${routeDistanceKm}`);
        });

        it('should return formatted message with route distance in miles', () => {
            const result = ViolationsUtils.getViolationTranslation({
                dateFnsLocale: undefined,
                violation: increasedDistanceViolation,
                translate: translateLocal,
                convertToDisplayString,
                canEdit: true,
                routeDistanceMeters,
                distanceUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES,
            });
            expect(result).toBe(`Distance exceeds the calculated route of ${routeDistanceMi}`);
        });

        it('should return fallback message when routeDistanceMeters is zero', () => {
            const result = ViolationsUtils.getViolationTranslation({
                dateFnsLocale: undefined,
                violation: increasedDistanceViolation,
                translate: translateLocal,
                convertToDisplayString,
                canEdit: true,
                routeDistanceMeters: 0,
                distanceUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_KILOMETERS,
            });
            expect(result).toBe('Distance exceeds the calculated route');
        });

        it('should return fallback message when routeDistanceMeters is undefined', () => {
            const result = ViolationsUtils.getViolationTranslation({
                dateFnsLocale: undefined,
                violation: increasedDistanceViolation,
                translate: translateLocal,
                convertToDisplayString,
                canEdit: true,
                distanceUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_KILOMETERS,
            });
            expect(result).toBe('Distance exceeds the calculated route');
        });

        it('should return fallback message when distanceUnit is undefined', () => {
            const result = ViolationsUtils.getViolationTranslation({
                dateFnsLocale: undefined,
                violation: increasedDistanceViolation,
                translate: translateLocal,
                convertToDisplayString,
                canEdit: true,
                routeDistanceMeters,
            });
            expect(result).toBe('Distance exceeds the calculated route');
        });
    });

    describe('customUnitRateOutOfDateRange violation', () => {
        it('should return the formatted message when both start and end dates are present', () => {
            const result = ViolationsUtils.getViolationTranslation({
                dateFnsLocale: undefined,
                violation: {
                    name: CONST.VIOLATIONS.CUSTOM_UNIT_RATE_OUT_OF_DATE_RANGE,
                    type: CONST.VIOLATION_TYPES.WARNING,
                    data: {
                        startDate: '2025-01-01',
                        endDate: '2025-12-31',
                    },
                },
                translate: translateLocal,
                convertToDisplayString,
            });

            expect(result).toBe('Rate is only valid from January 1, 2025 to December 31, 2025');
        });

        it('should return the formatted message when only the start date is present', () => {
            const result = ViolationsUtils.getViolationTranslation({
                dateFnsLocale: undefined,
                violation: {
                    name: CONST.VIOLATIONS.CUSTOM_UNIT_RATE_OUT_OF_DATE_RANGE,
                    type: CONST.VIOLATION_TYPES.WARNING,
                    data: {
                        startDate: '2025-01-01',
                    },
                },
                translate: translateLocal,
                convertToDisplayString,
            });

            expect(result).toBe('Rate is only valid from January 1, 2025');
        });

        it('should return the formatted message when only the end date is present', () => {
            const result = ViolationsUtils.getViolationTranslation({
                dateFnsLocale: undefined,
                violation: {
                    name: CONST.VIOLATIONS.CUSTOM_UNIT_RATE_OUT_OF_DATE_RANGE,
                    type: CONST.VIOLATION_TYPES.WARNING,
                    data: {
                        endDate: '2025-12-31',
                    },
                },
                translate: translateLocal,
                convertToDisplayString,
            });

            expect(result).toBe('Rate is only valid until December 31, 2025');
        });
    });
});

describe('getRBRMessages', () => {
    const mockTransaction: Transaction = {
        transactionID: 'test-transaction-id',
        reportID: 'test-report-id',
        amount: 100,
        currency: CONST.CURRENCY.USD,
        created: '2023-07-24 13:46:20',
        merchant: 'Test Merchant',
    };

    const mockViolations: TransactionViolation[] = [
        {
            name: CONST.VIOLATIONS.MISSING_CATEGORY,
            type: CONST.VIOLATION_TYPES.VIOLATION,
        },
        {
            name: CONST.VIOLATIONS.MISSING_TAG,
            type: CONST.VIOLATION_TYPES.VIOLATION,
        },
    ];

    it('should return all violations and missing field error', () => {
        const missingFieldError = 'Missing required field';
        const result = ViolationsUtils.getRBRMessages({
            dateFnsLocale: undefined,
            transaction: mockTransaction,
            transactionViolations: mockViolations,
            translate: translateLocal,
            convertToDisplayString,
            missingFieldError,
            transactionThreadActions: [],
        });
        const expectedResult = `Missing required field. ${translateLocal('violations.missingCategory')}. ${translateLocal('violations.missingTag')}.`;

        expect(result).toBe(expectedResult);
    });

    it('should filter out empty strings', () => {
        const result = ViolationsUtils.getRBRMessages({
            dateFnsLocale: undefined,
            transaction: mockTransaction,
            transactionViolations: mockViolations,
            translate: translateLocal,
            convertToDisplayString,
            transactionThreadActions: [],
        });
        const expectedResult = `${translateLocal('violations.missingCategory')}. ${translateLocal('violations.missingTag')}.`;

        expect(result).toBe(expectedResult);
    });

    it('should deduplicate the server rejection message when ReceiptError carries the same server reason', () => {
        // Given a scan transaction with a server rejection string and a reconciled ReceiptError carrying that same message.
        const serverReason = 'New expenses cannot be added to this report.';
        // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- Onyx.merge combines server string errors and client ReceiptError entries on the same errors map at runtime.
        const mixedErrors = {
            receiptError: {
                error: CONST.IOU.RECEIPT_ERROR,
                source: 'file:///receipt.jpg',
                filename: 'receipt.jpg',
                message: serverReason,
            },
            serverError: serverReason,
        } as unknown as Transaction['errors'];
        const transactionWithErrors: Transaction = {
            ...mockTransaction,
            errors: mixedErrors,
        };

        // When building the RBR message for the report table row.
        const result = ViolationsUtils.getRBRMessages({
            dateFnsLocale: undefined,
            transaction: transactionWithErrors,
            transactionViolations: [],
            translate: translateLocal,
            convertToDisplayString,
            transactionThreadActions: [],
        });

        // Then only the server rejection reason is returned without appending Receipt upload failed.
        expect(result).toBe(serverReason);
    });

    it('should preserve the generic receipt failure message alongside an unrelated transaction error', () => {
        // Given a scan transaction with an ordinary ReceiptError and an unrelated server edit error string.
        const editError = 'Unable to find that request';
        // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- Onyx.merge combines server string errors and client ReceiptError entries on the same errors map at runtime.
        const mixedErrors = {
            receiptError: {
                error: CONST.IOU.RECEIPT_ERROR,
                source: 'file:///receipt.jpg',
                filename: 'receipt.jpg',
            },
            editError,
        } as unknown as Transaction['errors'];
        const transactionWithErrors: Transaction = {
            ...mockTransaction,
            errors: mixedErrors,
        };

        // When building the RBR message for the report table row.
        const result = ViolationsUtils.getRBRMessages({
            dateFnsLocale: undefined,
            transaction: transactionWithErrors,
            transactionViolations: [],
            translate: translateLocal,
            convertToDisplayString,
            transactionThreadActions: [],
        });

        // Then both the receipt upload failure and the unrelated edit error are returned.
        expect(result).toBe(`${translateLocal('iou.error.receiptFailureMessageShort')} ${editError}`);
    });

    it('should keep the generic receipt failure message when only a ReceiptError is present', () => {
        // Given a scan transaction with only a ReceiptError and no server error string.
        const transactionWithReceiptError: Transaction = {
            ...mockTransaction,
            errors: {
                receiptError: {
                    error: CONST.IOU.RECEIPT_ERROR,
                    source: 'file:///receipt.jpg',
                    filename: 'receipt.jpg',
                },
            },
        };

        // When building the RBR message for the report table row.
        const result = ViolationsUtils.getRBRMessages({
            dateFnsLocale: undefined,
            transaction: transactionWithReceiptError,
            transactionViolations: [],
            translate: translateLocal,
            convertToDisplayString,
            transactionThreadActions: [],
        });

        // Then the generic short receipt failure copy is still returned.
        expect(result).toBe(translateLocal('iou.error.receiptFailureMessageShort'));
    });

    it('should preserve the generic receipt failure message when an unrelated thread action fails', () => {
        // Given a scan transaction with only a ReceiptError and an unrelated failed comment in its thread.
        const commentError = 'Failed to post comment.';
        const transactionWithReceiptError: Transaction = {
            ...mockTransaction,
            errors: {
                receiptError: {
                    error: CONST.IOU.RECEIPT_ERROR,
                    source: 'file:///receipt.jpg',
                    filename: 'receipt.jpg',
                },
            },
        };
        const failedThreadComment = createMock<ReportAction>({
            errors: {commentError},
        });

        // When building the RBR message for the report table row.
        const result = ViolationsUtils.getRBRMessages({
            dateFnsLocale: undefined,
            transaction: transactionWithReceiptError,
            transactionViolations: [],
            translate: translateLocal,
            convertToDisplayString,
            transactionThreadActions: [failedThreadComment],
        });

        // Then both the receipt failure message and the failed thread comment message are returned.
        expect(result).toBe(`${translateLocal('iou.error.receiptFailureMessageShort')} ${commentError}`);
    });

    it('should prefer the latest error for a shared key and show numeric keys in order', () => {
        // Given thread actions replace an expense error and the later action also adds a lower numeric key.
        const sharedErrorKey = '10';
        const receiptErrorKey = '20';
        const attachmentErrorKey = '2';
        const transaction: Transaction = {...mockTransaction, errors: {[sharedErrorKey]: 'Expense update failed.', [receiptErrorKey]: 'Receipt update failed.'}};
        const firstAction = createMock<ReportAction>({errors: {[sharedErrorKey]: 'First comment failed.'}});
        const laterAction = createMock<ReportAction>({errors: {[attachmentErrorKey]: 'Attachment failed.', [sharedErrorKey]: 'Latest comment failed.'}});

        // When the report table builds its message from the expense and thread errors.
        const result = ViolationsUtils.getRBRMessages({
            dateFnsLocale: undefined,
            transaction,
            transactionViolations: [],
            translate: translateLocal,
            convertToDisplayString,
            transactionThreadActions: [firstAction, laterAction],
        });

        // Then users see the latest error for the shared key, with the lower key first even though it arrived later.
        expect(result).toBe('Attachment failed. Latest comment failed. Receipt update failed.');
    });
});

describe('hasVisibleViolationsForUser', () => {
    const submitterAccountID = 12345;
    const testReportID = 'test-report-123';
    const testTransactionID = 'test-transaction-123';
    const testPolicyID = 'test-policy-123';

    const mockReport = createMock<Report>({
        reportID: testReportID,
        ownerAccountID: submitterAccountID,
        policyID: testPolicyID,
        stateNum: CONST.REPORT.STATE_NUM.OPEN,
        statusNum: CONST.REPORT.STATUS_NUM.OPEN,
    });

    const mockPolicy = createMock<Policy>({
        id: testPolicyID,
        role: CONST.POLICY.ROLE.ADMIN,
        type: CONST.POLICY.TYPE.TEAM,
    });

    const mockTransaction = createMock<Transaction>({
        transactionID: testTransactionID,
        reportID: testReportID,
        amount: 1000,
        created: '2023-01-01',
        currency: 'USD',
        merchant: 'Test Merchant',
    });

    beforeEach(() => {
        Onyx.set(ONYXKEYS.SESSION, {accountID: submitterAccountID});
    });

    it('should return false when report is null', () => {
        const violations = {
            [`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${testTransactionID}`]: [missingCategoryViolation],
        };

        const result = hasVisibleViolationsForUser(undefined, violations, '', CONST.DEFAULT_NUMBER_ID, mockPolicy, [mockTransaction]);
        expect(result).toBe(false);
    });

    it('should return false when violations is null', () => {
        const result = hasVisibleViolationsForUser(mockReport, undefined, '', CONST.DEFAULT_NUMBER_ID, mockPolicy, [mockTransaction]);
        expect(result).toBe(false);
    });

    it('should return false when transactions is empty', () => {
        const violations = {
            [`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${testTransactionID}`]: [missingCategoryViolation],
        };

        const result = hasVisibleViolationsForUser(mockReport, violations, '', CONST.DEFAULT_NUMBER_ID, mockPolicy, []);
        expect(result).toBe(false);
    });

    it('should return false when no violations exist for transactions', () => {
        const violations = {};

        const result = hasVisibleViolationsForUser(mockReport, violations, '', CONST.DEFAULT_NUMBER_ID, mockPolicy, [mockTransaction]);
        expect(result).toBe(false);
    });

    it('should return true when violations are visible to submitter', () => {
        // Given a missing category violation, which shouldShowViolation shows to everyone while the category isn't being analyzed
        const violations = {
            [`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${testTransactionID}`]: [missingCategoryViolation],
        };

        // When checking visibility for the current user
        const result = hasVisibleViolationsForUser(mockReport, violations, '', CONST.DEFAULT_NUMBER_ID, mockPolicy, [mockTransaction]);

        // Then it is visible
        expect(result).toBe(true);
    });

    it('should return false when violations are hidden from submitter', () => {
        // Given only a RECEIPT_NOT_SMART_SCANNED notice, which shouldShowViolation shows to policy members only (the current user isn't in mockPolicy)
        const violations = {
            [`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${testTransactionID}`]: [
                {
                    name: CONST.VIOLATIONS.RECEIPT_NOT_SMART_SCANNED,
                    type: CONST.VIOLATION_TYPES.NOTICE,
                },
            ],
        };

        // When checking visibility for the current user
        const result = hasVisibleViolationsForUser(mockReport, violations, '', CONST.DEFAULT_NUMBER_ID, mockPolicy, [mockTransaction]);

        // Then nothing is visible
        expect(result).toBe(false);
    });

    it('should return true when at least one violation is visible', () => {
        // Given a transaction with a hidden RECEIPT_NOT_SMART_SCANNED notice and a visible missing category violation
        const violations = {
            [`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${testTransactionID}`]: [
                {
                    name: CONST.VIOLATIONS.RECEIPT_NOT_SMART_SCANNED,
                    type: CONST.VIOLATION_TYPES.NOTICE,
                },
                missingCategoryViolation,
            ],
        };

        // When checking visibility for the current user
        const result = hasVisibleViolationsForUser(mockReport, violations, '', CONST.DEFAULT_NUMBER_ID, mockPolicy, [mockTransaction]);

        // Then the missing category violation makes the result true
        expect(result).toBe(true);
    });

    it('should handle multiple transactions correctly', () => {
        // Given a hidden RECEIPT_NOT_SMART_SCANNED notice on the first transaction and a visible missing category violation on the second
        const secondTransactionID = 'test-transaction-456';
        const secondTransaction = createMock<Transaction>({
            transactionID: secondTransactionID,
            reportID: testReportID,
            amount: 2000,
            created: '2023-01-02',
            currency: 'USD',
            merchant: 'Test Merchant 2',
        });

        const violations = {
            [`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${testTransactionID}`]: [
                {
                    name: CONST.VIOLATIONS.RECEIPT_NOT_SMART_SCANNED,
                    type: CONST.VIOLATION_TYPES.NOTICE,
                },
            ],
            [`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${secondTransactionID}`]: [missingCategoryViolation],
        };

        // When checking both transactions
        const result = hasVisibleViolationsForUser(mockReport, violations, '', CONST.DEFAULT_NUMBER_ID, mockPolicy, [mockTransaction, secondTransaction]);

        // Then the second transaction's violation makes the result true
        expect(result).toBe(true);
    });
});

describe('getIsViolationFixed', () => {
    const defaultParams = {
        category: '',
        tag: '',
        taxCode: undefined,
        policyCategories: undefined,
        policyTagLists: undefined,
        policyTaxRates: undefined,
        isMissingAttendees: false,
    };

    const createPolicyTagList = (tagName: string, enabled: boolean) => ({
        Meals: {
            name: 'Meals',
            required: true,
            orderWeight: 1,
            tags: {[tagName]: {name: tagName, enabled}},
        },
    });

    describe('violations.customUnitOutOfPolicy', () => {
        it.each([
            ['no rate', undefined, false],
            ['a disabled rate', {unit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES, rate: 70, enabled: false}, false],
            ['a rate waiting to be deleted', {unit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES, rate: 70, enabled: true, pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE}, false],
            ['an enabled rate', {unit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES, rate: 70, enabled: true}, true],
        ] as const)('returns %s fixed: %s', (_, mileageRate, expected) => {
            // Given a rate picked for an expense whose rate the workspace doesn't allow
            // When checking whether the picked rate fixes the violation
            const result = getIsViolationFixed('violations.customUnitOutOfPolicy', {...defaultParams, mileageRate});

            // Then only a rate the workspace allows, by the same rule that raises the violation, fixes it
            expect(result).toBe(expected);
        });
    });

    describe('violations.categoryOutOfPolicy', () => {
        it('should return false when category is empty', () => {
            const result = getIsViolationFixed('violations.categoryOutOfPolicy', {
                ...defaultParams,
                category: '',
                policyCategories: {Food: {name: 'Food', enabled: true}},
            });
            expect(result).toBe(false);
        });

        it('should return false when category is not in policy', () => {
            const result = getIsViolationFixed('violations.categoryOutOfPolicy', {
                ...defaultParams,
                category: 'Travel',
                policyCategories: {Food: {name: 'Food', enabled: true}},
            });
            expect(result).toBe(false);
        });

        it('should return false when category exists but is disabled', () => {
            const result = getIsViolationFixed('violations.categoryOutOfPolicy', {
                ...defaultParams,
                category: 'Food',
                policyCategories: {Food: {name: 'Food', enabled: false}},
            });
            expect(result).toBe(false);
        });

        it('should return true when category exists and is enabled', () => {
            const result = getIsViolationFixed('violations.categoryOutOfPolicy', {
                ...defaultParams,
                category: 'Food',
                policyCategories: {Food: {name: 'Food', enabled: true}},
            });
            expect(result).toBe(true);
        });
    });

    describe('violations.tagOutOfPolicy', () => {
        it('should return true when tag is empty', () => {
            const result = getIsViolationFixed('violations.tagOutOfPolicy', {
                ...defaultParams,
                tag: '',
            });
            expect(result).toBe(true);
        });

        it('should return false when policyTagLists is undefined', () => {
            const result = getIsViolationFixed('violations.tagOutOfPolicy', {
                ...defaultParams,
                tag: 'Lunch',
                policyTagLists: undefined,
            });
            expect(result).toBe(false);
        });

        it('should return false when tag is not in policy', () => {
            const result = getIsViolationFixed('violations.tagOutOfPolicy', {
                ...defaultParams,
                tag: 'Breakfast',
                policyTagLists: createPolicyTagList('Lunch', true),
            });
            expect(result).toBe(false);
        });

        it('should return true when tag exists but no tags are enabled', () => {
            const result = getIsViolationFixed('violations.tagOutOfPolicy', {
                ...defaultParams,
                tag: 'Lunch',
                policyTagLists: createPolicyTagList('Lunch', false),
            });
            expect(result).toBe(true);
        });

        it('should return false when tag exists but is disabled while other tags are enabled', () => {
            const result = getIsViolationFixed('violations.tagOutOfPolicy', {
                ...defaultParams,
                tag: 'Lunch',
                policyTagLists: {
                    Meals: {
                        name: 'Meals',
                        required: true,
                        orderWeight: 1,
                        tags: {
                            Lunch: {name: 'Lunch', enabled: false},
                            Dinner: {name: 'Dinner', enabled: true},
                        },
                    },
                },
            });
            expect(result).toBe(false);
        });

        it('should return true when tag exists and is enabled', () => {
            const result = getIsViolationFixed('violations.tagOutOfPolicy', {
                ...defaultParams,
                tag: 'Lunch',
                policyTagLists: createPolicyTagList('Lunch', true),
            });
            expect(result).toBe(true);
        });
    });

    describe('violations.taxOutOfPolicy', () => {
        it('should return true when taxCode is empty', () => {
            const result = getIsViolationFixed('violations.taxOutOfPolicy', {
                ...defaultParams,
                taxCode: undefined,
            });
            expect(result).toBe(true);
        });

        it('should return false when taxCode is not in policy tax rates', () => {
            const result = getIsViolationFixed('violations.taxOutOfPolicy', {
                ...defaultParams,
                taxCode: 'TAX_20',
                policyTaxRates: {TAX_10: {name: '10%', value: '10'}},
            });
            expect(result).toBe(false);
        });

        it('should return true when taxCode exists in policy tax rates', () => {
            const result = getIsViolationFixed('violations.taxOutOfPolicy', {
                ...defaultParams,
                taxCode: 'TAX_10',
                policyTaxRates: {TAX_10: {name: '10%', value: '10'}},
            });
            expect(result).toBe(true);
        });

        it("should return false when taxCodes match but the taxValues doesn't", () => {
            const result = getIsViolationFixed('violations.taxOutOfPolicy', {
                ...defaultParams,
                taxCode: 'CUSTOM_TAX',
                taxValue: '15',
                policyTaxRates: {CUSTOM_TAX: {name: '10%', value: '10'}},
            });
            expect(result).toBe(false);
        });

        it('should return false when the taxCode exists but its rate is disabled', () => {
            const result = getIsViolationFixed('violations.taxOutOfPolicy', {
                ...defaultParams,
                taxCode: 'TAX_10',
                policyTaxRates: {TAX_10: {name: '10%', value: '10', isDisabled: true}},
            });
            expect(result).toBe(false);
        });
    });

    describe('violations.customUnitRateOutOfDateRange', () => {
        it('should return true when the expense date is within the rate bounds', () => {
            const result = getIsViolationFixed('violations.customUnitRateOutOfDateRange', {
                ...defaultParams,
                expenseDate: '2025-06-15',
                mileageRate: {unit: 'mi', startDate: '2025-01-01', endDate: '2025-12-31'},
            });
            expect(result).toBe(true);
        });

        it('should return false when the expense date is outside the rate bounds', () => {
            const result = getIsViolationFixed('violations.customUnitRateOutOfDateRange', {
                ...defaultParams,
                expenseDate: '2026-06-15',
                mileageRate: {unit: 'mi', startDate: '2025-01-01', endDate: '2025-12-31'},
            });
            expect(result).toBe(false);
        });
    });

    describe('violations.missingAttendees', () => {
        it('should return false while the expense still needs attendees', () => {
            // Given an expense whose category still needs attendees it doesn't have
            const params = {...defaultParams, isMissingAttendees: true};

            // When checking whether the missing-attendees violation is fixed
            const result = getIsViolationFixed('violations.missingAttendees', params);

            // Then it stays, so the confirmation keeps saying why it is blocked
            expect(result).toBe(false);
        });

        it('should return true once the expense no longer needs attendees', () => {
            // Given an expense whose attendees were added or whose category no longer needs them
            const params = {...defaultParams, isMissingAttendees: false};

            // When checking whether the missing-attendees violation is fixed
            const result = getIsViolationFixed('violations.missingAttendees', params);

            // Then it is fixed, so the confirmation clears the error
            expect(result).toBe(true);
        });
    });

    describe('unknown violations', () => {
        it('should return false for unknown violation types', () => {
            const result = getIsViolationFixed('violations.unknownViolation', defaultParams);
            expect(result).toBe(false);
        });
    });
});

describe('filterReceiptViolations', () => {
    const itemizedReceiptRequiredViolation: TransactionViolation = {
        name: CONST.VIOLATIONS.ITEMIZED_RECEIPT_REQUIRED,
        type: CONST.VIOLATION_TYPES.VIOLATION,
        showInReview: true,
        data: {
            amount: 7500,
            currency: CONST.CURRENCY.USD,
        },
    };

    const receiptRequiredViolationWithData: TransactionViolation = {
        name: CONST.VIOLATIONS.RECEIPT_REQUIRED,
        type: CONST.VIOLATION_TYPES.VIOLATION,
        showInReview: true,
        data: {
            amount: 2500,
            currency: CONST.CURRENCY.USD,
        },
    };

    it('should return violations unchanged when only receiptRequired is present', () => {
        const violations: TransactionViolation[] = [receiptRequiredViolationWithData, missingCategoryViolation];
        const result = filterReceiptViolations(violations);
        expect(result).toEqual(violations);
        expect(result).toHaveLength(2);
    });

    it('should return violations unchanged when only itemizedReceiptRequired is present', () => {
        const violations: TransactionViolation[] = [itemizedReceiptRequiredViolation, missingCategoryViolation];
        const result = filterReceiptViolations(violations);
        expect(result).toEqual(violations);
        expect(result).toHaveLength(2);
    });

    it('should filter out receiptRequired when both receiptRequired and itemizedReceiptRequired are present', () => {
        const violations: TransactionViolation[] = [receiptRequiredViolationWithData, itemizedReceiptRequiredViolation, missingCategoryViolation];
        const result = filterReceiptViolations(violations);

        expect(result).toHaveLength(2);
        expect(result).toContainEqual(itemizedReceiptRequiredViolation);
        expect(result).toContainEqual(missingCategoryViolation);
        expect(result).not.toContainEqual(receiptRequiredViolationWithData);
    });

    it('should return empty array when given empty array', () => {
        const result = filterReceiptViolations([]);
        expect(result).toEqual([]);
    });

    it('should return violations unchanged when neither receiptRequired nor itemizedReceiptRequired is present', () => {
        const violations: TransactionViolation[] = [missingCategoryViolation, missingTagViolation];
        const result = filterReceiptViolations(violations);
        expect(result).toEqual(violations);
        expect(result).toHaveLength(2);
    });

    it('should handle violations with category receipt required (no data)', () => {
        const violations: TransactionViolation[] = [categoryReceiptRequiredViolation, itemizedReceiptRequiredViolation];
        const result = filterReceiptViolations(violations);

        expect(result).toHaveLength(1);
        expect(result).toContainEqual(itemizedReceiptRequiredViolation);
        expect(result).not.toContainEqual(categoryReceiptRequiredViolation);
    });
});

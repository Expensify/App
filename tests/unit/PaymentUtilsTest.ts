import type {BankAccountMenuItem} from '@components/Search/types';

import {approveMoneyRequest} from '@libs/actions/IOU/ReportWorkflow';
import {navigateToBankAccountRoute} from '@libs/actions/ReimbursementAccount/navigation';
import Navigation from '@libs/Navigation/Navigation';
import {
    getActivePaymentType,
    getBusinessBankAccountOptions,
    getSkippedABAReportsMessages,
    getWalletTransferBankAccounts,
    isSecondaryActionAPaymentOption,
    selectPartiallySetupBankAccount,
    selectPaymentType,
} from '@libs/PaymentUtils';
import type {SelectPaymentTypeParams} from '@libs/PaymentUtils';
import {shouldRestrictUserBillableActions} from '@libs/SubscriptionUtils';

import CONST from '@src/CONST';
import {calculateWalletTransferBalanceFee} from '@src/libs/PaymentUtils';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type {BankAccount, Policy, Report} from '@src/types/onyx';
import type {PaymentMethodType} from '@src/types/onyx/OriginalMessage';
import type PaymentMethod from '@src/types/onyx/PaymentMethod';

import createMockPaymentMethod from '../utils/collections/paymentMethods';
import createRandomPolicy from '../utils/collections/policies';
import createMock from '../utils/createMock';
import {getCurrencyDecimalsLocal, translateLocal} from '../utils/TestHelper';

jest.mock('@libs/Navigation/Navigation', () => ({
    navigate: jest.fn(),
    getActiveRoute: jest.fn(),
}));

jest.mock('@libs/SubscriptionUtils', () => ({
    shouldRestrictUserBillableActions: jest.fn(),
}));

jest.mock('@libs/actions/IOU/ReportWorkflow', () => ({
    approveMoneyRequest: jest.fn(),
}));

// The leaf module is mocked because requiring the actual ReimbursementAccount index here runs into an import cycle through BankAccounts.
jest.mock('@libs/actions/ReimbursementAccount/navigation', () => ({
    goToWithdrawalAccountSetupStep: jest.fn(),
    navigateToBankAccountRoute: jest.fn(),
}));

describe('PaymentUtils', () => {
    it('Test rounding wallet transfer instant fee', () => {
        expect(calculateWalletTransferBalanceFee(2100, CONST.WALLET.TRANSFER_METHOD_TYPE.INSTANT)).toBe(32);
    });
    describe('isSecondaryActionAPaymentOption', () => {
        it.each([CONST.IOU.PAYMENT_TYPE.ELSEWHERE, CONST.IOU.PAYMENT_TYPE.VBBA])('treats a %s option as a payment option', (value) => {
            // Given a More menu option for one of the payment types
            const option = {text: 'Pay', value, sentryLabel: CONST.SENTRY_LABEL.TEST.LABEL};

            // When checking whether the More menu pays with it
            const isPaymentOption = isSecondaryActionAPaymentOption(option);

            // Then it does
            expect(isPaymentOption).toBe(true);
        });

        it('does not treat the ABA option as a payment option', () => {
            // Given the More menu's "Pay via ABA" option, which pays when it's selected
            const option = {text: 'Pay via ABA', value: CONST.PAYMENT_METHODS.ABA, sentryLabel: CONST.SENTRY_LABEL.TEST.LABEL};

            // When checking whether the More menu pays with it
            const isPaymentOption = isSecondaryActionAPaymentOption(option);

            // Then it doesn't, so the report isn't also marked as paid by the More menu's own handler
            expect(isPaymentOption).toBe(false);
        });
    });

    describe('getActivePaymentType', () => {
        const randomPolicyA = createRandomPolicy(1);
        const randomPolicyB = createRandomPolicy(2);
        const bankItem = createMock<BankAccountMenuItem>({
            text: 'Bank Account',
            description: 'Test bank',
            methodID: 1,
            value: CONST.PAYMENT_METHODS.PERSONAL_BANK_ACCOUNT,
        });

        it('should return EXPENSIFY payment type when paymentMethod is PERSONAL_BANK_ACCOUNT', () => {
            const result = getActivePaymentType(CONST.PAYMENT_METHODS.PERSONAL_BANK_ACCOUNT, [], undefined);

            expect(result.paymentType).toBe(CONST.IOU.PAYMENT_TYPE.EXPENSIFY);
            expect(result.shouldSelectPaymentMethod).toBe(true);
            expect(result.policyFromContext).toBeUndefined();
            expect(result.policyFromPaymentMethod).toBeUndefined();
        });

        it('should return VBBA payment type when paymentMethod is BUSINESS_BANK_ACCOUNT', () => {
            const result = getActivePaymentType(CONST.PAYMENT_METHODS.BUSINESS_BANK_ACCOUNT, [], undefined);

            expect(result.paymentType).toBe(CONST.IOU.PAYMENT_TYPE.VBBA);
            expect(result.shouldSelectPaymentMethod).toBe(true);
            expect(result.policyFromContext).toBeUndefined();
            expect(result.policyFromPaymentMethod).toBeUndefined();
        });

        it('should return ELSEWHERE payment type when paymentMethod is DEBIT_CARD', () => {
            const result = getActivePaymentType(CONST.PAYMENT_METHODS.DEBIT_CARD, [], undefined);

            expect(result.paymentType).toBe(CONST.IOU.PAYMENT_TYPE.ELSEWHERE);
            expect(result.shouldSelectPaymentMethod).toBe(true);
            expect(result.policyFromContext).toBeUndefined();
            expect(result.policyFromPaymentMethod).toBeUndefined();
        });

        it('should return ELSEWHERE payment type when paymentMethod is undefined', () => {
            const result = getActivePaymentType(undefined, [], undefined);

            expect(result.paymentType).toBe(CONST.IOU.PAYMENT_TYPE.ELSEWHERE);
            expect(result.shouldSelectPaymentMethod).toBe(false);
            expect(result.policyFromContext).toBeUndefined();
            expect(result.policyFromPaymentMethod).toBeUndefined();
        });

        it('should set shouldSelectPaymentMethod to true when businessBankAccountOptions is not empty', () => {
            const result = getActivePaymentType(undefined, [], [bankItem]);

            expect(result.paymentType).toBe(CONST.IOU.PAYMENT_TYPE.ELSEWHERE);
            expect(result.shouldSelectPaymentMethod).toBe(true);
        });

        it('should set shouldSelectPaymentMethod to false when paymentMethod is explicitly ELSEWHERE (Mark as Paid)', () => {
            const result = getActivePaymentType(CONST.IOU.PAYMENT_TYPE.ELSEWHERE, [], [bankItem]);

            expect(result.paymentType).toBe(CONST.IOU.PAYMENT_TYPE.ELSEWHERE);
            expect(result.shouldSelectPaymentMethod).toBe(false);
        });

        it('should set shouldSelectPaymentMethod to false when paymentMethod is ABA', () => {
            // Given the user has a bank account they could pay with
            const businessBankAccountOptions = [bankItem];

            // When they choose to pay via ABA
            const result = getActivePaymentType(CONST.PAYMENT_METHODS.ABA, [], businessBankAccountOptions);

            // Then it's paid as Elsewhere without asking for a payment method, since the ABA file pays from outside of Expensify
            expect(result.paymentType).toBe(CONST.IOU.PAYMENT_TYPE.ELSEWHERE);
            expect(result.shouldSelectPaymentMethod).toBe(false);
        });

        it('should find policyFromContext by policyID', () => {
            const result = getActivePaymentType(undefined, [randomPolicyA, randomPolicyB], undefined, randomPolicyA.id);

            expect(result.policyFromContext).toEqual(randomPolicyA);
            expect(result.policyFromPaymentMethod).toBeUndefined();
        });

        it('should find policyFromPaymentMethod when paymentMethod matches policy id (Pay via workspace scenario)', () => {
            const result = getActivePaymentType(randomPolicyB.id, [randomPolicyA, randomPolicyB], undefined);

            expect(result.policyFromPaymentMethod).toEqual(randomPolicyB);
            expect(result.policyFromContext).toBeUndefined();
            expect(result.paymentType).toBe(CONST.IOU.PAYMENT_TYPE.ELSEWHERE);
            expect(result.shouldSelectPaymentMethod).toBe(false);
        });

        it('should return both policyFromContext and policyFromPaymentMethod when both match', () => {
            const result = getActivePaymentType(randomPolicyB.id, [randomPolicyA, randomPolicyB], undefined, randomPolicyA.id);

            expect(result.policyFromContext).toEqual(randomPolicyA);
            expect(result.policyFromPaymentMethod).toEqual(randomPolicyB);
        });

        it('should return undefined policies when no matching policy is found', () => {
            const result = getActivePaymentType(undefined, [randomPolicyA], undefined, 'non-existent-policy');

            expect(result.policyFromContext).toBeUndefined();
            expect(result.policyFromPaymentMethod).toBeUndefined();
        });
    });

    describe('selectPaymentType', () => {
        const mockNavigate = jest.mocked(Navigation.navigate);
        const mockShouldRestrict = jest.mocked(shouldRestrictUserBillableActions);
        const mockOnPress = jest.fn();
        const mockTriggerKYCFlow = jest.fn();
        const mockConfirmApproval = jest.fn();
        const testPolicy = createRandomPolicy(1);
        const testPolicyID = testPolicy.id;

        const baseParams: SelectPaymentTypeParams = {
            event: undefined,
            getCurrencyDecimals: getCurrencyDecimalsLocal,
            iouPaymentType: CONST.IOU.PAYMENT_TYPE.ELSEWHERE,
            triggerKYCFlow: mockTriggerKYCFlow,
            expenseReportPolicy: testPolicy,
            policy: testPolicy,
            onPress: mockOnPress,
            currentAccountID: 1,
            currentEmail: 'test@test.com',
            hasViolations: false,
            isASAPSubmitBetaEnabled: false,
            iouReport: {reportID: '1'} as Report,
            iouReportTransactions: [],
            rules: undefined,
            userBillingGracePeriodEnds: undefined,
            amountOwed: 0,
            ownerBillingGracePeriodEnd: undefined,
            delegateAccountID: undefined,
            isTrackIntentUser: false,
            ownerLogin: undefined,
            allTransactionViolations: undefined,
            personalDetailsByLogins: {},
            isChatReportArchived: false,
        };

        beforeEach(() => {
            jest.clearAllMocks();
            mockShouldRestrict.mockReturnValue(false);
        });

        it('should navigate to restricted action page when billable actions are restricted and amountOwed > 0', () => {
            mockShouldRestrict.mockReturnValue(true);
            const params = {
                ...baseParams,
                amountOwed: 100,
                ownerBillingGracePeriodEnd: 999,
            };

            selectPaymentType(params);

            expect(mockNavigate).toHaveBeenCalledWith(ROUTES.RESTRICTED_ACTION.getRoute(testPolicyID));
            expect(mockOnPress).not.toHaveBeenCalled();
        });

        it('should not navigate to restricted action page when amountOwed is 0', () => {
            mockShouldRestrict.mockReturnValue(false);
            const params = {
                ...baseParams,
                amountOwed: 0,
                ownerBillingGracePeriodEnd: undefined,
            };

            selectPaymentType(params);

            expect(mockOnPress).toHaveBeenCalledWith({
                paymentType: CONST.IOU.PAYMENT_TYPE.ELSEWHERE,
            });
        });

        it('should pass amountOwed, ownerBillingGracePeriodEnd and policy to shouldRestrictUserBillableActions', () => {
            const params = {
                ...baseParams,
                amountOwed: 42,
                ownerBillingGracePeriodEnd: 999,
            };

            selectPaymentType(params);

            expect(mockShouldRestrict).toHaveBeenCalledWith(testPolicy, 999, params.userBillingGracePeriodEnds, 42, params.currentAccountID);
        });

        it('should trigger KYC flow for EXPENSIFY payment type when user is validated', () => {
            const params = {
                ...baseParams,
                iouPaymentType: CONST.IOU.PAYMENT_TYPE.EXPENSIFY as PaymentMethodType,
            };

            selectPaymentType(params);

            expect(mockTriggerKYCFlow).toHaveBeenCalledWith({
                event: undefined,
                iouPaymentType: CONST.IOU.PAYMENT_TYPE.EXPENSIFY,
                policy: testPolicy,
                personalBankAccountOnSuccessFallbackRoute: ROUTES.ENABLE_PAYMENTS,
            });
        });

        it('should call confirmApproval when payment type is APPROVE and confirmApproval is provided', () => {
            const params = {
                ...baseParams,
                iouPaymentType: CONST.IOU.REPORT_ACTION_TYPE.APPROVE as PaymentMethodType,
                confirmApproval: mockConfirmApproval,
            };

            selectPaymentType(params);

            expect(mockConfirmApproval).toHaveBeenCalled();
            expect(approveMoneyRequest).not.toHaveBeenCalled();
        });

        it('should call approveMoneyRequest with amountOwed and ownerBillingGracePeriodEnd when payment type is APPROVE and no confirmApproval', () => {
            const params = {
                ...baseParams,
                iouPaymentType: CONST.IOU.REPORT_ACTION_TYPE.APPROVE as PaymentMethodType,
                amountOwed: 42,
                ownerBillingGracePeriodEnd: 999,
            };

            selectPaymentType(params);

            expect(approveMoneyRequest).toHaveBeenCalledWith({
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                personalDetailsByLogins: {},
                expenseReport: params.iouReport,
                expenseReportTransactions: params.iouReportTransactions,
                expenseReportPolicy: params.expenseReportPolicy,
                currentUserAccountIDParam: params.currentAccountID,
                currentUserEmailParam: params.currentEmail,
                hasViolations: params.hasViolations,
                isASAPSubmitBetaEnabled: params.isASAPSubmitBetaEnabled,
                userBillingGracePeriodEnds: params.userBillingGracePeriodEnds,
                amountOwed: 42,
                ownerBillingGracePeriodEnd: 999,
                full: true,
                delegateAccountID: undefined,
                isTrackIntentUser: false,
                ownerLogin: undefined,
                isChatReportArchived: false,
            });
        });

        it('should pass amountOwed and ownerBillingGracePeriodEnd as undefined to approveMoneyRequest when they are undefined', () => {
            const params = {
                ...baseParams,
                iouPaymentType: CONST.IOU.REPORT_ACTION_TYPE.APPROVE as PaymentMethodType,
                amountOwed: undefined,
                ownerBillingGracePeriodEnd: undefined,
            };

            selectPaymentType(params);

            expect(approveMoneyRequest).toHaveBeenCalledWith({
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                personalDetailsByLogins: {},
                expenseReport: params.iouReport,
                expenseReportTransactions: params.iouReportTransactions,
                expenseReportPolicy: params.expenseReportPolicy,
                currentUserAccountIDParam: params.currentAccountID,
                currentUserEmailParam: params.currentEmail,
                hasViolations: params.hasViolations,
                isASAPSubmitBetaEnabled: params.isASAPSubmitBetaEnabled,
                userBillingGracePeriodEnds: params.userBillingGracePeriodEnds,
                amountOwed: undefined,
                ownerBillingGracePeriodEnd: undefined,
                full: true,
                delegateAccountID: undefined,
                isTrackIntentUser: false,
                ownerLogin: undefined,
                isChatReportArchived: false,
            });
        });

        it('should forward the transaction violations to approveMoneyRequest when payment type is APPROVE and no confirmApproval', () => {
            // Given the caller has a transaction violations collection loaded
            const allTransactionViolations = {
                [`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}1`]: [{name: CONST.VIOLATIONS.DUPLICATED_TRANSACTION, type: CONST.VIOLATION_TYPES.WARNING}],
            };
            const params = {
                ...baseParams,
                iouPaymentType: CONST.IOU.REPORT_ACTION_TYPE.APPROVE as PaymentMethodType,
                allTransactionViolations,
            };

            // When the approve option is selected without a confirmation step
            selectPaymentType(params);

            // Then approveMoneyRequest receives the same collection instead of reading violations from Onyx itself
            expect(approveMoneyRequest).toHaveBeenCalledWith(expect.objectContaining({allTransactionViolations}));
        });

        it('should call onPress with payment type for other payment types', () => {
            const params = {
                ...baseParams,
                iouPaymentType: CONST.IOU.PAYMENT_TYPE.ELSEWHERE as PaymentMethodType,
            };

            selectPaymentType(params);

            expect(mockOnPress).toHaveBeenCalledWith({
                paymentType: CONST.IOU.PAYMENT_TYPE.ELSEWHERE,
            });
        });

        it('should not restrict when policy is undefined', () => {
            const params = {...baseParams, policy: undefined, amountOwed: 100};

            selectPaymentType(params);

            expect(mockShouldRestrict).not.toHaveBeenCalled();
            expect(mockOnPress).toHaveBeenCalledWith({
                paymentType: CONST.IOU.PAYMENT_TYPE.ELSEWHERE,
            });
        });

        it('should pass amountOwed and ownerBillingGracePeriodEnd as undefined when they are undefined', () => {
            const params = {
                ...baseParams,
                amountOwed: undefined,
                ownerBillingGracePeriodEnd: undefined,
            };

            selectPaymentType(params);

            expect(mockShouldRestrict).toHaveBeenCalledWith(testPolicy, undefined, params.userBillingGracePeriodEnds, undefined, params.currentAccountID);
        });
    });

    describe('getBusinessBankAccountOptions', () => {
        it('returns empty array when no payment methods passed', () => {
            expect(getBusinessBankAccountOptions([])).toEqual([]);
        });

        it('drops methods without valid accountData', () => {
            const methods: PaymentMethod[] = [
                createMockPaymentMethod({accountData: undefined}),
                createMockPaymentMethod({accountData: null}),
                createMockPaymentMethod({accountData: {}}),
                createMockPaymentMethod({
                    accountData: {state: CONST.BANK_ACCOUNT.STATE.OPEN},
                }),
                createMockPaymentMethod({
                    accountData: {type: CONST.BANK_ACCOUNT.TYPE.BUSINESS},
                }),
            ];
            expect(getBusinessBankAccountOptions(methods)).toHaveLength(0);
        });

        it('drops accounts that are only used for ABA files', () => {
            const methods: PaymentMethod[] = [
                createMockPaymentMethod({
                    accountData: {
                        type: CONST.BANK_ACCOUNT.TYPE.BUSINESS,
                        state: CONST.BANK_ACCOUNT.STATE.OPEN,
                        additionalData: {isForABA: true},
                    },
                }),
            ];
            expect(getBusinessBankAccountOptions(methods)).toHaveLength(0);
        });

        it('drops PERSONAL account type (only BUSINESS included)', () => {
            const methods: PaymentMethod[] = [
                createMockPaymentMethod({
                    accountData: {
                        type: CONST.BANK_ACCOUNT.TYPE.PERSONAL,
                        state: CONST.BANK_ACCOUNT.STATE.OPEN,
                    },
                }),
            ];
            expect(getBusinessBankAccountOptions(methods)).toHaveLength(0);
        });

        it.each([CONST.BANK_ACCOUNT.STATE.SETUP, CONST.BANK_ACCOUNT.STATE.VERIFYING, CONST.BANK_ACCOUNT.STATE.PENDING, CONST.BANK_ACCOUNT.STATE.VALIDATION_FAILED])(
            'keeps partially setup accounts in %s state',
            (state) => {
                expect(
                    getBusinessBankAccountOptions([
                        createMockPaymentMethod({
                            accountData: {
                                type: CONST.BANK_ACCOUNT.TYPE.BUSINESS,
                                state,
                            },
                        }),
                    ]),
                ).toHaveLength(1);
            },
        );

        it('drops DELETED accounts', () => {
            expect(
                getBusinessBankAccountOptions([
                    createMockPaymentMethod({
                        accountData: {
                            type: CONST.BANK_ACCOUNT.TYPE.BUSINESS,
                            state: CONST.BANK_ACCOUNT.STATE.DELETED,
                        },
                    }),
                ]),
            ).toHaveLength(0);
        });

        it('drops accounts in a state the pay flow does not handle', () => {
            // Given a business account that is VALIDATING, which is neither usable nor resumable from the pay menu
            const methods: PaymentMethod[] = [
                createMockPaymentMethod({
                    accountData: {
                        type: CONST.BANK_ACCOUNT.TYPE.BUSINESS,
                        state: CONST.BANK_ACCOUNT.STATE.VALIDATING,
                    },
                }),
            ];

            // When the pay menu options are built
            const result = getBusinessBankAccountOptions(methods);

            // Then it is left out, so picking it can't send a payment through an account that isn't ready
            expect(result).toHaveLength(0);
        });

        it('keeps usable and partially setup accounts', () => {
            const methods: PaymentMethod[] = [
                createMockPaymentMethod({
                    accountData: {
                        type: CONST.BANK_ACCOUNT.TYPE.BUSINESS,
                        state: CONST.BANK_ACCOUNT.STATE.VERIFYING,
                    },
                }),
                createMockPaymentMethod({
                    accountData: {
                        type: CONST.BANK_ACCOUNT.TYPE.BUSINESS,
                        state: CONST.BANK_ACCOUNT.STATE.OPEN,
                    },
                }),
                createMockPaymentMethod({
                    accountData: {
                        type: CONST.BANK_ACCOUNT.TYPE.BUSINESS,
                        state: CONST.BANK_ACCOUNT.STATE.LOCKED,
                    },
                }),
            ];
            expect(getBusinessBankAccountOptions(methods)).toHaveLength(3);
        });

        it('keeps an open non-US Corpay account in another currency when the beta is on', () => {
            // Given an open EUR Corpay account outside the US and a NOK workspace currency
            const methods: PaymentMethod[] = [
                createMockPaymentMethod({
                    bankCurrency: 'EUR',
                    bankCountry: 'DE',
                    accountData: {
                        type: CONST.BANK_ACCOUNT.TYPE.BUSINESS,
                        state: CONST.BANK_ACCOUNT.STATE.OPEN,
                        additionalData: {globalReimbursementProvider: CONST.GLOBAL_REIMBURSEMENT_PROVIDER.CORPAY},
                    },
                }),
            ];

            // When the beta is on and the company pays FX fees
            const result = getBusinessBankAccountOptions(methods, 'NOK', undefined, true, true);

            // Then the account is in the list
            expect(result).toHaveLength(1);
        });

        it('does not offer a mismatched currency account when the employee pays FX fees', () => {
            // Given an open non-US Corpay EUR account and a NOK workspace
            const methods: PaymentMethod[] = [
                createMockPaymentMethod({
                    bankCurrency: 'EUR',
                    bankCountry: 'DE',
                    accountData: {
                        type: CONST.BANK_ACCOUNT.TYPE.BUSINESS,
                        state: CONST.BANK_ACCOUNT.STATE.OPEN,
                        additionalData: {globalReimbursementProvider: CONST.GLOBAL_REIMBURSEMENT_PROVIDER.CORPAY},
                    },
                }),
            ];

            // When the beta is on but the company does not pay FX fees
            const result = getBusinessBankAccountOptions(methods, 'NOK', undefined, true, false);

            // Then the account is not offered, because Auth rejects the payment
            expect(result).toHaveLength(0);
        });

        it('drops methods with null or undefined methodID', () => {
            expect(getBusinessBankAccountOptions([createMockPaymentMethod({methodID: null})])).toHaveLength(0);
            expect(getBusinessBankAccountOptions([createMockPaymentMethod({methodID: undefined})])).toHaveLength(0);
        });

        it('returns properly constructed BusinessBankAccountOption for valid BUSINESS OPEN account with methodID', () => {
            const methods: PaymentMethod[] = [
                createMockPaymentMethod({
                    title: 'Acme Corp',
                    description: 'USD • 1234',
                    methodID: 456,
                }),
            ];
            const result = getBusinessBankAccountOptions(methods);

            expect(result).toHaveLength(1);
            expect(result.at(0)).toEqual({
                text: 'Acme Corp',
                description: 'USD • 1234',
                icon: undefined,
                iconStyles: [],
                iconSize: 40,
                methodID: 456,
            });
        });

        it('returns multiple options when multiple valid business bank accounts passed', () => {
            const methods: PaymentMethod[] = [createMockPaymentMethod({title: 'Account A', methodID: 1}), createMockPaymentMethod({title: 'Account B', methodID: 2})];
            const result = getBusinessBankAccountOptions(methods);

            expect(result).toHaveLength(2);
            expect(result.at(0)?.text).toBe('Account A');
            expect(result.at(0)?.methodID).toBe(1);
            expect(result.at(1)?.text).toBe('Account B');
            expect(result.at(1)?.methodID).toBe(2);
        });

        it('returns all valid accounts when no currency is specified', () => {
            const methods: PaymentMethod[] = [
                createMockPaymentMethod({
                    title: 'USD Account',
                    bankCurrency: CONST.CURRENCY.USD,
                }),
                createMockPaymentMethod({
                    title: 'EUR Account',
                    bankCurrency: 'EUR',
                    methodID: 789,
                }),
            ];
            const result = getBusinessBankAccountOptions(methods);
            expect(result).toHaveLength(2);
        });

        it('filters accounts by matching currency', () => {
            const methods: PaymentMethod[] = [
                createMockPaymentMethod({
                    title: 'USD Account',
                    bankCurrency: CONST.CURRENCY.USD,
                }),
                createMockPaymentMethod({
                    title: 'EUR Account',
                    bankCurrency: 'EUR',
                    methodID: 789,
                }),
            ];
            const result = getBusinessBankAccountOptions(methods, 'EUR');
            expect(result).toHaveLength(1);
            expect(result.at(0)?.text).toBe('EUR Account');
        });

        it('excludes accounts with non-matching currency', () => {
            const methods: PaymentMethod[] = [
                createMockPaymentMethod({
                    title: 'USD Account',
                    bankCurrency: CONST.CURRENCY.USD,
                }),
            ];
            const result = getBusinessBankAccountOptions(methods, 'GBP');
            expect(result).toHaveLength(0);
        });

        it('filters to only BUSINESS accounts with a methodID and maps rest correctly', () => {
            const methods: PaymentMethod[] = [
                createMockPaymentMethod({
                    accountData: {
                        type: CONST.BANK_ACCOUNT.TYPE.PERSONAL,
                        state: CONST.BANK_ACCOUNT.STATE.OPEN,
                    },
                    title: 'Personal',
                }),
                createMockPaymentMethod({title: 'Valid Business'}),
                createMockPaymentMethod({
                    accountData: {
                        type: CONST.BANK_ACCOUNT.TYPE.BUSINESS,
                        state: CONST.BANK_ACCOUNT.STATE.SETUP,
                    },
                    title: 'Setup',
                }),
                createMockPaymentMethod({
                    accountData: {
                        type: CONST.BANK_ACCOUNT.TYPE.BUSINESS,
                        state: CONST.BANK_ACCOUNT.STATE.LOCKED,
                    },
                    title: 'Locked',
                }),
            ];
            const result = getBusinessBankAccountOptions(methods);

            // The personal account is dropped; the business ones are kept whatever their state.
            expect(result.map((option) => option.text)).toEqual(['Valid Business', 'Setup', 'Locked']);
        });

        it('moves the eligible workspace default bank account to the top and keeps the order of the other accounts', () => {
            // Given three eligible business bank accounts where the workspace default is the second one
            const methods: PaymentMethod[] = [
                createMockPaymentMethod({title: 'Account A', methodID: 1}),
                createMockPaymentMethod({title: 'Account B', methodID: 2}),
                createMockPaymentMethod({title: 'Account C', methodID: 3}),
            ];

            // When the options are built with the workspace default bank account ID
            const result = getBusinessBankAccountOptions(methods, CONST.CURRENCY.USD, 2);

            // Then the default account is listed first so admins don't pay from the wrong entity, and the rest keep their relative order
            expect(result.map((option) => option.methodID)).toEqual([2, 1, 3]);
        });

        it('keeps the current order when the workspace default bank account is not eligible', () => {
            // Given a workspace default bank account in a currency that doesn't match the report
            const methods: PaymentMethod[] = [
                createMockPaymentMethod({title: 'Account A', methodID: 1}),
                createMockPaymentMethod({title: 'EUR Account', methodID: 2, bankCurrency: 'EUR'}),
                createMockPaymentMethod({title: 'Account C', methodID: 3}),
            ];

            // When the options are built for a USD report
            const result = getBusinessBankAccountOptions(methods, CONST.CURRENCY.USD, 2);

            // Then the ineligible default account stays filtered out and the eligible accounts keep their order
            expect(result.map((option) => option.methodID)).toEqual([1, 3]);
        });

        it('keeps the current order when the workspace has no default bank account or it is not in the list', () => {
            // Given multiple eligible business bank accounts
            const methods: PaymentMethod[] = [createMockPaymentMethod({title: 'Account A', methodID: 1}), createMockPaymentMethod({title: 'Account B', methodID: 2})];

            // When no default bank account ID is given, or the ID doesn't match any eligible account
            const resultWithoutDefault = getBusinessBankAccountOptions(methods, CONST.CURRENCY.USD);
            const resultWithUnknownDefault = getBusinessBankAccountOptions(methods, CONST.CURRENCY.USD, 999);

            // Then the existing order is preserved
            expect(resultWithoutDefault.map((option) => option.methodID)).toEqual([1, 2]);
            expect(resultWithUnknownDefault.map((option) => option.methodID)).toEqual([1, 2]);
        });
    });

    describe('getWalletTransferBankAccounts', () => {
        type BankAccountOptions = {
            type: string;
            state?: string;
            country?: string;
            pendingAction?: BankAccount['pendingAction'];
        };

        const createBankAccount = (bankAccountID: number, {type, state = CONST.BANK_ACCOUNT.STATE.OPEN, country = CONST.COUNTRY.US, pendingAction}: BankAccountOptions): BankAccount => ({
            accountType: CONST.PAYMENT_METHODS.PERSONAL_BANK_ACCOUNT,
            bankCurrency: CONST.CURRENCY.USD,
            bankCountry: CONST.COUNTRY.US,
            methodID: bankAccountID,
            pendingAction,
            accountData: {bankAccountID, type, state, additionalData: {country}},
        });

        const toBankAccountList = (bankAccounts: BankAccount[]): Record<string, BankAccount> =>
            Object.fromEntries(bankAccounts.map((bankAccount) => [String(bankAccount.methodID), bankAccount]));

        it('keeps only open personal US accounts', () => {
            // Given a personal account next to a business account, the wallet pseudo-account, a pending personal account and a non-US personal account
            const personal = createBankAccount(1, {type: CONST.BANK_ACCOUNT.TYPE.PERSONAL});
            const bankAccountList = toBankAccountList([
                personal,
                createBankAccount(2, {type: CONST.BANK_ACCOUNT.TYPE.BUSINESS}),
                createBankAccount(3, {type: CONST.BANK_ACCOUNT_TYPES.WALLET}),
                createBankAccount(4, {type: CONST.BANK_ACCOUNT.TYPE.PERSONAL, state: CONST.BANK_ACCOUNT.STATE.PENDING}),
                createBankAccount(5, {type: CONST.BANK_ACCOUNT.TYPE.PERSONAL, country: 'GB'}),
            ]);

            // When the wallet transfer destinations are picked, since Auth rejects accounts that are not open or not personal and hasExpensifyPaymentMethod only counts US ones
            const result = getWalletTransferBankAccounts(bankAccountList);

            // Then only the personal account remains, so the business one can't be offered or auto-selected
            expect(result).toEqual(toBankAccountList([personal]));
        });

        it('drops a personal account pending deletion', () => {
            // Given a personal account the user just deleted offline
            const bankAccountList = toBankAccountList([createBankAccount(1, {type: CONST.BANK_ACCOUNT.TYPE.PERSONAL, pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE})]);

            // When the wallet transfer destinations are picked
            const result = getWalletTransferBankAccounts(bankAccountList);

            // Then it is not offered, matching hasExpensifyPaymentMethod which hides the transfer view in that state
            expect(result).toEqual({});
        });
    });

    describe('selectPartiallySetupBankAccount', () => {
        const PAYING_POLICY_ID = 'paying-workspace';
        const WORKSPACE_BANK_ACCOUNT_ID = 100;
        const OTHER_BANK_ACCOUNT_ID = 200;
        const REPORT_ROUTE = 'r/1';
        const payingPolicy = createMock<Policy>({id: PAYING_POLICY_ID, achAccount: {bankAccountID: WORKSPACE_BANK_ACCOUNT_ID}});

        beforeEach(() => {
            jest.clearAllMocks();
            jest.mocked(Navigation.getActiveRoute).mockReturnValue(REPORT_ROUTE);
        });

        it('resumes the paying workspace’s own account in that workspace', () => {
            // Given the paying workspace's bank account is still being set up, and the admin doesn't own the workspace
            const accountData = {state: CONST.BANK_ACCOUNT.STATE.PENDING, policyIDs: []};

            // When the admin selects it to pay
            const didNavigate = selectPartiallySetupBankAccount({accountData, methodID: WORKSPACE_BANK_ACCOUNT_ID, policy: payingPolicy});

            // Then setup continues with the workspace's policyID, which the validation step needs to open directly
            expect(didNavigate).toBe(true);
            expect(navigateToBankAccountRoute).toHaveBeenCalledWith({policyID: PAYING_POLICY_ID, backTo: REPORT_ROUTE});
        });

        it('resumes an account linked to another workspace in that workspace', () => {
            // Given the admin owns another workspace whose bank account setup they haven't finished
            const accountData = {state: CONST.BANK_ACCOUNT.STATE.SETUP, policyIDs: ['another-workspace']};

            // When the admin selects that account to pay a report on the paying workspace
            const didNavigate = selectPartiallySetupBankAccount({accountData, methodID: OTHER_BANK_ACCOUNT_ID, policy: payingPolicy});

            // Then setup continues for the workspace it belongs to, so finishing it can't replace the paying workspace's account
            expect(didNavigate).toBe(true);
            expect(navigateToBankAccountRoute).toHaveBeenCalledWith({policyID: 'another-workspace', backTo: REPORT_ROUTE});
        });

        it('resumes a standalone account without linking it to the paying workspace', () => {
            // Given the admin has their own account that isn't linked to any workspace
            const accountData = {state: CONST.BANK_ACCOUNT.STATE.SETUP, policyIDs: []};

            // When the admin selects it to pay
            const didNavigate = selectPartiallySetupBankAccount({accountData, methodID: OTHER_BANK_ACCOUNT_ID, policy: payingPolicy});

            // Then setup continues by the account's ID alone, so finishing it can't replace the paying workspace's account
            expect(didNavigate).toBe(true);
            expect(navigateToBankAccountRoute).toHaveBeenCalledWith({bankAccountID: OTHER_BANK_ACCOUNT_ID, backTo: REPORT_ROUTE});
        });

        it('lets an open account proceed to payment', () => {
            // Given the selected account is fully set up
            const accountData = {state: CONST.BANK_ACCOUNT.STATE.OPEN, policyIDs: []};

            // When the admin selects it to pay
            const didNavigate = selectPartiallySetupBankAccount({accountData, methodID: OTHER_BANK_ACCOUNT_ID, policy: payingPolicy});

            // Then the caller continues its payment flow because no setup is needed
            expect(didNavigate).toBe(false);
            expect(navigateToBankAccountRoute).not.toHaveBeenCalled();
            expect(Navigation.navigate).not.toHaveBeenCalled();
        });
    });

    describe('getSkippedABAReportsMessages', () => {
        it('returns no messages when no reports were skipped', () => {
            // Given Pay via ABA paid every report
            // When the skipped-report messages are built
            // Then there is nothing extra to tell the user
            expect(getSkippedABAReportsMessages(undefined, translateLocal)).toEqual([]);
            expect(getSkippedABAReportsMessages({}, translateLocal)).toEqual([]);
        });

        it('returns one message per known reason, in a fixed order', () => {
            // Given reports were skipped both for a missing deposit account and for having nothing to pay
            const skippedReportIDs = {
                [CONST.ABA_SKIPPED_REPORT_REASON.NOTHING_TO_PAY]: [2],
                [CONST.ABA_SKIPPED_REPORT_REASON.MISSING_DEPOSIT_ACCOUNT]: ['1'],
            };

            // When the skipped-report messages are built
            const messages = getSkippedABAReportsMessages(skippedReportIDs, translateLocal);

            // Then each reason gets its own message, with the deposit account one first, and only that one lists its reports since the admin can't do anything about reports with nothing to pay
            expect(messages).toEqual([{message: translateLocal('iou.submittersMissingABADepositAccount'), reportIDs: ['1']}, {message: translateLocal('iou.reportsWithNothingToPayViaABA')}]);
        });

        it('ignores known reasons with no reports', () => {
            // Given the backend sent a known reason with an empty list
            // When the skipped-report messages are built
            // Then no message is shown for it, since no report was left out for that reason
            expect(getSkippedABAReportsMessages({[CONST.ABA_SKIPPED_REPORT_REASON.MISSING_DEPOSIT_ACCOUNT]: []}, translateLocal)).toEqual([]);
        });

        it('falls back to a generic message for reasons App does not know yet', () => {
            // Given the backend skipped reports for two reasons added after this App version
            const skippedReportIDs = {someNewReason: ['3'], anotherNewReason: [4]};

            // When the skipped-report messages are built
            const messages = getSkippedABAReportsMessages(skippedReportIDs, translateLocal);

            // Then the user still learns that some reports were left out of the file, with one message for all of them
            expect(messages).toEqual([{message: translateLocal('iou.reportsLeftOutOfABAFile'), reportIDs: ['3', '4']}]);
        });
    });
});

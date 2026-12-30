import {
    isWiseOnboardingPendingSubmit,
    shouldConfirmWiseQuoteBeforePaying,
    shouldGetWiseQuote,
    normalizeBSB,
    getABABankDetailsErrors,
    getBankAccountConnectionStatus,
    getBankAccountState,
    getCompletedStepsForBankAccount,
    getDefaultCompanyWebsite,
    getLastFourDigits,
    getRequiredKYBDocuments,
    getWiseGlobalReimbursementsBannerBankAccountID,
    getWorkspaceWiseGlobalReimbursementsBannerBankAccountID,
    hasBankAccountAllowDebit,
    hasDebitBlockedError,
    hasInsufficientFundsError,
    hasPartiallySetupBankAccount,
    hasPersonalBankAccountMissingInfo,
    canLinkPlaid,
    canUseMismatchedCurrencyBankAccount,
    canUseMismatchedCurrencyPolicyBankAccount,
    getPolicyBankAccountCurrency,
    isPolicyBankAccountCurrencyMismatched,
    isNonUSDBankAccountData,
    isBankAccountPartiallySetup,
    isBankAccountEligibleForGlobalReimbursements,
    isGlobalReimbursementsEnabled,
    isWiseOnboardingSubmitted,
    isPersonalBankAccountMissingInfo,
    isUserAddressVerificationRequired,
    isUserDOBVerificationRequired,
    getDisplayedWiseOnboardingStatus,
    isWiseOnboardingAwaitingDecision,
    isWiseDirectDebitRequired,
    isWiseOnboardingMoreInfoNeeded,
    isWiseEnabledOrOnboarding,
    PERSONAL_INFO_STEP,
    shouldSetUpGlobalReimbursementsBeforePaying,
} from '@libs/BankAccountUtils';
import type {KYBVerificationResponses} from '@libs/BankAccountUtils';

import CONST from '@src/CONST';
import INPUT_IDS from '@src/types/form/ReimbursementAccountForm';
import type {Account, BankAccount, BankAccountList, Policy, Session} from '@src/types/onyx';
import type AccountData from '@src/types/onyx/AccountData';
import type {BankAccountAdditionalData} from '@src/types/onyx/BankAccount';
import type {ACHAccount} from '@src/types/onyx/Policy';

import type {ValueOf} from 'type-fest';

import createMock from '../utils/createMock';
import {translateLocal} from '../utils/TestHelper';

describe('BankAccountUtils', () => {
    describe('isPersonalBankAccountMissingInfo', () => {
        const completeAccountData: AccountData = {
            type: CONST.BANK_ACCOUNT.TYPE.PERSONAL,
            state: CONST.BANK_ACCOUNT.STATE.OPEN,
            additionalData: {
                country: CONST.COUNTRY.US,
                firstName: 'John',
                lastName: 'Doe',
                addressStreet: '123 Main St',
                addressCity: 'New York',
                addressState: 'NY',
                addressZipCode: '10001',
                companyPhone: '+15551234567',
            },
        } as AccountData;

        it('returns false for non-personal bank accounts', () => {
            const accountData = {
                ...completeAccountData,
                type: CONST.BANK_ACCOUNT.TYPE.BUSINESS,
            } as AccountData;
            expect(isPersonalBankAccountMissingInfo(accountData)).toBe(false);
        });

        it('returns false for accounts not in OPEN state', () => {
            const accountData = {
                ...completeAccountData,
                state: CONST.BANK_ACCOUNT.STATE.SETUP,
            } as AccountData;
            expect(isPersonalBankAccountMissingInfo(accountData)).toBe(false);
        });

        it('returns false for non-US accounts', () => {
            const accountData = {
                ...completeAccountData,
                additionalData: {...completeAccountData.additionalData, country: 'CA'},
            } as AccountData;
            expect(isPersonalBankAccountMissingInfo(accountData)).toBe(false);
        });

        it('defaults to US when country is undefined and returns false when all info is present', () => {
            const accountData = {
                ...completeAccountData,
                additionalData: {...completeAccountData.additionalData, country: undefined},
            } as AccountData;
            expect(isPersonalBankAccountMissingInfo(accountData)).toBe(false);
        });

        it('defaults to US when country is undefined and returns true when info is missing', () => {
            const accountData = {
                type: CONST.BANK_ACCOUNT.TYPE.PERSONAL,
                state: CONST.BANK_ACCOUNT.STATE.OPEN,
                additionalData: {country: undefined},
            } as AccountData;
            expect(isPersonalBankAccountMissingInfo(accountData)).toBe(true);
        });

        it('returns false when accountData is undefined', () => {
            expect(isPersonalBankAccountMissingInfo(undefined)).toBe(false);
        });

        it('defaults to US when additionalData is undefined and returns true since all fields are missing', () => {
            const accountData = {
                type: CONST.BANK_ACCOUNT.TYPE.PERSONAL,
                state: CONST.BANK_ACCOUNT.STATE.OPEN,
            } as AccountData;
            expect(isPersonalBankAccountMissingInfo(accountData)).toBe(true);
        });

        it.each([
            {field: 'firstName', override: {firstName: ''}},
            {field: 'lastName', override: {lastName: ''}},
            {field: 'addressStreet', override: {addressStreet: ''}},
            {field: 'addressCity', override: {addressCity: ''}},
            {field: 'addressState', override: {addressState: ''}},
            {field: 'addressZipCode', override: {addressZipCode: ''}},
            {field: 'companyPhone', override: {companyPhone: ''}},
        ])('returns true when $field is empty string', ({override}) => {
            const accountData = {
                ...completeAccountData,
                additionalData: {...completeAccountData.additionalData, ...override},
            } as AccountData;
            expect(isPersonalBankAccountMissingInfo(accountData)).toBe(true);
        });

        it.each([
            {field: 'firstName', override: {firstName: undefined}},
            {field: 'lastName', override: {lastName: undefined}},
            {field: 'addressStreet', override: {addressStreet: undefined}},
            {field: 'addressCity', override: {addressCity: undefined}},
            {field: 'addressState', override: {addressState: undefined}},
            {field: 'addressZipCode', override: {addressZipCode: undefined}},
            {field: 'companyPhone', override: {companyPhone: undefined}},
        ])('returns true when $field is undefined', ({override}) => {
            const accountData = {
                ...completeAccountData,
                additionalData: {...completeAccountData.additionalData, ...override},
            } as AccountData;
            expect(isPersonalBankAccountMissingInfo(accountData)).toBe(true);
        });

        it('returns true when all owner fields are missing (only country present)', () => {
            const accountData = {
                type: CONST.BANK_ACCOUNT.TYPE.PERSONAL,
                state: CONST.BANK_ACCOUNT.STATE.OPEN,
                additionalData: {country: CONST.COUNTRY.US},
            } as AccountData;
            expect(isPersonalBankAccountMissingInfo(accountData)).toBe(true);
        });

        it('returns true when name and phone are missing but address is present', () => {
            const accountData = {
                ...completeAccountData,
                additionalData: {
                    country: CONST.COUNTRY.US,
                    addressStreet: '123 Main St',
                    addressCity: 'New York',
                    addressState: 'NY',
                    addressZipCode: '10001',
                },
            } as AccountData;
            expect(isPersonalBankAccountMissingInfo(accountData)).toBe(true);
        });

        it('returns false when all info is present', () => {
            expect(isPersonalBankAccountMissingInfo(completeAccountData)).toBe(false);
        });

        describe('NewDot legalFirstName/legalLastName naming convention', () => {
            it('returns false when legalFirstName/legalLastName are set (NewDot) and firstName/lastName are missing', () => {
                const accountData = {
                    ...completeAccountData,
                    additionalData: {
                        ...completeAccountData.additionalData,
                        firstName: undefined,
                        lastName: undefined,
                        legalFirstName: 'John',
                        legalLastName: 'Doe',
                    },
                } as AccountData;
                expect(isPersonalBankAccountMissingInfo(accountData)).toBe(false);
            });

            it('returns true when only legalFirstName is set (lastName missing from both conventions)', () => {
                const accountData = {
                    ...completeAccountData,
                    additionalData: {
                        ...completeAccountData.additionalData,
                        firstName: undefined,
                        lastName: undefined,
                        legalFirstName: 'John',
                    },
                } as AccountData;
                expect(isPersonalBankAccountMissingInfo(accountData)).toBe(true);
            });

            it('returns true when only legalLastName is set (firstName missing from both conventions)', () => {
                const accountData = {
                    ...completeAccountData,
                    additionalData: {
                        ...completeAccountData.additionalData,
                        firstName: undefined,
                        lastName: undefined,
                        legalLastName: 'Doe',
                    },
                } as AccountData;
                expect(isPersonalBankAccountMissingInfo(accountData)).toBe(true);
            });

            it('returns true when firstName + legalLastName cross-convention (no complete pair)', () => {
                const accountData = {
                    ...completeAccountData,
                    additionalData: {
                        ...completeAccountData.additionalData,
                        firstName: 'John',
                        lastName: undefined,
                        legalLastName: 'Doe',
                    },
                } as AccountData;
                expect(isPersonalBankAccountMissingInfo(accountData)).toBe(true);
            });

            it('returns false when both naming conventions have complete pairs', () => {
                const accountData = {
                    ...completeAccountData,
                    additionalData: {
                        ...completeAccountData.additionalData,
                        firstName: 'John',
                        lastName: 'Doe',
                        legalFirstName: 'John',
                        legalLastName: 'Doe',
                    },
                } as AccountData;
                expect(isPersonalBankAccountMissingInfo(accountData)).toBe(false);
            });
        });
    });

    describe('isBankAccountEligibleForGlobalReimbursements', () => {
        const eligibleAccountData: AccountData = {
            type: CONST.BANK_ACCOUNT.TYPE.BUSINESS,
            state: CONST.BANK_ACCOUNT.STATE.OPEN,
            additionalData: {currency: CONST.CURRENCY.USD},
        };

        it('returns true for a verified USD business account', () => {
            // Given a verified USD business bank account
            // When checking whether it can start the Wise global reimbursements flow
            // Then it is eligible, since that is the only kind of account Wise onboarding supports
            expect(isBankAccountEligibleForGlobalReimbursements(eligibleAccountData)).toBe(true);
        });

        it('returns false when the account data is missing', () => {
            // Given no account data, e.g. an unknown bankAccountID in the URL
            // When checking eligibility
            // Then it is not eligible, so the intro page shows not-found instead of crashing
            expect(isBankAccountEligibleForGlobalReimbursements(undefined)).toBe(false);
        });

        it('returns false for a personal account', () => {
            // Given a personal account that is otherwise eligible
            // When checking eligibility
            // Then it is not eligible, because global reimbursements are paid from business accounts only
            expect(isBankAccountEligibleForGlobalReimbursements({...eligibleAccountData, type: CONST.BANK_ACCOUNT.TYPE.PERSONAL})).toBe(false);
        });

        it('returns false for a non-USD account', () => {
            // Given a business account in a currency other than USD
            // When checking eligibility
            // Then it is not eligible, because Release 1 only supports U.S. accounts
            expect(isBankAccountEligibleForGlobalReimbursements({...eligibleAccountData, additionalData: {currency: CONST.CURRENCY.EUR}})).toBe(false);
        });

        it('returns false when the currency is missing', () => {
            // Given a business account without a currency
            // When checking eligibility
            // Then it is not eligible, matching the existing Corpay condition that requires an explicit USD currency
            expect(isBankAccountEligibleForGlobalReimbursements({...eligibleAccountData, additionalData: {}})).toBe(false);
        });

        it('returns true when only the top-level bank currency is USD', () => {
            // Given a business account whose nested currency is missing but whose record carries bankCurrency USD
            // When checking eligibility with that bankCurrency
            // Then it is eligible, because bankCurrency is the required field and the nested currency is optional
            expect(isBankAccountEligibleForGlobalReimbursements({...eligibleAccountData, additionalData: {}}, CONST.CURRENCY.USD)).toBe(true);
        });

        it('returns false when the account is already set up with Corpay', () => {
            // Given a verified USD business account that already has a Corpay verification
            // When checking eligibility
            // Then it is not eligible, because global reimbursements are already enabled for it, matching the Wallet menu condition
            expect(isBankAccountEligibleForGlobalReimbursements({...eligibleAccountData, additionalData: {currency: CONST.CURRENCY.USD, verifications: {corpay: {}}}})).toBe(false);
        });

        it('returns false when global reimbursements are already enabled', () => {
            // Given a verified USD business account the backend marks as set up for global reimbursements, e.g. after Wise approved it
            // When checking eligibility
            // Then it is not eligible, so the Wallet menu and banners stop offering a setup that is already done
            expect(isBankAccountEligibleForGlobalReimbursements({...eligibleAccountData, additionalData: {currency: CONST.CURRENCY.USD, isGlobalReimbursementEnabled: true}})).toBe(false);
        });

        it('returns true when global reimbursements are explicitly disabled', () => {
            // Given a verified USD business account the backend marks as not set up for global reimbursements
            // When checking eligibility
            // Then it is eligible, because that is exactly the account the setup is for
            expect(isBankAccountEligibleForGlobalReimbursements({...eligibleAccountData, additionalData: {currency: CONST.CURRENCY.USD, isGlobalReimbursementEnabled: false}})).toBe(true);
        });

        it.each([CONST.BANK_ACCOUNT.STATE.SETUP, CONST.BANK_ACCOUNT.STATE.PENDING, CONST.BANK_ACCOUNT.STATE.VERIFYING, CONST.BANK_ACCOUNT.STATE.LOCKED])(
            'returns false for an account in the %s state',
            (state) => {
                // Given a USD business account that is not verified yet or is locked
                // When checking eligibility
                // Then it is not eligible, because only OPEN accounts can send reimbursements
                expect(isBankAccountEligibleForGlobalReimbursements({...eligibleAccountData, state})).toBe(false);
            },
        );
    });

    describe('shouldSetUpGlobalReimbursementsBeforePaying', () => {
        const buildBankAccount = (additionalData: AccountData['additionalData'], type: string = CONST.BANK_ACCOUNT.TYPE.BUSINESS): BankAccount => ({
            bankCurrency: CONST.CURRENCY.USD,
            bankCountry: CONST.COUNTRY.US,
            accountData: {type, state: CONST.BANK_ACCOUNT.STATE.OPEN, additionalData: {currency: CONST.CURRENCY.USD, ...additionalData}},
        });

        it.each([
            ['has global reimbursements disabled', buildBankAccount({isGlobalReimbursementEnabled: false})],
            ['comes without the global reimbursements flag', buildBankAccount({})],
        ])('returns true when a USD business account %s', (_label, bankAccount) => {
            // Given a USD business account that has not enabled global reimbursements
            // When checking it before paying
            // Then onboarding should open, because the backend only pays through global reimbursements once the flag is true
            expect(shouldSetUpGlobalReimbursementsBeforePaying(bankAccount)).toBe(true);
        });

        it.each([
            ['global reimbursements are already enabled', buildBankAccount({isGlobalReimbursementEnabled: true})],
            ['the account is personal', buildBankAccount({isGlobalReimbursementEnabled: false}, CONST.BANK_ACCOUNT.TYPE.PERSONAL)],
            ['the account is unknown', undefined],
        ])('returns false when %s', (_label, bankAccount) => {
            // Given an account the client can't prove will be rejected
            // When checking it before paying
            // Then the payment goes ahead and the backend makes the final call
            expect(shouldSetUpGlobalReimbursementsBeforePaying(bankAccount)).toBe(false);
        });
    });

    describe('Wise onboarding progress', () => {
        type Overrides = {
            provider?: ValueOf<typeof CONST.GLOBAL_REIMBURSEMENT_PROVIDER>;
            pendingAction?: BankAccount['pendingAction'];
            state?: AccountData['state'];
        };
        const buildBankAccount = (wise: BankAccountAdditionalData['wise'], overrides: Overrides = {}): BankAccount => ({
            bankCurrency: CONST.CURRENCY.USD,
            bankCountry: CONST.COUNTRY.US,
            pendingAction: overrides.pendingAction,
            accountData: {
                bankAccountID: 9053192,
                type: CONST.BANK_ACCOUNT.TYPE.BUSINESS,
                state: overrides.state ?? CONST.BANK_ACCOUNT.STATE.OPEN,
                additionalData: {
                    currency: CONST.CURRENCY.USD,
                    globalReimbursementProvider: 'provider' in overrides ? overrides.provider : CONST.GLOBAL_REIMBURSEMENT_PROVIDER.WISE,
                    wise,
                },
            },
        });

        it('continues an onboarding left before Submit', () => {
            // Given the admin saved a page of the onboarding, which makes Wise the provider, and left before Submit
            const bankAccount = buildBankAccount(undefined);

            // When the helpers evaluate the account
            // Then the onboarding can continue, and Wise has nothing to decide on yet
            expect(isWiseOnboardingPendingSubmit(bankAccount)).toBe(true);
            expect(isWiseOnboardingAwaitingDecision(bankAccount)).toBe(false);
        });

        it('waits on Wise without reopening the onboarding while Wise reviews it', () => {
            // Given a submitted onboarding Wise is reviewing
            const bankAccount = buildBankAccount({status: CONST.WISE.ONBOARDING_STATUS.IN_REVIEW});

            // When the helpers evaluate the account
            // Then it waits on Wise, and the onboarding does not reopen, since its answers are already with Wise
            expect(isWiseOnboardingPendingSubmit(bankAccount)).toBe(false);
            expect(isWiseOnboardingAwaitingDecision(bankAccount)).toBe(true);
            expect(isWiseOnboardingMoreInfoNeeded(bankAccount)).toBe(false);
        });

        it('asks the admin for more info instead of waiting when Wise needs it', () => {
            // Given a submitted onboarding Wise sent back for more info
            const bankAccount = buildBankAccount({status: CONST.WISE.ONBOARDING_STATUS.ACTION_REQUIRED});

            // When the helpers evaluate the account
            // Then it needs the admin on Wise's form, not waiting on Wise, and the onboarding does not reopen
            expect(isWiseOnboardingMoreInfoNeeded(bankAccount)).toBe(true);
            expect(isWiseOnboardingAwaitingDecision(bankAccount)).toBe(false);
            expect(isWiseOnboardingPendingSubmit(bankAccount)).toBe(false);
        });

        it.each([
            ['the onboarding has not started', buildBankAccount(undefined, {provider: undefined})],
            ['the account goes through Corpay', buildBankAccount(undefined, {provider: CONST.GLOBAL_REIMBURSEMENT_PROVIDER.CORPAY})],
            ['Wise approved the account', buildBankAccount({status: CONST.WISE.ONBOARDING_STATUS.APPROVED})],
            ['Wise rejected the account', buildBankAccount({status: CONST.WISE.ONBOARDING_STATUS.NOT_APPROVED})],
            ['the account was deleted offline', buildBankAccount(undefined, {pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE})],
            ['a submitted account was deleted offline', buildBankAccount({status: CONST.WISE.ONBOARDING_STATUS.IN_REVIEW}, {pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE})],
            [
                'an account Wise needs more info on was deleted offline',
                buildBankAccount({status: CONST.WISE.ONBOARDING_STATUS.ACTION_REQUIRED}, {pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE}),
            ],
            ['the account is no longer verified', buildBankAccount(undefined, {state: CONST.BANK_ACCOUNT.STATE.VERIFYING})],
            ['the account is unknown', undefined],
        ])('has nothing in progress when %s', (_label, bankAccount) => {
            // Given an account with no onboarding the admin can continue or wait on
            // When the helpers evaluate the account
            // Then neither holds, since the onboarding opens only for an eligible account and ends once Wise decides
            expect(isWiseOnboardingPendingSubmit(bankAccount)).toBe(false);
            expect(isWiseOnboardingAwaitingDecision(bankAccount)).toBe(false);
            expect(isWiseOnboardingMoreInfoNeeded(bankAccount)).toBe(false);
        });

        it.each([
            ['the admin left the onboarding before Submit', buildBankAccount(undefined)],
            ['Wise reviews the account', buildBankAccount({status: CONST.WISE.ONBOARDING_STATUS.IN_REVIEW})],
            ['Wise needs more info', buildBankAccount({status: CONST.WISE.ONBOARDING_STATUS.ACTION_REQUIRED})],
            ['Wise approved the account', buildBankAccount({status: CONST.WISE.ONBOARDING_STATUS.APPROVED})],
        ])('counts the account as Wise enabled or onboarding when %s', (_label, bankAccount) => {
            // Given an account that pays through Wise, or will once its onboarding finishes
            // When checking whether Wise's fees apply to its payments
            // Then they do, so the auto-pay page discloses them
            expect(isWiseEnabledOrOnboarding(bankAccount)).toBe(true);
        });

        it.each([
            ['the onboarding has not started', buildBankAccount(undefined, {provider: undefined})],
            ['the account goes through Corpay', buildBankAccount(undefined, {provider: CONST.GLOBAL_REIMBURSEMENT_PROVIDER.CORPAY})],
            ['Wise rejected the account', buildBankAccount({status: CONST.WISE.ONBOARDING_STATUS.NOT_APPROVED})],
            ['the account was deleted offline', buildBankAccount({status: CONST.WISE.ONBOARDING_STATUS.APPROVED}, {pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE})],
            ['the account is unknown', undefined],
        ])('does not count the account as Wise enabled or onboarding when %s', (_label, bankAccount) => {
            // Given an account that will not pay through Wise
            // When checking whether Wise's fees apply to its payments
            // Then they don't, so the auto-pay page shows no Wise disclosure
            expect(isWiseEnabledOrOnboarding(bankAccount)).toBe(false);
        });
    });

    describe('Wise quotes', () => {
        const wiseBankAccountID = 1;
        const corpayBankAccountID = 2;
        const buildBankAccount = (globalReimbursementProvider: ValueOf<typeof CONST.GLOBAL_REIMBURSEMENT_PROVIDER>): BankAccount => ({
            bankCurrency: CONST.CURRENCY.USD,
            bankCountry: CONST.COUNTRY.US,
            accountData: {additionalData: {isGlobalReimbursementEnabled: true, globalReimbursementProvider}},
        });
        const bankAccountList: BankAccountList = {
            [wiseBankAccountID]: buildBankAccount(CONST.GLOBAL_REIMBURSEMENT_PROVIDER.WISE),
            [corpayBankAccountID]: buildBankAccount(CONST.GLOBAL_REIMBURSEMENT_PROVIDER.CORPAY),
        };
        const buildNextStep = (depositCurrency?: string, requiresGlobalReimbursement?: boolean) => ({
            messageKey: CONST.NEXT_STEP.MESSAGE_KEY.WAITING_TO_PAY,
            icon: CONST.NEXT_STEP.ICONS.HOURGLASS,
            depositCurrency,
            requiresGlobalReimbursement,
        });
        const buildPolicy = (bankAccountID: number) => ({achAccount: {bankAccountID, accountNumber: '', routingNumber: '', addressName: '', bankName: '', reimburser: ''}});
        const crossCurrencyPayment = {
            paymentType: CONST.IOU.PAYMENT_TYPE.VBBA,
            methodID: wiseBankAccountID,
            bankAccountList,
            isWiseReimbursementsBetaEnabled: true,
            iouReport: {currency: CONST.CURRENCY.USD, nextStep: buildNextStep(CONST.CURRENCY.EUR)},
        };
        const sameCurrencyPayment = {
            ...crossCurrencyPayment,
            iouReport: {currency: CONST.CURRENCY.USD, nextStep: buildNextStep(CONST.CURRENCY.USD)},
        };

        it('asks for a quote when Wise converts the report into another currency', () => {
            // Given a report whose submitter is paid in EUR through a global provider, from a USD Wise account
            // When deciding whether to get and show the quote first
            // Then both hold, because Wise requires the admin to see its fees and rate before paying
            expect(shouldGetWiseQuote(crossCurrencyPayment)).toBe(true);
            expect(shouldConfirmWiseQuoteBeforePaying(crossCurrencyPayment)).toBe(true);
        });

        it('pays a domestic report without a quote', () => {
            // Given a report whose submitter is paid in USD to a US account, from a USD Wise account, which the backend doesn't flag
            // When deciding whether to get and show the quote first
            // Then neither holds, because the payment needs no conversion and Wise gives no quote for it
            expect(shouldGetWiseQuote(sameCurrencyPayment)).toBe(false);
            expect(shouldConfirmWiseQuoteBeforePaying(sameCurrencyPayment)).toBe(false);
        });

        it('gets a quote without asking when the backend flags a report in the bank account currency, paid from the workspace account', () => {
            // Given a flagged report whose submitter is paid in USD abroad, from the workspace USD Wise account
            const payment = {...sameCurrencyPayment, policy: buildPolicy(wiseBankAccountID), iouReport: {currency: CONST.CURRENCY.USD, nextStep: buildNextStep(CONST.CURRENCY.USD, true)}};

            // When deciding whether to get and show the quote first
            // Then it gets the quote for the fees, but pays without asking since nothing is converted
            expect(shouldGetWiseQuote(payment)).toBe(true);
            expect(shouldConfirmWiseQuoteBeforePaying(payment)).toBe(false);
        });

        it('ignores the flag when the admin pays from an account that is not the workspace account', () => {
            // Given a flagged report in the bank account currency, paid from a chosen Wise account while the workspace pays from another account
            const payment = {...sameCurrencyPayment, policy: buildPolicy(corpayBankAccountID), iouReport: {currency: CONST.CURRENCY.USD, nextStep: buildNextStep(CONST.CURRENCY.USD, true)}};

            // When deciding whether to get the quote
            // Then it doesn't, because the backend computes the flag for the workspace account only
            expect(shouldGetWiseQuote(payment)).toBe(false);
        });

        it.each([
            ['the Wise beta is off', {isWiseReimbursementsBetaEnabled: false}],
            ['the payment is made elsewhere', {paymentType: CONST.IOU.PAYMENT_TYPE.ELSEWHERE}],
            ['the account is set up through Corpay', {methodID: corpayBankAccountID}],
            ['the account is unknown', {methodID: 3}],
            ['the backend names no deposit currency', {iouReport: {currency: CONST.CURRENCY.USD, nextStep: buildNextStep()}}],
        ])('pays without a quote when %s', (_label, overrides) => {
            // Given a payment that Wise does not price
            // When deciding whether to get and show the quote first
            // Then neither holds and it pays straight away
            expect(shouldGetWiseQuote({...crossCurrencyPayment, ...overrides})).toBe(false);
            expect(shouldConfirmWiseQuoteBeforePaying({...crossCurrencyPayment, ...overrides})).toBe(false);
        });

        it('asks for a quote when the payment uses the workspace account without choosing one', () => {
            // Given a cross-currency payment with no chosen account, where the workspace pays from its Wise account
            const payment = {
                ...crossCurrencyPayment,
                methodID: undefined,
                policy: buildPolicy(wiseBankAccountID),
            };

            // When deciding whether to get and show the quote first
            // Then both hold, because the backend pays from the workspace account
            expect(shouldGetWiseQuote(payment)).toBe(true);
            expect(shouldConfirmWiseQuoteBeforePaying(payment)).toBe(true);
        });

        it('asks for a quote when the admin pays from a Wise account that is not the workspace account', () => {
            // Given a cross-currency payment from a chosen Wise account while the workspace pays from another account
            const payment = {
                ...crossCurrencyPayment,
                policy: buildPolicy(corpayBankAccountID),
            };

            // When deciding whether to get and show the quote first
            // Then both hold, because the deposit currency and the chosen account decide it, whatever the workspace account is
            expect(shouldGetWiseQuote(payment)).toBe(true);
            expect(shouldConfirmWiseQuoteBeforePaying(payment)).toBe(true);
        });

        it('does not ask again once the admin confirmed a quote', () => {
            // Given a cross-currency payment that already carries the confirmed quote
            // When deciding whether to show the quote first
            // Then it pays with that quote instead of asking again
            expect(shouldConfirmWiseQuoteBeforePaying({...crossCurrencyPayment, wiseQuoteID: 'quote'})).toBe(false);
        });
    });

    describe('isGlobalReimbursementsEnabled', () => {
        const buildBankAccount = (additionalData: AccountData['additionalData'], pendingAction?: BankAccount['pendingAction']): BankAccount => ({
            bankCurrency: CONST.CURRENCY.USD,
            bankCountry: CONST.COUNTRY.US,
            pendingAction,
            accountData: {type: CONST.BANK_ACCOUNT.TYPE.BUSINESS, state: CONST.BANK_ACCOUNT.STATE.OPEN, additionalData: {currency: CONST.CURRENCY.USD, ...additionalData}},
        });

        it.each([
            ['set up through Wise', buildBankAccount({isGlobalReimbursementEnabled: true, globalReimbursementProvider: CONST.GLOBAL_REIMBURSEMENT_PROVIDER.WISE})],
            ['set up through Corpay', buildBankAccount({isGlobalReimbursementEnabled: true, verifications: {corpay: {}}})],
        ])('returns true for an account %s', (_label, bankAccount) => {
            // Given an account the backend marks as set up for global reimbursements
            // When deciding whether its row shows the globe
            // Then it does, whatever the provider, because the flag is what payments are gated on
            expect(isGlobalReimbursementsEnabled(bankAccount)).toBe(true);
        });

        it.each([
            ['global reimbursements are disabled', buildBankAccount({isGlobalReimbursementEnabled: false})],
            ['the backend did not send the flag', buildBankAccount({})],
            ['Wise approved the business but the backend has not enabled the account yet', buildBankAccount({wise: {status: CONST.WISE.ONBOARDING_STATUS.APPROVED}})],
            ['the account is being deleted', buildBankAccount({isGlobalReimbursementEnabled: true}, CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE)],
            ['the account is unknown', undefined],
        ])('returns false when %s', (_label, bankAccount) => {
            // Given an account the client can't show as able to pay worldwide
            // When deciding whether its row shows the globe
            // Then it doesn't, so the row never claims more than the backend allows
            expect(isGlobalReimbursementsEnabled(bankAccount)).toBe(false);
        });
    });

    describe('isWiseOnboardingSubmitted', () => {
        it('returns true once Wise has a status for the business', () => {
            // Given an account whose business Wise already reviews
            // When checking whether its onboarding was submitted
            // Then it was, because Wise only has a status for a submitted business
            expect(isWiseOnboardingSubmitted({additionalData: {wise: {status: CONST.WISE.ONBOARDING_STATUS.ACTION_REQUIRED}}})).toBe(true);
        });

        it('returns false when Wise has no status for the business', () => {
            // Given an account whose business was never sent to Wise
            // When checking whether its onboarding was submitted
            // Then it wasn't, so the intro still starts the business onboarding
            expect(isWiseOnboardingSubmitted({additionalData: {}})).toBe(false);
        });
    });

    describe('getLastFourDigits', () => {
        it.each([
            {input: '123456789012', expected: '9012', description: 'long account number'},
            {input: '123', expected: '123', description: 'less than 4 characters'},
            {input: '', expected: '', description: 'empty string'},
            {input: '1234', expected: '1234', description: 'exactly 4 characters'},
        ])('returns $expected for $description', ({input, expected}) => {
            expect(getLastFourDigits(input)).toBe(expected);
        });
    });

    describe('normalizeBSB', () => {
        // Given a BSB typed in either form the form accepts, then the back end gets the dashed form it requires
        it.each([
            {input: '123-456', description: 'a BSB with the dash'},
            {input: '123456', description: 'a BSB without the dash'},
        ])('returns 123-456 for $description', ({input}) => {
            expect(normalizeBSB(input)).toBe('123-456');
        });
    });

    describe('getABABankDetailsErrors', () => {
        it('accepts a BSB with or without the dash and a 5 to 9 digit account number', () => {
            // Given bank details in the forms an AU bank account form takes, since the BSB is normalized before it is sent
            // When the form validates them
            const errors = getABABankDetailsErrors('123456', '12345', translateLocal);

            // Then there are no errors
            expect(errors).toEqual({});
            expect(getABABankDetailsErrors('123-456', '123456789', translateLocal)).toEqual({});
        });

        it('rejects a malformed BSB and account number', () => {
            // Given a BSB that is too short and an account number with letters
            // When the form validates them
            const errors = getABABankDetailsErrors('12345', '1234abc', translateLocal);

            // Then each field gets its own error, so the user sees what to fix in both
            expect(errors).toEqual({
                bsbNumber: translateLocal('bankAccount.error.bsbNumber'),
                accountNumber: translateLocal('bankAccount.error.accountNumber'),
            });
        });

        it('leaves empty fields to the required field check', () => {
            // Given a form submitted with both fields empty
            // When the form validates them
            const errors = getABABankDetailsErrors('', '', translateLocal);

            // Then there are no format errors, so the form shows its required field errors instead
            expect(errors).toEqual({});
        });
    });

    describe('isBankAccountPartiallySetup', () => {
        it.each([
            {state: CONST.BANK_ACCOUNT.STATE.SETUP, name: 'SETUP'},
            {state: CONST.BANK_ACCOUNT.STATE.VERIFYING, name: 'VERIFYING'},
            {state: CONST.BANK_ACCOUNT.STATE.PENDING, name: 'PENDING'},
        ])('returns true for $name state', ({state}) => {
            expect(isBankAccountPartiallySetup(state)).toBe(true);
        });

        it.each([
            {state: CONST.BANK_ACCOUNT.STATE.OPEN, name: 'OPEN'},
            {state: undefined, name: 'undefined'},
            {state: '', name: 'empty string'},
        ])('returns false for $name state', ({state}) => {
            expect(isBankAccountPartiallySetup(state)).toBe(false);
        });
    });

    describe('getBankAccountState', () => {
        it('returns the state from accountData', () => {
            expect(getBankAccountState({state: CONST.BANK_ACCOUNT.STATE.OPEN} as AccountData)).toBe(CONST.BANK_ACCOUNT.STATE.OPEN);
        });

        it('returns undefined when accountData is undefined', () => {
            expect(getBankAccountState(undefined)).toBeUndefined();
        });
    });

    describe('hasBankAccountAllowDebit', () => {
        it('returns true when accountData allows debit', () => {
            expect(hasBankAccountAllowDebit({allowDebit: true} as AccountData)).toBe(true);
        });

        it('returns false when accountData does not allow debit', () => {
            expect(hasBankAccountAllowDebit({allowDebit: false} as AccountData)).toBe(false);
        });

        it('returns false when accountData is undefined', () => {
            expect(hasBankAccountAllowDebit(undefined)).toBe(false);
        });
    });

    describe('hasInsufficientFundsError', () => {
        it.each(CONST.BANK_ACCOUNT.NOC_CODE.INSUFFICIENT_FUNDS)('returns true when lastNocCode is %s', (code) => {
            expect(hasInsufficientFundsError({additionalData: {lastNocCode: code}})).toBe(true);
        });

        it.each(CONST.BANK_ACCOUNT.NOC_CODE.DEBIT_BLOCKED)('returns false when lastNocCode is debit-blocked code %s', (code) => {
            expect(hasInsufficientFundsError({additionalData: {lastNocCode: code}})).toBe(false);
        });

        it('returns false when lastNocCode is unrelated', () => {
            expect(hasInsufficientFundsError({additionalData: {lastNocCode: 'R99'}})).toBe(false);
        });

        it('returns false when accountData is undefined', () => {
            expect(hasInsufficientFundsError(undefined)).toBe(false);
        });

        it('returns false when additionalData is missing', () => {
            expect(hasInsufficientFundsError({})).toBe(false);
        });

        it('returns false when lastNocCode is missing', () => {
            expect(hasInsufficientFundsError({additionalData: {}})).toBe(false);
        });
    });

    describe('hasDebitBlockedError', () => {
        it.each(CONST.BANK_ACCOUNT.NOC_CODE.DEBIT_BLOCKED)('returns true when lastNocCode is %s', (code) => {
            expect(hasDebitBlockedError({additionalData: {lastNocCode: code}})).toBe(true);
        });

        it.each(CONST.BANK_ACCOUNT.NOC_CODE.INSUFFICIENT_FUNDS)('returns false when lastNocCode is insufficient-funds code %s', (code) => {
            expect(hasDebitBlockedError({additionalData: {lastNocCode: code}})).toBe(false);
        });

        it('returns false when lastNocCode is unrelated', () => {
            expect(hasDebitBlockedError({additionalData: {lastNocCode: 'R99'}})).toBe(false);
        });

        it('returns false when accountData is undefined', () => {
            expect(hasDebitBlockedError(undefined)).toBe(false);
        });
    });

    describe('getBankAccountConnectionStatus', () => {
        const accountFor = (state: string | undefined, lastNocCode?: string): AccountData => ({state, additionalData: {lastNocCode}}) as AccountData;

        it('maps OPEN bank accounts to Active without an RBR', () => {
            expect(getBankAccountConnectionStatus(accountFor(CONST.BANK_ACCOUNT.STATE.OPEN))).toEqual({
                labelKey: 'walletPage.bankAccountStatus.active',
                tone: 'success',
            });
        });

        it('maps SETUP bank accounts to Incomplete with the finish action', () => {
            expect(getBankAccountConnectionStatus(accountFor(CONST.BANK_ACCOUNT.STATE.SETUP))).toEqual({
                labelKey: 'walletPage.bankAccountStatus.incomplete',
                messageKey: 'walletPage.bankAccountStatus.finishAddingBankAccount',
                actionKey: 'walletPage.bankAccountStatus.finish',
                tone: 'danger',
                brickRoadIndicator: CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR,
            });
        });

        it('maps PENDING bank accounts to Pending with the confirm action', () => {
            expect(getBankAccountConnectionStatus(accountFor(CONST.BANK_ACCOUNT.STATE.PENDING))).toEqual({
                labelKey: 'walletPage.bankAccountStatus.pending',
                messageKey: 'walletPage.bankAccountStatus.confirmTestTransactions',
                actionKey: 'common.confirm',
                tone: 'danger',
                brickRoadIndicator: CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR,
            });
        });

        it('maps VERIFYING bank accounts to Verifying with only a tooltip', () => {
            expect(getBankAccountConnectionStatus(accountFor(CONST.BANK_ACCOUNT.STATE.VERIFYING))).toEqual({
                labelKey: 'walletPage.bankAccountStatus.verifying',
                tooltipKey: 'walletPage.bankAccountStatus.reviewingDocumentation',
                tone: 'default',
            });
        });

        it('maps LOCKED bank accounts to Locked with the unlock action', () => {
            expect(getBankAccountConnectionStatus(accountFor(CONST.BANK_ACCOUNT.STATE.LOCKED))).toEqual({
                labelKey: 'common.locked',
                messageKey: 'walletPage.bankAccountStatus.accountRequiresAttention',
                actionKey: 'walletPage.bankAccountStatus.unlock',
                requiresUnlockHandler: true,
                tone: 'danger',
                brickRoadIndicator: CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR,
            });
        });

        it.each([CONST.CURRENCY.USD, undefined])('keeps the confirm action for a PENDING account in currency "%s"', (currency) => {
            expect(getBankAccountConnectionStatus(accountFor(CONST.BANK_ACCOUNT.STATE.PENDING), currency)).toEqual(
                expect.objectContaining({
                    labelKey: 'walletPage.bankAccountStatus.pending',
                    actionKey: 'common.confirm',
                }),
            );
        });

        it.each(['GBP', 'EUR', 'AUD'])('maps a PENDING account in currency "%s" to Incomplete, since only USD accounts have test transactions', (currency) => {
            expect(getBankAccountConnectionStatus(accountFor(CONST.BANK_ACCOUNT.STATE.PENDING), currency)).toEqual({
                labelKey: 'walletPage.bankAccountStatus.incomplete',
                messageKey: 'walletPage.bankAccountStatus.finishAddingBankAccount',
                actionKey: 'walletPage.bankAccountStatus.finish',
                tone: 'danger',
                brickRoadIndicator: CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR,
            });
        });

        it.each([CONST.BANK_ACCOUNT.STATE.OPEN, CONST.BANK_ACCOUNT.STATE.SETUP, CONST.BANK_ACCOUNT.STATE.VERIFYING, CONST.BANK_ACCOUNT.STATE.LOCKED])(
            'is unaffected by a non-USD currency in state "%s"',
            (state) => {
                expect(getBankAccountConnectionStatus(accountFor(state), 'GBP')).toEqual(getBankAccountConnectionStatus({state}));
            },
        );

        it.each([undefined, '', 'UNKNOWN'])('returns undefined for unsupported state "%s"', (state) => {
            expect(getBankAccountConnectionStatus(accountFor(state))).toBeUndefined();
        });

        it.each(CONST.BANK_ACCOUNT.NOC_CODE.INSUFFICIENT_FUNDS)('maps VALIDATION_FAILED with insufficient-funds code %s to the insufficient-funds Fix status', (code) => {
            expect(getBankAccountConnectionStatus(accountFor(CONST.BANK_ACCOUNT.STATE.VALIDATION_FAILED, code))).toEqual({
                labelKey: 'walletPage.bankAccountStatus.pending',
                messageKey: 'walletPage.bankAccountStatus.insufficientFunds',
                actionKey: 'common.actionBadge.fix',
                requiresFixHandler: true,
                tone: 'danger',
                brickRoadIndicator: CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR,
            });
        });

        it.each(CONST.BANK_ACCOUNT.NOC_CODE.DEBIT_BLOCKED)('maps VALIDATION_FAILED with debit-blocked code %s to the debit-blocked Fix status', (code) => {
            expect(getBankAccountConnectionStatus(accountFor(CONST.BANK_ACCOUNT.STATE.VALIDATION_FAILED, code))).toEqual({
                labelKey: 'walletPage.bankAccountStatus.pending',
                messageKey: 'walletPage.bankAccountStatus.debitBlocked',
                actionKey: 'common.actionBadge.fix',
                requiresFixHandler: true,
                tone: 'danger',
                brickRoadIndicator: CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR,
            });
        });

        it.each([undefined, '', 'R99'])('maps VALIDATION_FAILED with unknown NOC bucket (lastNocCode: "$lastNocCode") to the Concierge fallback status', (code) => {
            expect(getBankAccountConnectionStatus(accountFor(CONST.BANK_ACCOUNT.STATE.VALIDATION_FAILED, code))).toEqual({
                labelKey: 'walletPage.bankAccountStatus.pending',
                messageKey: 'walletPage.bankAccountStatus.validationFailedFallback',
                requiresFixHandler: true,
                tone: 'danger',
                brickRoadIndicator: CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR,
            });
        });

        it('returns undefined when accountData is undefined', () => {
            expect(getBankAccountConnectionStatus(undefined)).toBeUndefined();
        });

        describe('Plaid Connect / Fix branches', () => {
            const openBusinessUS: AccountData = {
                type: CONST.BANK_ACCOUNT.TYPE.BUSINESS,
                state: CONST.BANK_ACCOUNT.STATE.OPEN,
                additionalData: {country: CONST.COUNTRY.US},
            } as AccountData;

            it('returns Connect branch (requiresPlaidHandler) when card-eligible US business is OPEN with no Plaid connection', () => {
                expect(getBankAccountConnectionStatus(openBusinessUS, CONST.CURRENCY.USD, true)).toEqual({
                    requiresPlaidHandler: true,
                    labelKey: 'walletPage.bankAccountStatus.active',
                    messageKey: 'walletPage.bankAccountStatus.plaidConnectForLimit',
                    actionKey: 'walletPage.bankAccountStatus.connect',
                    tone: 'success',
                    brickRoadIndicator: CONST.BRICK_ROAD_INDICATOR_STATUS.INFO,
                });
            });

            it('returns Fix branch (requiresPlaidHandler) when card-eligible US business is OPEN with a broken Plaid connection', () => {
                const accountData = {
                    ...openBusinessUS,
                    additionalData: {
                        ...openBusinessUS.additionalData,
                        plaidAccountID: 'plaid-123',
                        verifications: {externalApiResponses: {plaidAssets: {needsFixing: true}}},
                    },
                } as AccountData;
                expect(getBankAccountConnectionStatus(accountData, CONST.CURRENCY.USD, true)).toEqual({
                    requiresPlaidHandler: true,
                    labelKey: 'walletPage.bankAccountStatus.active',
                    messageKey: 'walletPage.bankAccountStatus.plaidBrokenReconnect',
                    actionKey: 'common.actionBadge.fix',
                    tone: 'danger',
                    badgeTone: 'success',
                    brickRoadIndicator: CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR,
                });
            });

            it('falls through to plain Active when isCardEligible is false', () => {
                expect(getBankAccountConnectionStatus(openBusinessUS, CONST.CURRENCY.USD, false)).toEqual({
                    labelKey: 'walletPage.bankAccountStatus.active',
                    tone: 'success',
                });
            });

            it('falls through to plain Active for non-US country', () => {
                const accountData = {
                    ...openBusinessUS,
                    additionalData: {country: 'CA'},
                } as AccountData;
                expect(getBankAccountConnectionStatus(accountData, CONST.CURRENCY.USD, true)).toEqual({
                    labelKey: 'walletPage.bankAccountStatus.active',
                    tone: 'success',
                });
            });

            it('defaults to US when country is undefined', () => {
                const accountData = {
                    type: CONST.BANK_ACCOUNT.TYPE.BUSINESS,
                    state: CONST.BANK_ACCOUNT.STATE.OPEN,
                    additionalData: {},
                } as AccountData;
                expect(getBankAccountConnectionStatus(accountData, CONST.CURRENCY.USD, true)?.requiresPlaidHandler).toBe(true);
            });

            it('falls through to plain Active for personal accounts', () => {
                const accountData = {
                    type: CONST.BANK_ACCOUNT.TYPE.PERSONAL,
                    state: CONST.BANK_ACCOUNT.STATE.OPEN,
                    additionalData: {country: CONST.COUNTRY.US},
                } as AccountData;
                expect(getBankAccountConnectionStatus(accountData, CONST.CURRENCY.USD, true)).toEqual({
                    labelKey: 'walletPage.bankAccountStatus.active',
                    tone: 'success',
                });
            });

            it('does not render Connect when a plaidAccountID exists and needsFixing is false', () => {
                const accountData = {
                    ...openBusinessUS,
                    additionalData: {...openBusinessUS.additionalData, plaidAccountID: 'plaid-123'},
                } as AccountData;
                expect(getBankAccountConnectionStatus(accountData, CONST.CURRENCY.USD, true)).toEqual({
                    labelKey: 'walletPage.bankAccountStatus.active',
                    tone: 'success',
                });
            });
        });
    });

    describe('canLinkPlaid', () => {
        it('returns false when bank account is undefined', () => {
            expect(canLinkPlaid(undefined, undefined)).toBe(false);
        });

        it('returns true when the top-level isExpensifyCardSettlementAccount is set', () => {
            expect(canLinkPlaid({isExpensifyCardSettlementAccount: true, accountData: {}}, undefined)).toBe(true);
        });

        it('returns true when accountData.isExpensifyCardSettlementAccount is set', () => {
            expect(canLinkPlaid({accountData: {isExpensifyCardSettlementAccount: true}}, undefined)).toBe(true);
        });

        it('returns true when any of the account policies is on the waitlist', () => {
            expect(canLinkPlaid({accountData: {additionalData: {policyID: 'A'}, policyIDs: ['B']}}, new Set(['B']))).toBe(true);
        });

        it('returns false when no policies match a waitlist entry and settlement flag is unset', () => {
            expect(canLinkPlaid({accountData: {additionalData: {policyID: 'A'}, policyIDs: ['B']}}, new Set(['C']))).toBe(false);
        });
    });

    describe('hasPartiallySetupBankAccount', () => {
        it('returns true when at least one account is in SETUP state', () => {
            const bankAccountList = createMock<BankAccountList>({
                accountOne: {accountData: {state: CONST.BANK_ACCOUNT.STATE.OPEN}, bankCurrency: 'USD', bankCountry: 'US'},
                accountTwo: {accountData: {state: CONST.BANK_ACCOUNT.STATE.SETUP}, bankCurrency: 'USD', bankCountry: 'US'},
            });
            expect(hasPartiallySetupBankAccount(bankAccountList)).toBe(true);
        });

        it('returns true when at least one account is in VERIFYING state', () => {
            const bankAccountList = createMock<BankAccountList>({
                accountOne: {accountData: {state: CONST.BANK_ACCOUNT.STATE.VERIFYING}, bankCurrency: 'USD', bankCountry: 'US'},
            });
            expect(hasPartiallySetupBankAccount(bankAccountList)).toBe(true);
        });

        it('returns false when all accounts are in OPEN state', () => {
            const bankAccountList = createMock<BankAccountList>({
                accountOne: {accountData: {state: CONST.BANK_ACCOUNT.STATE.OPEN}, bankCurrency: 'USD', bankCountry: 'US'},
                accountTwo: {accountData: {state: CONST.BANK_ACCOUNT.STATE.OPEN}, bankCurrency: 'USD', bankCountry: 'US'},
            });
            expect(hasPartiallySetupBankAccount(bankAccountList)).toBe(false);
        });

        it('returns false for empty bank account list', () => {
            expect(hasPartiallySetupBankAccount({})).toBe(false);
        });

        it('returns false for null/undefined bank account list', () => {
            expect(hasPartiallySetupBankAccount(undefined)).toBe(false);
        });
    });

    describe('getDefaultCompanyWebsite', () => {
        it('returns website URL from email domain when not public domain', () => {
            const session: Session = {email: 'user@company.com'} as Session;
            const account: Account = {isFromPublicDomain: false} as Account;
            expect(getDefaultCompanyWebsite(session, account)).toBe('https://www.company.com');
        });

        it('returns empty string for public domain when shouldShowPublicDomain is false', () => {
            const session: Session = {email: 'user@gmail.com'} as Session;
            const account: Account = {isFromPublicDomain: true} as Account;
            expect(getDefaultCompanyWebsite(session, account, false)).toBe('');
        });

        it('returns website URL for public domain when shouldShowPublicDomain is true', () => {
            const session: Session = {email: 'user@gmail.com'} as Session;
            const account: Account = {isFromPublicDomain: true} as Account;
            expect(getDefaultCompanyWebsite(session, account, true)).toBe('https://www.gmail.com');
        });

        it('handles undefined session email', () => {
            const session: Session = {} as Session;
            const account: Account = {isFromPublicDomain: false} as Account;
            expect(getDefaultCompanyWebsite(session, account)).toBe('https://www.');
        });

        it('handles undefined session', () => {
            const account: Account = {isFromPublicDomain: false} as Account;
            expect(getDefaultCompanyWebsite(undefined, account)).toBe('https://www.');
        });
    });

    describe('hasPersonalBankAccountMissingInfo', () => {
        it('returns true when at least one account has missing info', () => {
            const bankAccountList = createMock<BankAccountList>({
                accountOne: {
                    accountData: {
                        type: CONST.BANK_ACCOUNT.TYPE.PERSONAL,
                        state: CONST.BANK_ACCOUNT.STATE.OPEN,
                        additionalData: {country: CONST.COUNTRY.US, firstName: 'John'},
                    },
                    bankCurrency: 'USD',
                    bankCountry: 'US',
                },
            });
            expect(hasPersonalBankAccountMissingInfo(bankAccountList)).toBe(true);
        });

        it('returns false when all accounts have complete info', () => {
            const bankAccountList = createMock<BankAccountList>({
                accountOne: {
                    accountData: {
                        type: CONST.BANK_ACCOUNT.TYPE.PERSONAL,
                        state: CONST.BANK_ACCOUNT.STATE.OPEN,
                        additionalData: {
                            country: CONST.COUNTRY.US,
                            firstName: 'John',
                            lastName: 'Doe',
                            addressStreet: '123 Main St',
                            addressCity: 'New York',
                            addressState: 'NY',
                            addressZipCode: '10001',
                            companyPhone: '+15551234567',
                        },
                    },
                    bankCurrency: 'USD',
                    bankCountry: 'US',
                },
            });
            expect(hasPersonalBankAccountMissingInfo(bankAccountList)).toBe(false);
        });

        it('returns false for empty bank account list', () => {
            expect(hasPersonalBankAccountMissingInfo({})).toBe(false);
        });

        it('returns false for undefined bank account list', () => {
            expect(hasPersonalBankAccountMissingInfo(undefined)).toBe(false);
        });

        it('returns false when account uses NewDot legalFirstName/legalLastName naming', () => {
            const bankAccountList = createMock<BankAccountList>({
                accountOne: {
                    accountData: {
                        type: CONST.BANK_ACCOUNT.TYPE.PERSONAL,
                        state: CONST.BANK_ACCOUNT.STATE.OPEN,
                        additionalData: {
                            country: CONST.COUNTRY.US,
                            legalFirstName: 'John',
                            legalLastName: 'Doe',
                            addressStreet: '123 Main St',
                            addressCity: 'New York',
                            addressState: 'NY',
                            addressZipCode: '10001',
                            companyPhone: '+15551234567',
                        },
                    },
                    bankCurrency: 'USD',
                    bankCountry: 'US',
                },
            });
            expect(hasPersonalBankAccountMissingInfo(bankAccountList)).toBe(false);
        });
    });

    describe('getCompletedStepsForBankAccount', () => {
        const fullAdditionalData = {
            firstName: 'John',
            lastName: 'Doe',
            addressStreet: '123 Main St',
            addressCity: 'New York',
            addressState: 'NY',
            addressZipCode: '10001',
            companyPhone: '+15551234567',
        };

        it('returns all steps when all data is present', () => {
            const bankAccount = createMock<BankAccount>({accountData: {additionalData: fullAdditionalData}, bankCurrency: 'USD', bankCountry: 'US'});
            const result = getCompletedStepsForBankAccount(bankAccount);
            expect(result).toEqual([PERSONAL_INFO_STEP.NAME, PERSONAL_INFO_STEP.ADDRESS, PERSONAL_INFO_STEP.PHONE]);
        });

        it('returns empty array when the bank account is undefined', () => {
            expect(getCompletedStepsForBankAccount(undefined)).toEqual([]);
        });

        it('returns only NAME step when only name fields are present', () => {
            const bankAccount = createMock<BankAccount>({accountData: {additionalData: {firstName: 'John', lastName: 'Doe'}}, bankCurrency: 'USD', bankCountry: 'US'});
            expect(getCompletedStepsForBankAccount(bankAccount)).toEqual([PERSONAL_INFO_STEP.NAME]);
        });

        it('returns only ADDRESS step when only address fields are present', () => {
            const bankAccount = createMock<BankAccount>({
                accountData: {additionalData: {addressStreet: '123 Main St', addressCity: 'New York', addressState: 'NY', addressZipCode: '10001'}},
                bankCurrency: 'USD',
                bankCountry: 'US',
            });
            expect(getCompletedStepsForBankAccount(bankAccount)).toEqual([PERSONAL_INFO_STEP.ADDRESS]);
        });

        it('returns only PHONE step when only phone is present', () => {
            const bankAccount = createMock<BankAccount>({accountData: {additionalData: {companyPhone: '+15551234567'}}, bankCurrency: 'USD', bankCountry: 'US'});
            expect(getCompletedStepsForBankAccount(bankAccount)).toEqual([PERSONAL_INFO_STEP.PHONE]);
        });

        it('returns empty array when accountData has no additionalData', () => {
            const bankAccount = createMock<BankAccount>({accountData: {}, bankCurrency: 'USD', bankCountry: 'US'});
            expect(getCompletedStepsForBankAccount(bankAccount)).toEqual([]);
        });

        it('does not include NAME when only firstName is present (lastName missing)', () => {
            const bankAccount = createMock<BankAccount>({accountData: {additionalData: {firstName: 'John'}}, bankCurrency: 'USD', bankCountry: 'US'});
            expect(getCompletedStepsForBankAccount(bankAccount)).toEqual([]);
        });

        it('returns multiple steps when some groups are complete', () => {
            const bankAccount = createMock<BankAccount>({
                accountData: {additionalData: {firstName: 'John', lastName: 'Doe', companyPhone: '+15551234567'}},
                bankCurrency: 'USD',
                bankCountry: 'US',
            });
            expect(getCompletedStepsForBankAccount(bankAccount)).toEqual([PERSONAL_INFO_STEP.NAME, PERSONAL_INFO_STEP.PHONE]);
        });

        it('does not include ADDRESS when one address field is missing', () => {
            const bankAccount = createMock<BankAccount>({
                accountData: {additionalData: {addressStreet: '123 Main St', addressCity: 'New York', addressState: 'NY'}},
                bankCurrency: 'USD',
                bankCountry: 'US',
            });
            expect(getCompletedStepsForBankAccount(bankAccount)).toEqual([]);
        });

        it('includes NAME step when only NewDot legalFirstName/legalLastName are present', () => {
            const bankAccount = createMock<BankAccount>({accountData: {additionalData: {legalFirstName: 'John', legalLastName: 'Doe'}}, bankCurrency: 'USD', bankCountry: 'US'});
            expect(getCompletedStepsForBankAccount(bankAccount)).toEqual([PERSONAL_INFO_STEP.NAME]);
        });

        it('does not include NAME when only legalFirstName is present (legalLastName missing)', () => {
            const bankAccount = createMock<BankAccount>({accountData: {additionalData: {legalFirstName: 'John'}}, bankCurrency: 'USD', bankCountry: 'US'});
            expect(getCompletedStepsForBankAccount(bankAccount)).toEqual([]);
        });
    });

    describe('isUserAddressVerificationRequired', () => {
        const qualifier = (key: string) => ({key, message: 'irrelevant'});
        const PASS = CONST.BANK_ACCOUNT.KYB_STATUS.PASS;
        const ADDRESS_KEYS = CONST.BANK_ACCOUNT.KYB_REQUESTOR_IDENTITY_ERROR.ADDRESS;
        const DOB_KEYS = CONST.BANK_ACCOUNT.KYB_REQUESTOR_IDENTITY_ERROR.DOB;
        const SOME_ADDRESS_KEY = ADDRESS_KEYS.at(0) ?? '';

        it('returns false when status is PASS, even with a matching address qualifier', () => {
            expect(isUserAddressVerificationRequired(PASS, [qualifier(SOME_ADDRESS_KEY)])).toBe(false);
        });

        it.each(ADDRESS_KEYS)('returns true for non-pass status when qualifiers contain address key "%s"', (key) => {
            expect(isUserAddressVerificationRequired('fail', [qualifier(key)])).toBe(true);
        });

        it('returns false when status is non-pass but qualifiers only contain an unrelated key', () => {
            expect(isUserAddressVerificationRequired('fail', [qualifier('resultcode.some.unrelated.code')])).toBe(false);
        });

        it('returns false when status is non-pass and qualifiers is undefined', () => {
            expect(isUserAddressVerificationRequired('fail', undefined)).toBe(false);
        });

        it('returns false when status is non-pass and qualifiers is empty', () => {
            expect(isUserAddressVerificationRequired('fail', [])).toBe(false);
        });

        it('returns true when status is undefined and qualifiers contain a matching address key', () => {
            expect(isUserAddressVerificationRequired(undefined, [qualifier(SOME_ADDRESS_KEY)])).toBe(true);
        });

        it.each(DOB_KEYS)('returns false when qualifiers contain only DOB key "%s" (cross-category)', (key) => {
            expect(isUserAddressVerificationRequired('fail', [qualifier(key)])).toBe(false);
        });
    });

    describe('isUserDOBVerificationRequired', () => {
        const qualifier = (key: string) => ({key, message: 'irrelevant'});
        const PASS = CONST.BANK_ACCOUNT.KYB_STATUS.PASS;
        const ADDRESS_KEYS = CONST.BANK_ACCOUNT.KYB_REQUESTOR_IDENTITY_ERROR.ADDRESS;
        const DOB_KEYS = CONST.BANK_ACCOUNT.KYB_REQUESTOR_IDENTITY_ERROR.DOB;
        const SOME_DOB_KEY = DOB_KEYS.at(0) ?? '';

        it('returns false when status is PASS, even with a matching DOB qualifier', () => {
            expect(isUserDOBVerificationRequired(PASS, [qualifier(SOME_DOB_KEY)])).toBe(false);
        });

        it.each(DOB_KEYS)('returns true for non-pass status when qualifiers contain DOB key "%s"', (key) => {
            expect(isUserDOBVerificationRequired('fail', [qualifier(key)])).toBe(true);
        });

        it('returns false when status is non-pass but qualifiers only contain an unrelated key', () => {
            expect(isUserDOBVerificationRequired('fail', [qualifier('resultcode.some.unrelated.code')])).toBe(false);
        });

        it('returns false when status is non-pass and qualifiers is undefined', () => {
            expect(isUserDOBVerificationRequired('fail', undefined)).toBe(false);
        });

        it('returns false when status is non-pass and qualifiers is empty', () => {
            expect(isUserDOBVerificationRequired('fail', [])).toBe(false);
        });

        it('returns true when status is undefined and qualifiers contain a matching DOB key', () => {
            expect(isUserDOBVerificationRequired(undefined, [qualifier(SOME_DOB_KEY)])).toBe(true);
        });

        it.each(ADDRESS_KEYS)('returns false when qualifiers contain only address key "%s" (cross-category)', (key) => {
            expect(isUserDOBVerificationRequired('fail', [qualifier(key)])).toBe(false);
        });
    });

    describe('getRequiredKYBDocuments', () => {
        const PASS = CONST.BANK_ACCOUNT.KYB_STATUS.PASS;
        const ADDRESS_KEY = CONST.BANK_ACCOUNT.KYB_REQUESTOR_IDENTITY_ERROR.ADDRESS.at(0);
        const DOB_KEY = CONST.BANK_ACCOUNT.KYB_REQUESTOR_IDENTITY_ERROR.DOB.at(0);

        const requestorIdentity = (status: string, ...keys: Array<string | undefined>): NonNullable<KYBVerificationResponses>['requestorIdentityID'] => ({
            status,
            apiResult: {
                qualifiers: {
                    qualifier: keys.filter((key): key is string => key !== undefined).map((key) => ({key, message: 'irrelevant'})),
                },
            },
        });

        it('returns an empty array when externalApiResponses is undefined', () => {
            expect(getRequiredKYBDocuments(undefined)).toEqual([]);
        });

        it('returns an empty array when externalApiResponses is empty', () => {
            expect(getRequiredKYBDocuments({})).toEqual([]);
        });

        it('returns an empty array when every check passes', () => {
            const externalApiResponses: KYBVerificationResponses = {
                companyTaxID: {status: PASS},
                lexisNexisInstantIDResult: {status: PASS},
                requestorIdentityID: requestorIdentity(PASS, ADDRESS_KEY, DOB_KEY),
            };
            expect(getRequiredKYBDocuments(externalApiResponses)).toEqual([]);
        });

        it('requires the company tax ID document when the companyTaxID check does not pass', () => {
            expect(getRequiredKYBDocuments({companyTaxID: {status: 'fail'}})).toEqual([INPUT_IDS.KYB_DOCUMENTS.COMPANY_TAX_ID]);
        });

        it('does not require the company tax ID document when the companyTaxID check passes', () => {
            expect(getRequiredKYBDocuments({companyTaxID: {status: PASS}})).toEqual([]);
        });

        it('requires the name change and company address documents when the lexisNexis check does not pass', () => {
            expect(getRequiredKYBDocuments({lexisNexisInstantIDResult: {status: 'fail'}})).toEqual([
                INPUT_IDS.KYB_DOCUMENTS.NAME_CHANGE_DOCUMENT,
                INPUT_IDS.KYB_DOCUMENTS.COMPANY_ADDRESS_VERIFICATION,
            ]);
        });

        it('does not require the lexisNexis documents when the check passes', () => {
            expect(getRequiredKYBDocuments({lexisNexisInstantIDResult: {status: PASS}})).toEqual([]);
        });

        it('requires the user address verification document when a non-passing identity check flags an address error', () => {
            expect(getRequiredKYBDocuments({requestorIdentityID: requestorIdentity('fail', ADDRESS_KEY)})).toEqual([INPUT_IDS.KYB_DOCUMENTS.USER_ADDRESS_VERIFICATION]);
        });

        it('requires the user DOB verification document when a non-passing identity check flags a DOB error', () => {
            expect(getRequiredKYBDocuments({requestorIdentityID: requestorIdentity('fail', DOB_KEY)})).toEqual([INPUT_IDS.KYB_DOCUMENTS.USER_DOB_VERIFICATION]);
        });

        it('requires both user verification documents when the identity check flags address and DOB errors', () => {
            expect(getRequiredKYBDocuments({requestorIdentityID: requestorIdentity('fail', ADDRESS_KEY, DOB_KEY)})).toEqual([
                INPUT_IDS.KYB_DOCUMENTS.USER_ADDRESS_VERIFICATION,
                INPUT_IDS.KYB_DOCUMENTS.USER_DOB_VERIFICATION,
            ]);
        });

        it('does not require user verification documents when a non-passing identity check has only unrelated qualifiers', () => {
            expect(getRequiredKYBDocuments({requestorIdentityID: requestorIdentity('fail', 'resultcode.some.unrelated.code')})).toEqual([]);
        });

        it('aggregates the documents from all failing checks in a stable order', () => {
            const externalApiResponses: KYBVerificationResponses = {
                companyTaxID: {status: 'fail'},
                lexisNexisInstantIDResult: {status: 'fail'},
                requestorIdentityID: requestorIdentity('fail', ADDRESS_KEY, DOB_KEY),
            };
            expect(getRequiredKYBDocuments(externalApiResponses)).toEqual([
                INPUT_IDS.KYB_DOCUMENTS.COMPANY_TAX_ID,
                INPUT_IDS.KYB_DOCUMENTS.NAME_CHANGE_DOCUMENT,
                INPUT_IDS.KYB_DOCUMENTS.COMPANY_ADDRESS_VERIFICATION,
                INPUT_IDS.KYB_DOCUMENTS.USER_ADDRESS_VERIFICATION,
                INPUT_IDS.KYB_DOCUMENTS.USER_DOB_VERIFICATION,
            ]);
        });
    });

    describe('getWiseGlobalReimbursementsBannerBankAccountID', () => {
        const buildBankAccount = (bankAccountID: number, created: string, overrides: Partial<AccountData> = {}) => ({
            accountData: {
                bankAccountID,
                created,
                type: CONST.BANK_ACCOUNT.TYPE.BUSINESS,
                state: CONST.BANK_ACCOUNT.STATE.OPEN,
                additionalData: {currency: CONST.CURRENCY.USD},
                ...overrides,
            },
        });

        it('returns the most recently added eligible account', () => {
            // Given two eligible accounts where the lower ID was added later
            const bankAccountList = createMock<BankAccountList>({
                accountOne: buildBankAccount(1, '2026-05-01 10:00:00'),
                accountTwo: buildBankAccount(2, '2026-03-01 10:00:00'),
            });

            // When picking the account for the Wallet banner
            // Then the newest one by creation date wins, since the spec defaults the banner to the most recently added account
            expect(getWiseGlobalReimbursementsBannerBankAccountID(bankAccountList)).toBe(1);
        });

        it('skips accounts that already have global reimbursements enabled', () => {
            // Given a newer account with global reimbursements enabled and an older one without
            const bankAccountList = createMock<BankAccountList>({
                accountOne: buildBankAccount(1, '2026-05-01 10:00:00', {additionalData: {currency: CONST.CURRENCY.USD, isGlobalReimbursementEnabled: true}}),
                accountTwo: buildBankAccount(2, '2026-03-01 10:00:00'),
            });

            // When picking the account for the Wallet banner
            // Then the older account wins, because the banner asks to enable something the newer account already has
            expect(getWiseGlobalReimbursementsBannerBankAccountID(bankAccountList)).toBe(2);
        });

        it('skips accounts that are not eligible', () => {
            // Given a newer personal account and an older eligible business account
            const bankAccountList = createMock<BankAccountList>({
                accountOne: buildBankAccount(1, '2026-03-01 10:00:00'),
                accountTwo: buildBankAccount(2, '2026-05-01 10:00:00', {type: CONST.BANK_ACCOUNT.TYPE.PERSONAL}),
            });

            // When picking the account for the Wallet banner
            // Then only the eligible account is considered, so the banner never opens an intro page that would show not-found
            expect(getWiseGlobalReimbursementsBannerBankAccountID(bankAccountList)).toBe(1);
        });

        it('skips accounts pending deletion', () => {
            // Given a newer eligible account deleted offline and an older eligible account
            const bankAccountList = createMock<BankAccountList>({
                accountOne: buildBankAccount(1, '2026-03-01 10:00:00'),
                accountTwo: {...buildBankAccount(2, '2026-05-01 10:00:00'), pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE},
            });

            // When picking the account for the Wallet banner
            // Then the pending-delete account is ignored, so the banner never points to an account queued for removal
            expect(getWiseGlobalReimbursementsBannerBankAccountID(bankAccountList)).toBe(1);
        });

        it('falls back to the higher ID when creation dates match', () => {
            // Given two eligible accounts created at the same time
            const bankAccountList = createMock<BankAccountList>({
                accountOne: buildBankAccount(1, '2026-05-01 10:00:00'),
                accountTwo: buildBankAccount(2, '2026-05-01 10:00:00'),
            });

            // When picking the account for the Wallet banner
            // Then the higher ID wins, since IDs grow with each newly added account
            expect(getWiseGlobalReimbursementsBannerBankAccountID(bankAccountList)).toBe(2);
        });

        it('returns undefined once Wise onboarding started for any account', () => {
            // Given an eligible account and an older one whose first Wise onboarding page was saved
            const bankAccountList = createMock<BankAccountList>({
                accountOne: buildBankAccount(1, '2026-05-01 10:00:00'),
                accountTwo: buildBankAccount(2, '2026-03-01 10:00:00', {
                    additionalData: {currency: CONST.CURRENCY.USD, globalReimbursementProvider: CONST.GLOBAL_REIMBURSEMENT_PROVIDER.WISE},
                }),
            });

            // When picking the account for the Wallet banner
            // Then nothing is returned, because Wallet already offers to continue the started onboarding
            expect(getWiseGlobalReimbursementsBannerBankAccountID(bankAccountList)).toBeUndefined();
        });

        it('returns undefined while the account with started onboarding is pending deletion', () => {
            // Given an eligible account and an account with started Wise onboarding that was deleted offline
            const bankAccountList = createMock<BankAccountList>({
                accountOne: buildBankAccount(1, '2026-03-01 10:00:00'),
                accountTwo: {
                    ...buildBankAccount(2, '2026-05-01 10:00:00', {
                        additionalData: {currency: CONST.CURRENCY.USD, globalReimbursementProvider: CONST.GLOBAL_REIMBURSEMENT_PROVIDER.WISE},
                    }),
                    pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE,
                },
            });

            // When picking the account for the Wallet banner
            // Then nothing is returned, so the banner doesn't show up before the server confirms the deletion
            expect(getWiseGlobalReimbursementsBannerBankAccountID(bankAccountList)).toBeUndefined();
        });

        it('returns undefined when no account is eligible', () => {
            // Given only an account already set up for global reimbursements
            const bankAccountList = createMock<BankAccountList>({
                accountOne: buildBankAccount(1, '2026-05-01 10:00:00', {additionalData: {currency: CONST.CURRENCY.USD, verifications: {corpay: {}}}}),
            });

            // When picking the account for the Wallet banner
            // Then nothing is returned, so the banner stays hidden
            expect(getWiseGlobalReimbursementsBannerBankAccountID(bankAccountList)).toBeUndefined();
        });
    });

    describe('getWorkspaceWiseGlobalReimbursementsBannerBankAccountID', () => {
        const bankAccountID = 1;
        const eligibleAccountData: AccountData = {
            bankAccountID,
            type: CONST.BANK_ACCOUNT.TYPE.BUSINESS,
            state: CONST.BANK_ACCOUNT.STATE.OPEN,
            additionalData: {currency: CONST.CURRENCY.USD},
        };
        const policy = createMock<Policy>({
            reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_YES,
            achAccount: {bankAccountID, accountNumber: '', routingNumber: '', addressName: '', bankName: '', reimburser: ''},
        });

        it('returns the connected account when it is eligible', () => {
            // Given a workspace reimbursing via Expensify from an eligible account the admin holds a copy of
            const bankAccountList = createMock<BankAccountList>({[bankAccountID]: {accountData: eligibleAccountData}});

            // When picking the account for the Workspace banner
            // Then the connected account is returned, so the banner opens the intro page for it
            expect(getWorkspaceWiseGlobalReimbursementsBannerBankAccountID(policy, bankAccountList)).toBe(bankAccountID);
        });

        it('returns undefined when the workspace does not reimburse via Expensify', () => {
            // Given a workspace that tracks payments made elsewhere
            const manualPolicy = createMock<Policy>({...policy, reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_MANUAL});
            const bankAccountList = createMock<BankAccountList>({[bankAccountID]: {accountData: eligibleAccountData}});

            // When picking the account for the Workspace banner
            // Then nothing is returned, since the connected account is not used to pay anyone
            expect(getWorkspaceWiseGlobalReimbursementsBannerBankAccountID(manualPolicy, bankAccountList)).toBeUndefined();
        });

        it('returns undefined when the admin does not hold a copy of the account', () => {
            // Given an eligible connected account that is missing from the admin's bank account list
            const bankAccountList = createMock<BankAccountList>({});

            // When picking the account for the Workspace banner
            // Then nothing is returned, since eligibility can't be checked without the account data
            expect(getWorkspaceWiseGlobalReimbursementsBannerBankAccountID(policy, bankAccountList)).toBeUndefined();
        });

        it('returns undefined when the connected account is not eligible', () => {
            // Given a connected account that is already set up with Corpay
            const bankAccountList = createMock<BankAccountList>({
                [bankAccountID]: {accountData: {...eligibleAccountData, additionalData: {currency: CONST.CURRENCY.USD, verifications: {corpay: {}}}}},
            });

            // When picking the account for the Workspace banner
            // Then nothing is returned, so the banner never opens an intro page that would show not-found
            expect(getWorkspaceWiseGlobalReimbursementsBannerBankAccountID(policy, bankAccountList)).toBeUndefined();
        });

        it('returns undefined when the connected account is pending deletion', () => {
            // Given an eligible connected account deleted while offline
            const bankAccountList = createMock<BankAccountList>({
                [bankAccountID]: {accountData: eligibleAccountData, pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE},
            });

            // When picking the account for the Workspace banner
            // Then nothing is returned, so the banner never points to an account queued for removal
            expect(getWorkspaceWiseGlobalReimbursementsBannerBankAccountID(policy, bankAccountList)).toBeUndefined();
        });

        it('returns undefined once Wise onboarding started for any account', () => {
            // Given an eligible connected account and another account whose first Wise onboarding page was saved
            const otherBankAccountID = 2;
            const bankAccountList = createMock<BankAccountList>({
                [bankAccountID]: {accountData: eligibleAccountData},
                [otherBankAccountID]: {
                    accountData: {
                        ...eligibleAccountData,
                        bankAccountID: otherBankAccountID,
                        additionalData: {currency: CONST.CURRENCY.USD, globalReimbursementProvider: CONST.GLOBAL_REIMBURSEMENT_PROVIDER.WISE},
                    },
                },
            });

            // When picking the account for the Workspace banner
            // Then nothing is returned, because Wallet already offers to continue the started onboarding
            expect(getWorkspaceWiseGlobalReimbursementsBannerBankAccountID(policy, bankAccountList)).toBeUndefined();
        });
    });

    describe('isWiseOnboardingMoreInfoNeeded', () => {
        const createBankAccount = (status?: ValueOf<typeof CONST.WISE.ONBOARDING_STATUS>, pendingAction?: BankAccount['pendingAction']) =>
            createMock<BankAccount>({
                accountData: {bankAccountID: 1, additionalData: {wise: {status}}},
                pendingAction,
            });

        it.each([CONST.WISE.ONBOARDING_STATUS.ACTION_REQUIRED, CONST.WISE.ONBOARDING_STATUS.DIRECT_DEBIT_REQUIRED])('returns true when the onboarding status is %s', (status) => {
            // Given an account whose Wise onboarding waits on the admin, for more info Wise asked for or for the direct-debit authorization
            const bankAccount = createBankAccount(status);

            // When checking whether the admin has to act on Wise's page
            // Then it does, so the Wallet row and the Home task send the admin to the status page, which opens the right page
            expect(isWiseOnboardingMoreInfoNeeded(bankAccount)).toBe(true);
        });

        it.each([CONST.WISE.ONBOARDING_STATUS.IN_REVIEW, CONST.WISE.ONBOARDING_STATUS.APPROVED, CONST.WISE.ONBOARDING_STATUS.NOT_APPROVED, undefined])(
            'returns false when the onboarding status is %s',
            (status) => {
                // Given an account whose Wise onboarding is not waiting on the admin
                const bankAccount = createBankAccount(status);

                // When checking whether the admin has to send Wise more info
                // Then it does not, so the prompts go away once the admin sends the info
                expect(isWiseOnboardingMoreInfoNeeded(bankAccount)).toBe(false);
            },
        );

        it.each([CONST.WISE.ONBOARDING_STATUS.ACTION_REQUIRED, CONST.WISE.ONBOARDING_STATUS.DIRECT_DEBIT_REQUIRED])(
            "shows an account in review while the instrument from Wise's redirect is recorded, although its status is %s",
            (status) => {
                // Given the app records the instrument Wise named in its redirect, and the updates missed during the redirect replayed a status waiting on the admin
                const bankAccount = createMock<BankAccount>({
                    accountData: {bankAccountID: 1, additionalData: {wise: {status}}},
                    pendingFields: {[CONST.WISE.PAYMENT_INSTRUMENT_FIELD]: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE},
                });

                // When the helpers evaluate the account
                // Then it waits on Wise, so the Wallet row and the Home task don't ask for the authorization the admin just gave
                expect(getDisplayedWiseOnboardingStatus(bankAccount)).toBe(CONST.WISE.ONBOARDING_STATUS.IN_REVIEW);
                expect(isWiseOnboardingMoreInfoNeeded(bankAccount)).toBe(false);
                expect(isWiseOnboardingAwaitingDecision(bankAccount)).toBe(true);
            },
        );

        it("keeps a decided status while the instrument from Wise's redirect is recorded", () => {
            // Given the app records the instrument while Wise already approved the account
            const bankAccount = createMock<BankAccount>({
                accountData: {bankAccountID: 1, additionalData: {wise: {status: CONST.WISE.ONBOARDING_STATUS.APPROVED}}},
                pendingFields: {[CONST.WISE.PAYMENT_INSTRUMENT_FIELD]: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE},
            });

            // When the app reads the status to show
            // Then it is the server's, since only a status waiting on the admin can be one the redirect left behind
            expect(getDisplayedWiseOnboardingStatus(bankAccount)).toBe(CONST.WISE.ONBOARDING_STATUS.APPROVED);
        });

        it.each([
            [CONST.WISE.ONBOARDING_STATUS.DIRECT_DEBIT_REQUIRED, true],
            [CONST.WISE.ONBOARDING_STATUS.ACTION_REQUIRED, false],
        ])('tells whether the onboarding status %s waits for the direct-debit authorization', (status, isDirectDebitRequired) => {
            // Given an account whose Wise onboarding waits on the admin
            const bankAccount = createBankAccount(status);

            // When the Wallet row and the Home task pick their copy
            // Then only the direct-debit status asks for the authorization, since the other one waits for more info on the business
            expect(isWiseDirectDebitRequired(bankAccount)).toBe(isDirectDebitRequired);
        });

        it('returns false when the account is pending deletion', () => {
            // Given an account Wise asked for more info on, deleted while offline
            const bankAccount = createBankAccount(CONST.WISE.ONBOARDING_STATUS.ACTION_REQUIRED, CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE);

            // When checking whether the admin has to send Wise more info
            // Then it does not, so nothing points to an account queued for removal
            expect(isWiseOnboardingMoreInfoNeeded(bankAccount)).toBe(false);
        });
    });

    describe('canUseMismatchedCurrencyBankAccount', () => {
        const buildAccount = (overrides: {provider?: ValueOf<typeof CONST.GLOBAL_REIMBURSEMENT_PROVIDER>; bankCountry?: string; state?: string} = {}) =>
            createMock<BankAccount>({
                bankCountry: overrides.bankCountry ?? 'NO',
                accountData: {
                    state: overrides.state ?? CONST.BANK_ACCOUNT.STATE.OPEN,
                    additionalData: {globalReimbursementProvider: overrides.provider ?? CONST.GLOBAL_REIMBURSEMENT_PROVIDER.CORPAY},
                },
            });

        it('returns true for an open non-US Corpay account when the beta is on', () => {
            // Given an open Corpay account outside the US
            const account = buildAccount();

            // When the beta is on
            const result = canUseMismatchedCurrencyBankAccount(account, true);

            // Then the account can pay a workspace in another currency
            expect(result).toBe(true);
        });

        it('returns false when the beta is off', () => {
            // Given an account that meets every other condition
            const account = buildAccount();

            // When the beta is off
            const result = canUseMismatchedCurrencyBankAccount(account, false);

            // Then behavior stays the same as before the beta
            expect(result).toBe(false);
        });

        it('returns false when the provider is not Corpay', () => {
            // Given a Wise account
            const account = buildAccount({provider: CONST.GLOBAL_REIMBURSEMENT_PROVIDER.WISE});

            // When the beta is on
            const result = canUseMismatchedCurrencyBankAccount(account, true);

            // Then the account is not allowed
            expect(result).toBe(false);
        });

        it('returns false for a US account', () => {
            // Given a US Corpay account
            const account = buildAccount({bankCountry: CONST.COUNTRY.US});

            // When the beta is on
            const result = canUseMismatchedCurrencyBankAccount(account, true);

            // Then the account is not allowed
            expect(result).toBe(false);
        });

        it('returns false when the account is not open', () => {
            // Given a locked Corpay account
            const account = buildAccount({state: CONST.BANK_ACCOUNT.STATE.LOCKED});

            // When the beta is on
            const result = canUseMismatchedCurrencyBankAccount(account, true);

            // Then the account is not allowed
            expect(result).toBe(false);
        });
    });

    describe('isNonUSDBankAccountData', () => {
        it('returns true for a Corpay account even when the workspace is not NOK or EUR', () => {
            // Given a Corpay account and a USD workspace fallback
            // When the account is classified
            const result = isNonUSDBankAccountData({globalReimbursementProvider: CONST.GLOBAL_REIMBURSEMENT_PROVIDER.CORPAY, currency: 'EUR'}, false);

            // Then the provider decides, not the workspace currency
            expect(result).toBe(true);
        });

        it('returns true for an EUR account on a NOK workspace', () => {
            // Given an EUR account with no provider
            // When the account is classified
            const result = isNonUSDBankAccountData({currency: 'EUR'}, false);

            // Then the account currency decides
            expect(result).toBe(true);
        });

        it('returns false for a USD account on a NOK workspace', () => {
            // Given a USD account while the fallback says non-USD
            // When the account is classified
            const result = isNonUSDBankAccountData({currency: CONST.CURRENCY.USD}, true);

            // Then the account currency overrides the workspace currency
            expect(result).toBe(false);
        });

        it('uses the fallback when the account has no currency or provider', () => {
            // Given an account with no currency and no provider
            // When the account is classified
            const result = isNonUSDBankAccountData({}, true);

            // Then the workspace-based fallback applies
            expect(result).toBe(true);
        });
    });

    describe('isPolicyBankAccountCurrencyMismatched', () => {
        const achAccount = createMock<ACHAccount>({bankAccountID: 1, state: CONST.BANK_ACCOUNT.STATE.OPEN, bankCurrency: 'EUR'});

        it('returns true when the beta is on and the account currency differs from the currency', () => {
            // Given an open EUR linked account
            // When the beta is on and the currency is USD
            const result = isPolicyBankAccountCurrencyMismatched(achAccount, 'USD', true, {});

            // Then the account currency is a mismatch
            expect(result).toBe(true);
        });

        it('returns false when the account currency is the same as the currency', () => {
            // Given an open EUR linked account
            // When the currency is also EUR
            const result = isPolicyBankAccountCurrencyMismatched(achAccount, 'EUR', true, {});

            // Then no mismatch exists
            expect(result).toBe(false);
        });

        it('returns false when the beta is off', () => {
            // Given an open EUR linked account
            // When the beta is off and the currency is USD
            const result = isPolicyBankAccountCurrencyMismatched(achAccount, 'USD', false, {});

            // Then behavior stays the same as before the beta
            expect(result).toBe(false);
        });

        it('passes shouldAllowLockedAccount to the account check', () => {
            // Given a locked EUR linked account
            const locked = {...achAccount, state: CONST.BANK_ACCOUNT.STATE.LOCKED};

            // When the currency is USD and the caller does and does not allow locked accounts
            // Then only the caller that allows them gets true
            expect(isPolicyBankAccountCurrencyMismatched(locked, 'USD', true, {})).toBe(false);
            expect(isPolicyBankAccountCurrencyMismatched(locked, 'USD', true, {}, true)).toBe(true);
        });
    });

    describe('canUseMismatchedCurrencyPolicyBankAccount', () => {
        const achAccount = createMock<ACHAccount>({bankAccountID: 1, state: CONST.BANK_ACCOUNT.STATE.OPEN, bankCurrency: 'EUR'});

        it('returns true for an open account with a currency when the beta is on', () => {
            // Given an open linked account with a bank currency
            // When the beta is on
            const result = canUseMismatchedCurrencyPolicyBankAccount(achAccount, true, false, {});

            // Then the account is allowed
            expect(result).toBe(true);
        });

        it('returns false when the beta is off', () => {
            // Given an open linked account with a bank currency
            // When the beta is off
            const result = canUseMismatchedCurrencyPolicyBankAccount(achAccount, false, false, {});

            // Then behavior stays the same as before the beta
            expect(result).toBe(false);
        });

        it('returns true for a locked account when locked accounts are allowed', () => {
            // Given a locked linked account with a bank currency
            const locked = {...achAccount, state: CONST.BANK_ACCOUNT.STATE.LOCKED};

            // When the beta is on and locked accounts are allowed
            const result = canUseMismatchedCurrencyPolicyBankAccount(locked, true, true, {});

            // Then the account is allowed, so the conversion fees page keeps Employee pays disabled for it
            expect(result).toBe(true);
        });

        it('returns false for a locked account', () => {
            // Given a locked linked account
            const locked = {...achAccount, state: CONST.BANK_ACCOUNT.STATE.LOCKED};

            // When the beta is on
            const result = canUseMismatchedCurrencyPolicyBankAccount(locked, true, false, {});

            // Then the account is not allowed, because only open accounts can pay
            expect(result).toBe(false);
        });

        it.each(['USD', 'AUD', 'CAD'])('returns false without a copy of the account when the bank currency is %s', (bankCurrency) => {
            // Given an open linked account in a Direct currency, which can be a US account, and no copy of it in the list
            const directAccount = {...achAccount, bankCurrency};

            // When the beta is on
            const result = canUseMismatchedCurrencyPolicyBankAccount(directAccount, true, false, {});

            // Then the account is not allowed, because the server only accepts non-US Corpay accounts
            expect(result).toBe(false);
        });

        it('returns false without a copy of the account when the bank currency is not a Corpay currency', () => {
            // Given an open linked account in CHF, which only a Wise account can hold, and no copy of it in the list
            const wiseAccount = {...achAccount, bankCurrency: 'CHF'};

            // When the beta is on
            const result = canUseMismatchedCurrencyPolicyBankAccount(wiseAccount, true, false, {});

            // Then the account is not allowed, because the server would reject the change
            expect(result).toBe(false);
        });

        it('reads the currency from the linked bank account when achAccount has none', () => {
            // Given an open achAccount without a bank currency and a linked non-US Corpay EUR account
            const achAccountWithoutCurrency = {...achAccount, bankCurrency: undefined};
            const bankAccountList = createMock<BankAccountList>({
                [String(achAccount.bankAccountID)]: {
                    methodID: achAccount.bankAccountID,
                    bankCurrency: 'EUR',
                    bankCountry: 'DE',
                    accountData: {state: CONST.BANK_ACCOUNT.STATE.OPEN, additionalData: {globalReimbursementProvider: CONST.GLOBAL_REIMBURSEMENT_PROVIDER.CORPAY}},
                },
            });

            // When the beta is on
            const result = canUseMismatchedCurrencyPolicyBankAccount(achAccountWithoutCurrency, true, false, bankAccountList);

            // Then the account is allowed, because the list supplies the currency
            expect(result).toBe(true);
            expect(getPolicyBankAccountCurrency(achAccountWithoutCurrency, bankAccountList)).toBe('EUR');
        });

        describe('with a copy of the linked account in the bank account list', () => {
            const buildList = (provider: ValueOf<typeof CONST.GLOBAL_REIMBURSEMENT_PROVIDER>, bankCountry: string) =>
                createMock<BankAccountList>({
                    [String(achAccount.bankAccountID)]: {
                        methodID: achAccount.bankAccountID,
                        bankCountry,
                        accountData: {state: CONST.BANK_ACCOUNT.STATE.OPEN, additionalData: {globalReimbursementProvider: provider}},
                    },
                });

            it('returns true for a non-US Corpay copy', () => {
                // Given a non-US Corpay copy of the linked account
                const bankAccountList = buildList(CONST.GLOBAL_REIMBURSEMENT_PROVIDER.CORPAY, 'DE');

                // When the beta is on
                const result = canUseMismatchedCurrencyPolicyBankAccount(achAccount, true, false, bankAccountList);

                // Then the account is allowed, the same as in the payment menu
                expect(result).toBe(true);
            });

            it('returns false for a Wise copy', () => {
                // Given a Wise copy of the linked account
                const bankAccountList = buildList(CONST.GLOBAL_REIMBURSEMENT_PROVIDER.WISE, 'DE');

                // When the beta is on
                const result = canUseMismatchedCurrencyPolicyBankAccount(achAccount, true, false, bankAccountList);

                // Then the account is rejected, because the payment menu rejects it too
                expect(result).toBe(false);
            });

            it('returns false for a non-US Corpay CAD copy', () => {
                // Given a non-US Corpay copy of the linked account, and a CAD linked account
                const bankAccountList = buildList(CONST.GLOBAL_REIMBURSEMENT_PROVIDER.CORPAY, 'CA');
                const cadAccount = {...achAccount, bankCurrency: 'CAD'};

                // When the beta is on
                const result = canUseMismatchedCurrencyPolicyBankAccount(cadAccount, true, false, bankAccountList);

                // Then the account is rejected, because the no-copy path rejects Direct currencies too
                expect(result).toBe(false);
            });

            it('returns false for a US Corpay copy', () => {
                // Given a US Corpay copy of the linked account
                const bankAccountList = buildList(CONST.GLOBAL_REIMBURSEMENT_PROVIDER.CORPAY, CONST.COUNTRY.US);

                // When the beta is on
                const result = canUseMismatchedCurrencyPolicyBankAccount(achAccount, true, false, bankAccountList);

                // Then the account is rejected, because the payment menu rejects it too
                expect(result).toBe(false);
            });
        });
    });
});

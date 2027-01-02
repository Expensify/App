import type {PersonalDetailsByLogin} from '@components/PersonalDetailsByLoginProvider';

import type {PerDiemExpenseTransactionParams} from '@libs/actions/IOU/PerDiem';
import {
    addSubrate,
    clearSubrates,
    commitPerDiemExpense,
    computePerDiemExpenseAmount,
    getPerDiemExpenseChatReport,
    getPerDiemExpenseInformation,
    getPerDiemExpensePolicyID,
    hasCompletePerDiemCustomUnit,
    planPerDiemExpense,
    removeSubrate,
    submitPerDiemExpenseForSelfDM,
    updateSubrate,
} from '@libs/actions/IOU/PerDiem';
import type RequestMoneyParticipantParams from '@libs/actions/IOU/types/RequestMoneyParticipantParams';
import {WRITE_COMMANDS} from '@libs/API/types';

import CONST from '@src/CONST';
import * as API from '@src/libs/API';
import DateUtils from '@src/libs/DateUtils';
import ONYXKEYS from '@src/ONYXKEYS';
import type {PersonalDetailsList, Policy, PolicyTagLists, RecentlyUsedTags, Report} from '@src/types/onyx';
import type {CurrentUserPersonalDetails} from '@src/types/onyx/PersonalDetails';
import type Transaction from '@src/types/onyx/Transaction';
import type {TransactionCustomUnit} from '@src/types/onyx/Transaction';

import type {OnyxCollection, OnyxEntry} from 'react-native-onyx';

import Onyx from 'react-native-onyx';

import createPersonalDetails from '../../utils/collections/personalDetails';
import createRandomPolicy from '../../utils/collections/policies';
import createRandomPolicyCategories from '../../utils/collections/policyCategory';
import createRandomPolicyTags from '../../utils/collections/policyTags';
import createRandomTransaction from '../../utils/collections/transaction';
import createMock from '../../utils/createMock';
import getOnyxValue from '../../utils/getOnyxValue';
import {formatPhoneNumber, getCurrencyDecimalsLocal, getGlobalFetchMock} from '../../utils/TestHelper';
import waitForBatchedUpdates from '../../utils/waitForBatchedUpdates';

jest.mock('@src/libs/Navigation/Navigation', () => ({
    navigate: jest.fn(),
    dismissModal: jest.fn(),
    dismissToPreviousRHP: jest.fn(),
    dismissToSuperWideRHP: jest.fn(),
    navigateBackToLastSuperWideRHPScreen: jest.fn(),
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
        getCurrentRoute: jest.fn(),
    },
}));

jest.mock('@libs/Navigation/helpers/isReportTopmostSplitNavigator', () => jest.fn(() => false));

const RORY_EMAIL = 'rory@expensifail.com';
const RORY_ACCOUNT_ID = 3;
const RORY_PERSONAL_DETAILS_BY_LOGINS: PersonalDetailsByLogin = {
    [RORY_EMAIL]: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL},
};
const TRANSACTION_ID = 'test-txn-1';

type PerDiemExpensePolicyIDParams = Parameters<typeof getPerDiemExpensePolicyID>[0];

/** Reads the workspace chat and IOU report from Onyx the same way `usePerDiemSubmission` subscribes to them */
async function getPolicyIDParamsWithReportsFromOnyx(params: Omit<PerDiemExpensePolicyIDParams, 'policyExpenseChat' | 'chatIOUReport'>): Promise<PerDiemExpensePolicyIDParams> {
    const policyExpenseChat = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${params.participantParams.participant.reportID}`);
    const chatReport = getPerDiemExpenseChatReport({...params, policyExpenseChat});
    const chatIOUReport = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${chatReport?.iouReportID}`);
    return {...params, policyExpenseChat, chatIOUReport};
}

type PerDiemExpenseInformation = Parameters<typeof planPerDiemExpense>[0];

function planAndCommitPerDiemExpense(perDiemExpenseInformation: PerDiemExpenseInformation) {
    const plan = planPerDiemExpense(perDiemExpenseInformation);
    if (!plan) {
        throw new Error('Expected the per diem expense to be planned');
    }
    commitPerDiemExpense(plan);
}

// These watchers live at module scope because no-multiple-api-calls counts API tokens in every enclosing function.
// Neither replaces the method, so a committed write still applies its optimistic data to Onyx.

function watchWrite() {
    return jest.spyOn(API, 'write');
}

function watchWriteWhenReady() {
    return jest.spyOn(API, 'writeWhenReady');
}

describe('PerDiem', () => {
    const currentUserPersonalDetails: CurrentUserPersonalDetails = {
        ...createPersonalDetails(RORY_ACCOUNT_ID),
        login: RORY_EMAIL,
        email: RORY_EMAIL,
        displayName: RORY_EMAIL,
        avatar: 'https://example.com/avatar.jpg',
    };
    let allPolicyTags: OnyxCollection<PolicyTagLists>;

    beforeAll(() => {
        Onyx.init({
            keys: ONYXKEYS,
            initialKeyStates: {
                [ONYXKEYS.SESSION]: {accountID: RORY_ACCOUNT_ID, email: RORY_EMAIL},
            },
        });
        return waitForBatchedUpdates();
    });

    beforeEach(async () => {
        jest.clearAllTimers();
        globalThis.fetch = getGlobalFetchMock();
        await Onyx.clear();
        await waitForBatchedUpdates();
        allPolicyTags = await getOnyxValue(ONYXKEYS.COLLECTION.POLICY_TAGS);
    });

    describe('computePerDiemExpenseAmount', () => {
        it('should compute total amount from subRates', () => {
            const customUnit: TransactionCustomUnit = {
                subRates: [
                    {id: '1', quantity: 2, name: 'Full Day', rate: 10000},
                    {id: '2', quantity: 1, name: 'Half Day', rate: 5000},
                ],
            };
            // 2 * 10000 + 1 * 5000 = 25000
            expect(computePerDiemExpenseAmount(customUnit)).toBe(25000);
        });

        it('should return 0 when subRates is empty', () => {
            const customUnit: TransactionCustomUnit = {
                subRates: [],
            };
            expect(computePerDiemExpenseAmount(customUnit)).toBe(0);
        });

        it('should return 0 when subRates is undefined', () => {
            const customUnit: TransactionCustomUnit = {};
            expect(computePerDiemExpenseAmount(customUnit)).toBe(0);
        });

        it('should handle single subRate', () => {
            const customUnit: TransactionCustomUnit = {
                subRates: [{id: '1', quantity: 3, name: 'Meals', rate: 2500}],
            };
            expect(computePerDiemExpenseAmount(customUnit)).toBe(7500);
        });
    });

    describe('Subrate operations', () => {
        function createTransactionWithSubrates(subRates: Array<{id: string; quantity: number; name: string; rate: number}>): Transaction {
            const transaction = createRandomTransaction(1);
            transaction.transactionID = TRANSACTION_ID;
            transaction.comment = {
                ...transaction.comment,
                customUnit: {
                    name: CONST.CUSTOM_UNITS.NAME_PER_DIEM_INTERNATIONAL,
                    subRates,
                },
            };
            return transaction;
        }

        test.each([undefined, null])('does not write a draft for an absent transaction %p', async (transaction) => {
            // Given an absent transaction and an unrelated orphan key that must remain untouched.
            const key = `${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}undefined` as const;
            await Onyx.set(key, {merchant: 'Stored only'});
            const set = jest.spyOn(Onyx, 'set');
            // When each editor receives the missing transaction, including otherwise reachable NaN indices.
            if (transaction === null) {
                // @ts-expect-error Null is intentionally malformed at this one runtime transaction argument.
                removeSubrate(null, '0');
                // @ts-expect-error Keep the malformed null exception at the transaction argument.
                updateSubrate(null, 'not-a-number', 1, 'meal', 'Meal', 500);
                // @ts-expect-error Keep the malformed null exception at the transaction argument.
                addSubrate(null, '0', 2, 'meal', 'Meal', 500);
            } else {
                removeSubrate(transaction, '0');
                updateSubrate(transaction, 'not-a-number', 1, 'meal', 'Meal', 500);
                addSubrate(transaction, '0', 2, 'meal', 'Meal', 500);
            }
            await waitForBatchedUpdates();
            // Then no partial draft is written and existing data is preserved.
            expect(set).not.toHaveBeenCalled();
            expect(await getOnyxValue(key)).toEqual({merchant: 'Stored only'});
            set.mockRestore();
        });

        test.each(['-2', 'not-a-number'])('preserves Number and splice behavior for index %s', async (index) => {
            // Given two rates and unrelated fields from the existing transaction producer.
            const rates = [
                {id: 'first', quantity: 1, name: 'First', rate: 100},
                {id: 'last', quantity: 2, name: 'Last', rate: 200},
            ];
            const transaction = createTransactionWithSubrates(rates);
            transaction.merchant = 'Retained merchant';
            const originalComment = transaction.comment;
            const originalUnit = transaction.comment?.customUnit;
            const set = jest.spyOn(Onyx, 'set');
            // When update uses the existing numeric conversion and copies only edited ancestors.
            updateSubrate(transaction, index, 3, 'replacement', 'Replacement', 300);
            await waitForBatchedUpdates();
            const payload = set.mock.calls.at(-1)?.[1];
            // Then both indices replace the first rate without changing the source object.
            expect(payload).toBeDefined();
            expect(payload).not.toBe(transaction);
            expect(payload).toMatchObject({
                merchant: 'Retained merchant',
                comment: {customUnit: {subRates: [{id: 'replacement', quantity: 3, name: 'Replacement', rate: 300}, rates.at(1)], quantity: null}},
            });
            expect(transaction.comment).toBe(originalComment);
            expect(transaction.comment?.customUnit).toBe(originalUnit);
            expect(transaction.comment?.customUnit?.subRates).toBe(rates);
            const draft = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${TRANSACTION_ID}`);
            expect(draft?.comment).not.toBe(originalComment);
            expect(draft?.comment?.customUnit).not.toBe(originalUnit);
            expect(draft?.comment?.customUnit).not.toHaveProperty('quantity');
            // When removal receives the same index, splice removes the first rate.
            removeSubrate(transaction, index);
            await waitForBatchedUpdates();
            // Then the unedited rate and unrelated fields survive actual Onyx application.
            expect(await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${TRANSACTION_ID}`)).toMatchObject({
                merchant: 'Retained merchant',
                comment: {customUnit: {subRates: [rates.at(1)]}},
            });
            set.mockRestore();
        });

        it('creates missing nested fields without retaining a prior draft comment', async () => {
            // Given a historical partial transaction with no comment or custom unit.
            const transaction = createMock<Transaction>({transactionID: TRANSACTION_ID, merchant: 'Input merchant'});
            const key = `${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${TRANSACTION_ID}` as const;
            await Onyx.set(key, {comment: {comment: 'Prior draft only'}});
            // When the action adds the first subrate through partial SET.
            addSubrate(transaction, '0', 1, 'meal', 'Meal', 500);
            await waitForBatchedUpdates();
            // Then absent input fields remain absent and nested rate data is created.
            expect(await getOnyxValue(key)).toEqual({
                transactionID: TRANSACTION_ID,
                merchant: 'Input merchant',
                comment: {customUnit: {subRates: [{quantity: 1, id: 'meal', name: 'Meal', rate: 500}]}},
            });
            expect(transaction).not.toHaveProperty('comment');
        });

        describe('addSubrate', () => {
            it('should add a subrate at the correct index', async () => {
                const transaction = createTransactionWithSubrates([{id: '1', quantity: 1, name: 'Day 1', rate: 10000}]);
                await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${TRANSACTION_ID}`, transaction);
                await waitForBatchedUpdates();

                addSubrate(transaction, '1', 2, '2', 'Day 2', 5000);
                await waitForBatchedUpdates();

                const draft = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${TRANSACTION_ID}`);
                const subRates = draft?.comment?.customUnit?.subRates ?? [];
                expect(subRates).toHaveLength(2);
                expect(subRates.at(1)).toEqual(expect.objectContaining({id: '2', quantity: 2, name: 'Day 2', rate: 5000}));
            });

            it('should not add subrate when index is -1', async () => {
                const transaction = createTransactionWithSubrates([{id: '1', quantity: 1, name: 'Day 1', rate: 10000}]);
                await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${TRANSACTION_ID}`, transaction);
                await waitForBatchedUpdates();

                addSubrate(transaction, '-1', 2, '2', 'Day 2', 5000);
                await waitForBatchedUpdates();

                const draft = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${TRANSACTION_ID}`);
                const subRates = draft?.comment?.customUnit?.subRates ?? [];
                expect(subRates).toHaveLength(1);
            });

            it('should not add subrate when index does not match the length', async () => {
                const transaction = createTransactionWithSubrates([{id: '1', quantity: 1, name: 'Day 1', rate: 10000}]);
                await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${TRANSACTION_ID}`, transaction);
                await waitForBatchedUpdates();

                // index 0 !== length 1, should not add
                addSubrate(transaction, '0', 2, '2', 'Day 2', 5000);
                await waitForBatchedUpdates();

                const draft = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${TRANSACTION_ID}`);
                const subRates = draft?.comment?.customUnit?.subRates ?? [];
                expect(subRates).toHaveLength(1);
            });

            it('should add first subrate when transaction has no existing subrates', async () => {
                const transaction = createRandomTransaction(1);
                transaction.transactionID = TRANSACTION_ID;
                transaction.comment = {...transaction.comment, customUnit: {name: CONST.CUSTOM_UNITS.NAME_PER_DIEM_INTERNATIONAL}};
                await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${TRANSACTION_ID}`, transaction);
                await waitForBatchedUpdates();

                addSubrate(transaction, '0', 1, '1', 'Day 1', 10000);
                await waitForBatchedUpdates();

                const draft = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${TRANSACTION_ID}`);
                const subRates = draft?.comment?.customUnit?.subRates ?? [];
                expect(subRates).toHaveLength(1);
                expect(subRates.at(0)).toEqual(expect.objectContaining({id: '1', quantity: 1, name: 'Day 1', rate: 10000}));
            });
        });

        describe('removeSubrate', () => {
            it('should remove a subrate at the specified index', async () => {
                const transaction = createTransactionWithSubrates([
                    {id: '1', quantity: 1, name: 'Day 1', rate: 10000},
                    {id: '2', quantity: 2, name: 'Day 2', rate: 5000},
                ]);
                await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${TRANSACTION_ID}`, transaction);
                await waitForBatchedUpdates();

                removeSubrate(transaction, '0');
                await waitForBatchedUpdates();

                const draft = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${TRANSACTION_ID}`);
                const subRates = draft?.comment?.customUnit?.subRates ?? [];
                expect(subRates).toHaveLength(1);
                expect(subRates.at(0)).toEqual(expect.objectContaining({id: '2'}));
            });

            it('should not remove subrate when index is -1', async () => {
                const transaction = createTransactionWithSubrates([{id: '1', quantity: 1, name: 'Day 1', rate: 10000}]);
                await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${TRANSACTION_ID}`, transaction);
                await waitForBatchedUpdates();

                removeSubrate(transaction, '-1');
                await waitForBatchedUpdates();

                const draft = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${TRANSACTION_ID}`);
                const subRates = draft?.comment?.customUnit?.subRates ?? [];
                expect(subRates).toHaveLength(1);
            });
        });

        describe('updateSubrate', () => {
            it('should update a subrate at the specified index', async () => {
                const transaction = createTransactionWithSubrates([
                    {id: '1', quantity: 1, name: 'Day 1', rate: 10000},
                    {id: '2', quantity: 2, name: 'Day 2', rate: 5000},
                ]);
                await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${TRANSACTION_ID}`, transaction);
                await waitForBatchedUpdates();

                updateSubrate(transaction, '1', 3, '2', 'Day 2 Updated', 7500);
                await waitForBatchedUpdates();

                const draft = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${TRANSACTION_ID}`);
                const subRates = draft?.comment?.customUnit?.subRates ?? [];
                expect(subRates).toHaveLength(2);
                expect(subRates.at(1)).toEqual(expect.objectContaining({id: '2', quantity: 3, name: 'Day 2 Updated', rate: 7500}));
            });

            it('should not update when index is -1', async () => {
                const transaction = createTransactionWithSubrates([{id: '1', quantity: 1, name: 'Day 1', rate: 10000}]);
                await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${TRANSACTION_ID}`, transaction);
                await waitForBatchedUpdates();

                updateSubrate(transaction, '-1', 3, '1', 'Updated', 7500);
                await waitForBatchedUpdates();

                const draft = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${TRANSACTION_ID}`);
                const subRates = draft?.comment?.customUnit?.subRates ?? [];
                expect(subRates.at(0)).toEqual(expect.objectContaining({name: 'Day 1', rate: 10000}));
            });

            it('should not update when index is out of bounds', async () => {
                const transaction = createTransactionWithSubrates([{id: '1', quantity: 1, name: 'Day 1', rate: 10000}]);
                await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${TRANSACTION_ID}`, transaction);
                await waitForBatchedUpdates();

                updateSubrate(transaction, '5', 3, '1', 'Updated', 7500);
                await waitForBatchedUpdates();

                const draft = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${TRANSACTION_ID}`);
                const subRates = draft?.comment?.customUnit?.subRates ?? [];
                expect(subRates).toHaveLength(1);
                expect(subRates.at(0)).toEqual(expect.objectContaining({name: 'Day 1'}));
            });
        });

        describe('clearSubrates', () => {
            it('should clear all subrates on a transaction draft', async () => {
                const transaction = createTransactionWithSubrates([
                    {id: '1', quantity: 1, name: 'Day 1', rate: 10000},
                    {id: '2', quantity: 2, name: 'Day 2', rate: 5000},
                ]);
                await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${TRANSACTION_ID}`, transaction);
                await waitForBatchedUpdates();

                clearSubrates(TRANSACTION_ID);
                await waitForBatchedUpdates();

                const draft = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${TRANSACTION_ID}`);
                expect(draft?.comment?.customUnit?.subRates).toEqual([]);
            });
        });
    });

    describe('getPerDiemExpenseInformation', () => {
        it.each([
            {name: 'a trip over two days', start: '2026-01-22T12:00:00Z', end: '2026-01-23T12:00:00Z', expected: 'Berlin, Germany, January 22, 2026 to January 23, 2026'},
            {name: 'a trip within one day', start: '2026-01-05T00:00:00Z', end: '2026-01-05T12:00:00Z', expected: 'Berlin, Germany, January 05, 2026 to January 05, 2026'},
        ])('builds the same merchant the server saves for $name', ({start, end, expected}) => {
            // Given a per-diem expense to a destination whose name has a comma
            const params = createMock<Parameters<typeof getPerDiemExpenseInformation>[0]>({
                parentChatReport: {},
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                transactionParams: {
                    comment: '',
                    currency: CONST.CURRENCY.USD,
                    created: '2026-01-22',
                    customUnit: {
                        customUnitID: 'per-diem',
                        customUnitRateID: 'berlin',
                        name: CONST.CUSTOM_UNITS.NAME_PER_DIEM_INTERNATIONAL,
                        attributes: {dates: {start, end}},
                        subRates: [{id: 'day', name: 'Day', quantity: 1, rate: 1000}],
                        quantity: 1,
                    },
                    attendees: [],
                    reimbursable: true,
                },
                participantParams: {payeeAccountID: RORY_ACCOUNT_ID, payeeEmail: RORY_EMAIL, participant: {accountID: 123, login: 'test@example.com'}},
                policyParams: {
                    policy: {
                        ...createRandomPolicy(1),
                        customUnits: {perDiem: {name: CONST.CUSTOM_UNITS.NAME_PER_DIEM_INTERNATIONAL, rates: {berlin: {name: 'Berlin, Germany'}}}},
                    },
                },
                recentlyUsedParams: {},
                policyTags: {},
                currentUserAccountIDParam: RORY_ACCOUNT_ID,
                currentUserEmailParam: RORY_EMAIL,
                policyRecentlyUsedCurrencies: [],
                isASAPSubmitBetaEnabled: true,
                personalDetails: {[RORY_ACCOUNT_ID]: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL}},
                formatPhoneNumber,
            });

            // When the action builder prepares the optimistic transaction shown until the server responds
            const result = getPerDiemExpenseInformation(params);

            // Then its merchant matches the one the server builds and saves, in English and with the full month name, for
            // every user. The request does not send a merchant, so any other form would visibly change once the expense
            // is saved.
            expect(result.transaction.merchant).toBe(expected);
            expect(result.transaction.created).toBe('2026-01-22');
        });

        it('should include policyRecentlyUsedCurrencies when provided', async () => {
            const testCurrency = CONST.CURRENCY.GBP;
            const initialCurrencies = [CONST.CURRENCY.USD, CONST.CURRENCY.EUR];
            const mockTransactionParams: PerDiemExpenseTransactionParams = {
                comment: '',
                currency: testCurrency,
                created: '2024-02-02',
                category: 'Meals',
                tag: 'PerDiem',
                customUnit: {
                    customUnitID: 'per_diem_unit',
                    customUnitRateID: 'rate_1',
                    name: CONST.CUSTOM_UNITS.NAME_PER_DIEM_INTERNATIONAL,
                    attributes: {
                        dates: {
                            start: '2024-02-02',
                            end: '2024-02-02',
                        },
                    },
                    subRates: [],
                    quantity: 1,
                },
                billable: true,
                attendees: [],
                reimbursable: true,
            };

            const mockParticipantParams = {
                payeeAccountID: 123,
                payeeEmail: 'payee@example.com',
                participant: {
                    accountID: 123,
                    login: 'payee@example.com',
                },
            } satisfies RequestMoneyParticipantParams;

            const parentChatReport = createMock<OnyxEntry<Report>>({});
            const participantParams = mockParticipantParams;

            const earlyPolicyID = getPerDiemExpensePolicyID(
                await getPolicyIDParamsWithReportsFromOnyx({
                    report: parentChatReport,
                    participantParams,
                    existingIOUReport: undefined,
                    isASAPSubmitBetaEnabled: true,
                    currentUserAccountIDParam: 123,
                    rules: undefined,
                }),
            );
            const policyTags = allPolicyTags?.[`${ONYXKEYS.COLLECTION.POLICY_TAGS}${earlyPolicyID}`] ?? {};

            const result = getPerDiemExpenseInformation({
                isVendorMatchingBetaEnabled: false,
                personalDetailsByLogins: RORY_PERSONAL_DETAILS_BY_LOGINS,
                parentChatReport,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                transactionParams: mockTransactionParams,
                participantParams,
                recentlyUsedParams: {},
                policyTags,
                currentUserAccountIDParam: 123,
                currentUserEmailParam: 'payee@example.com',
                hasViolations: false,
                policyRecentlyUsedCurrencies: initialCurrencies,
                quickAction: undefined,
                isASAPSubmitBetaEnabled: true,
                personalDetails: {[mockParticipantParams.payeeAccountID]: {accountID: mockParticipantParams.payeeAccountID, login: 'payee@example.com'}},
                formatPhoneNumber,
                delegateAccountID: undefined,
                isTrackIntentUser: false,
                rules: undefined,
            });

            expect(result.onyxData).toBeDefined();
            expect(result.onyxData.optimisticData).toBeDefined();

            const optimisticData = result.onyxData?.optimisticData;
            expect(optimisticData).toBeDefined();
            const currencyUpdate = optimisticData?.find((update) => update.key === ONYXKEYS.RECENTLY_USED_CURRENCIES && update.onyxMethod === Onyx.METHOD.SET);
            expect(currencyUpdate).toBeDefined();
            expect(currencyUpdate?.value).toEqual([testCurrency, ...initialCurrencies]);
        });

        it('should return correct per diem expense information with new chat report', async () => {
            // Given: Mock data for per diem expense
            const mockCustomUnit = {
                customUnitID: 'per_diem_123',
                customUnitRateID: 'rate_456',
                name: CONST.CUSTOM_UNITS.NAME_PER_DIEM_INTERNATIONAL,
                attributes: {
                    dates: {
                        start: '2024-01-15',
                        end: '2024-01-15',
                    },
                },
                subRates: [
                    {
                        id: 'breakfast_1',
                        name: 'Breakfast',
                        rate: 25,
                        quantity: 1,
                    },
                    {
                        id: 'lunch_1',
                        name: 'Lunch',
                        rate: 35,
                        quantity: 1,
                    },
                ],
                quantity: 1,
            };

            const mockParticipant = {
                accountID: 123,
                login: 'test@example.com',
                displayName: 'Test User',
                isPolicyExpenseChat: false,
                notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS,
                role: CONST.REPORT.ROLE.MEMBER,
            };

            const mockTransactionParams = {
                currency: 'USD',
                created: '2024-01-15',
                category: 'Travel',
                tag: 'Project A',
                customUnit: mockCustomUnit,
                billable: true,
                attendees: [],
                reimbursable: true,
                comment: 'Business trip per diem',
            };

            const mockParticipantParams = {
                payeeAccountID: 456,
                payeeEmail: 'payee@example.com',
                participant: mockParticipant,
            };

            const mockPolicyParams = {
                policy: createRandomPolicy(1),
                policyCategories: createRandomPolicyCategories(3),
                policyTagList: createRandomPolicyTags('tagList', 2),
            };

            // When: Call getPerDiemExpenseInformation
            const parentChatReport = createMock<OnyxEntry<Report>>({});

            const earlyPolicyID = getPerDiemExpensePolicyID(
                await getPolicyIDParamsWithReportsFromOnyx({
                    report: parentChatReport,
                    participantParams: mockParticipantParams,
                    existingIOUReport: undefined,
                    isASAPSubmitBetaEnabled: true,
                    currentUserAccountIDParam: 123,
                    rules: undefined,
                }),
            );
            const policyTags = allPolicyTags?.[`${ONYXKEYS.COLLECTION.POLICY_TAGS}${earlyPolicyID}`] ?? {};

            const result = getPerDiemExpenseInformation({
                isVendorMatchingBetaEnabled: false,
                personalDetailsByLogins: RORY_PERSONAL_DETAILS_BY_LOGINS,
                parentChatReport,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                transactionParams: mockTransactionParams,
                participantParams: mockParticipantParams,
                policyParams: mockPolicyParams,
                recentlyUsedParams: {},
                moneyRequestReportID: '1',
                policyTags,
                currentUserAccountIDParam: 123,
                currentUserEmailParam: 'existing@example.com',
                hasViolations: false,
                policyRecentlyUsedCurrencies: [],
                quickAction: undefined,
                isASAPSubmitBetaEnabled: true,
                personalDetails: {[mockParticipant.accountID]: {accountID: mockParticipant.accountID, login: 'existing@example.com'}},
                formatPhoneNumber,
                delegateAccountID: undefined,
                isTrackIntentUser: false,
                rules: undefined,
            });

            // Then: Verify the result structure and key values
            expect(result).toMatchObject({
                payerAccountID: 123,
                payerEmail: 'test@example.com',
                billable: true,
                reimbursable: true,
            });

            // Verify chat report was created
            expect(result.chatReport).toBeDefined();
            expect(result.chatReport.reportID).toBeDefined();

            // Verify IOU report was created
            expect(result.iouReport).toBeDefined();
            expect(result.iouReport.reportID).toBeDefined();
            expect(result.iouReport.type).toBe(CONST.REPORT.TYPE.IOU);

            // Verify transaction was created with correct per diem data
            expect(result.transaction).toBeDefined();
            expect(result.transaction.transactionID).toBeDefined();
            expect(result.transaction.iouRequestType).toBe(CONST.IOU.REQUEST_TYPE.PER_DIEM);
            expect(result.transaction.hasEReceipt).toBe(true);
            expect(result.transaction.currency).toBe('USD');
            expect(result.transaction.category).toBe('Travel');
            expect(result.transaction.tag).toBe('Project A');
            expect(result.transaction.comment?.comment).toBe('Business trip per diem');

            // Verify IOU action was created
            expect(result.iouAction).toBeDefined();
            expect(result.iouAction.reportActionID).toBeDefined();
            expect(result.iouAction.actionName).toBe(CONST.REPORT.ACTIONS.TYPE.IOU);

            // Verify report preview action
            expect(result.reportPreviewAction).toBeDefined();
            expect(result.reportPreviewAction.reportActionID).toBeDefined();

            // Verify Onyx data structure
            expect(result.onyxData).toBeDefined();
            expect(result.onyxData.optimisticData).toBeDefined();
            expect(result.onyxData.successData).toBeDefined();
            expect(result.onyxData.failureData).toBeDefined();

            // Verify created action IDs for new reports
            expect(result.createdChatReportActionID).toBeDefined();
            expect(result.createdIOUReportActionID).toBeDefined();
        });

        it('does not optimistically create a transaction thread — no thread IDs and no thread report in optimistic data', async () => {
            const mockTransactionParams: PerDiemExpenseTransactionParams = {
                comment: '',
                currency: CONST.CURRENCY.USD,
                created: '2024-02-02',
                category: 'Meals',
                tag: 'PerDiem',
                customUnit: {
                    customUnitID: 'per_diem_unit',
                    customUnitRateID: 'rate_1',
                    name: CONST.CUSTOM_UNITS.NAME_PER_DIEM_INTERNATIONAL,
                    attributes: {dates: {start: '2024-02-02', end: '2024-02-02'}},
                    subRates: [],
                    quantity: 1,
                },
                billable: true,
                attendees: [],
                reimbursable: true,
            };

            const mockParticipantParams: RequestMoneyParticipantParams = {
                payeeAccountID: 123,
                payeeEmail: 'payee@example.com',
                participant: {accountID: 123, login: 'payee@example.com'},
            };

            const earlyPolicyID = getPerDiemExpensePolicyID(
                await getPolicyIDParamsWithReportsFromOnyx({
                    report: undefined,
                    participantParams: mockParticipantParams,
                    existingIOUReport: undefined,
                    isASAPSubmitBetaEnabled: true,
                    currentUserAccountIDParam: 123,
                    rules: undefined,
                }),
            );
            const policyTags = allPolicyTags?.[`${ONYXKEYS.COLLECTION.POLICY_TAGS}${earlyPolicyID}`] ?? {};

            const result = getPerDiemExpenseInformation({
                isVendorMatchingBetaEnabled: false,
                personalDetailsByLogins: RORY_PERSONAL_DETAILS_BY_LOGINS,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                parentChatReport: undefined,
                transactionParams: mockTransactionParams,
                participantParams: mockParticipantParams,
                recentlyUsedParams: {},
                policyTags,
                currentUserAccountIDParam: 123,
                currentUserEmailParam: 'payee@example.com',
                hasViolations: false,
                policyRecentlyUsedCurrencies: [],
                quickAction: undefined,
                isASAPSubmitBetaEnabled: true,
                personalDetails: {[mockParticipantParams.payeeAccountID]: {accountID: mockParticipantParams.payeeAccountID, login: 'payee@example.com'}},
                delegateAccountID: undefined,
                isTrackIntentUser: false,
                formatPhoneNumber,
                rules: undefined,
            });

            // The builder must not produce a transaction thread — the backend creates it lazily when first needed.
            expect(result.transactionThreadReportID).toBeUndefined();
            expect(result.createdReportActionIDForThread).toBeUndefined();

            // And no optimistic transaction thread report should be written: every optimistic REPORT write is the chat or the iou report.
            const allowedReportIDs = new Set([result.chatReport?.reportID, result.iouReport?.reportID].filter(Boolean));
            const optimisticData = result.onyxData?.optimisticData ?? [];
            const unexpectedReportWrites = optimisticData.filter(
                (update) => typeof update.key === 'string' && update.key.startsWith(ONYXKEYS.COLLECTION.REPORT) && !allowedReportIDs.has(update.key.slice(ONYXKEYS.COLLECTION.REPORT.length)),
            );
            expect(unexpectedReportWrites).toHaveLength(0);
        });

        it('should return correct per diem expense information with existing chat report', async () => {
            // Given: Existing chat report
            const existingChatReport = {
                reportID: 'chat_123',
                chatType: CONST.REPORT.CHAT_TYPE.GROUP,
                participants: {
                    // eslint-disable-next-line hosted/naming-convention
                    '123': {
                        accountID: 123,
                        role: CONST.REPORT.ROLE.MEMBER,
                        notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS,
                    },
                    // eslint-disable-next-line hosted/naming-convention
                    '456': {
                        accountID: 456,
                        role: CONST.REPORT.ROLE.MEMBER,
                        notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS,
                    },
                },
                iouReportID: 'iou_456',
                type: CONST.REPORT.TYPE.CHAT,
            };

            const mockCustomUnit = {
                customUnitID: 'per_diem_789',
                customUnitRateID: 'rate_101',
                name: CONST.CUSTOM_UNITS.NAME_PER_DIEM_INTERNATIONAL,
                attributes: {
                    dates: {
                        start: '2024-01-20',
                        end: '2024-01-20',
                    },
                },
                subRates: [
                    {
                        id: 'dinner_1',
                        name: 'Dinner',
                        rate: 45,
                        quantity: 1,
                    },
                ],
                quantity: 2,
            };

            const mockParticipant = {
                accountID: 123,
                login: 'existing@example.com',
                displayName: 'Existing User',
                isPolicyExpenseChat: false,
                notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS,
                role: CONST.REPORT.ROLE.MEMBER,
            };

            const mockTransactionParams = createMock<PerDiemExpenseTransactionParams>({
                comment: 'Conference per diem',
                currency: 'USD',
                created: '2024-01-20',
                category: 'Meals',
                tag: 'Conference',
                customUnit: mockCustomUnit,
                billable: false,
                attendees: [],
                reimbursable: true,
            });

            const mockParticipantParams = createMock<RequestMoneyParticipantParams>({
                payeeAccountID: 456,
                payeeEmail: 'payee@example.com',
                participant: mockParticipant,
            });

            // When: Call getPerDiemExpenseInformation with existing chat report
            const parentChatReport = createMock<OnyxEntry<Report>>(existingChatReport);
            const participantParams = mockParticipantParams;

            const earlyPolicyID = getPerDiemExpensePolicyID(
                await getPolicyIDParamsWithReportsFromOnyx({
                    report: parentChatReport,
                    participantParams,
                    existingIOUReport: undefined,
                    isASAPSubmitBetaEnabled: true,
                    currentUserAccountIDParam: 123,
                    rules: undefined,
                }),
            );
            const policyTags = allPolicyTags?.[`${ONYXKEYS.COLLECTION.POLICY_TAGS}${earlyPolicyID}`] ?? {};

            const result = getPerDiemExpenseInformation({
                isVendorMatchingBetaEnabled: false,
                personalDetailsByLogins: RORY_PERSONAL_DETAILS_BY_LOGINS,
                parentChatReport,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                transactionParams: mockTransactionParams,
                participantParams,
                recentlyUsedParams: {},
                policyTags,
                currentUserAccountIDParam: 123,
                currentUserEmailParam: 'existing@example.com',
                hasViolations: false,
                policyRecentlyUsedCurrencies: [],
                quickAction: undefined,
                isASAPSubmitBetaEnabled: true,
                personalDetails: {[mockParticipant.accountID]: {accountID: mockParticipant.accountID, login: 'existing@example.com'}},
                formatPhoneNumber,
                delegateAccountID: undefined,
                isTrackIntentUser: false,
                rules: undefined,
            });

            // Then: Verify the result uses existing chat report
            expect(result.chatReport.reportID).toBe('chat_123');
            expect(result.chatReport.chatType).toBe(CONST.REPORT.CHAT_TYPE.GROUP);

            // Verify transaction has correct per diem data
            expect(result.transaction.iouRequestType).toBe(CONST.IOU.REQUEST_TYPE.PER_DIEM);
            expect(result.transaction.hasEReceipt).toBe(true);
            expect(result.transaction.currency).toBe('USD');
            expect(result.transaction.category).toBe('Meals');
            expect(result.transaction.tag).toBe('Conference');
            expect(result.transaction.comment?.comment).toBe('Conference per diem');

            // Verify no new chat report action ID since using existing
            expect(result.createdChatReportActionID).toBeUndefined();
        });

        it('should handle policy expense chat correctly', async () => {
            // Given: Policy expense chat participant
            const mockParticipant = {
                accountID: 123,
                login: 'policy@example.com',
                displayName: 'Policy User',
                isPolicyExpenseChat: true,
                reportID: 'policy_chat_123',
                notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS,
                role: CONST.REPORT.ROLE.MEMBER,
            };

            const mockCustomUnit = {
                customUnitID: 'per_diem_policy',
                customUnitRateID: 'rate_policy',
                name: CONST.CUSTOM_UNITS.NAME_PER_DIEM_INTERNATIONAL,
                attributes: {
                    dates: {
                        start: '2024-01-25',
                        end: '2024-01-25',
                    },
                },
                subRates: [
                    {
                        id: 'lodging_1',
                        name: 'Lodging',
                        rate: 150,
                        quantity: 1,
                    },
                ],
                quantity: 1,
            };

            const mockTransactionParams = createMock<PerDiemExpenseTransactionParams>({
                comment: 'Policy per diem',
                currency: 'USD',
                created: '2024-01-25',
                category: 'Lodging',
                tag: 'Policy',
                customUnit: mockCustomUnit,
                billable: true,
                attendees: [],
                reimbursable: true,
            });

            const mockParticipantParams = createMock<RequestMoneyParticipantParams>({
                payeeAccountID: 456,
                payeeEmail: 'payee@example.com',
                participant: mockParticipant,
            });

            const mockPolicyParams = {
                policy: createRandomPolicy(2),
            };

            // When: Call getPerDiemExpenseInformation for policy expense chat
            const parentChatReport = createMock<OnyxEntry<Report>>({});
            const participantParams = mockParticipantParams;

            const earlyPolicyID = getPerDiemExpensePolicyID(
                await getPolicyIDParamsWithReportsFromOnyx({
                    report: parentChatReport,
                    participantParams,
                    existingIOUReport: undefined,
                    isASAPSubmitBetaEnabled: true,
                    currentUserAccountIDParam: 123,
                    rules: undefined,
                }),
            );
            const policyTags = allPolicyTags?.[`${ONYXKEYS.COLLECTION.POLICY_TAGS}${earlyPolicyID}`] ?? {};

            const result = getPerDiemExpenseInformation({
                isVendorMatchingBetaEnabled: false,
                personalDetailsByLogins: RORY_PERSONAL_DETAILS_BY_LOGINS,
                parentChatReport,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                transactionParams: mockTransactionParams,
                participantParams,
                policyParams: mockPolicyParams,
                recentlyUsedParams: {},
                policyTags,
                currentUserAccountIDParam: 123,
                currentUserEmailParam: 'existing@example.com',
                hasViolations: false,
                policyRecentlyUsedCurrencies: [],
                quickAction: undefined,
                isASAPSubmitBetaEnabled: true,
                personalDetails: {[mockParticipant.accountID]: {accountID: mockParticipant.accountID, login: 'existing@example.com'}},
                formatPhoneNumber,
                delegateAccountID: undefined,
                isTrackIntentUser: false,
                rules: undefined,
            });

            // Then: Verify policy expense chat handling
            expect(result.payerAccountID).toBe(123);
            expect(result.payerEmail).toBe('policy@example.com');
            expect(result.transaction.iouRequestType).toBe(CONST.IOU.REQUEST_TYPE.PER_DIEM);
            expect(result.transaction.hasEReceipt).toBe(true);
            expect(result.billable).toBe(true);
            expect(result.reimbursable).toBe(true);
        });

        describe('destination report when the chat has no iouReportID', () => {
            const PER_DIEM_POLICY_ID = 'per-diem-policy-1';
            const PER_DIEM_CHAT_REPORT_ID = 'per-diem-chat-1';
            const PAYER_ACCOUNT_ID = 777;
            const OLDER_REPORT_ID = 'per-diem-outstanding-older';
            const NEWER_REPORT_ID = 'per-diem-outstanding-newer';
            const OTHER_OWNER_REPORT_ID = 'per-diem-outstanding-other-owner';
            const PENDING_REPORT_ID = 'per-diem-report-not-in-onyx-yet';
            const SUBMITTED_REPORT_ID = 'per-diem-report-awaiting-approval';
            const APPROVER_ACCOUNT_ID = 888;
            const APPROVER_EMAIL = 'approver@example.com';
            const PERSONAL_DETAILS_BY_LOGINS_WITH_APPROVER: PersonalDetailsByLogin = {
                ...RORY_PERSONAL_DETAILS_BY_LOGINS,
                [APPROVER_EMAIL]: {accountID: APPROVER_ACCOUNT_ID, login: APPROVER_EMAIL},
            };

            // The chat deliberately has no `iouReportID`, which is the state left behind when the report it pointed at is deleted.
            const perDiemChatReport: Report = {
                reportID: PER_DIEM_CHAT_REPORT_ID,
                chatType: CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT,
                policyID: PER_DIEM_POLICY_ID,
                isOwnPolicyExpenseChat: true,
                type: CONST.REPORT.TYPE.CHAT,
            };

            function buildOutstandingExpenseReport(reportID: string, created: string, ownerAccountID = RORY_ACCOUNT_ID): Report {
                return {
                    reportID,
                    type: CONST.REPORT.TYPE.EXPENSE,
                    policyID: PER_DIEM_POLICY_ID,
                    chatReportID: PER_DIEM_CHAT_REPORT_ID,
                    ownerAccountID,
                    managerID: ownerAccountID,
                    stateNum: CONST.REPORT.STATE_NUM.OPEN,
                    statusNum: CONST.REPORT.STATUS_NUM.OPEN,
                    currency: 'USD',
                    total: 0,
                    created,
                };
            }

            function getPerDiemInformation(
                parentChatReport: Report,
                policy?: Policy,
                personalDetailsByLogins: PersonalDetailsByLogin = RORY_PERSONAL_DETAILS_BY_LOGINS,
                existingReports?: Parameters<typeof getPerDiemExpenseInformation>[0]['existingReports'],
            ) {
                return getPerDiemExpenseInformation({
                    existingReports,
                    parentChatReport,
                    getCurrencyDecimals: getCurrencyDecimalsLocal,
                    transactionParams: createMock<PerDiemExpenseTransactionParams>({
                        comment: 'Per diem',
                        currency: 'USD',
                        created: '2024-01-25',
                        customUnit: {
                            customUnitID: 'per_diem_unit',
                            customUnitRateID: 'per_diem_rate',
                            name: CONST.CUSTOM_UNITS.NAME_PER_DIEM_INTERNATIONAL,
                            attributes: {dates: {start: '2024-01-25', end: '2024-01-25'}},
                            subRates: [{id: 'lodging_1', name: 'Lodging', rate: 150, quantity: 1}],
                            quantity: 1,
                        },
                        attendees: [],
                    }),
                    participantParams: createMock<RequestMoneyParticipantParams>({
                        payeeAccountID: RORY_ACCOUNT_ID,
                        payeeEmail: RORY_EMAIL,
                        participant: {
                            accountID: PAYER_ACCOUNT_ID,
                            login: 'payer@example.com',
                            isPolicyExpenseChat: true,
                            reportID: PER_DIEM_CHAT_REPORT_ID,
                        },
                    }),
                    policyParams: policy ? {policy} : {},
                    recentlyUsedParams: {},
                    policyTags: {},
                    isASAPSubmitBetaEnabled: false,
                    isVendorMatchingBetaEnabled: false,
                    personalDetailsByLogins,
                    currentUserAccountIDParam: RORY_ACCOUNT_ID,
                    currentUserEmailParam: RORY_EMAIL,
                    hasViolations: false,
                    policyRecentlyUsedCurrencies: [],
                    quickAction: undefined,
                    personalDetails: {},
                    formatPhoneNumber,
                    delegateAccountID: undefined,
                    isTrackIntentUser: false,
                    rules: undefined,
                });
            }

            beforeEach(async () => {
                // `canAddTransaction` requires the submitter to own the report and the policy to be a group policy.
                await Onyx.merge(ONYXKEYS.SESSION, {accountID: RORY_ACCOUNT_ID, email: RORY_EMAIL});
                await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${PER_DIEM_POLICY_ID}`, {id: PER_DIEM_POLICY_ID, type: CONST.POLICY.TYPE.TEAM, role: CONST.POLICY.ROLE.USER});
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${PER_DIEM_CHAT_REPORT_ID}`, perDiemChatReport);
                await waitForBatchedUpdates();
            });

            it('adds the per diem expense to the submitter outstanding report instead of creating a new one', async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${OLDER_REPORT_ID}`, buildOutstandingExpenseReport(OLDER_REPORT_ID, '2024-01-02'));
                await waitForBatchedUpdates();

                expect(getPerDiemInformation(perDiemChatReport).iouReport.reportID).toBe(OLDER_REPORT_ID);
            });

            it('picks the newest outstanding report when the submitter has more than one', async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${OLDER_REPORT_ID}`, buildOutstandingExpenseReport(OLDER_REPORT_ID, '2024-01-02'));
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${NEWER_REPORT_ID}`, buildOutstandingExpenseReport(NEWER_REPORT_ID, '2024-03-04'));
                await waitForBatchedUpdates();

                expect(getPerDiemInformation(perDiemChatReport).iouReport.reportID).toBe(NEWER_REPORT_ID);
            });

            it('creates a new report when the only outstanding report belongs to someone else', async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${OTHER_OWNER_REPORT_ID}`, buildOutstandingExpenseReport(OTHER_OWNER_REPORT_ID, '2024-01-02', PAYER_ACCOUNT_ID));
                await waitForBatchedUpdates();

                expect(getPerDiemInformation(perDiemChatReport).iouReport.reportID).not.toBe(OTHER_OWNER_REPORT_ID);
            });

            it('creates a new report when the submitter has no outstanding report', () => {
                const iouReportID = getPerDiemInformation(perDiemChatReport).iouReport.reportID;

                expect(iouReportID).toBeTruthy();
                expect(iouReportID).not.toBe(OLDER_REPORT_ID);
            });

            it('reuses an outstanding report when the chat points at a report that cannot be resolved', async () => {
                // A missing report key means either "deleted or moved away" or "not hydrated yet", and Onyx cannot tell
                // the two apart. Reusing the submitter's own open report beats creating a duplicate.
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${OLDER_REPORT_ID}`, buildOutstandingExpenseReport(OLDER_REPORT_ID, '2024-01-02'));
                await waitForBatchedUpdates();

                expect(getPerDiemInformation({...perDiemChatReport, iouReportID: PENDING_REPORT_ID}).iouReport.reportID).toBe(OLDER_REPORT_ID);
            });

            it('uses the outstanding reports passed in instead of the reports in Onyx', () => {
                // Given an outstanding report that is only passed in, so the expense can land on it only if the passed reports are read
                const outstandingReport = buildOutstandingExpenseReport(OLDER_REPORT_ID, '2024-01-02');

                // When the per diem expense information is built with the existing reports
                const {iouReport} = getPerDiemInformation(perDiemChatReport, undefined, undefined, {
                    policyExpenseChat: perDiemChatReport,
                    chatIOUReport: undefined,
                    outstandingReportsForPolicy: {[`${ONYXKEYS.COLLECTION.REPORT}${OLDER_REPORT_ID}`]: outstandingReport},
                    moneyRequestReport: undefined,
                });

                // Then the expense is added to the passed outstanding report
                expect(iouReport.reportID).toBe(OLDER_REPORT_ID);
            });

            it('uses the chat IOU report passed in only when the chat points at it', () => {
                // Given a chat pointing at a report that is only passed in, and a second chat IOU report the chat doesn't point at
                const chatIOUReport = buildOutstandingExpenseReport(NEWER_REPORT_ID, '2024-03-04');
                const existingReports = {policyExpenseChat: perDiemChatReport, outstandingReportsForPolicy: {}, moneyRequestReport: undefined};

                // When the per diem expense information is built with each of them
                const matchingResult = getPerDiemInformation({...perDiemChatReport, iouReportID: NEWER_REPORT_ID}, undefined, undefined, {...existingReports, chatIOUReport});
                const mismatchedResult = getPerDiemInformation({...perDiemChatReport, iouReportID: PENDING_REPORT_ID}, undefined, undefined, {...existingReports, chatIOUReport});

                // Then the expense lands on the chat IOU report only when the chat points at it, and a new report is created otherwise
                expect(matchingResult.iouReport.reportID).toBe(NEWER_REPORT_ID);
                expect(mismatchedResult.iouReport.reportID).not.toBe(NEWER_REPORT_ID);
            });

            it('creates a new report when the submitter only has a report that is awaiting approval', async () => {
                // Submitting a report clears the chat's `iouReportID`, so this fallback runs right after a submit too.
                // The submitted report must never be reused — the next expense belongs on a fresh report.
                await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${PER_DIEM_POLICY_ID}`, {
                    approver: APPROVER_EMAIL,
                    owner: APPROVER_EMAIL,
                    approvalMode: CONST.POLICY.APPROVAL_MODE.BASIC,
                });
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${SUBMITTED_REPORT_ID}`, {
                    ...buildOutstandingExpenseReport(SUBMITTED_REPORT_ID, '2024-01-02'),
                    // Awaiting first-level approval, which is what makes `canAddTransaction` true for this report.
                    managerID: APPROVER_ACCOUNT_ID,
                    stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
                    statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
                });
                await waitForBatchedUpdates();

                expect(getPerDiemInformation(perDiemChatReport, undefined, PERSONAL_DETAILS_BY_LOGINS_WITH_APPROVER).iouReport.reportID).not.toBe(SUBMITTED_REPORT_ID);
            });

            it('sets the next step to wait on the approver when the per diem lands on an instantly submitted report', async () => {
                // Given an Instant submit workspace with Basic approval, so the new report is created already submitted and waiting on the approver
                const policy: Policy = {
                    ...createRandomPolicy(1, CONST.POLICY.TYPE.TEAM),
                    id: PER_DIEM_POLICY_ID,
                    role: CONST.POLICY.ROLE.USER,
                    approver: APPROVER_EMAIL,
                    owner: APPROVER_EMAIL,
                    approvalMode: CONST.POLICY.APPROVAL_MODE.BASIC,
                    autoReporting: true,
                    autoReportingFrequency: CONST.POLICY.AUTO_REPORTING_FREQUENCIES.INSTANT,
                    harvesting: {enabled: false},
                    preventSelfApproval: false,
                    pendingAction: undefined,
                    employeeList: {},
                };
                await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${PER_DIEM_POLICY_ID}`, policy);
                await waitForBatchedUpdates();

                // When the per diem expense information is built
                const {iouReport, onyxData} = getPerDiemInformation(perDiemChatReport, policy, PERSONAL_DETAILS_BY_LOGINS_WITH_APPROVER);

                // Then the report is submitted and its optimistic next step waits on the approver's account
                expect(iouReport.statusNum).toBe(CONST.REPORT.STATUS_NUM.SUBMITTED);
                const reportUpdate = onyxData.optimisticData?.find(
                    (update) => update.key === `${ONYXKEYS.COLLECTION.REPORT}${iouReport.reportID}` && !!update.value && typeof update.value === 'object' && 'nextStep' in update.value,
                );
                expect(reportUpdate?.value).toMatchObject({
                    nextStep: {
                        actorAccountID: APPROVER_ACCOUNT_ID,
                        icon: CONST.NEXT_STEP.ICONS.HOURGLASS,
                        messageKey: CONST.NEXT_STEP.MESSAGE_KEY.WAITING_TO_APPROVE,
                    },
                });
            });
        });
    });

    describe('planPerDiemExpense and commitPerDiemExpense', () => {
        it('should update policyRecentlyUsedTags when tag is provided', async () => {
            // Given a transaction with a tag
            const iouReportID = '2';
            const policyID = 'A';
            const transactionTag = 'new tag';
            const tagName = 'Tag';
            const policyRecentlyUsedTags: OnyxEntry<RecentlyUsedTags> = {
                [tagName]: ['old tag'],
            };

            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${iouReportID}`, {
                reportID: iouReportID,
                policyID,
                type: CONST.REPORT.TYPE.EXPENSE,
                ownerAccountID: currentUserPersonalDetails.accountID,
            });
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${policyID}`, {
                [tagName]: {name: tagName},
            });
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY_RECENTLY_USED_TAGS}${policyID}`, policyRecentlyUsedTags);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, {
                ...createRandomPolicy(1),
                id: policyID,
                type: CONST.POLICY.TYPE.TEAM,
            });
            await waitForBatchedUpdates();
            allPolicyTags = await getOnyxValue(ONYXKEYS.COLLECTION.POLICY_TAGS);

            // When submitting a per diem expense
            const report = {
                reportID: '1',
                iouReportID,
            };
            const participantParams = {
                payeeEmail: currentUserPersonalDetails.login,
                payeeAccountID: currentUserPersonalDetails.accountID,
                participant: {},
            };

            const earlyPolicyID = getPerDiemExpensePolicyID(
                await getPolicyIDParamsWithReportsFromOnyx({
                    report,
                    participantParams,
                    existingIOUReport: undefined,
                    isASAPSubmitBetaEnabled: true,
                    currentUserAccountIDParam: currentUserPersonalDetails.accountID,
                    rules: undefined,
                }),
            );
            const policyTags = allPolicyTags?.[`${ONYXKEYS.COLLECTION.POLICY_TAGS}${earlyPolicyID}`] ?? {};

            planAndCommitPerDiemExpense({
                isVendorMatchingBetaEnabled: false,
                personalDetailsByLogins: RORY_PERSONAL_DETAILS_BY_LOGINS,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                currentUserAccountIDParam: currentUserPersonalDetails.accountID,
                currentUserEmailParam: currentUserPersonalDetails.login ?? '',
                hasViolations: false,
                isASAPSubmitBetaEnabled: true,
                participantParams,
                report,
                transactionParams: {
                    created: DateUtils.getDBTime(),
                    currency: CONST.CURRENCY.USD,
                    tag: transactionTag,
                    customUnit: {
                        customUnitID: 'A',
                        name: CONST.CUSTOM_UNITS.NAME_PER_DIEM_INTERNATIONAL,
                        customUnitRateID: 'B',
                        subRates: [{id: '1', name: 'rate_a', quantity: 1, rate: 2}],
                        attributes: {dates: {end: '', start: ''}},
                    },
                },
                policyRecentlyUsedCurrencies: [],
                policyParams: {
                    policy: {...createRandomPolicy(1)},
                    policyRecentlyUsedTags,
                },
                quickAction: undefined,
                personalDetails: {[RORY_ACCOUNT_ID]: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL}},
                policyTags,
                formatPhoneNumber,
                delegateAccountID: undefined,
                isTrackIntentUser: false,
                rules: undefined,
            });

            await waitForBatchedUpdates();

            // Then the transaction tag should be added to the recently used tags collection
            const newPolicyRecentlyUsedTags: RecentlyUsedTags = await new Promise((resolve) => {
                const connection = Onyx.connectWithoutView({
                    key: `${ONYXKEYS.COLLECTION.POLICY_RECENTLY_USED_TAGS}${policyID}`,
                    callback: (recentlyUsedTags) => {
                        resolve(recentlyUsedTags ?? {});
                        connection.unsubscribe();
                    },
                });
            });
            expect(newPolicyRecentlyUsedTags[tagName].length).toBe(2);
            expect(newPolicyRecentlyUsedTags[tagName].at(0)).toBe(transactionTag);
        });

        function buildPerDiemExpenseInformation(overrides: Partial<PerDiemExpenseInformation> = {}): PerDiemExpenseInformation {
            return {
                isVendorMatchingBetaEnabled: false,
                personalDetailsByLogins: RORY_PERSONAL_DETAILS_BY_LOGINS,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                currentUserAccountIDParam: currentUserPersonalDetails.accountID,
                currentUserEmailParam: currentUserPersonalDetails.login ?? '',
                hasViolations: false,
                isASAPSubmitBetaEnabled: true,
                participantParams: {
                    payeeEmail: currentUserPersonalDetails.login,
                    payeeAccountID: currentUserPersonalDetails.accountID,
                    participant: {},
                },
                report: {reportID: '1'},
                transactionParams: {
                    created: DateUtils.getDBTime(),
                    currency: CONST.CURRENCY.USD,
                    customUnit: {
                        customUnitID: 'A',
                        name: CONST.CUSTOM_UNITS.NAME_PER_DIEM_INTERNATIONAL,
                        customUnitRateID: 'B',
                        subRates: [{id: '1', name: 'rate_a', quantity: 1, rate: 2}],
                        attributes: {dates: {end: '', start: ''}},
                    },
                },
                policyRecentlyUsedCurrencies: [],
                policyParams: {policy: createRandomPolicy(1)},
                quickAction: undefined,
                personalDetails: {[RORY_ACCOUNT_ID]: {accountID: RORY_ACCOUNT_ID, login: RORY_EMAIL}},
                policyTags: {},
                formatPhoneNumber,
                delegateAccountID: undefined,
                isTrackIntentUser: false,
                rules: undefined,
                ...overrides,
            };
        }

        it('writes nothing while planning, and writes the expense at the planned transaction ID once the plan is committed', async () => {
            // Given a complete per diem expense
            const writeSpy = watchWrite();
            const writeWhenReadySpy = watchWriteWhenReady();
            const onyxWriteSpies = [
                jest.spyOn(Onyx, 'merge'),
                jest.spyOn(Onyx, 'set'),
                jest.spyOn(Onyx, 'update'),
                jest.spyOn(Onyx, 'multiSet'),
                jest.spyOn(Onyx, 'mergeCollection'),
                jest.spyOn(Onyx, 'setCollection'),
            ];

            try {
                // When it is only planned
                const plan = planPerDiemExpense(buildPerDiemExpenseInformation());
                await waitForBatchedUpdates();
                if (!plan) {
                    throw new Error('Expected the per diem expense to be planned');
                }

                // Then no request is queued and nothing is in Onyx yet, so planning has no effect a caller could depend on
                expect(writeSpy).not.toHaveBeenCalled();
                expect(writeWhenReadySpy).not.toHaveBeenCalled();
                for (const onyxWriteSpy of onyxWriteSpies) {
                    expect(onyxWriteSpy).not.toHaveBeenCalled();
                }
                expect(await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${plan.transactionID}`)).toBeUndefined();

                // When the plan is committed
                commitPerDiemExpense(plan);
                await waitForBatchedUpdates();

                // Then exactly one request goes out with the planned parameters, and the optimistic transaction lands at the planned ID
                expect(writeWhenReadySpy).toHaveBeenCalledTimes(1);
                expect(writeWhenReadySpy.mock.calls.at(0)?.at(0)).toBe(WRITE_COMMANDS.CREATE_PER_DIEM_REQUEST);
                expect(writeWhenReadySpy.mock.calls.at(0)?.at(1)).toBe(plan.parameters);
                expect((await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${plan.transactionID}`))?.transactionID).toBe(plan.transactionID);
            } finally {
                writeSpy.mockRestore();
                writeWhenReadySpy.mockRestore();
                for (const onyxWriteSpy of onyxWriteSpies) {
                    onyxWriteSpy.mockRestore();
                }
            }
        });

        it('returns no plan when the workspace is missing or the custom unit is incomplete', () => {
            // Given one per diem expense without a workspace, and one whose custom unit has no sub-rates
            const withoutWorkspace = buildPerDiemExpenseInformation({policyParams: {policy: undefined}});
            const complete = buildPerDiemExpenseInformation();
            const withoutSubRates = buildPerDiemExpenseInformation({
                transactionParams: {...complete.transactionParams, customUnit: {...complete.transactionParams.customUnit, subRates: []}},
            });

            // When each is planned
            const plans = [withoutWorkspace, withoutSubRates].map((perDiemExpenseInformation) => planPerDiemExpense(perDiemExpenseInformation));

            // Then neither has a plan, so the caller can tell there is nothing to write and keep the draft
            expect(plans).toEqual([undefined, undefined]);
        });

        it('should use the UI-provided optimisticTransactionID as the created transaction reportID', async () => {
            // Given a transaction ID the UI picked before submitting
            const iouReportID = '3';
            const policyID = 'B';
            const optimisticTransactionID = 'ui-provided-per-diem-99';

            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${iouReportID}`, {
                reportID: iouReportID,
                policyID,
                type: CONST.REPORT.TYPE.EXPENSE,
                ownerAccountID: currentUserPersonalDetails.accountID,
            });
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, {
                ...createRandomPolicy(1),
                id: policyID,
                type: CONST.POLICY.TYPE.TEAM,
            });
            await waitForBatchedUpdates();

            const report = {
                reportID: '1',
                iouReportID,
            };
            const participantParams = {
                payeeEmail: currentUserPersonalDetails.login,
                payeeAccountID: currentUserPersonalDetails.accountID,
                participant: {},
            };

            const earlyPolicyID = getPerDiemExpensePolicyID(
                await getPolicyIDParamsWithReportsFromOnyx({
                    report,
                    participantParams,
                    existingIOUReport: undefined,
                    isASAPSubmitBetaEnabled: true,
                    currentUserAccountIDParam: currentUserPersonalDetails.accountID,
                    rules: undefined,
                }),
            );
            const policyTags = allPolicyTags?.[`${ONYXKEYS.COLLECTION.POLICY_TAGS}${earlyPolicyID}`] ?? {};

            // When the per diem expense is planned with that ID and committed
            planAndCommitPerDiemExpense(buildPerDiemExpenseInformation({participantParams, report, policyTags, optimisticTransactionID}));

            // Then the expense is saved at that ID, so whatever the UI already points at it keeps working
            await waitForBatchedUpdates();
            const transactions = await new Promise<OnyxCollection<Transaction>>((resolve) => {
                const connection = Onyx.connectWithoutView({
                    key: ONYXKEYS.COLLECTION.TRANSACTION,
                    callback: (val) => {
                        resolve(val ?? {});
                        connection.unsubscribe();
                    },
                });
            });
            expect(transactions?.[`${ONYXKEYS.COLLECTION.TRANSACTION}${optimisticTransactionID}`]).toBeDefined();
        });
    });

    describe('getPerDiemExpenseInformation with personalDetails', () => {
        it('should pass personalDetails through to buildOnyxDataForMoneyRequest', async () => {
            // Given personalDetails with the current user
            const mockTransactionParams: PerDiemExpenseTransactionParams = {
                comment: '',
                currency: CONST.CURRENCY.USD,
                created: '2024-02-02',
                category: 'Meals',
                tag: '',
                customUnit: {
                    customUnitID: 'per_diem_unit',
                    customUnitRateID: 'rate_1',
                    name: CONST.CUSTOM_UNITS.NAME_PER_DIEM_INTERNATIONAL,
                    attributes: {
                        dates: {
                            start: '2024-02-02',
                            end: '2024-02-02',
                        },
                    },
                    subRates: [],
                    quantity: 1,
                },
                billable: false,
                attendees: [],
                reimbursable: true,
            };

            const personalDetailsList: PersonalDetailsList = {
                [RORY_ACCOUNT_ID]: {
                    accountID: RORY_ACCOUNT_ID,
                    login: RORY_EMAIL,
                    displayName: 'Rory',
                },
            };

            // When calling getPerDiemExpenseInformation with personalDetails
            const parentChatReport = createMock<OnyxEntry<Report>>({});
            const participantParams = {
                payeeAccountID: RORY_ACCOUNT_ID,
                payeeEmail: RORY_EMAIL,
                participant: {
                    accountID: RORY_ACCOUNT_ID,
                    login: RORY_EMAIL,
                },
            } satisfies RequestMoneyParticipantParams;

            const earlyPolicyID = getPerDiemExpensePolicyID(
                await getPolicyIDParamsWithReportsFromOnyx({
                    report: parentChatReport,
                    participantParams,
                    existingIOUReport: undefined,
                    isASAPSubmitBetaEnabled: true,
                    currentUserAccountIDParam: RORY_ACCOUNT_ID,
                    rules: undefined,
                }),
            );
            const policyTags = allPolicyTags?.[`${ONYXKEYS.COLLECTION.POLICY_TAGS}${earlyPolicyID}`] ?? {};

            const result = getPerDiemExpenseInformation({
                isVendorMatchingBetaEnabled: false,
                personalDetailsByLogins: RORY_PERSONAL_DETAILS_BY_LOGINS,
                parentChatReport,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                transactionParams: mockTransactionParams,
                participantParams,
                recentlyUsedParams: {},
                policyTags,
                currentUserAccountIDParam: RORY_ACCOUNT_ID,
                currentUserEmailParam: RORY_EMAIL,
                hasViolations: false,
                policyRecentlyUsedCurrencies: [],
                quickAction: undefined,
                isASAPSubmitBetaEnabled: true,
                personalDetails: personalDetailsList,
                formatPhoneNumber,
                delegateAccountID: undefined,
                isTrackIntentUser: false,
                rules: undefined,
            });

            // Then the result should be valid (personalDetails is correctly passed through the chain)
            expect(result).toBeDefined();
            expect(result.onyxData).toBeDefined();
            expect(result.transaction).toBeDefined();
            expect(result.iouReport).toBeDefined();
        });
    });

    describe('planPerDiemExpense and commitPerDiemExpense with personalDetails', () => {
        it('should correctly submit per diem expense with personalDetails', async () => {
            // Given a valid per diem expense setup with personalDetails
            const iouReportID = '2';
            const policyID = 'B';

            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${iouReportID}`, {
                reportID: iouReportID,
                policyID,
                type: CONST.REPORT.TYPE.EXPENSE,
                ownerAccountID: currentUserPersonalDetails.accountID,
            });

            const personalDetailsList: PersonalDetailsList = {
                [RORY_ACCOUNT_ID]: {
                    accountID: RORY_ACCOUNT_ID,
                    login: RORY_EMAIL,
                    displayName: 'Rory',
                },
            };

            // When submitting a per diem expense with personalDetails
            const report = {
                reportID: '1',
                iouReportID,
            };
            const participantParams = {
                payeeEmail: currentUserPersonalDetails.login,
                payeeAccountID: currentUserPersonalDetails.accountID,
                participant: {},
            };

            const earlyPolicyID = getPerDiemExpensePolicyID(
                await getPolicyIDParamsWithReportsFromOnyx({
                    report,
                    participantParams,
                    existingIOUReport: undefined,
                    isASAPSubmitBetaEnabled: true,
                    currentUserAccountIDParam: currentUserPersonalDetails.accountID,
                    rules: undefined,
                }),
            );
            const policyTags = allPolicyTags?.[`${ONYXKEYS.COLLECTION.POLICY_TAGS}${earlyPolicyID}`] ?? {};

            planAndCommitPerDiemExpense({
                isVendorMatchingBetaEnabled: false,
                personalDetailsByLogins: RORY_PERSONAL_DETAILS_BY_LOGINS,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                currentUserAccountIDParam: currentUserPersonalDetails.accountID,
                currentUserEmailParam: currentUserPersonalDetails.login ?? '',
                hasViolations: false,
                isASAPSubmitBetaEnabled: true,
                participantParams,
                report,
                transactionParams: {
                    created: DateUtils.getDBTime(),
                    currency: CONST.CURRENCY.USD,
                    customUnit: {
                        customUnitID: 'A',
                        name: CONST.CUSTOM_UNITS.NAME_PER_DIEM_INTERNATIONAL,
                        customUnitRateID: 'B',
                        subRates: [{id: '1', name: 'rate_a', quantity: 1, rate: 2}],
                        attributes: {dates: {end: '', start: ''}},
                    },
                },
                policyRecentlyUsedCurrencies: [],
                policyParams: {
                    policy: {...createRandomPolicy(1)},
                },
                quickAction: undefined,
                personalDetails: personalDetailsList,
                policyTags,
                formatPhoneNumber,
                delegateAccountID: undefined,
                isTrackIntentUser: false,
                rules: undefined,
            });

            await waitForBatchedUpdates();

            // Then the expense should be submitted successfully (no errors thrown)
            // Verify that at least one transaction was created
            const transactions = await new Promise<OnyxCollection<Transaction>>((resolve) => {
                const connection = Onyx.connect({
                    key: ONYXKEYS.COLLECTION.TRANSACTION,
                    callback: (value) => {
                        connection.unsubscribe();
                        resolve(value);
                    },
                });
            });

            const perDiemTransactions = Object.values(transactions ?? {}).filter((tx) => tx?.iouRequestType === CONST.IOU.REQUEST_TYPE.PER_DIEM);
            expect(perDiemTransactions.length).toBeGreaterThan(0);
        });

        it('finalizes a deferred batch report state when the per diem expense is the last item', async () => {
            // Given an Instant Submit workspace (ASAP beta off) and an open report created by an earlier deferred batch item
            const policyID = 'per-diem-batch-policy';
            const chatReportID = 'per-diem-batch-chat';
            const existingReportID = 'per-diem-batch-iou';
            const instantPolicy: Policy = {
                ...createRandomPolicy(2, CONST.POLICY.TYPE.TEAM),
                id: policyID,
                autoReporting: true,
                autoReportingFrequency: CONST.POLICY.AUTO_REPORTING_FREQUENCIES.INSTANT,
                approvalMode: CONST.POLICY.APPROVAL_MODE.BASIC,
            };
            const chatReport: Report = {
                reportID: chatReportID,
                type: CONST.REPORT.TYPE.CHAT,
                chatType: CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT,
                policyID,
                ownerAccountID: currentUserPersonalDetails.accountID,
                iouReportID: existingReportID,
            };
            const existingIOUReport: Report = {
                reportID: existingReportID,
                type: CONST.REPORT.TYPE.EXPENSE,
                policyID,
                chatReportID,
                ownerAccountID: currentUserPersonalDetails.accountID,
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
                currency: CONST.CURRENCY.USD,
                total: -500,
                unheldTotal: -500,
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, instantPolicy);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${chatReportID}`, chatReport);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${existingReportID}`, existingIOUReport);
            await waitForBatchedUpdates();

            // When the final per diem expense in the batch runs with shouldDeferAutoSubmit set to false
            planAndCommitPerDiemExpense({
                isVendorMatchingBetaEnabled: false,
                personalDetailsByLogins: RORY_PERSONAL_DETAILS_BY_LOGINS,
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                currentUserAccountIDParam: currentUserPersonalDetails.accountID,
                currentUserEmailParam: currentUserPersonalDetails.login ?? '',
                hasViolations: false,
                isASAPSubmitBetaEnabled: false,
                participantParams: {
                    payeeEmail: currentUserPersonalDetails.login,
                    payeeAccountID: currentUserPersonalDetails.accountID,
                    participant: {reportID: chatReportID, isPolicyExpenseChat: true, policyID},
                },
                report: chatReport,
                existingIOUReport,
                shouldDeferAutoSubmit: false,
                transactionParams: {
                    created: DateUtils.getDBTime(),
                    currency: CONST.CURRENCY.USD,
                    customUnit: {
                        customUnitID: 'A',
                        name: CONST.CUSTOM_UNITS.NAME_PER_DIEM_INTERNATIONAL,
                        customUnitRateID: 'B',
                        subRates: [{id: '1', name: 'rate_a', quantity: 1, rate: 200}],
                        attributes: {dates: {end: '2026-11-26', start: '2026-11-26'}},
                    },
                },
                policyRecentlyUsedCurrencies: [],
                policyParams: {
                    policy: instantPolicy,
                },
                quickAction: undefined,
                personalDetails: {[currentUserPersonalDetails.accountID]: currentUserPersonalDetails},
                policyTags: {},
                formatPhoneNumber,
                delegateAccountID: undefined,
                isTrackIntentUser: false,
                rules: undefined,
            });
            await waitForBatchedUpdates();

            // Then the optimistic report state transitions from OPEN to SUBMITTED
            const updatedReport = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${existingReportID}`);
            expect(updatedReport?.stateNum).toBe(CONST.REPORT.STATE_NUM.SUBMITTED);
            expect(updatedReport?.statusNum).toBe(CONST.REPORT.STATUS_NUM.SUBMITTED);
        });
    });

    describe('submitPerDiemExpenseForSelfDM', () => {
        const selfDMCustomUnit: TransactionCustomUnit = {
            customUnitID: 'unit-1',
            customUnitRateID: 'rate-1',
            subRates: [{id: 'sub-1', name: 'Meals', quantity: 1, rate: 2500}],
            attributes: {dates: {start: '2026-04-24', end: '2026-04-24'}},
        };

        const submitToSelfDM = (isFromGlobalCreate: boolean) =>
            submitPerDiemExpenseForSelfDM({
                getCurrencyDecimals: getCurrencyDecimalsLocal,
                selfDMReport: undefined,
                policy: {...createRandomPolicy(1)},
                transactionParams: {
                    created: DateUtils.getDBTime(),
                    currency: CONST.CURRENCY.USD,
                    customUnit: selfDMCustomUnit,
                    isFromGlobalCreate,
                },
                currentUserAccountIDParam: currentUserPersonalDetails.accountID,
                currentUserEmailParam: currentUserPersonalDetails.login ?? '',
                quickAction: undefined,
                optimisticChatReportID: 'self-dm-1',
                delegateAccountID: undefined,
                isTrackIntentUser: false,
            });

        it('should signal the expense added growl when submitted from global create', async () => {
            // Given a per diem expense headed for the self-DM, started from the global create flow
            // When it is submitted
            submitToSelfDM(true);
            await waitForBatchedUpdates();

            // Then the new transaction is queued for the "Expense added" growl
            const signal = await getOnyxValue(ONYXKEYS.RAM_ONLY_EXPENSE_ADDED_GROWL_TRANSACTION_IDS);
            expect(Object.values(signal ?? {})).toEqual([CONST.SEARCH.DATA_TYPES.EXPENSE]);
        });

        it('should not signal the growl when submitted from within a report', async () => {
            // Given a per diem expense headed for the self-DM, started from within a report
            // When it is submitted
            submitToSelfDM(false);
            await waitForBatchedUpdates();

            // Then nothing is queued for the growl
            const signal = await getOnyxValue(ONYXKEYS.RAM_ONLY_EXPENSE_ADDED_GROWL_TRANSACTION_IDS);
            expect(signal).toBeUndefined();
        });
    });

    describe('hasCompletePerDiemCustomUnit', () => {
        const completeCustomUnit: TransactionCustomUnit = {
            customUnitID: 'unit-1',
            customUnitRateID: 'rate-1',
            subRates: [{id: 'sub-1', name: 'Meals', quantity: 1, rate: 2500}],
            attributes: {dates: {start: '2026-04-24', end: '2026-04-24'}},
        };

        it('is true when every required field is present', () => {
            expect(hasCompletePerDiemCustomUnit(completeCustomUnit)).toBe(true);
        });

        it('is false when the custom unit is undefined', () => {
            expect(hasCompletePerDiemCustomUnit(undefined)).toBe(false);
        });

        it('is false when the customUnitID is missing', () => {
            expect(hasCompletePerDiemCustomUnit({...completeCustomUnit, customUnitID: undefined})).toBe(false);
        });

        it('is false when the customUnitRateID is missing', () => {
            expect(hasCompletePerDiemCustomUnit({...completeCustomUnit, customUnitRateID: undefined})).toBe(false);
        });

        it('is false when there are no sub-rates', () => {
            expect(hasCompletePerDiemCustomUnit({...completeCustomUnit, subRates: []})).toBe(false);
        });

        it('is false when the attributes are missing', () => {
            expect(hasCompletePerDiemCustomUnit({...completeCustomUnit, attributes: undefined})).toBe(false);
        });
    });
});

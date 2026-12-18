import {renderHook} from '@testing-library/react-native';

import {NO_FIELD_ERRORS} from '@components/MoneyRequestConfirmationList/getConfirmationFieldErrors';
import type {UseConfirmationValidationParams} from '@components/MoneyRequestConfirmationList/hooks/useConfirmationValidation';
import useConfirmationValidation from '@components/MoneyRequestConfirmationList/hooks/useConfirmationValidation';

import CONST from '@src/CONST';
import type * as OnyxTypes from '@src/types/onyx';
import type {Participant} from '@src/types/onyx/IOU';
import type {CurrentUserPersonalDetails} from '@src/types/onyx/PersonalDetails';

import createRandomPolicy from '../../utils/collections/policies';
import createMock from '../../utils/createMock';

jest.mock('@hooks/useCurrencyList', () => ({
    useCurrencyListActions: () => ({
        getCurrencyDecimals: () => 2,
    }),
}));

const TRANSACTION_ID = 'txn1';
const REPORT_ID = 'report1';

const P2P_PARTICIPANT = {accountID: 2, isPolicyExpenseChat: false} as Participant;
const POLICY_EXPENSE_CHAT_PARTICIPANT = {accountID: 0, isPolicyExpenseChat: true, policyID: 'policy1'} as Participant;
const SELF_DM_PARTICIPANT = {accountID: 1, isPolicyExpenseChat: false, isSelfDM: true} as Participant;

const IOU_TYPES_WITH_STANDARD_VALIDATION = [CONST.IOU.TYPE.SUBMIT, CONST.IOU.TYPE.CREATE, CONST.IOU.TYPE.TRACK, CONST.IOU.TYPE.SPLIT, CONST.IOU.TYPE.INVOICE] as const;

type ValidationParamsOverrides = Omit<Partial<UseConfirmationValidationParams>, 'transaction'>;

function createTransactionBase(overrides: Partial<OnyxTypes.Transaction> = {}): OnyxTypes.Transaction {
    return {
        transactionID: TRANSACTION_ID,
        reportID: REPORT_ID,
        amount: 0,
        currency: 'USD',
        merchant: 'Coffee Shop',
        created: '2025-01-15',
        comment: {},
        ...overrides,
    };
}

function createManualTransaction(participants: Participant[], overrides: Partial<OnyxTypes.Transaction> = {}): OnyxTypes.Transaction {
    return createTransactionBase({
        iouRequestType: CONST.IOU.REQUEST_TYPE.MANUAL,
        participants,
        ...overrides,
    });
}

function createPolicyWithDateBoundDistanceRate(): OnyxTypes.Policy {
    return {
        ...createRandomPolicy(1),
        id: 'policy1',
        customUnits: {
            unitId: {
                customUnitID: 'unitId',
                attributes: {unit: 'mi'},
                enabled: true,
                name: 'Distance',
                rates: {
                    rate1: {
                        customUnitRateID: 'rate1',
                        enabled: true,
                        rate: 65.5,
                        startDate: '2025-01-01',
                        endDate: '2025-12-31',
                    },
                },
            },
        },
    };
}

const baseParams = {
    transaction: createTransactionBase({amount: 100, participants: [P2P_PARTICIPANT]}),
    transactionReport: undefined,
    transactionID: 'txn1',
    iouType: CONST.IOU.TYPE.SUBMIT,
    iouAmount: 100,
    iouMerchant: 'Coffee Shop',
    iouCategory: '',
    iouCurrencyCode: 'USD',
    reportOwnerAsAttendee: undefined,
    policy: undefined,
    policyTags: undefined,
    policyTagLists: [],
    policyCategories: undefined,
    selectedParticipants: [P2P_PARTICIPANT],
    currentUserPersonalDetails: {accountID: 1} as CurrentUserPersonalDetails,
    currentUserLogin: undefined,
    isEditingSplitBill: false,
    isMerchantRequired: false,
    shouldShowTax: false,
    isDistanceRequest: false,
    isDistanceRequestWithPendingRoute: false,
    isPerDiemRequest: false,
    isMovingTransactionFromTrackExpense: false,
    isTimeRequest: false,
    routeError: undefined,
    canEnterScanFieldsManually: false,
    isPolicyExpenseChat: false,
    isReadOnly: false,
    shouldShowDate: true,
    isTaxAmountEmpty: false,
    hasDateValidationError: false,
    shouldShowAttendees: true,
} satisfies UseConfirmationValidationParams;

function createValidationParamsForParticipant(
    participant: Participant,
    overrides: ValidationParamsOverrides = {},
    transactionOverrides: Partial<OnyxTypes.Transaction> = {},
): UseConfirmationValidationParams {
    const participants = transactionOverrides.participants ?? [participant];

    return {
        ...baseParams,
        ...overrides,
        selectedParticipants: overrides.selectedParticipants ?? participants,
        transaction: createManualTransaction(participants, transactionOverrides),
    };
}

describe('useConfirmationValidation', () => {
    it('blocks confirmation for an oversized description and accepts the corrected draft', () => {
        // Given a new expense with a description below the raw limit whose newlines expand beyond the HTML byte limit
        const transaction = {...baseParams.transaction, comment: {comment: `${'line\n'.repeat(119)}${'a'.repeat(384)}`}};
        const {result, rerender} = renderHook(({draft}) => useConfirmationValidation({...baseParams, transaction: draft}), {initialProps: {draft: transaction}});

        // When the user confirms the expense
        const validation = result.current.validate();

        // Then the field error blocks the submit path
        expect(validation).toEqual({isFieldError: true});
        expect(result.current.fieldErrors.description).toBe('iou.error.descriptionTooLong');

        // When the user corrects the draft to the byte boundary
        rerender({draft: {...transaction, comment: {comment: 'é'.repeat(500)}}});

        // Then confirmation is no longer blocked by the description
        expect(result.current.fieldErrors.description).toBeUndefined();
        expect(result.current.validate()).toEqual({errorKey: null});
    });

    it('returns null when routeError is set', () => {
        const {result} = renderHook(() => useConfirmationValidation({...baseParams, routeError: 'route error'}));
        expect(result.current.validate()).toBeNull();
    });

    it('returns null when transactionID is missing', () => {
        const {result} = renderHook(() => useConfirmationValidation({...baseParams, transactionID: undefined}));
        expect(result.current.validate()).toBeNull();
    });

    it('returns noParticipantSelected when participants are empty', () => {
        const {result} = renderHook(() => useConfirmationValidation({...baseParams, selectedParticipants: []}));
        expect(result.current.validate()).toEqual({errorKey: 'iou.error.noParticipantSelected'});
    });

    it('returns invalidMerchant when merchant exceeds max bytes', () => {
        // Given a merchant one byte longer than the backend accepts
        const longMerchant = 'A'.repeat(CONST.MERCHANT_NAME_MAX_BYTES + 1);
        const {result} = renderHook(() => useConfirmationValidation({...baseParams, iouMerchant: longMerchant}));

        // When the expense's field errors are computed
        // Then the merchant field blocks confirmation as invalid, since the request would be rejected
        expect(result.current.fieldErrors).toEqual({merchant: 'iou.error.invalidMerchant'});
    });

    it('returns the field errors it blocks on, so the fields show exactly what stops confirmation', () => {
        // Given a manual workspace expense with neither an amount nor a merchant
        const {result} = renderHook(() =>
            useConfirmationValidation(
                createValidationParamsForParticipant(
                    POLICY_EXPENSE_CHAT_PARTICIPANT,
                    {iouAmount: 0, iouMerchant: CONST.TRANSACTION.DEFAULT_MERCHANT, isMerchantRequired: true, isPolicyExpenseChat: true},
                    {amount: 0, isAmountSet: false, merchant: CONST.TRANSACTION.DEFAULT_MERCHANT, isMerchantSet: false},
                ),
            ),
        );

        // When its validation is read
        // Then both fields are reported, and the confirm is blocked as a field error so they show them
        expect(result.current.fieldErrors).toEqual({amount: 'common.error.fieldRequired', merchant: 'common.error.fieldRequired'});
        expect(result.current.validate()).toEqual({isFieldError: true});
    });

    it('returns invalidMerchant when merchant is not required but was explicitly set to an invalid value', () => {
        // Given an expense whose merchant is optional, but which the user typed with a value that fails validation
        const {result} = renderHook(() =>
            useConfirmationValidation({
                ...baseParams,
                iouMerchant: CONST.TRANSACTION.PARTIAL_TRANSACTION_MERCHANT,
                isMerchantRequired: false,
                transaction: createMock<OnyxTypes.Transaction>({
                    transactionID: 'txn1',
                    comment: {},
                    amount: 100,
                    merchant: CONST.TRANSACTION.PARTIAL_TRANSACTION_MERCHANT,
                    isMerchantSet: true,
                }),
            }),
        );

        // When its field errors are computed
        // Then the merchant field blocks confirmation, since an optional merchant is still checked once the user typed one
        expect(result.current.fieldErrors).toEqual({merchant: 'iou.error.invalidMerchant'});
    });

    it('returns null when merchant is not required and was not explicitly set', () => {
        // Given an expense whose merchant is optional and still holds the "(none)" placeholder the user never typed
        const {result} = renderHook(() =>
            useConfirmationValidation({
                ...baseParams,
                iouMerchant: CONST.TRANSACTION.PARTIAL_TRANSACTION_MERCHANT,
                isMerchantRequired: false,
                transaction: createMock<OnyxTypes.Transaction>({
                    transactionID: 'txn1',
                    comment: {},
                    amount: 100,
                    merchant: CONST.TRANSACTION.PARTIAL_TRANSACTION_MERCHANT,
                    isMerchantSet: false,
                }),
            }),
        );

        // When the user confirms
        // Then nothing blocks it, since an untyped placeholder in an optional field is just a blank merchant
        expect(result.current.validate()).toEqual({errorKey: null});
    });

    it('returns invalidCategoryLength when category exceeds max', () => {
        const longCategory = 'C'.repeat(CONST.API_TRANSACTION_CATEGORY_MAX_LENGTH + 1);
        const {result} = renderHook(() => useConfirmationValidation({...baseParams, iouCategory: longCategory}));
        expect(result.current.validate()).toEqual({errorKey: 'iou.error.invalidCategoryLength'});
    });

    it('returns categoryOutOfPolicy when category is disabled', () => {
        const {result} = renderHook(() =>
            useConfirmationValidation({
                ...baseParams,
                iouCategory: 'Travel',
                policyCategories: createMock<OnyxTypes.PolicyCategories>({Travel: {enabled: false, name: 'Travel'}}),
            }),
        );
        expect(result.current.validate()).toEqual({errorKey: 'violations.categoryOutOfPolicy'});
    });

    it('reports a disabled category before the attendees it needs', () => {
        // Given a workspace expense in a category that needs attendees, which the admin has since disabled
        const params = createValidationParamsForParticipant(
            POLICY_EXPENSE_CHAT_PARTICIPANT,
            {
                iouCategory: 'Meals',
                policy: createMock<OnyxTypes.Policy>({type: CONST.POLICY.TYPE.CORPORATE, isAttendeeTrackingEnabled: true}),
                policyCategories: createMock<OnyxTypes.PolicyCategories>({Meals: {name: 'Meals', enabled: false, areAttendeesRequired: true}}),
            },
            {amount: 100, isAmountSet: true, category: 'Meals'},
        );

        // When the user confirms
        const {result} = renderHook(() => useConfirmationValidation(params));

        // Then the category is reported, since the user has to change it and its attendee rule then no longer applies
        expect(result.current.validate()).toEqual({errorKey: 'violations.categoryOutOfPolicy'});
        expect(result.current.fieldErrors).toEqual({});
    });

    it('returns invalidSubrateLength for per-diem with no sub-rates', () => {
        const {result} = renderHook(() =>
            useConfirmationValidation({
                ...baseParams,
                isPerDiemRequest: true,
                transaction: createTransactionBase({amount: 100, comment: {customUnit: {customUnitRateID: 'destination1', subRates: []}}}),
            }),
        );
        expect(result.current.validate()).toEqual({errorKey: 'iou.error.invalidSubrateLength'});
    });

    it('returns fieldRequired for per-diem with no destination', () => {
        // Given a per diem expense submitted from the form before a destination was picked
        const {result} = renderHook(() =>
            useConfirmationValidation({
                ...baseParams,
                isPerDiemRequest: true,
                transaction: createTransactionBase({amount: 100, comment: {customUnit: {subRates: []}}}),
            }),
        );

        // When the form is validated
        // Then it is blocked with the error the destination row shows inline, ahead of the missing subrate
        expect(result.current.validate()).toEqual({errorKey: 'common.error.fieldRequired'});
    });

    describe('per diem move guard — moving a tracked per diem expense into a workspace', () => {
        const PER_DIEM_TRANSACTION_OVERRIDES: Partial<OnyxTypes.Transaction> = {
            amount: 5000,
            iouRequestType: CONST.IOU.REQUEST_TYPE.PER_DIEM,
            comment: {customUnit: {customUnitRateID: 'destination1', subRates: [{id: 'rate1', name: 'Breakfast', quantity: 1, rate: 5000}]}},
        };

        function createPolicyWithPerDiemEnabled(): OnyxTypes.Policy {
            return {
                ...createRandomPolicy(1),
                id: 'policy1',
                type: CONST.POLICY.TYPE.CORPORATE,
                customUnits: {
                    perDiemUnit: {
                        customUnitID: 'perDiemUnit',
                        name: CONST.CUSTOM_UNITS.NAME_PER_DIEM_INTERNATIONAL,
                        enabled: true,
                        rates: {},
                    },
                },
            };
        }

        it('returns moveExpensesError when the destination workspace cannot process per diem', () => {
            const {result} = renderHook(() =>
                useConfirmationValidation({
                    ...baseParams,
                    isPerDiemRequest: true,
                    isMovingTransactionFromTrackExpense: true,
                    policy: {...createRandomPolicy(1), id: 'policy1', type: CONST.POLICY.TYPE.SUBMIT, customUnits: {}},
                    transaction: createTransactionBase(PER_DIEM_TRANSACTION_OVERRIDES),
                }),
            );
            expect(result.current.validate()).toEqual({errorKey: 'iou.moveExpensesError'});
        });

        it('returns errorKey: null when the destination workspace has per diem enabled', () => {
            const {result} = renderHook(() =>
                useConfirmationValidation({
                    ...baseParams,
                    isPerDiemRequest: true,
                    isMovingTransactionFromTrackExpense: true,
                    policy: createPolicyWithPerDiemEnabled(),
                    transaction: createTransactionBase(PER_DIEM_TRANSACTION_OVERRIDES),
                }),
            );
            expect(result.current.validate()).toEqual({errorKey: null});
        });

        it('does not block a per diem expense that is not being moved from a tracked expense', () => {
            const {result} = renderHook(() =>
                useConfirmationValidation({
                    ...baseParams,
                    isPerDiemRequest: true,
                    isMovingTransactionFromTrackExpense: false,
                    policy: {...createRandomPolicy(1), id: 'policy1', type: CONST.POLICY.TYPE.SUBMIT, customUnits: {}},
                    transaction: createTransactionBase(PER_DIEM_TRANSACTION_OVERRIDES),
                }),
            );
            expect(result.current.validate()).toEqual({errorKey: null});
        });
    });

    it('returns distanceAmountTooLarge when distance amount exceeds max', () => {
        const {result} = renderHook(() =>
            useConfirmationValidation({
                ...baseParams,
                isDistanceRequest: true,
                iouAmount: CONST.IOU.MAX_SAFE_AMOUNT + 1,
            }),
        );
        expect(result.current.validate()).toEqual({errorKey: 'iou.error.distanceAmountTooLarge'});
    });

    it('does not block confirmation when the selected distance rate does not match the expense date', () => {
        const {result} = renderHook(() =>
            useConfirmationValidation({
                ...baseParams,
                isDistanceRequest: true,
                policy: createPolicyWithDateBoundDistanceRate(),
                transaction: createTransactionBase({
                    amount: 1000,
                    created: '2026-06-15',
                    comment: {customUnit: {customUnitRateID: 'rate1'}},
                    iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE,
                }),
            }),
        );
        expect(result.current.validate()).toEqual({errorKey: null});
    });

    it('blocks an edited split with a $0 amount on its amount field', () => {
        // Given a split being edited whose other fields are filled in while its amount is $0
        const {result} = renderHook(() =>
            useConfirmationValidation({
                ...baseParams,
                isEditingSplitBill: true,
                iouAmount: 0,
                transaction: createTransactionBase({amount: 100, merchant: 'Coffee'}),
                transactionReport: createMock<OnyxTypes.Report>({type: CONST.REPORT.TYPE.IOU}),
            }),
        );

        // When the user saves the split
        // Then the amount field blocks it, so the save scrolls to that field instead of only naming the problem in the footer
        expect(result.current.validate()).toEqual({isFieldError: true});
        expect(result.current.fieldErrors).toEqual({amount: 'common.error.enterAmount'});
    });

    it('marks an edited split as confirmed when its amount field blocks while its saved amount is still missing', () => {
        // Given a split being edited whose receipt left the amount at $0, so its required fields are still empty
        const {result} = renderHook(() =>
            useConfirmationValidation({
                ...baseParams,
                isEditingSplitBill: true,
                iouAmount: 0,
                transaction: createTransactionBase({amount: 0, merchant: 'Coffee'}),
                transactionReport: createMock<OnyxTypes.Report>({type: CONST.REPORT.TYPE.IOU}),
            }),
        );

        // When the user saves the split
        // Then the amount field blocks it and the split is marked as confirmed, so its missing-fields message shows on this same Save
        expect(result.current.validate()).toEqual({isFieldError: true, shouldSetDidConfirmSplit: true});
        expect(result.current.fieldErrors).toEqual({amount: 'common.error.enterAmount'});
    });

    it('returns errorKey: null on successful non-PAY validation', () => {
        const {result} = renderHook(() => useConfirmationValidation(baseParams));
        expect(result.current.validate()).toEqual({errorKey: null});
    });

    describe('date validation error', () => {
        it('blocks on the date field when it reports an entry it could not read', () => {
            // Given a date field holding digits that do not add up to a date, which it therefore never handed over
            // When confirmation is validated
            // Then the date field blocks it, since confirming would save the date from before the edit and discard what was typed
            const {result} = renderHook(() => useConfirmationValidation({...baseParams, hasDateValidationError: true}));
            expect(result.current.validate()).toEqual({isFieldError: true});
            expect(result.current.fieldErrors.date).toBe('common.error.dateInvalid');
        });

        it('ignores the error while the date is not shown', () => {
            // Given a flow with no date field on screen
            // When confirmation is validated
            // Then a stale error from a field the user cannot see does not block them
            const {result} = renderHook(() => useConfirmationValidation({...baseParams, hasDateValidationError: true, shouldShowDate: false}));
            expect(result.current.validate()).toEqual({errorKey: null});
        });

        it('ignores the error while the date is read only', () => {
            // Given a date the user is not allowed to edit
            // When confirmation is validated
            // Then nothing blocks them, since they have no way to correct what is being reported
            const {result} = renderHook(() => useConfirmationValidation({...baseParams, hasDateValidationError: true, isReadOnly: true}));
            expect(result.current.validate()).toEqual({errorKey: null});
        });

        it('reports a missing date ahead of an unreadable one', () => {
            // Given a date that was cleared outright while the field also reports an unreadable entry
            // When confirmation is validated
            // Then the date field's own required error wins, since the more specific thing to tell the user is that nothing is there
            const {result} = renderHook(() =>
                useConfirmationValidation({
                    ...baseParams,
                    hasDateValidationError: true,
                    transaction: createManualTransaction([P2P_PARTICIPANT], {created: '', modifiedCreated: ''}),
                }),
            );
            expect(result.current.validate()).toEqual({isFieldError: true});
            expect(result.current.fieldErrors.date).toBe('common.error.fieldRequired');
        });
    });

    it('returns fieldRequired for manual expense when amount is not set with a policy expense chat participant', () => {
        // Given a manual workspace expense whose amount the user never entered
        const {result} = renderHook(() =>
            useConfirmationValidation(
                createValidationParamsForParticipant(
                    POLICY_EXPENSE_CHAT_PARTICIPANT,
                    {
                        iouAmount: 0,
                    },
                    {isAmountSet: false},
                ),
            ),
        );

        // When its field errors are computed
        // Then the amount field blocks confirmation as required, since a manual expense can't be created without an amount
        expect(result.current.fieldErrors).toEqual({amount: 'common.error.fieldRequired'});
    });

    it('does not return fieldRequired for scan expense when amount is not set', () => {
        const {result} = renderHook(() =>
            useConfirmationValidation({
                ...baseParams,
                transaction: createTransactionBase({
                    amount: 1000,
                    iouRequestType: CONST.IOU.REQUEST_TYPE.SCAN,
                    receipt: {source: 'https://example.com/receipt.jpg'},
                }),
            }),
        );
        expect(result.current.validate()).toEqual({errorKey: null});
    });

    it('does not return fieldRequired for per diem expense when amount is not set', () => {
        const {result} = renderHook(() =>
            useConfirmationValidation({
                ...baseParams,
                isPerDiemRequest: true,
                transaction: createTransactionBase({
                    amount: 5000,
                    iouRequestType: CONST.IOU.REQUEST_TYPE.PER_DIEM,
                    comment: {customUnit: {customUnitRateID: 'destination1', subRates: [{id: 'rate1', name: 'Breakfast', quantity: 1, rate: 5000}]}},
                }),
            }),
        );
        expect(result.current.validate()).toEqual({errorKey: null});
    });

    it('returns null for PAY type without payment method', () => {
        const {result} = renderHook(() => useConfirmationValidation({...baseParams, iouType: CONST.IOU.TYPE.PAY}));
        expect(result.current.validate()).toBeNull();
    });

    it('returns errorKey: null for PAY type with payment method', () => {
        const {result} = renderHook(() => useConfirmationValidation({...baseParams, iouType: CONST.IOU.TYPE.PAY}));
        expect(result.current.validate(CONST.IOU.PAYMENT_TYPE.ELSEWHERE)).toEqual({errorKey: null});
    });

    describe('amount validation — manual expense (isAmountSet)', () => {
        const zeroAmountParams = {
            iouAmount: 0,
        };

        describe('policy expense chat participant (workspace submit/create)', () => {
            it.each(IOU_TYPES_WITH_STANDARD_VALIDATION)('returns fieldRequired for unset manual amount when iouType is %s', (iouType) => {
                // Given a manual workspace expense of this type whose amount the user never entered
                const {result} = renderHook(() =>
                    useConfirmationValidation(
                        createValidationParamsForParticipant(
                            POLICY_EXPENSE_CHAT_PARTICIPANT,
                            {
                                ...zeroAmountParams,
                                iouType,
                            },
                            {isAmountSet: false},
                        ),
                    ),
                );

                // When its field errors are computed
                // Then every type blocks on the same required amount, so the rule doesn't depend on what is being created
                expect(result.current.fieldErrors).toEqual({amount: 'common.error.fieldRequired'});
            });

            it('returns fieldRequired for PAY with unset manual amount before payment method is checked', () => {
                // Given a payment whose amount the user never entered
                const {result} = renderHook(() =>
                    useConfirmationValidation(
                        createValidationParamsForParticipant(
                            POLICY_EXPENSE_CHAT_PARTICIPANT,
                            {
                                ...zeroAmountParams,
                                iouType: CONST.IOU.TYPE.PAY,
                            },
                            {isAmountSet: false},
                        ),
                    ),
                );

                // When the user confirms, with or without a payment method
                // Then the missing amount blocks first, so picking a payment method can't send money without an amount
                expect(result.current.validate()).toEqual({isFieldError: true});
                expect(result.current.validate(CONST.IOU.PAYMENT_TYPE.ELSEWHERE)).toEqual({isFieldError: true});
                expect(result.current.fieldErrors).toEqual({amount: 'common.error.fieldRequired'});
            });

            it('returns errorKey: null when manual amount is explicitly set to zero for submit', () => {
                const {result} = renderHook(() =>
                    useConfirmationValidation(
                        createValidationParamsForParticipant(POLICY_EXPENSE_CHAT_PARTICIPANT, {...zeroAmountParams, iouType: CONST.IOU.TYPE.SUBMIT}, {amount: 0, isAmountSet: true}),
                    ),
                );
                expect(result.current.validate()).toEqual({errorKey: null});
            });

            it('returns invalidAmount when manual amount is explicitly set to zero for invoice', () => {
                // Given an invoice to a workspace where the user typed a $0 amount
                const {result} = renderHook(() =>
                    useConfirmationValidation(
                        createValidationParamsForParticipant(POLICY_EXPENSE_CHAT_PARTICIPANT, {...zeroAmountParams, iouType: CONST.IOU.TYPE.INVOICE}, {amount: 0, isAmountSet: true}),
                    ),
                );

                // When its field errors are computed
                // Then the amount field blocks confirmation as invalid, since an invoice can't be for $0 even where a $0 expense is allowed
                expect(result.current.fieldErrors).toEqual({amount: 'common.error.invalidAmount'});
            });
        });

        describe('P2P participant', () => {
            it.each([CONST.IOU.TYPE.SUBMIT, CONST.IOU.TYPE.CREATE, CONST.IOU.TYPE.PAY, CONST.IOU.TYPE.SPLIT])(
                'returns fieldRequired for unset manual amount when iouType is %s',
                (iouType) => {
                    // Given a manual expense of this type to a person, with no amount entered
                    const {result} = renderHook(() =>
                        useConfirmationValidation(
                            createValidationParamsForParticipant(
                                P2P_PARTICIPANT,
                                {
                                    ...zeroAmountParams,
                                    iouType,
                                },
                                {isAmountSet: false},
                            ),
                        ),
                    );

                    // When its field errors are computed
                    // Then the amount reads as missing, the same as for a workspace
                    expect(result.current.fieldErrors).toEqual({amount: 'common.error.fieldRequired'});
                },
            );

            it('returns errorKey: null when manual amount is explicitly set to a positive value', () => {
                const {result} = renderHook(() =>
                    useConfirmationValidation(
                        createValidationParamsForParticipant(
                            P2P_PARTICIPANT,
                            {
                                ...zeroAmountParams,
                                iouAmount: 2500,
                            },
                            {amount: 2500, isAmountSet: true},
                        ),
                    ),
                );
                expect(result.current.validate()).toEqual({errorKey: null});
            });

            it('returns invalidAmount when manual amount is explicitly set to zero', () => {
                // Given a manual expense to a person where the user typed a $0 amount
                const {result} = renderHook(() => useConfirmationValidation(createValidationParamsForParticipant(P2P_PARTICIPANT, zeroAmountParams, {amount: 0, isAmountSet: true})));

                // When its field errors are computed
                // Then the amount field blocks confirmation, since a 1:1 expense can't be $0
                expect(result.current.fieldErrors).toEqual({amount: 'common.error.invalidAmount'});
            });

            it('returns invalidAmount when manual amount is explicitly set to zero for invoice', () => {
                // Given an invoice to a person where the user typed a $0 amount
                const {result} = renderHook(() =>
                    useConfirmationValidation(createValidationParamsForParticipant(P2P_PARTICIPANT, {...zeroAmountParams, iouType: CONST.IOU.TYPE.INVOICE}, {amount: 0, isAmountSet: true})),
                );

                // When its field errors are computed
                // Then the amount field blocks confirmation as invalid, the same as any other 1:1 expense
                expect(result.current.fieldErrors).toEqual({amount: 'common.error.invalidAmount'});
            });
        });

        describe('self-DM participant', () => {
            it('returns fieldRequired for unset manual amount', () => {
                // Given a manual expense to the self DM whose amount the user never entered
                const {result} = renderHook(() => useConfirmationValidation(createValidationParamsForParticipant(SELF_DM_PARTICIPANT, zeroAmountParams, {isAmountSet: false})));

                // When its field errors are computed
                // Then the amount reads as required, like any manual expense whose amount was never entered
                expect(result.current.fieldErrors).toEqual({amount: 'common.error.fieldRequired'});
            });

            it('returns errorKey: null when manual amount is explicitly set to zero', () => {
                const {result} = renderHook(() => useConfirmationValidation(createValidationParamsForParticipant(SELF_DM_PARTICIPANT, zeroAmountParams, {amount: 0, isAmountSet: true})));
                expect(result.current.validate()).toEqual({errorKey: null});
            });
        });
    });

    describe('amount validation — P2P zero amount guard', () => {
        it('returns invalidAmount for P2P manual submit with zero amount', () => {
            // Given a manual expense submitted to a person for $0
            const {result} = renderHook(() => useConfirmationValidation(createValidationParamsForParticipant(P2P_PARTICIPANT, {iouAmount: 0}, {amount: 0, isAmountSet: true})));

            // When its field errors are computed
            // Then the $0 guard blocks confirmation on the amount field, since money can't be requested from a person for nothing
            expect(result.current.fieldErrors).toEqual({amount: 'common.error.invalidAmount'});
        });

        it('returns errorKey: null for policy expense chat participant with zero amount', () => {
            const {result} = renderHook(() =>
                useConfirmationValidation(createValidationParamsForParticipant(POLICY_EXPENSE_CHAT_PARTICIPANT, {iouAmount: 0}, {amount: 0, isAmountSet: true})),
            );
            expect(result.current.validate()).toEqual({errorKey: null});
        });

        it('returns errorKey: null for P2P scan request with zero amount', () => {
            const {result} = renderHook(() =>
                useConfirmationValidation({
                    ...baseParams,
                    iouAmount: 0,
                    transaction: createTransactionBase({
                        amount: 0,
                        iouRequestType: CONST.IOU.REQUEST_TYPE.SCAN,
                        receipt: {source: 'https://example.com/receipt.jpg'},
                        participants: [P2P_PARTICIPANT],
                    }),
                    selectedParticipants: [P2P_PARTICIPANT],
                }),
            );
            expect(result.current.validate()).toEqual({errorKey: null});
        });

        it('returns errorKey: null for P2P distance request with zero amount', () => {
            const {result} = renderHook(() =>
                useConfirmationValidation({
                    ...baseParams,
                    iouAmount: 0,
                    isDistanceRequest: true,
                    transaction: createTransactionBase({
                        amount: 0,
                        iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE,
                        participants: [P2P_PARTICIPANT],
                        comment: {type: CONST.TRANSACTION.TYPE.CUSTOM_UNIT},
                    }),
                    selectedParticipants: [P2P_PARTICIPANT],
                }),
            );
            expect(result.current.validate()).toEqual({errorKey: null});
        });

        it('returns errorKey: null for P2P time request with zero amount', () => {
            const {result} = renderHook(() =>
                useConfirmationValidation({
                    ...baseParams,
                    iouAmount: 0,
                    isTimeRequest: true,
                    transaction: createTransactionBase({
                        amount: 0,
                        iouRequestType: CONST.IOU.REQUEST_TYPE.TIME,
                        participants: [P2P_PARTICIPANT],
                        comment: {type: CONST.TRANSACTION.TYPE.TIME, units: {count: 1, rate: 0}},
                    }),
                    selectedParticipants: [P2P_PARTICIPANT],
                }),
            );
            expect(result.current.validate()).toEqual({errorKey: null});
        });
    });

    describe('amount validation — programmatic request types (scan, distance, time, per diem)', () => {
        it('does not return fieldRequired for scan expense when amount is not set', () => {
            const {result} = renderHook(() =>
                useConfirmationValidation({
                    ...baseParams,
                    transaction: createTransactionBase({
                        amount: 1000,
                        iouRequestType: CONST.IOU.REQUEST_TYPE.SCAN,
                        receipt: {source: 'https://example.com/receipt.jpg'},
                        participants: [POLICY_EXPENSE_CHAT_PARTICIPANT],
                    }),
                    selectedParticipants: [POLICY_EXPENSE_CHAT_PARTICIPANT],
                }),
            );
            expect(result.current.validate()).toEqual({errorKey: null});
        });

        it('does not return fieldRequired for distance expense when amount is not set', () => {
            const {result} = renderHook(() =>
                useConfirmationValidation({
                    ...baseParams,
                    iouAmount: 5000,
                    isDistanceRequest: true,
                    transaction: createTransactionBase({
                        amount: 5000,
                        iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE,
                        participants: [POLICY_EXPENSE_CHAT_PARTICIPANT],
                        comment: {type: CONST.TRANSACTION.TYPE.CUSTOM_UNIT},
                    }),
                    selectedParticipants: [POLICY_EXPENSE_CHAT_PARTICIPANT],
                }),
            );
            expect(result.current.validate()).toEqual({errorKey: null});
        });

        it('does not return fieldRequired for time expense when amount is not set', () => {
            const {result} = renderHook(() =>
                useConfirmationValidation({
                    ...baseParams,
                    iouAmount: 3600,
                    isTimeRequest: true,
                    transaction: createTransactionBase({
                        amount: 3600,
                        iouRequestType: CONST.IOU.REQUEST_TYPE.TIME,
                        participants: [P2P_PARTICIPANT],
                        comment: {type: CONST.TRANSACTION.TYPE.TIME, units: {count: 1, rate: 3600}},
                    }),
                    selectedParticipants: [P2P_PARTICIPANT],
                }),
            );
            expect(result.current.validate()).toEqual({errorKey: null});
        });

        it('does not return fieldRequired for per diem expense when amount is not set', () => {
            const {result} = renderHook(() =>
                useConfirmationValidation({
                    ...baseParams,
                    isPerDiemRequest: true,
                    transaction: createTransactionBase({
                        amount: 5000,
                        iouRequestType: CONST.IOU.REQUEST_TYPE.PER_DIEM,
                        participants: [POLICY_EXPENSE_CHAT_PARTICIPANT],
                        comment: {customUnit: {customUnitRateID: 'destination1', subRates: [{id: 'rate1', name: 'Breakfast', quantity: 1, rate: 5000}]}},
                    }),
                    selectedParticipants: [POLICY_EXPENSE_CHAT_PARTICIPANT],
                }),
            );
            expect(result.current.validate()).toEqual({errorKey: null});
        });

        it('returns invalidAmount when distance amount exceeds validateAmount max length', () => {
            const {result} = renderHook(() =>
                useConfirmationValidation({
                    ...baseParams,
                    isDistanceRequest: true,
                    iouAmount: 123456789012345,
                    transaction: createTransactionBase({
                        amount: 123456789012345,
                        iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE,
                        participants: [POLICY_EXPENSE_CHAT_PARTICIPANT],
                        comment: {type: CONST.TRANSACTION.TYPE.CUSTOM_UNIT},
                    }),
                }),
            );
            expect(result.current.validate()).toEqual({errorKey: 'common.error.invalidAmount'});
        });

        it('returns errorKey: null for distance request below max safe amount when route is pending', () => {
            const {result} = renderHook(() =>
                useConfirmationValidation({
                    ...baseParams,
                    isDistanceRequest: true,
                    isDistanceRequestWithPendingRoute: true,
                    iouAmount: CONST.IOU.MAX_SAFE_AMOUNT,
                    transaction: createTransactionBase({
                        amount: CONST.IOU.MAX_SAFE_AMOUNT,
                        iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE,
                        participants: [POLICY_EXPENSE_CHAT_PARTICIPANT],
                        comment: {type: CONST.TRANSACTION.TYPE.CUSTOM_UNIT},
                    }),
                }),
            );
            expect(result.current.validate()).toEqual({errorKey: null});
        });

        it('returns amountTooLargeError for time expense with an invalid amount', () => {
            const {result} = renderHook(() =>
                useConfirmationValidation({
                    ...baseParams,
                    isTimeRequest: true,
                    iouAmount: CONST.IOU.MAX_SAFE_AMOUNT + 1,
                    transaction: createTransactionBase({
                        amount: CONST.IOU.MAX_SAFE_AMOUNT + 1,
                        iouRequestType: CONST.IOU.REQUEST_TYPE.TIME,
                        participants: [P2P_PARTICIPANT],
                        comment: {type: CONST.TRANSACTION.TYPE.TIME, units: {count: 1, rate: CONST.IOU.MAX_SAFE_AMOUNT + 1}},
                    }),
                }),
            );
            expect(result.current.validate()).toEqual({errorKey: 'iou.timeTracking.amountTooLargeError'});
        });

        it('returns invalidQuantity for per diem expense with an invalid computed amount', () => {
            const {result} = renderHook(() =>
                useConfirmationValidation({
                    ...baseParams,
                    isPerDiemRequest: true,
                    transaction: createTransactionBase({
                        amount: 0,
                        iouRequestType: CONST.IOU.REQUEST_TYPE.PER_DIEM,
                        participants: [POLICY_EXPENSE_CHAT_PARTICIPANT],
                        comment: {
                            customUnit: {
                                customUnitRateID: 'destination1',
                                subRates: [{id: 'rate1', name: 'Breakfast', quantity: 100000, rate: 12345678}],
                            },
                        },
                    }),
                }),
            );
            expect(result.current.validate()).toEqual({errorKey: 'iou.error.invalidQuantity'});
        });
    });

    describe('amount validation — split bill editing', () => {
        it('asks for the amount when editing a split between people down to $0', () => {
            // Given a split between people being edited down to a $0 amount
            const splitParticipants = [P2P_PARTICIPANT, {accountID: 3, isPolicyExpenseChat: false} as Participant];
            const {result} = renderHook(() =>
                useConfirmationValidation({
                    ...baseParams,
                    isEditingSplitBill: true,
                    iouAmount: 0,
                    selectedParticipants: splitParticipants,
                    transaction: createTransactionBase({
                        amount: 100,
                        merchant: 'Coffee',
                        participants: splitParticipants,
                    }),
                    transactionReport: createMock<OnyxTypes.Report>({type: CONST.REPORT.TYPE.IOU}),
                }),
            );

            // When the user saves the split
            // Then the edited split's own amount rule flags the field, ahead of the 1:1 $0 guard, so the message matches the one shown before any save
            expect(result.current.validate()).toEqual({isFieldError: true});
            expect(result.current.fieldErrors).toEqual({amount: 'common.error.enterAmount'});
        });

        it('returns fieldRequired for split IOU type with unset manual amount and P2P participants', () => {
            // Given a split between people whose amount the user never entered
            const splitParticipants = [P2P_PARTICIPANT, {accountID: 3, isPolicyExpenseChat: false} as Participant];
            const {result} = renderHook(() =>
                useConfirmationValidation(
                    createValidationParamsForParticipant(
                        P2P_PARTICIPANT,
                        {
                            iouType: CONST.IOU.TYPE.SPLIT,
                            iouAmount: 0,
                            selectedParticipants: splitParticipants,
                        },
                        {isAmountSet: false, participants: splitParticipants},
                    ),
                ),
            );

            // When its field errors are computed
            // Then the amount reads as missing, since an amount the user never entered is checked before the 1:1 $0 guard
            expect(result.current.fieldErrors).toEqual({amount: 'common.error.fieldRequired'});
        });

        it('returns fieldRequired for split IOU type with unset manual amount and a policy expense chat participant', () => {
            // Given a workspace split whose amount the user never entered
            const {result} = renderHook(() =>
                useConfirmationValidation(
                    createValidationParamsForParticipant(
                        POLICY_EXPENSE_CHAT_PARTICIPANT,
                        {
                            iouType: CONST.IOU.TYPE.SPLIT,
                            iouAmount: 0,
                        },
                        {isAmountSet: false},
                    ),
                ),
            );

            // When its field errors are computed
            // Then the amount reads as required, like any manual expense whose amount was never entered
            expect(result.current.fieldErrors).toEqual({amount: 'common.error.fieldRequired'});
        });

        it('returns invalidAmount for split IOU type with zero amount and isAmountSet true', () => {
            // Given a split where the user typed a $0 amount
            const splitParticipants = [POLICY_EXPENSE_CHAT_PARTICIPANT, {accountID: 3, isPolicyExpenseChat: false} as Participant];
            const {result} = renderHook(() =>
                useConfirmationValidation(
                    createValidationParamsForParticipant(
                        POLICY_EXPENSE_CHAT_PARTICIPANT,
                        {
                            iouType: CONST.IOU.TYPE.SPLIT,
                            iouAmount: 0,
                            selectedParticipants: splitParticipants,
                        },
                        {amount: 0, isAmountSet: true, participants: splitParticipants},
                    ),
                ),
            );

            // When its field errors are computed
            // Then the amount field blocks confirmation, since a split of $0 has nothing to divide
            expect(result.current.fieldErrors).toEqual({amount: 'common.error.invalidAmount'});
        });

        it('asks for the amount when editing a workspace split whose typed amount is $0', () => {
            // Given a workspace split being edited after the user typed a $0 amount
            const splitParticipants = [POLICY_EXPENSE_CHAT_PARTICIPANT, {accountID: 3, isPolicyExpenseChat: false} as Participant];
            const {result} = renderHook(() =>
                useConfirmationValidation({
                    ...baseParams,
                    isEditingSplitBill: true,
                    iouAmount: 0,
                    selectedParticipants: splitParticipants,
                    transaction: createTransactionBase({
                        amount: 100,
                        isAmountSet: true,
                        merchant: 'Coffee',
                        participants: splitParticipants,
                    }),
                    transactionReport: createMock<OnyxTypes.Report>({type: CONST.REPORT.TYPE.IOU}),
                }),
            );

            // When the user saves the split
            // Then the amount field blocks it, since a split of $0 has nothing to divide
            expect(result.current.validate()).toEqual({isFieldError: true});
            expect(result.current.fieldErrors).toEqual({amount: 'common.error.enterAmount'});
        });
    });

    describe('date validation — inline required date', () => {
        it('returns fieldRequired for manual expense when the date is removed', () => {
            // Given a manual expense whose date the user cleared
            const {result} = renderHook(() => useConfirmationValidation(createValidationParamsForParticipant(POLICY_EXPENSE_CHAT_PARTICIPANT, baseParams, {created: '', isAmountSet: true})));

            // When its field errors are computed
            // Then the date field blocks confirmation as required, since an expense can't be created without a date
            expect(result.current.fieldErrors).toEqual({date: 'common.error.fieldRequired'});
        });

        it('returns fieldRequired for distance expense when the date is removed', () => {
            // Given a distance expense whose date the user cleared
            const {result} = renderHook(() =>
                useConfirmationValidation({
                    ...baseParams,
                    isDistanceRequest: true,
                    transaction: createTransactionBase({
                        amount: 1000,
                        created: '',
                        iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE,
                        participants: [POLICY_EXPENSE_CHAT_PARTICIPANT],
                        comment: {type: CONST.TRANSACTION.TYPE.CUSTOM_UNIT},
                    }),
                    selectedParticipants: [POLICY_EXPENSE_CHAT_PARTICIPANT],
                }),
            );

            // When its field errors are computed
            // Then the date field blocks confirmation, since the date also decides which distance rate applies
            expect(result.current.fieldErrors).toEqual({date: 'common.error.fieldRequired'});
        });

        it('returns fieldRequired for time expense when the date is removed', () => {
            // Given a time expense whose date the user cleared
            const {result} = renderHook(() =>
                useConfirmationValidation({
                    ...baseParams,
                    isTimeRequest: true,
                    transaction: createTransactionBase({
                        amount: 1000,
                        created: '',
                        iouRequestType: CONST.IOU.REQUEST_TYPE.TIME,
                        participants: [POLICY_EXPENSE_CHAT_PARTICIPANT],
                        comment: {type: CONST.TRANSACTION.TYPE.TIME, units: {count: 1, rate: 100}},
                    }),
                    selectedParticipants: [POLICY_EXPENSE_CHAT_PARTICIPANT],
                }),
            );

            // When its field errors are computed
            // Then the date field blocks confirmation, the same as for a manual expense
            expect(result.current.fieldErrors).toEqual({date: 'common.error.fieldRequired'});
        });

        it('returns fieldRequired for invoice when the date is removed', () => {
            // Given an invoice whose date the user cleared
            const {result} = renderHook(() =>
                useConfirmationValidation(
                    createValidationParamsForParticipant(POLICY_EXPENSE_CHAT_PARTICIPANT, {...baseParams, iouType: CONST.IOU.TYPE.INVOICE}, {created: '', isAmountSet: true}),
                ),
            );

            // When its field errors are computed
            // Then the date field blocks confirmation, so the company info step that follows is never reached without a date
            expect(result.current.fieldErrors).toEqual({date: 'common.error.fieldRequired'});
        });

        it('does not return fieldRequired when the date is present', () => {
            const {result} = renderHook(() =>
                useConfirmationValidation(createValidationParamsForParticipant(POLICY_EXPENSE_CHAT_PARTICIPANT, baseParams, {created: '2025-01-15', isAmountSet: true})),
            );
            expect(result.current.validate()).toEqual({errorKey: null});
        });

        it('does not return fieldRequired when the fields are read-only (date populated server-side)', () => {
            const {result} = renderHook(() =>
                useConfirmationValidation(createValidationParamsForParticipant(POLICY_EXPENSE_CHAT_PARTICIPANT, {...baseParams, isReadOnly: true}, {created: '', isAmountSet: true})),
            );
            expect(result.current.validate()).toEqual({errorKey: null});
        });

        it('does not return fieldRequired when the date field is not shown (pure scan flow)', () => {
            const {result} = renderHook(() =>
                useConfirmationValidation(createValidationParamsForParticipant(POLICY_EXPENSE_CHAT_PARTICIPANT, {...baseParams, shouldShowDate: false}, {created: '', isAmountSet: true})),
            );
            expect(result.current.validate()).toEqual({errorKey: null});
        });
    });

    describe('tax validation — inline tax amount', () => {
        function createTaxValidationParams(overrides: ValidationParamsOverrides = {}): UseConfirmationValidationParams {
            return createValidationParamsForParticipant(POLICY_EXPENSE_CHAT_PARTICIPANT, {shouldShowTax: true, ...overrides}, {amount: 100, isAmountSet: true});
        }

        it('blocks on the tax amount field when the inline tax amount is left empty', () => {
            // Given a workspace expense with tax whose tax amount input was emptied
            const {result} = renderHook(() => useConfirmationValidation(createTaxValidationParams({isTaxAmountEmpty: true})));

            // When the user confirms
            // Then the tax amount field itself is flagged, not the footer with wording about the expense amount
            expect(result.current.validate()).toEqual({isFieldError: true});
            expect(result.current.fieldErrors).toEqual({taxAmount: 'common.error.fieldRequired'});
        });

        it('does not block confirmation when the inline tax amount is populated', () => {
            const {result} = renderHook(() => useConfirmationValidation(createTaxValidationParams({isTaxAmountEmpty: false})));
            expect(result.current.validate()).toEqual({errorKey: null});
        });

        it('does not block distance requests, whose tax amount is not inline-editable', () => {
            const {result} = renderHook(() =>
                useConfirmationValidation({
                    ...baseParams,
                    shouldShowTax: true,
                    isTaxAmountEmpty: true,
                    isDistanceRequest: true,
                    iouAmount: 1000,
                    transaction: createTransactionBase({
                        amount: 1000,
                        iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE,
                        participants: [POLICY_EXPENSE_CHAT_PARTICIPANT],
                        comment: {type: CONST.TRANSACTION.TYPE.CUSTOM_UNIT},
                    }),
                    selectedParticipants: [POLICY_EXPENSE_CHAT_PARTICIPANT],
                }),
            );
            expect(result.current.validate()).toEqual({errorKey: null});
        });

        it('does not block when the tax section is hidden for this policy', () => {
            const {result} = renderHook(() => useConfirmationValidation(createTaxValidationParams({shouldShowTax: false, isTaxAmountEmpty: true})));
            expect(result.current.validate()).toEqual({errorKey: null});
        });

        it('reports a tax rate the workspace no longer has, rather than a limit worked out without it', () => {
            // Given a workspace expense with a $0.50 tax amount whose tax rate the workspace no longer has
            const params = createValidationParamsForParticipant(
                POLICY_EXPENSE_CHAT_PARTICIPANT,
                {shouldShowTax: true, policy: createMock<OnyxTypes.Policy>({taxRates: {taxes: {TAX_10: {name: 'Tax 10%', value: '10%'}}}})},
                {amount: 100, isAmountSet: true, taxCode: 'id_REMOVED', taxAmount: 50},
            );

            // When the user confirms
            const {result} = renderHook(() => useConfirmationValidation(params));

            // Then the rate is reported, since the tax amount can only be checked against a rate the workspace has
            expect(result.current.validate()).toEqual({errorKey: 'violations.taxOutOfPolicy'});
            expect(result.current.fieldErrors).toEqual({});
        });
    });

    describe('manually entered scan fields (amount / merchant / date)', () => {
        function createScanValidationParams(transactionOverrides: Partial<OnyxTypes.Transaction> = {}, overrides: ValidationParamsOverrides = {}): UseConfirmationValidationParams {
            return {
                ...baseParams,
                canEnterScanFieldsManually: true,
                // A workspace chat, where the merchant is one of the all-or-nothing fields
                isPolicyExpenseChat: true,
                iouAmount: 0,
                iouMerchant: CONST.TRANSACTION.PARTIAL_TRANSACTION_MERCHANT,
                ...overrides,
                transaction: createTransactionBase({
                    iouRequestType: CONST.IOU.REQUEST_TYPE.SCAN,
                    receipt: {source: 'https://example.com/receipt.jpg', state: CONST.IOU.RECEIPT_STATE.SCAN_READY},
                    merchant: CONST.TRANSACTION.PARTIAL_TRANSACTION_MERCHANT,
                    participants: [P2P_PARTICIPANT],
                    ...transactionOverrides,
                }),
            };
        }

        it('does not require anything while the user leaves the scan fields untouched', () => {
            const {result} = renderHook(() => useConfirmationValidation(createScanValidationParams()));
            expect(result.current.validate()).toEqual({errorKey: null});
        });

        it.each([
            ['merchant', {isMerchantSet: true, merchant: 'Starbucks'}, {iouMerchant: 'Starbucks'}, {amount: 'common.error.fieldRequired', date: 'common.error.fieldRequired'}],
            ['amount', {isAmountSet: true, amount: 1000}, {iouAmount: 1000}, {date: 'common.error.fieldRequired', merchant: 'common.error.fieldRequired'}],
            ['date', {isCreatedSet: true, created: '2025-01-15'}, {}, {amount: 'common.error.fieldRequired', merchant: 'common.error.fieldRequired'}],
        ])('requires the other two once the %s is entered, since the three are all-or-nothing', (_field, transactionOverrides, overrides, expectedFieldErrors) => {
            // Given a workspace scan where the user entered only this one of the amount, merchant and date
            const {result} = renderHook(() => useConfirmationValidation(createScanValidationParams(transactionOverrides, overrides)));

            // When its field errors are computed
            // Then the two blank fields are required, since entering any of them means SmartScan no longer fills them in
            expect(result.current.fieldErrors).toEqual(expectedFieldErrors);
        });

        it.each([
            ['merchant', {isAmountSet: true, amount: 1000, isCreatedSet: true, created: '2025-01-15'}, {iouAmount: 1000}],
            ['amount', {isMerchantSet: true, merchant: 'Starbucks', isCreatedSet: true, created: '2025-01-15'}, {iouMerchant: 'Starbucks'}],
            ['date', {isAmountSet: true, amount: 1000, isMerchantSet: true, merchant: 'Starbucks'}, {iouAmount: 1000, iouMerchant: 'Starbucks'}],
        ])('still blocks confirmation while only the %s is left blank', (blankField, transactionOverrides, overrides) => {
            // Given a workspace scan where the user entered two of the three fields and left this one blank
            const {result} = renderHook(() => useConfirmationValidation(createScanValidationParams(transactionOverrides, overrides)));

            // When its field errors are computed
            // Then the last blank field is still required, so a half-entered scan can't be submitted
            expect(result.current.fieldErrors).toEqual({[blankField]: 'common.error.fieldRequired'});
        });

        it('does not require the merchant when the expense goes to a chat that does not require one', () => {
            // Given a P2P scan with the amount and date entered but no merchant (#101147)
            const params = createScanValidationParams({isAmountSet: true, amount: 1000, isCreatedSet: true, created: '2025-01-15'}, {iouAmount: 1000, isPolicyExpenseChat: false});

            // When the user confirms it
            const {result} = renderHook(() => useConfirmationValidation(params));

            // Then it goes through, the same as a P2P manual expense without a merchant
            expect(result.current.validate()).toEqual({errorKey: null});
        });

        it('still requires the amount and date of a P2P scan once one of them is entered', () => {
            // Given a P2P scan with only the amount entered
            const params = createScanValidationParams({isAmountSet: true, amount: 1000}, {iouAmount: 1000, isPolicyExpenseChat: false});

            // When the confirmation renders
            const {result} = renderHook(() => useConfirmationValidation(params));

            // Then the blank date still blocks confirmation
            expect(result.current.fieldErrors).toEqual({date: 'common.error.fieldRequired'});
        });

        it('passes again once the user clears the fields back to an untouched scan', () => {
            const {result} = renderHook(() => useConfirmationValidation(createScanValidationParams({isAmountSet: false, isMerchantSet: false, isCreatedSet: false})));
            expect(result.current.validate()).toEqual({errorKey: null});
        });

        it('passes once all three fields are entered', () => {
            const {result} = renderHook(() =>
                useConfirmationValidation(
                    createScanValidationParams(
                        {isAmountSet: true, amount: 1000, isMerchantSet: true, merchant: 'Starbucks', isCreatedSet: true, created: '2025-01-15'},
                        {iouAmount: 1000, iouMerchant: 'Starbucks'},
                    ),
                ),
            );
            expect(result.current.validate()).toEqual({errorKey: null});
        });

        it('validates the entered amount the same way a manually entered one is validated', () => {
            // Given a scan to a person where the user filled in all three fields with a $0 amount
            const {result} = renderHook(() =>
                useConfirmationValidation(
                    createScanValidationParams(
                        {isAmountSet: true, amount: 0, isMerchantSet: true, merchant: 'Starbucks', isCreatedSet: true, created: '2025-01-15'},
                        {iouAmount: 0, iouMerchant: 'Starbucks'},
                    ),
                ),
            );

            // When its field errors are computed
            // Then the typed amount is rejected like a manual one, since it replaces what SmartScan would have read
            expect(result.current.fieldErrors).toEqual({amount: 'common.error.invalidAmount'});
        });

        it('blocks a negative entered amount when the expense goes to a 1:1 user', () => {
            // Given a scan addressed to a P2P recipient, where the To field is picked before the amount is entered
            const filledFields = {isAmountSet: true, amount: -1234, isMerchantSet: true, merchant: 'Starbucks', isCreatedSet: true, created: '2025-01-15'};

            // When the user fills in a negative amount
            const {result} = renderHook(() =>
                useConfirmationValidation(createScanValidationParams(filledFields, {iouType: CONST.IOU.TYPE.CREATE, iouAmount: -1234, iouMerchant: 'Starbucks'})),
            );

            // Then it is rejected, since P2P chats don't support negative amounts
            expect(result.current.fieldErrors).toEqual({amount: 'common.error.invalidAmount'});
        });

        it.each([
            ['a workspace', POLICY_EXPENSE_CHAT_PARTICIPANT],
            ['the self DM', SELF_DM_PARTICIPANT],
            ['the current user seeded before the self-DM flag is set', {accountID: 1, isPolicyExpenseChat: false} as Participant],
        ])('still allows a negative entered amount when the expense goes to %s', (_destination, participant) => {
            // Given a scan addressed to a destination that supports negative amounts
            const filledFields = {isAmountSet: true, amount: -1234, isMerchantSet: true, merchant: 'Starbucks', isCreatedSet: true, created: '2025-01-15', participants: [participant]};

            // When the user fills in a negative amount and confirms
            const {result} = renderHook(() =>
                useConfirmationValidation(
                    createScanValidationParams(filledFields, {
                        iouType: CONST.IOU.TYPE.CREATE,
                        iouAmount: -1234,
                        iouMerchant: 'Starbucks',
                        selectedParticipants: [participant],
                    }),
                ),
            );

            // Then it goes through, so only 1:1 expenses are held to the positive-amount rule
            expect(result.current.validate()).toEqual({errorKey: null});
        });

        const COMPLETE_SCAN_FIELDS = {isAmountSet: true, amount: 1000, isMerchantSet: true, merchant: 'Starbucks', isCreatedSet: true, created: '2025-01-15'};

        function createSiblingReceipt(overrides: Partial<OnyxTypes.Transaction>): OnyxTypes.Transaction {
            return createTransactionBase({
                transactionID: 'other-txn',
                iouRequestType: CONST.IOU.REQUEST_TYPE.SCAN,
                receipt: {source: 'https://example.com/receipt.jpg', state: CONST.IOU.RECEIPT_STATE.SCAN_READY},
                merchant: CONST.TRANSACTION.PARTIAL_TRANSACTION_MERCHANT,
                ...overrides,
            });
        }

        it('blocks confirmation when another receipt in a multi-scan holds a field error', () => {
            // Given a multi-scan to a person whose receipt on screen is valid while a sibling receipt holds a negative amount
            const siblingTransactions = [createSiblingReceipt({...COMPLETE_SCAN_FIELDS, amount: -1234})];
            const {result} = renderHook(() =>
                useConfirmationValidation(createScanValidationParams(COMPLETE_SCAN_FIELDS, {iouType: CONST.IOU.TYPE.CREATE, iouAmount: 1000, iouMerchant: 'Starbucks', siblingTransactions})),
            );

            // When the user confirms from the valid receipt
            // Then it is blocked, since Create would otherwise submit the invalid receipt along with this one
            expect(result.current.validate()).toEqual({isFieldError: true});
            expect(result.current.siblingFieldErrors).toEqual({transactionID: 'other-txn', fieldErrors: {amount: 'common.error.invalidAmount'}});
        });

        it('runs every check on the receipt on screen before another receipt with a field error blocks confirmation', () => {
            // Given a multi-scan whose receipt on screen is in a category the workspace turned off, while another receipt holds a typed merchant that isn't allowed
            const disabledCategories = {Meals: createMock<OnyxTypes.PolicyCategory>({name: 'Meals', enabled: false})};
            const siblingTransactions = [createSiblingReceipt({...COMPLETE_SCAN_FIELDS, merchant: CONST.TRANSACTION.PARTIAL_TRANSACTION_MERCHANT})];
            const params = createScanValidationParams(COMPLETE_SCAN_FIELDS, {
                iouAmount: 1000,
                iouMerchant: 'Starbucks',
                iouCategory: 'Meals',
                policyCategories: disabledCategories,
                siblingTransactions,
            });
            const {result, rerender} = renderHook((props: UseConfirmationValidationParams) => useConfirmationValidation(props), {initialProps: params});

            // When the user confirms from the receipt on screen
            // Then its category blocks first, so this receipt is fixed before Create moves on to the other one
            expect(result.current.validate()).toEqual({errorKey: 'violations.categoryOutOfPolicy'});

            // When the category is turned back on and the user confirms again
            rerender({...params, policyCategories: {Meals: createMock<OnyxTypes.PolicyCategory>({name: 'Meals', enabled: true})}});

            // Then the other receipt's merchant blocks confirmation, since Create submits both receipts
            expect(result.current.validate()).toEqual({isFieldError: true});
            expect(result.current.siblingFieldErrors).toEqual({transactionID: 'other-txn', fieldErrors: {merchant: 'iou.error.invalidMerchant'}});
        });

        // A Control workspace whose "Meals" category requires attendees besides the owner
        const attendeeRuleOverrides: ValidationParamsOverrides = {
            iouAmount: 1000,
            iouMerchant: 'Starbucks',
            iouCategory: 'Meals',
            policy: {...createRandomPolicy(1), type: CONST.POLICY.TYPE.CORPORATE, isAttendeeTrackingEnabled: true},
            policyCategories: {Meals: createMock<OnyxTypes.PolicyCategory>({name: 'Meals', enabled: true, areAttendeesRequired: true})},
            currentUserLogin: 'owner@example.com',
        };
        const GUEST_ATTENDEES = [{email: 'guest@example.com', displayName: 'Guest', avatarUrl: ''}];

        it('blocks on the attendees field while a category that needs attendees has none, and passes once one is added', () => {
            // Given a scan on a Control workspace in a category that requires attendees, with nobody but the owner attending
            const {result, rerender} = renderHook((props: UseConfirmationValidationParams) => useConfirmationValidation(props), {
                initialProps: createScanValidationParams({...COMPLETE_SCAN_FIELDS, category: 'Meals'}, attendeeRuleOverrides),
            });

            // When the user confirms
            // Then the attendees field is flagged, so the confirm scrolls to it instead of failing with nothing on screen
            expect(result.current.validate()).toEqual({isFieldError: true});
            expect(result.current.fieldErrors).toEqual({attendees: 'violations.missingAttendees'});

            // When a guest is added and the user confirms again
            rerender(createScanValidationParams({...COMPLETE_SCAN_FIELDS, category: 'Meals', comment: {attendees: GUEST_ATTENDEES}}, attendeeRuleOverrides));

            // Then nothing blocks, since the error is worked out from the expense's attendees
            expect(result.current.validate()).toEqual({errorKey: null});
        });

        it('blocks a split with the missing-attendees error in the footer, since a split has no attendees field', () => {
            // Given a split on a Control workspace in a category that requires attendees, with nobody but the owner attending
            const splitOverrides: ValidationParamsOverrides = {...attendeeRuleOverrides, iouType: CONST.IOU.TYPE.SPLIT, shouldShowAttendees: false};
            const {result, rerender} = renderHook((props: UseConfirmationValidationParams) => useConfirmationValidation(props), {
                initialProps: createScanValidationParams({...COMPLETE_SCAN_FIELDS, category: 'Meals'}, splitOverrides),
            });

            // When the user confirms
            // Then no field is flagged, so nothing scrolls toward a field that isn't there, and the footer says why the split is blocked
            expect(result.current.fieldErrors).toBe(NO_FIELD_ERRORS);
            expect(result.current.validate()).toEqual({errorKey: 'violations.missingAttendees'});

            // When the expense gets a guest and the user confirms again
            rerender(createScanValidationParams({...COMPLETE_SCAN_FIELDS, category: 'Meals', comment: {attendees: GUEST_ATTENDEES}}, splitOverrides));

            // Then nothing blocks
            expect(result.current.validate()).toEqual({errorKey: null});
        });

        it('requires nothing on surfaces that do not expose the scan fields (splits, test receipts)', () => {
            // Those surfaces never showed the three fields, so a flag set elsewhere must not hold them to the rule.
            const {result} = renderHook(() => useConfirmationValidation(createScanValidationParams({isAmountSet: true, amount: 1000}, {canEnterScanFieldsManually: false, iouAmount: 1000})));
            expect(result.current.validate()).toEqual({errorKey: null});
        });
    });
});

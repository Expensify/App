import {act, renderHook} from '@testing-library/react-native';

import type {ViolationFix} from '@pages/ViolationFixer/getViolationFixes';
import {VIOLATION_FIX_TYPE} from '@pages/ViolationFixer/getViolationFixes';
import useSaveAndAdvanceViolationFixerCard from '@pages/ViolationFixer/useSaveAndAdvanceViolationFixerCard';
import type {ViolationFixerDraft} from '@pages/ViolationFixer/useSaveViolationFixerDraft';
import type {ViolationFixerCardData} from '@pages/ViolationFixer/useViolationFixerCardData';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Report, Transaction, TransactionViolation} from '@src/types/onyx';

import Onyx from 'react-native-onyx';

import waitForBatchedUpdatesWithAct from '../../utils/waitForBatchedUpdatesWithAct';

const TRANSACTION_ID = '1';
const REPORT_ID = '10';
const TRANSACTION_KEY = `${ONYXKEYS.COLLECTION.TRANSACTION}${TRANSACTION_ID}` as const;
const VIOLATIONS_KEY = `${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${TRANSACTION_ID}` as const;

// The real save is the batched field edit. Here it only records the draft and runs what each test makes the save leave behind.
let mockSaveDraftEffect: () => Promise<void> = () => Promise.resolve();
const mockSaveDraft = jest.fn<Promise<void>, [ViolationFixerDraft]>(() => mockSaveDraftEffect());
jest.mock('@pages/ViolationFixer/useSaveViolationFixerDraft', () => ({
    ...jest.requireActual<Record<string, unknown>>('@pages/ViolationFixer/useSaveViolationFixerDraft'),
    __esModule: true,
    default: () => mockSaveDraft,
}));

// Which expenses still count on Home's "Review X expenses", so each test decides what the save leaves flagged.
let mockFlaggedTransactionIDs = new Set<string>();
jest.mock('@pages/home/ForYouSection/useReviewFlaggedExpenses', () => ({
    ...jest.requireActual<Record<string, unknown>>('@pages/home/ForYouSection/useReviewFlaggedExpenses'),
    __esModule: true,
    hasReviewableViolations: (transaction: Transaction | undefined) => !!transaction && mockFlaggedTransactionIDs.has(transaction.transactionID),
}));

const missingCategory: TransactionViolation = {type: CONST.VIOLATION_TYPES.VIOLATION, name: CONST.VIOLATIONS.MISSING_CATEGORY};
const duplicate: TransactionViolation = {type: CONST.VIOLATION_TYPES.VIOLATION, name: CONST.VIOLATIONS.DUPLICATED_TRANSACTION};
const categoryFix: ViolationFix = {type: VIOLATION_FIX_TYPE.CATEGORY, violations: [missingCategory]};
const DUPLICATE_TRANSACTION_ID = '2';
const duplicateFix: ViolationFix = {type: VIOLATION_FIX_TYPE.DUPLICATE, violations: [duplicate], duplicateTransactionIDs: [DUPLICATE_TRANSACTION_ID]};

function buildTransaction(transactionID: string): Transaction {
    return {transactionID, reportID: REPORT_ID, amount: 100, currency: 'USD', created: '2026-01-01', merchant: 'Cafe'};
}

const expenseReport = {reportID: REPORT_ID, type: CONST.REPORT.TYPE.EXPENSE} as Report;

function buildCardData(fixes: ViolationFix[]): ViolationFixerCardData {
    return {
        transaction: buildTransaction(TRANSACTION_ID),
        expenseReport,
        transactionThreadReport: undefined,
        iouAction: undefined,
        isIOUActionLoading: false,
        transactionThreadReportID: undefined,
        policy: undefined,
        canComment: true,
        canEditField: () => true,
        ensureThread: () => undefined,
        distanceRateOriginalPolicy: undefined,
        fixes,
        isHoldActionLoading: false,
        canEditAmount: true,
        canEditCurrency: true,
        canPickTax: true,
        canEditReceipt: true,
    };
}

function renderCard({fixes = [categoryFix], draft = {category: 'Meals'}}: {fixes?: ViolationFix[]; draft?: ViolationFixerDraft} = {}) {
    const resetDraft = jest.fn();
    const onSaved = jest.fn();
    const onSkipped = jest.fn();
    const data = buildCardData(fixes);
    const {result} = renderHook(() => useSaveAndAdvanceViolationFixerCard({transactionID: TRANSACTION_ID, data, draft, resetDraft, onSaved, onSkipped}));
    return {result, resetDraft, onSaved, onSkipped};
}

describe('useSaveAndAdvanceViolationFixerCard', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        mockSaveDraftEffect = () => Promise.resolve();
        mockFlaggedTransactionIDs = new Set();
        await act(async () => {
            await Onyx.multiSet({
                [TRANSACTION_KEY]: buildTransaction(TRANSACTION_ID),
                [VIOLATIONS_KEY]: [missingCategory],
            });
        });
        await waitForBatchedUpdatesWithAct();
    });

    afterEach(async () => {
        jest.clearAllMocks();
        await act(async () => {
            await Onyx.clear();
        });
        await waitForBatchedUpdatesWithAct();
    });

    it.each([
        {name: 'needs no review', flaggedTransactionIDs: [], expectedCallback: 'onSaved'},
        {name: 'still needs review', flaggedTransactionIDs: [TRANSACTION_ID], expectedCallback: 'onSkipped'},
    ] as const)('saves the draft and moves on through $expectedCallback when the saved expense $name', async ({flaggedTransactionIDs, expectedCallback}) => {
        // Given a card with a category picked, whose expense is or isn't still flagged after the save
        mockFlaggedTransactionIDs = new Set(flaggedTransactionIDs);
        const callbacks = renderCard();

        // When the user presses Next
        let hasLeft: boolean | undefined;
        await act(async () => {
            hasLeft = await callbacks.result.current.saveAndAdvance();
        });

        // Then the draft is saved and the card leaves, as saved only when the expense no longer counts on Home
        expect(mockSaveDraft).toHaveBeenCalledWith({category: 'Meals'});
        expect(hasLeft).toBe(true);
        expect(callbacks[expectedCallback]).toHaveBeenCalledTimes(1);
        expect(callbacks[expectedCallback === 'onSaved' ? 'onSkipped' : 'onSaved']).not.toHaveBeenCalled();
    });

    it.each([
        {name: 'a violation the save can add', addedViolation: {type: CONST.VIOLATION_TYPES.VIOLATION, name: CONST.VIOLATIONS.MISSING_TAG}, shouldStay: true},
        // A local save can't add a violation only the server sets, so it never keeps the card open
        {name: 'a violation only the server sets', addedViolation: duplicate, shouldStay: false},
    ])('keeps the card open only when the save leaves $name', async ({addedViolation, shouldStay}) => {
        // Given a save that leaves the expense with a violation it didn't have before
        mockSaveDraftEffect = () => Onyx.set(VIOLATIONS_KEY, [missingCategory, addedViolation]);
        const {result, resetDraft, onSaved, onSkipped} = renderCard();

        // When the user presses Next
        let hasLeft: boolean | undefined;
        await act(async () => {
            hasLeft = await result.current.saveAndAdvance();
        });

        // Then a new violation the user can fix keeps the card open with an empty draft, since the save already sent it
        expect(hasLeft).toBe(!shouldStay);
        expect(resetDraft).toHaveBeenCalledTimes(shouldStay ? 1 : 0);
        expect(onSaved.mock.calls.length + onSkipped.mock.calls.length).toBe(shouldStay ? 0 : 1);
    });

    it('springs the card back when the save fails', async () => {
        // Given a save that fails
        mockSaveDraftEffect = () => Promise.reject(new Error('Save failed'));
        const {result, resetDraft, onSaved, onSkipped} = renderCard();

        // When the user presses Next
        let hasLeft: boolean | undefined;
        await act(async () => {
            hasLeft = await result.current.saveAndAdvance();
        });

        // Then the card comes back with its draft, so the user can retry or ignore it
        expect(hasLeft).toBe(false);
        expect(resetDraft).not.toHaveBeenCalled();
        expect(onSaved).not.toHaveBeenCalled();
        expect(onSkipped).not.toHaveBeenCalled();
    });

    it('saves a card only once when Next is pressed again while it leaves', async () => {
        // Given a card with a category picked
        const {result, onSaved} = renderCard();

        // When the user presses Next twice before the first save finishes
        let results: boolean[] = [];
        await act(async () => {
            results = await Promise.all([result.current.saveAndAdvance(), result.current.saveAndAdvance()]);
        });

        // Then the draft is sent once and the card leaves once
        expect(mockSaveDraft).toHaveBeenCalledTimes(1);
        expect(onSaved).toHaveBeenCalledTimes(1);
        expect(results).toEqual([true, true]);
    });

    it('moves on without saving a card whose violations were fixed elsewhere', async () => {
        // Given a card whose expense was fixed on another screen, with nothing picked on the card
        const {result, onSaved} = renderCard({fixes: [], draft: {}});

        // When the user presses Next
        await act(async () => {
            await result.current.saveAndAdvance();
        });

        // Then nothing is sent and the card leaves as saved
        expect(result.current.canSave).toBe(true);
        expect(mockSaveDraft).not.toHaveBeenCalled();
        expect(onSaved).toHaveBeenCalledTimes(1);
    });

    it.each([
        {name: 'a card with a violation and nothing picked', fixes: [categoryFix], draft: {}, canSave: false},
        {name: 'a card with a violation and a value picked', fixes: [categoryFix], draft: {category: 'Meals'}, canSave: true},
        {name: 'a card whose violations were fixed elsewhere', fixes: [], draft: {}, canSave: true},
    ])('lets Next save $name: $canSave', ({fixes, draft, canSave}) => {
        // Given a card with or without violations and a draft
        // When the card renders
        const {result} = renderCard({fixes, draft});

        // Then Next is enabled only when there is something to save or nothing left to fix
        expect(result.current.canSave).toBe(canSave);
    });

    it('skips a card only once when Ignore is pressed again while it leaves', async () => {
        // Given a card with a violation
        const {result, onSaved, onSkipped} = renderCard();

        // When the user presses Ignore twice before the card has left
        await act(async () => {
            await Promise.all([result.current.ignoreAndAdvance(), result.current.ignoreAndAdvance()]);
        });

        // Then the card leaves once, as skipped, without saving its draft
        expect(onSkipped).toHaveBeenCalledTimes(1);
        expect(onSaved).not.toHaveBeenCalled();
        expect(mockSaveDraft).not.toHaveBeenCalled();
    });

    it('counts a card whose violations were fixed elsewhere as done when Ignore is pressed', async () => {
        // Given a card whose expense was fixed on another screen, so it no longer counts on Home
        const {result, onSaved, onSkipped} = renderCard({fixes: [], draft: {}});

        // When the user presses Ignore instead of Next
        await act(async () => {
            await result.current.ignoreAndAdvance();
        });

        // Then the card leaves as done, so the done page doesn't count it among the skipped ones
        expect(onSaved).toHaveBeenCalledTimes(1);
        expect(onSkipped).not.toHaveBeenCalled();
        expect(mockSaveDraft).not.toHaveBeenCalled();
    });

    it.each([
        // "Keep all" settles the other expense with this card, so the stack showed the card after it behind this one
        {name: 'with "Keep all"', draft: {shouldKeepAllDuplicates: true}, expectedPassedOverTransactionIDs: [DUPLICATE_TRANSACTION_ID]},
        {name: 'without "Keep all"', draft: {category: 'Meals'}, expectedPassedOverTransactionIDs: []},
    ])("passes over the duplicate's other expense only when the card leaves $name", async ({draft, expectedPassedOverTransactionIDs}) => {
        // Given a duplicate card whose other expense still needs review
        mockFlaggedTransactionIDs = new Set([DUPLICATE_TRANSACTION_ID]);
        await act(async () => {
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${DUPLICATE_TRANSACTION_ID}`, buildTransaction(DUPLICATE_TRANSACTION_ID));
        });
        const {result, onSaved} = renderCard({fixes: [duplicateFix, categoryFix], draft});

        // When the user presses Next
        await act(async () => {
            await result.current.saveAndAdvance();
        });

        // Then the queue is told which expenses the stack left out behind the card, so any still to do come after the next card
        expect(result.current.passedOverTransactionIDs).toEqual(expectedPassedOverTransactionIDs);
        expect(onSaved).toHaveBeenCalledWith([], expectedPassedOverTransactionIDs);
    });

    it("keeps passing over the duplicate's other expense after the save clears the duplicate on a later card", () => {
        // Given the hook mounted on an earlier card, as the step keeps it from card to card
        const callbacks = {resetDraft: jest.fn(), onSaved: jest.fn(), onSkipped: jest.fn()};
        const {result, rerender} = renderHook(
            ({transactionID, fixes}: {transactionID: string; fixes: ViolationFix[]}) =>
                useSaveAndAdvanceViolationFixerCard({transactionID, data: buildCardData(fixes), draft: {shouldKeepAllDuplicates: true}, ...callbacks}),
            {initialProps: {transactionID: '0', fixes: [categoryFix]}},
        );

        // When the duplicate card comes up with "Keep all" picked, and its save then clears the duplicate violation
        rerender({transactionID: TRANSACTION_ID, fixes: [duplicateFix]});
        rerender({transactionID: TRANSACTION_ID, fixes: []});

        // Then the other expense is still left out of the card behind, so the card that moved up stays there
        expect(result.current.passedOverTransactionIDs).toEqual([DUPLICATE_TRANSACTION_ID]);
    });
});

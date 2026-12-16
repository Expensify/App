import type {PersonalDetailsByLogin} from '@components/PersonalDetailsByLoginProvider';

import {createExpenseByType} from '@libs/actions/IOU/Duplicate';
import * as PerDiem from '@libs/actions/IOU/PerDiem';
import * as Split from '@libs/actions/IOU/Split';
import * as TrackExpense from '@libs/actions/IOU/TrackExpense';
import initOnyxDerivedValues from '@libs/actions/OnyxDerived';
import {getTransactionDetails} from '@libs/ReportUtils';

import CONST from '@src/CONST';
import IntlStore from '@src/languages/IntlStore';
import OnyxUpdateManager from '@src/libs/actions/OnyxUpdateManager';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Report} from '@src/types/onyx';
import type Transaction from '@src/types/onyx/Transaction';

import Onyx from 'react-native-onyx';

import currencyList from '../../unit/currencyList.json';
import {createRandomReport} from '../../utils/collections/reports';
import createRandomTransaction from '../../utils/collections/transaction';
import {formatPhoneNumber, getCurrencyDecimalsLocal} from '../../utils/TestHelper';
import waitForBatchedUpdates from '../../utils/waitForBatchedUpdates';

jest.mock('@libs/actions/IOU/TrackExpense', () => ({
    planRequestMoney: jest.fn(() => ({iouReport: {reportID: 'planned-iou-report-id'}, transactionID: 'planned-request-transaction-id'})),
    commitRequestMoney: jest.fn(),
    planTrackExpense: jest.fn(),
    commitTrackExpense: jest.fn(),
}));

jest.mock('@libs/actions/IOU/Split', () => ({
    planDistanceRequest: jest.fn(() => ({iouReport: null, transactionID: 'planned-distance-transaction-id'})),
    commitDistanceRequest: jest.fn(),
}));

jest.mock('@libs/actions/IOU/PerDiem', () => ({
    submitPerDiemExpense: jest.fn(),
}));

jest.mock('@src/libs/Navigation/Navigation', () => ({
    navigate: jest.fn(),
    dismissModal: jest.fn(),
    goBack: jest.fn(),
    getTopmostReportId: jest.fn(() => '123'),
    setNavigationActionToMicrotaskQueue: jest.fn(),
    isNavigationReady: jest.fn(() => Promise.resolve()),
    getReportRouteByID: jest.fn(),
    getActiveRouteWithoutParams: jest.fn(),
    getActiveRoute: jest.fn(),
    navigationRef: {getRootState: jest.fn()},
}));

jest.mock('@react-navigation/native');

const OWNER_ACCOUNT_ID = 1;
const OWNER_EMAIL = 'owner@test.com';
const OWNER_PERSONAL_DETAILS_BY_LOGINS: PersonalDetailsByLogin = {
    [OWNER_EMAIL]: {accountID: OWNER_ACCOUNT_ID, login: OWNER_EMAIL},
};
const PARTICIPANT_ACCOUNT_ID = 2;
const PARTICIPANT_EMAIL = 'participant@test.com';

OnyxUpdateManager();

describe('actions/IOU/createExpenseByType', () => {
    beforeAll(() => {
        Onyx.init({
            keys: ONYXKEYS,
            initialKeyStates: {
                [ONYXKEYS.SESSION]: {accountID: OWNER_ACCOUNT_ID, email: OWNER_EMAIL},
                [ONYXKEYS.CURRENCY_LIST]: currencyList,
            },
        });
        initOnyxDerivedValues();
        IntlStore.load(CONST.LOCALES.EN);
        return waitForBatchedUpdates();
    });

    beforeEach(() => {
        jest.clearAllMocks();
    });

    afterAll(() => Onyx.clear());

    function buildBaseTransaction(overrides: Partial<Transaction> = {}): Transaction {
        return {
            ...createRandomTransaction(1),
            transactionID: 'tx1',
            reportID: 'report1',
            amount: 5000,
            currency: CONST.CURRENCY.USD,
            merchant: 'Acme Corp',
            comment: {comment: 'Test expense'},
            ...overrides,
        };
    }

    function buildBaseReport(overrides: Partial<Report> = {}): Report {
        return {
            ...createRandomReport(1, undefined),
            reportID: 'report1',
            type: CONST.REPORT.TYPE.EXPENSE,
            ...overrides,
        };
    }

    function buildBaseParams(transactionOverrides: Partial<Transaction> = {}) {
        const transaction = buildBaseTransaction(transactionOverrides);
        const transactionDetails = getTransactionDetails(transaction);
        const report = buildBaseReport();

        const params = {
            personalDetailsByLogins: OWNER_PERSONAL_DETAILS_BY_LOGINS,
            report,
            participantParams: {
                payeeEmail: OWNER_EMAIL,
                payeeAccountID: OWNER_ACCOUNT_ID,
                participant: {login: PARTICIPANT_EMAIL, accountID: PARTICIPANT_ACCOUNT_ID},
            },
            transactionParams: {
                amount: transaction.amount,
                currency: transaction.currency,
                created: transaction.created ?? '',
                merchant: transaction.merchant ?? '',
                comment: transaction.comment?.comment ?? '',
                attendees: [],
            },
            shouldGenerateTransactionThreadReport: true,
            isASAPSubmitBetaEnabled: false,
            currentUserAccountIDParam: OWNER_ACCOUNT_ID,
            currentUserEmailParam: OWNER_EMAIL,
            transactionViolations: {},
            quickAction: undefined,
            policyRecentlyUsedCurrencies: [],
            existingTransactionDraft: undefined,
            draftTransactionIDs: [],
            isSelfTourViewed: false,
            conciergeChat: undefined,
            personalDetails: {},
            delegateAccountID: undefined,
            isTrackIntentUser: undefined,
            formatPhoneNumber,
            getCurrencyDecimals: getCurrencyDecimalsLocal,
            rules: undefined,
            isVendorMatchingBetaEnabled: false,
        };

        return {transaction, transactionDetails, params};
    }

    function callCreateExpenseByType(
        overrides: Partial<Parameters<typeof createExpenseByType>[0]> & Pick<Parameters<typeof createExpenseByType>[0], 'transactionType' | 'params' | 'transaction' | 'transactionDetails'>,
    ) {
        return createExpenseByType({
            waypoints: undefined,
            participants: [],
            policyRecentlyUsedCurrencies: [],
            quickAction: undefined,
            personalDetails: {},
            recentWaypoints: undefined,
            isTrackIntentUser: undefined,
            formatPhoneNumber: (phoneNumber: string) => phoneNumber,
            participantsPolicyTags: {},
            policyTags: {},
            rules: undefined,
            policyDraft: undefined,
            optimisticTransactionDraft: undefined,
            ...overrides,
        });
    }

    function getLastDistanceRequestParams() {
        const distanceParams = jest.mocked(Split.planDistanceRequest).mock.calls.at(0)?.at(0);
        if (!distanceParams) {
            throw new Error('planDistanceRequest was not called');
        }
        return distanceParams;
    }

    function getLastPerDiemParams() {
        // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion
        const [perDiemParams] = (PerDiem.submitPerDiemExpense as jest.Mock).mock.calls.at(0) as [Parameters<typeof PerDiem.submitPerDiemExpense>[0]];
        return perDiemParams;
    }

    describe('default expense type', () => {
        it('plans and commits a request for CASH type, and returns the planned IOU report and transaction ID', () => {
            // Given a cash expense to duplicate
            const {transaction, transactionDetails, params} = buildBaseParams();

            // When the duplicate path routes it by its transaction type
            const result = callCreateExpenseByType({
                transactionType: CONST.SEARCH.TRANSACTION_TYPE.CASH,
                params,
                transaction,
                transactionDetails,
                participants: [{login: PARTICIPANT_EMAIL, accountID: PARTICIPANT_ACCOUNT_ID}],
            });

            // Then the plan it builds is the one it writes, and its IOU report and transaction ID come back so the batch can add the next expense to that report
            const plan: unknown = jest.mocked(TrackExpense.planRequestMoney).mock.results.at(0)?.value;
            expect(TrackExpense.planRequestMoney).toHaveBeenCalledTimes(1);
            expect(TrackExpense.commitRequestMoney).toHaveBeenCalledWith(plan);
            expect(result?.iouReport?.reportID).toBe('planned-iou-report-id');
            expect(result?.transactionID).toBe('planned-request-transaction-id');
            expect(Split.planDistanceRequest).not.toHaveBeenCalled();
            expect(PerDiem.submitPerDiemExpense).not.toHaveBeenCalled();
        });

        it('writes and returns nothing when the request cannot be planned', () => {
            // Given a cash expense whose plan is refused, as for a SUBMIT with no tracked expense to move
            const {transaction, transactionDetails, params} = buildBaseParams();
            jest.mocked(TrackExpense.planRequestMoney).mockReturnValueOnce(undefined);

            // When the duplicate path routes it by its transaction type
            const result = callCreateExpenseByType({
                transactionType: CONST.SEARCH.TRANSACTION_TYPE.CASH,
                params,
                transaction,
                transactionDetails,
            });

            // Then nothing is committed and no report comes back, so the batch does not add the next expense to a report that was never written
            expect(TrackExpense.commitRequestMoney).not.toHaveBeenCalled();
            expect(result).toBeUndefined();
        });

        it('passes the original params through unchanged to planRequestMoney', () => {
            // Given a cash expense whose params the duplicate path already built
            const {transaction, transactionDetails, params} = buildBaseParams();

            // When the duplicate path routes it by its transaction type
            callCreateExpenseByType({
                transactionType: CONST.SEARCH.TRANSACTION_TYPE.CASH,
                params,
                transaction,
                transactionDetails,
            });

            // Then the planner gets those params as they are, since only the distance and per diem branches reshape them
            expect(TrackExpense.planRequestMoney).toHaveBeenCalledWith(params);
        });

        it('plans a request for an unrecognized transaction type (fallthrough default)', () => {
            // Given an expense whose transaction type none of the branches names
            const {transaction, transactionDetails, params} = buildBaseParams();

            // When the duplicate path routes it by its transaction type
            callCreateExpenseByType({
                transactionType: 'unknownType',
                params,
                transaction,
                transactionDetails,
            });

            // Then it is duplicated as a regular expense, so an unknown type still produces a copy instead of being dropped
            expect(TrackExpense.planRequestMoney).toHaveBeenCalledTimes(1);
            expect(Split.planDistanceRequest).not.toHaveBeenCalled();
            expect(PerDiem.submitPerDiemExpense).not.toHaveBeenCalled();
        });
    });

    describe('distance expense type', () => {
        const waypoints = {
            waypoint0: {lat: 37.7749, lng: -122.4194, address: 'San Francisco, CA'},
            waypoint1: {lat: 34.0522, lng: -118.2437, address: 'Los Angeles, CA'},
        };

        it('plans and commits a distance request for DISTANCE type, and returns the planned transaction ID', () => {
            // Given a distance expense to duplicate
            const {transaction, transactionDetails, params} = buildBaseParams({
                comment: {comment: 'road trip', customUnit: {distanceUnit: 'mi'}},
            });

            // When the duplicate path routes it by its transaction type
            const result = callCreateExpenseByType({
                transactionType: CONST.SEARCH.TRANSACTION_TYPE.DISTANCE,
                params,
                transaction,
                transactionDetails,
                waypoints,
                participants: [{login: PARTICIPANT_EMAIL, accountID: PARTICIPANT_ACCOUNT_ID}],
            });

            // Then the plan it builds is the one it writes, and its transaction ID comes back for the growl
            const plan: unknown = jest.mocked(Split.planDistanceRequest).mock.results.at(0)?.value;
            expect(Split.planDistanceRequest).toHaveBeenCalledTimes(1);
            expect(Split.commitDistanceRequest).toHaveBeenCalledWith(plan);
            expect(result?.transactionID).toBe('planned-distance-transaction-id');
            expect(TrackExpense.planRequestMoney).not.toHaveBeenCalled();
            expect(PerDiem.submitPerDiemExpense).not.toHaveBeenCalled();
        });

        it('plans the distance request with the given optimistic transaction draft, not the draft in the request params', () => {
            // Given a distance expense to duplicate, the draft at the optimistic transaction ID, and request params carrying the draft of a tracked expense
            const {transaction, transactionDetails, params} = buildBaseParams({comment: {comment: 'road trip', customUnit: {distanceUnit: 'mi'}}});
            const optimisticTransactionDraft = buildBaseTransaction({transactionID: CONST.IOU.OPTIMISTIC_TRANSACTION_ID});
            const trackedExpenseDraft = buildBaseTransaction({transactionID: 'tracked-expense-draft'});

            // When the duplicate path routes it by its transaction type
            callCreateExpenseByType({
                transactionType: CONST.SEARCH.TRANSACTION_TYPE.DISTANCE,
                params: {...params, existingTransactionDraft: trackedExpenseDraft},
                transaction,
                transactionDetails,
                waypoints,
                participants: [{login: PARTICIPANT_EMAIL, accountID: PARTICIPANT_ACCOUNT_ID}],
                optimisticTransactionDraft,
            });

            // Then the distance request is planned with the optimistic transaction draft
            expect(getLastDistanceRequestParams().existingTransactionDraft).toBe(optimisticTransactionDraft);
        });

        it('sets created to empty string on the existingTransaction', () => {
            const {transaction, transactionDetails, params} = buildBaseParams();

            callCreateExpenseByType({
                transactionType: CONST.SEARCH.TRANSACTION_TYPE.DISTANCE,
                params,
                transaction,
                transactionDetails,
                waypoints,
            });

            const distanceParams = getLastDistanceRequestParams();
            expect(distanceParams.existingTransaction?.created).toBe('');
        });

        it('passes waypoints into existingTransaction.comment.waypoints', () => {
            const {transaction, transactionDetails, params} = buildBaseParams();

            callCreateExpenseByType({
                transactionType: CONST.SEARCH.TRANSACTION_TYPE.DISTANCE,
                params,
                transaction,
                transactionDetails,
                waypoints,
            });

            const distanceParams = getLastDistanceRequestParams();
            expect(distanceParams.existingTransaction?.comment?.waypoints).toEqual(waypoints);
        });

        it('sets transactionParams.validWaypoints from waypoints', () => {
            const {transaction, transactionDetails, params} = buildBaseParams();

            callCreateExpenseByType({
                transactionType: CONST.SEARCH.TRANSACTION_TYPE.DISTANCE,
                params,
                transaction,
                transactionDetails,
                waypoints,
            });

            const distanceParams = getLastDistanceRequestParams();
            expect(distanceParams.transactionParams.validWaypoints).toEqual(waypoints);
        });

        it('strips hold and originalTransactionID from existingTransaction.comment', () => {
            const {transaction, transactionDetails, params} = buildBaseParams({
                comment: {comment: 'held trip', hold: 'someHold', originalTransactionID: 'origTx'},
            });

            callCreateExpenseByType({
                transactionType: CONST.SEARCH.TRANSACTION_TYPE.DISTANCE,
                params,
                transaction,
                transactionDetails,
                waypoints,
            });

            const distanceParams = getLastDistanceRequestParams();
            expect(distanceParams.existingTransaction?.comment?.hold).toBeUndefined();
            expect(distanceParams.existingTransaction?.comment?.originalTransactionID).toBeUndefined();
        });
    });

    describe('per diem expense type', () => {
        const customUnit = {
            customUnitID: 'cu1',
            customUnitRateID: 'rate1',
            quantity: 3,
        };

        it('calls submitPerDiemExpense for PER_DIEM type', () => {
            const {transaction, transactionDetails, params} = buildBaseParams({
                comment: {comment: 'conference', customUnit},
            });

            callCreateExpenseByType({
                transactionType: CONST.SEARCH.TRANSACTION_TYPE.PER_DIEM,
                params,
                transaction,
                transactionDetails,
                participants: [{login: PARTICIPANT_EMAIL, accountID: PARTICIPANT_ACCOUNT_ID}],
            });

            expect(PerDiem.submitPerDiemExpense).toHaveBeenCalledTimes(1);
            expect(TrackExpense.planRequestMoney).not.toHaveBeenCalled();
            expect(Split.planDistanceRequest).not.toHaveBeenCalled();
        });

        it('always sets hasViolations to false', () => {
            const {transaction, transactionDetails, params} = buildBaseParams({
                comment: {comment: 'days away', customUnit},
            });

            callCreateExpenseByType({
                transactionType: CONST.SEARCH.TRANSACTION_TYPE.PER_DIEM,
                params,
                transaction,
                transactionDetails,
            });

            const perDiemParams = getLastPerDiemParams();
            expect(perDiemParams.hasViolations).toBe(false);
        });

        it('forwards customUnit from transaction.comment to transactionParams', () => {
            const {transaction, transactionDetails, params} = buildBaseParams({
                comment: {comment: 'offsite', customUnit},
            });

            callCreateExpenseByType({
                transactionType: CONST.SEARCH.TRANSACTION_TYPE.PER_DIEM,
                params,
                transaction,
                transactionDetails,
            });

            const perDiemParams = getLastPerDiemParams();
            expect(perDiemParams.transactionParams.customUnit).toEqual(customUnit);
        });

        it('uses raw comment (not html-parsed) in transactionParams', () => {
            const rawComment = 'Team offsite <b>Berlin</b>';
            const {transaction, transactionDetails, params} = buildBaseParams({
                comment: {comment: rawComment, customUnit},
            });

            callCreateExpenseByType({
                transactionType: CONST.SEARCH.TRANSACTION_TYPE.PER_DIEM,
                params,
                transaction,
                transactionDetails,
            });

            const perDiemParams = getLastPerDiemParams();
            // transactionDetails.comment comes from getDescription which returns the raw comment field
            expect(perDiemParams.transactionParams.comment).toBe(transactionDetails?.comment);
        });

        it('defaults customUnit to empty object when transaction.comment.customUnit is missing', () => {
            const {transaction, transactionDetails, params} = buildBaseParams({
                comment: {comment: 'no custom unit'},
            });

            callCreateExpenseByType({
                transactionType: CONST.SEARCH.TRANSACTION_TYPE.PER_DIEM,
                params,
                transaction,
                transactionDetails,
            });

            const perDiemParams = getLastPerDiemParams();
            expect(perDiemParams.transactionParams.customUnit).toEqual({});
        });

        it('forwards the policyTags param through to submitPerDiemExpense', () => {
            const {transaction, transactionDetails, params} = buildBaseParams({
                comment: {comment: 'conference', customUnit},
            });
            const policyTags = {tagList: {name: 'tagList', required: false, tags: {}, orderWeight: 0}};

            callCreateExpenseByType({
                transactionType: CONST.SEARCH.TRANSACTION_TYPE.PER_DIEM,
                params,
                transaction,
                transactionDetails,
                policyTags,
            });

            const perDiemParams = getLastPerDiemParams();
            expect(perDiemParams.policyTags).toBe(policyTags);
        });
    });
});

import type {PersonalDetailsByLogin} from '@components/PersonalDetailsByLoginProvider';

import {commitDuplicateExpense, planExpenseByType} from '@libs/actions/IOU/Duplicate';
import * as PerDiem from '@libs/actions/IOU/PerDiem';
import * as Split from '@libs/actions/IOU/Split';
import * as TrackExpense from '@libs/actions/IOU/TrackExpense';
import initOnyxDerivedValues from '@libs/actions/OnyxDerived';
import {WRITE_COMMANDS} from '@libs/API/types';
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
import createMock from '../../utils/createMock';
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
    planPerDiemExpense: jest.fn(() => ({iouReport: {reportID: 'planned-per-diem-report-id'}, transactionID: 'planned-per-diem-transaction-id'})),
    commitPerDiemExpense: jest.fn(),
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

describe('actions/IOU/planExpenseByType', () => {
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
            currentUserPersonalDetails: {accountID: OWNER_ACCOUNT_ID, login: OWNER_EMAIL},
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

    function callPlanExpenseByType(
        overrides: Partial<Parameters<typeof planExpenseByType>[0]> & Pick<Parameters<typeof planExpenseByType>[0], 'transactionType' | 'params' | 'transaction' | 'transactionDetails'>,
    ) {
        return planExpenseByType({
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
        const [perDiemParams] = (PerDiem.planPerDiemExpense as jest.Mock).mock.calls.at(0) as [Parameters<typeof PerDiem.planPerDiemExpense>[0]];
        return perDiemParams;
    }

    describe('default expense type', () => {
        it('plans a request for CASH type without committing it', () => {
            // Given a cash expense to duplicate
            const {transaction, transactionDetails, params} = buildBaseParams();

            // When the duplicate path routes it by its transaction type
            const result = callPlanExpenseByType({
                transactionType: CONST.SEARCH.TRANSACTION_TYPE.CASH,
                params,
                transaction,
                transactionDetails,
                participants: [{login: PARTICIPANT_EMAIL, accountID: PARTICIPANT_ACCOUNT_ID}],
            });

            // Then the plan comes back with the command that writes it, and the write itself is left to the caller
            const plan: unknown = jest.mocked(TrackExpense.planRequestMoney).mock.results.at(0)?.value;
            expect(TrackExpense.planRequestMoney).toHaveBeenCalledTimes(1);
            expect(result).toEqual({command: WRITE_COMMANDS.REQUEST_MONEY, plan});
            expect(TrackExpense.commitRequestMoney).not.toHaveBeenCalled();
            expect(Split.planDistanceRequest).not.toHaveBeenCalled();
            expect(PerDiem.planPerDiemExpense).not.toHaveBeenCalled();
        });

        it('returns undefined when the request cannot be planned', () => {
            // Given a cash expense whose plan is refused, as for a SUBMIT with no tracked expense to move
            const {transaction, transactionDetails, params} = buildBaseParams();
            jest.mocked(TrackExpense.planRequestMoney).mockReturnValueOnce(undefined);

            // When the duplicate path routes it by its transaction type
            const result = callPlanExpenseByType({
                transactionType: CONST.SEARCH.TRANSACTION_TYPE.CASH,
                params,
                transaction,
                transactionDetails,
            });

            // Then there is nothing to commit, so a batch does not add the next expense to a report that was never written
            expect(result).toBeUndefined();
        });

        it('passes the original params through unchanged to planRequestMoney', () => {
            // Given a cash expense whose params the duplicate path already built
            const {transaction, transactionDetails, params} = buildBaseParams();

            // When the duplicate path routes it by its transaction type
            callPlanExpenseByType({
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
            callPlanExpenseByType({
                transactionType: 'unknownType',
                params,
                transaction,
                transactionDetails,
            });

            // Then it is duplicated as a regular expense, so an unknown type still produces a copy instead of being dropped
            expect(TrackExpense.planRequestMoney).toHaveBeenCalledTimes(1);
            expect(Split.planDistanceRequest).not.toHaveBeenCalled();
            expect(PerDiem.planPerDiemExpense).not.toHaveBeenCalled();
        });
    });

    describe('distance expense type', () => {
        const waypoints = {
            waypoint0: {lat: 37.7749, lng: -122.4194, address: 'San Francisco, CA'},
            waypoint1: {lat: 34.0522, lng: -118.2437, address: 'Los Angeles, CA'},
        };

        it('plans a distance request for DISTANCE type without committing it', () => {
            // Given a distance expense to duplicate
            const {transaction, transactionDetails, params} = buildBaseParams({
                comment: {comment: 'road trip', customUnit: {distanceUnit: 'mi'}},
            });

            // When the duplicate path routes it by its transaction type
            const result = callPlanExpenseByType({
                transactionType: CONST.SEARCH.TRANSACTION_TYPE.DISTANCE,
                params,
                transaction,
                transactionDetails,
                waypoints,
                participants: [{login: PARTICIPANT_EMAIL, accountID: PARTICIPANT_ACCOUNT_ID}],
            });

            // Then the plan comes back with the command that writes it, and the write itself is left to the caller
            const plan: unknown = jest.mocked(Split.planDistanceRequest).mock.results.at(0)?.value;
            expect(Split.planDistanceRequest).toHaveBeenCalledTimes(1);
            expect(result).toEqual({command: WRITE_COMMANDS.CREATE_DISTANCE_REQUEST, plan});
            expect(Split.commitDistanceRequest).not.toHaveBeenCalled();
            expect(TrackExpense.planRequestMoney).not.toHaveBeenCalled();
            expect(PerDiem.planPerDiemExpense).not.toHaveBeenCalled();
        });

        it('plans the distance request with the given optimistic transaction draft, not the draft in the request params', () => {
            // Given a distance expense to duplicate, the draft at the optimistic transaction ID, and request params carrying the draft of a tracked expense
            const {transaction, transactionDetails, params} = buildBaseParams({comment: {comment: 'road trip', customUnit: {distanceUnit: 'mi'}}});
            const optimisticTransactionDraft = buildBaseTransaction({transactionID: CONST.IOU.OPTIMISTIC_TRANSACTION_ID});
            const trackedExpenseDraft = buildBaseTransaction({transactionID: 'tracked-expense-draft'});

            // When the duplicate path routes it by its transaction type
            callPlanExpenseByType({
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
            // Given a distance expense that has a date of its own
            const {transaction, transactionDetails, params} = buildBaseParams();

            // When the duplicate path routes it by its transaction type
            callPlanExpenseByType({
                transactionType: CONST.SEARCH.TRANSACTION_TYPE.DISTANCE,
                params,
                transaction,
                transactionDetails,
                waypoints,
            });

            // Then the existing transaction does not carry the date of the original, because the date of the copy comes from the request params
            const distanceParams = getLastDistanceRequestParams();
            expect(distanceParams.existingTransaction?.created).toBe('');
        });

        it('passes waypoints into existingTransaction.comment.waypoints', () => {
            // Given a distance expense whose waypoints are passed next to it
            const {transaction, transactionDetails, params} = buildBaseParams();

            // When the duplicate path routes it by its transaction type
            callPlanExpenseByType({
                transactionType: CONST.SEARCH.TRANSACTION_TYPE.DISTANCE,
                params,
                transaction,
                transactionDetails,
                waypoints,
            });

            // Then they are set on the existing transaction, so it describes the same route as the request
            const distanceParams = getLastDistanceRequestParams();
            expect(distanceParams.existingTransaction?.comment?.waypoints).toEqual(waypoints);
        });

        it('sets transactionParams.validWaypoints from waypoints', () => {
            // Given a distance expense whose waypoints are passed next to it
            const {transaction, transactionDetails, params} = buildBaseParams();

            // When the duplicate path routes it by its transaction type
            callPlanExpenseByType({
                transactionType: CONST.SEARCH.TRANSACTION_TYPE.DISTANCE,
                params,
                transaction,
                transactionDetails,
                waypoints,
            });

            // Then the request carries them as valid waypoints, which is where the server reads the route of the copy
            const distanceParams = getLastDistanceRequestParams();
            expect(distanceParams.transactionParams.validWaypoints).toEqual(waypoints);
        });

        it('strips hold and originalTransactionID from existingTransaction.comment', () => {
            // Given a distance expense that is on hold and was split from another expense
            const {transaction, transactionDetails, params} = buildBaseParams({
                comment: {comment: 'held trip', hold: 'someHold', originalTransactionID: 'origTx'},
            });

            // When the duplicate path routes it by its transaction type
            callPlanExpenseByType({
                transactionType: CONST.SEARCH.TRANSACTION_TYPE.DISTANCE,
                params,
                transaction,
                transactionDetails,
                waypoints,
            });

            // Then neither carries over, because the copy is a new expense that nobody held or split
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

        it('plans a per diem expense for PER_DIEM type without committing it', () => {
            // Given a per diem expense to duplicate
            const {transaction, transactionDetails, params} = buildBaseParams({
                comment: {comment: 'conference', customUnit},
            });

            // When the duplicate path routes it by its transaction type
            const result = callPlanExpenseByType({
                transactionType: CONST.SEARCH.TRANSACTION_TYPE.PER_DIEM,
                params,
                transaction,
                transactionDetails,
                participants: [{login: PARTICIPANT_EMAIL, accountID: PARTICIPANT_ACCOUNT_ID}],
            });

            // Then the plan comes back with the command that writes it, and the write itself is left to the caller
            const plan: unknown = jest.mocked(PerDiem.planPerDiemExpense).mock.results.at(0)?.value;
            expect(PerDiem.planPerDiemExpense).toHaveBeenCalledTimes(1);
            expect(result).toEqual({command: WRITE_COMMANDS.CREATE_PER_DIEM_REQUEST, plan});
            expect(PerDiem.commitPerDiemExpense).not.toHaveBeenCalled();
            expect(TrackExpense.planRequestMoney).not.toHaveBeenCalled();
            expect(Split.planDistanceRequest).not.toHaveBeenCalled();
        });

        it('returns undefined when the per diem expense cannot be planned', () => {
            // Given a per diem expense whose plan is refused, as when its custom unit is incomplete
            const {transaction, transactionDetails, params} = buildBaseParams({
                comment: {comment: 'conference', customUnit},
            });
            jest.mocked(PerDiem.planPerDiemExpense).mockReturnValueOnce(undefined);

            // When the duplicate path routes it by its transaction type
            const result = callPlanExpenseByType({
                transactionType: CONST.SEARCH.TRANSACTION_TYPE.PER_DIEM,
                params,
                transaction,
                transactionDetails,
            });

            // Then there is nothing to commit, so a batch does not add the next expense to a report that was never written
            expect(result).toBeUndefined();
        });

        it('always sets hasViolations to false', () => {
            // Given a per diem expense to duplicate
            const {transaction, transactionDetails, params} = buildBaseParams({
                comment: {comment: 'days away', customUnit},
            });

            // When the duplicate path routes it by its transaction type
            callPlanExpenseByType({
                transactionType: CONST.SEARCH.TRANSACTION_TYPE.PER_DIEM,
                params,
                transaction,
                transactionDetails,
            });

            // Then it is planned as having none, because violations belong to the original and the copy has not been checked yet
            const perDiemParams = getLastPerDiemParams();
            expect(perDiemParams.hasViolations).toBe(false);
        });

        it('forwards customUnit from transaction.comment to transactionParams', () => {
            // Given a per diem expense whose destination and rate are saved in its custom unit
            const {transaction, transactionDetails, params} = buildBaseParams({
                comment: {comment: 'offsite', customUnit},
            });

            // When the duplicate path routes it by its transaction type
            callPlanExpenseByType({
                transactionType: CONST.SEARCH.TRANSACTION_TYPE.PER_DIEM,
                params,
                transaction,
                transactionDetails,
            });

            // Then the planner gets that custom unit, since the amount of the copy is worked out from it
            const perDiemParams = getLastPerDiemParams();
            expect(perDiemParams.transactionParams.customUnit).toEqual(customUnit);
        });

        it('uses raw comment (not html-parsed) in transactionParams', () => {
            // Given a per diem expense whose description has HTML in it
            const rawComment = 'Team offsite <b>Berlin</b>';
            const {transaction, transactionDetails, params} = buildBaseParams({
                comment: {comment: rawComment, customUnit},
            });

            // When the duplicate path routes it by its transaction type
            callPlanExpenseByType({
                transactionType: CONST.SEARCH.TRANSACTION_TYPE.PER_DIEM,
                params,
                transaction,
                transactionDetails,
            });

            // Then the description is passed as it was saved, unlike a distance copy, whose description is converted to Markdown first
            const perDiemParams = getLastPerDiemParams();
            expect(perDiemParams.transactionParams.comment).toBe(transactionDetails?.comment);
        });

        it('defaults customUnit to empty object when transaction.comment.customUnit is missing', () => {
            // Given a per diem expense that was saved without a custom unit
            const {transaction, transactionDetails, params} = buildBaseParams({
                comment: {comment: 'no custom unit'},
            });

            // When the duplicate path routes it by its transaction type
            callPlanExpenseByType({
                transactionType: CONST.SEARCH.TRANSACTION_TYPE.PER_DIEM,
                params,
                transaction,
                transactionDetails,
            });

            // Then the planner gets an empty one, which it refuses as incomplete instead of crashing on a missing value
            const perDiemParams = getLastPerDiemParams();
            expect(perDiemParams.transactionParams.customUnit).toEqual({});
        });

        it('forwards the policyTags param through to planPerDiemExpense', () => {
            // Given a per diem expense to duplicate and the tags of the target workspace
            const {transaction, transactionDetails, params} = buildBaseParams({
                comment: {comment: 'conference', customUnit},
            });
            const policyTags = {tagList: {name: 'tagList', required: false, tags: {}, orderWeight: 0}};

            // When the duplicate path routes it by its transaction type
            callPlanExpenseByType({
                transactionType: CONST.SEARCH.TRANSACTION_TYPE.PER_DIEM,
                params,
                transaction,
                transactionDetails,
                policyTags,
            });

            // Then the planner gets those tags, because the only workspace tags it knows are the ones it is given
            const perDiemParams = getLastPerDiemParams();
            expect(perDiemParams.policyTags).toBe(policyTags);
        });
    });

    describe('commitDuplicateExpense', () => {
        const COMMITTERS = [Split.commitDistanceRequest, PerDiem.commitPerDiemExpense, TrackExpense.commitRequestMoney, TrackExpense.commitTrackExpense];
        const cases: Array<{duplicate: Parameters<typeof commitDuplicateExpense>[0]; expectedCommitter: unknown}> = [
            {
                duplicate: {command: WRITE_COMMANDS.CREATE_DISTANCE_REQUEST, plan: createMock<ReturnType<typeof Split.planDistanceRequest>>({transactionID: 'distance'})},
                expectedCommitter: Split.commitDistanceRequest,
            },
            {
                duplicate: {command: WRITE_COMMANDS.CREATE_PER_DIEM_REQUEST, plan: createMock<NonNullable<ReturnType<typeof PerDiem.planPerDiemExpense>>>({transactionID: 'per-diem'})},
                expectedCommitter: PerDiem.commitPerDiemExpense,
            },
            {
                duplicate: {command: WRITE_COMMANDS.REQUEST_MONEY, plan: createMock<NonNullable<ReturnType<typeof TrackExpense.planRequestMoney>>>({transactionID: 'request'})},
                expectedCommitter: TrackExpense.commitRequestMoney,
            },
            {
                duplicate: {command: WRITE_COMMANDS.TRACK_EXPENSE, plan: createMock<NonNullable<ReturnType<typeof TrackExpense.planTrackExpense>>>({transactionID: 'track'})},
                expectedCommitter: TrackExpense.commitTrackExpense,
            },
        ];

        it.each(cases)('commits a $duplicate.command plan with its own writer only', ({duplicate, expectedCommitter}) => {
            // Given a planned copy and the command it was planned for

            // When it is committed
            commitDuplicateExpense(duplicate);

            // Then only the writer for that command gets the plan, since another one would send the wrong request or write the copy twice
            expect(expectedCommitter).toHaveBeenCalledWith(duplicate.plan);
            for (const committer of COMMITTERS) {
                expect(committer).toHaveBeenCalledTimes(committer === expectedCommitter ? 1 : 0);
            }
        });
    });
});

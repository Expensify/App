import {act, renderHook} from '@testing-library/react-native';

import {useMoneyReportTransactionThread} from '@components/MoneyReportTransactionThreadContext';

import useMoneyReportHeaderEducationalModals from '@hooks/useMoneyReportHeaderEducationalModals';

import {changeMoneyRequestHoldStatus} from '@libs/actions/IOU/Hold';
import {setNameValuePair} from '@libs/actions/User';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {ReportAction, Rule} from '@src/types/onyx';

import Onyx from 'react-native-onyx';

import waitForBatchedUpdates from '../../utils/waitForBatchedUpdates';

const TEST_REPORT_ID = '1';
const PARENT_IOU_ACTION: ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.IOU> = {
    reportActionID: 'parent-action-1',
    actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
    created: '2024-01-01 00:00:00',
};
const STORED_RULE_KEY = `${ONYXKEYS.COLLECTION.RULE}storedRule` as const;
const STORED_RULE: Rule = {
    scope: CONST.RULES.SCOPE.POLICY,
    scopeID: 'policy1',
    triggers: Object.fromEntries([['1', CONST.RULES.TRIGGERS.REPORT_SUBMIT]]),
    filters: {operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO, left: CONST.SEARCH.SYNTAX_FILTER_KEYS.FROM, right: ['submitter@test.com']},
    actions: Object.fromEntries([['1', {name: CONST.RULES.ACTIONS.FORWARD_TO, approver: 'approver@test.com'}]]),
};

jest.mock('@components/MoneyReportTransactionThreadContext', () => ({
    __esModule: true,
    useMoneyReportTransactionThread: jest.fn(() => ({iouTransactionID: undefined, requestParentReportAction: undefined})),
}));

jest.mock('@hooks/useHoldSubmitterEducationalModal', () => ({
    __esModule: true,
    default: jest.fn(() => ({showHoldSubmitterEducationalModal: () => Promise.resolve()})),
}));

jest.mock('@hooks/useHoldRejectEducationalModal', () => ({
    __esModule: true,
    default: jest.fn(() => ({showHoldOrRejectEducationalModal: () => Promise.resolve()})),
}));

jest.mock('@libs/actions/IOU/Hold', () => ({
    __esModule: true,
    changeMoneyRequestHoldStatus: jest.fn(),
}));

jest.mock('@libs/actions/User', () => ({
    setNameValuePair: jest.fn(),
}));

jest.mock('@userActions/IOU/RejectMoneyRequest', () => ({dismissRejectUseExplanation: jest.fn()}));

/** What Hold read at the press: a track-intent user, a stored rule, and requests not set to fail */
const HOLD_FOLLOW_UP_DATA = {isTrackIntentUser: true, rules: {[STORED_RULE_KEY]: STORED_RULE}, shouldFailAllRequests: false};

/** Renders the hook for an expense that has a parent IOU action */
function renderForExpense() {
    jest.mocked(useMoneyReportTransactionThread).mockReturnValue({
        isSingleExpenseTableView: false,
        iouTransactionID: undefined,
        requestParentReportAction: PARENT_IOU_ACTION,
        transactionThreadReportID: undefined,
        transactionThreadReport: undefined,
        reportActions: [],
        moneyRequestReportActions: undefined,
    });
    return renderHook(() => useMoneyReportHeaderEducationalModals(TEST_REPORT_ID));
}

describe('useMoneyReportHeaderEducationalModals', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        await Onyx.clear();
        await waitForBatchedUpdates();
        jest.clearAllMocks();
    });

    it.each([
        {dismissal: 'reverts the dismissal if its request fails', shouldFailAllRequests: false, shouldRevertDismissalOnFailure: true},
        {dismissal: 'keeps it dismissed while all requests are set to fail', shouldFailAllRequests: true, shouldRevertDismissalOnFailure: false},
    ])(
        'holds the expense with the data Hold read once the submitter dismisses the hold explanation, without reading Onyx, and $dismissal',
        async ({shouldFailAllRequests, shouldRevertDismissalOnFailure}) => {
            // Given a submitter about to see the hold explanation, with the data Hold read at the press, including whether every request is set to fail in the network settings
            const {result} = renderForExpense();
            const multiGetSpy = jest.spyOn(Onyx, 'multiGet');
            const getSpy = jest.spyOn(Onyx, 'get');

            // When they dismiss the explanation
            await act(async () => {
                await result.current.openHoldEducational({...HOLD_FOLLOW_UP_DATA, shouldFailAllRequests});
            });

            // Then the hold is applied with the data Hold read, and nothing is read from Onyx, since a dismissal by backdrop or back runs from the modal's hide
            expect(changeMoneyRequestHoldStatus).toHaveBeenCalledWith(expect.objectContaining({isTrackIntentUser: true, rules: {[STORED_RULE_KEY]: STORED_RULE}}));
            expect(multiGetSpy).not.toHaveBeenCalled();
            expect(getSpy).not.toHaveBeenCalled();
            // And the dismissal is told to revert on failure only when requests aren't all set to fail
            expect(setNameValuePair).toHaveBeenCalledWith(ONYXKEYS.NVP_DISMISSED_HOLD_USE_EXPLANATION, true, false, shouldRevertDismissalOnFailure);
            multiGetSpy.mockRestore();
            getSpy.mockRestore();
        },
    );

    it('holds the expense with the data Hold read once the approver dismisses the hold and reject explanation, without reading Onyx', async () => {
        // Given an approver about to see the hold and reject explanation, with the data Hold read at the press
        const {result} = renderForExpense();
        const multiGetSpy = jest.spyOn(Onyx, 'multiGet');
        const getSpy = jest.spyOn(Onyx, 'get');

        // When they dismiss the explanation that opened from Hold
        await act(async () => {
            await result.current.openRejectModal(CONST.REPORT.TRANSACTION_SECONDARY_ACTIONS.HOLD, HOLD_FOLLOW_UP_DATA);
        });

        // Then the hold is applied with the data Hold read, and nothing is read from Onyx
        expect(changeMoneyRequestHoldStatus).toHaveBeenCalledWith(expect.objectContaining({isTrackIntentUser: true, rules: {[STORED_RULE_KEY]: STORED_RULE}}));
        expect(multiGetSpy).not.toHaveBeenCalled();
        expect(getSpy).not.toHaveBeenCalled();
        multiGetSpy.mockRestore();
        getSpy.mockRestore();
    });
});

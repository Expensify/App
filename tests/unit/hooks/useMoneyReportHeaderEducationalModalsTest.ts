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

/** Renders the hook for an expense that has a parent IOU action, with a track-intent user and a rule stored in Onyx */
async function renderForTrackIntentUser() {
    jest.mocked(useMoneyReportTransactionThread).mockReturnValue({
        isSingleExpenseTableView: false,
        iouTransactionID: undefined,
        requestParentReportAction: PARENT_IOU_ACTION,
        transactionThreadReportID: undefined,
        transactionThreadReport: undefined,
        reportActions: [],
    });
    await Onyx.multiSet({[ONYXKEYS.NVP_INTRO_SELECTED]: {choice: CONST.ONBOARDING_CHOICES.TRACK_PERSONAL}, [STORED_RULE_KEY]: STORED_RULE});
    await waitForBatchedUpdates();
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

    it('holds the expense with the onboarding intent and rules once the submitter dismisses the hold explanation', async () => {
        // Given a track-intent submitter about to see the hold explanation for the first time
        const {result} = await renderForTrackIntentUser();

        // When they dismiss the explanation
        await act(async () => {
            result.current.openHoldEducational();
            await waitForBatchedUpdates();
        });

        // Then the hold is applied, and the stored onboarding intent and rules still reach the hold action
        expect(changeMoneyRequestHoldStatus).toHaveBeenCalledWith(expect.objectContaining({isTrackIntentUser: true, rules: {[STORED_RULE_KEY]: STORED_RULE}}));
    });

    it('holds the expense with the onboarding intent and rules once the approver dismisses the hold and reject explanation', async () => {
        // Given a track-intent approver about to see the hold and reject explanation for the first time
        const {result} = await renderForTrackIntentUser();

        // When they dismiss the explanation that opened from Hold
        await act(async () => {
            result.current.openRejectModal(CONST.REPORT.TRANSACTION_SECONDARY_ACTIONS.HOLD);
            await waitForBatchedUpdates();
        });

        // Then the hold is applied, and the stored onboarding intent and rules still reach the hold action
        expect(changeMoneyRequestHoldStatus).toHaveBeenCalledWith(expect.objectContaining({isTrackIntentUser: true, rules: {[STORED_RULE_KEY]: STORED_RULE}}));
    });

    it('keeps the hold explanation dismissed when its request fails while all requests are set to fail', async () => {
        // Given a submitter about to see the hold explanation, with every request set to fail in the network settings
        await Onyx.set(ONYXKEYS.NETWORK, {shouldFailAllRequests: true});
        const {result} = await renderForTrackIntentUser();

        // When they dismiss the explanation
        await act(async () => {
            result.current.openHoldEducational();
            await waitForBatchedUpdates();
        });

        // Then the dismissal is told not to revert on failure, because the stored network setting still reaches the call
        expect(setNameValuePair).toHaveBeenCalledWith(ONYXKEYS.NVP_DISMISSED_HOLD_USE_EXPLANATION, true, false, false);
    });
});

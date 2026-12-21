/* eslint-disable @typescript-eslint/naming-convention -- rule triggers and actions are keyed by their numeric position */
import {act, renderHook} from '@testing-library/react-native';

import useHasApprovalWorkflowRules from '@hooks/useHasApprovalWorkflowRules';

import initOnyxDerivedValues from '@userActions/OnyxDerived';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Rule} from '@src/types/onyx';

import Onyx from 'react-native-onyx';

import waitForBatchedUpdatesWithAct from '../../utils/waitForBatchedUpdatesWithAct';

const ruleForPolicy = (scopeID: string): Rule => ({
    scope: CONST.RULES.SCOPE.POLICY,
    scopeID,
    triggers: {1: CONST.RULES.TRIGGERS.REPORT_SUBMIT},
    filters: {operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO, left: CONST.SEARCH.SYNTAX_FILTER_KEYS.FROM, right: 'employee@example.com'},
    actions: {1: {name: CONST.RULES.ACTIONS.FORWARD_TO, approver: 'approver@example.com'}},
});

describe('useHasApprovalWorkflowRules', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
        initOnyxDerivedValues();
    });

    beforeEach(async () => {
        await act(() => Onyx.clear());
        await waitForBatchedUpdatesWithAct();
    });

    it("only counts the workspace's own approval workflow rules", async () => {
        // Given an approval workflow rule on another workspace
        await act(() => Onyx.set(`${ONYXKEYS.COLLECTION.RULE}1`, ruleForPolicy('policy2')));
        await waitForBatchedUpdatesWithAct();

        // When checking whether rules route this workspace's reports
        const {result} = renderHook(() => useHasApprovalWorkflowRules('policy1'));
        await waitForBatchedUpdatesWithAct();

        // Then none do, because another workspace's rules never route this one's reports
        expect(result.current).toBe(false);
    });

    it('follows rules being added and deleted', async () => {
        // Given a workspace without approval workflow rules that a component is already checking
        const {result} = renderHook(() => useHasApprovalWorkflowRules('policy1'));
        await waitForBatchedUpdatesWithAct();
        expect(result.current).toBe(false);

        // When a rule is added
        await act(() => Onyx.set(`${ONYXKEYS.COLLECTION.RULE}1`, ruleForPolicy('policy1')));
        await waitForBatchedUpdatesWithAct();

        // Then the rules route the reports, so an integration that sets approvers no longer locks the workflows
        expect(result.current).toBe(true);

        // When the rule is pending deletion, like after turning on an integration that sets the approvers
        await act(() => Onyx.merge(`${ONYXKEYS.COLLECTION.RULE}1`, {pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE}));
        await waitForBatchedUpdatesWithAct();

        // Then it no longer counts, so the workflows lock right away
        expect(result.current).toBe(false);
    });
});

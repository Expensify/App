/* eslint-disable @typescript-eslint/naming-convention -- rule triggers and actions are keyed by their numeric position */
import {act, renderHook} from '@testing-library/react-native';

import usePolicyRules from '@hooks/usePolicyRules';

import initOnyxDerivedValues from '@userActions/OnyxDerived';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Rule} from '@src/types/onyx';

import Onyx from 'react-native-onyx';

import waitForBatchedUpdatesWithAct from '../../utils/waitForBatchedUpdatesWithAct';

const ruleForPolicy = (scopeID: string, approver: string): Rule => ({
    scope: CONST.RULES.SCOPE.POLICY,
    scopeID,
    triggers: {1: CONST.RULES.TRIGGERS.REPORT_SUBMIT},
    filters: {operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO, left: CONST.SEARCH.SYNTAX_FILTER_KEYS.FROM, right: 'employee@example.com'},
    actions: {1: {name: CONST.RULES.ACTIONS.FORWARD_TO, approver}},
});

describe('usePolicyRules', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
        initOnyxDerivedValues();
    });

    beforeEach(async () => {
        await act(() => Onyx.clear());
        await waitForBatchedUpdatesWithAct();
    });

    it('returns only the rules of the given workspace', async () => {
        // Given rules on two workspaces
        await act(async () => {
            await Onyx.set(`${ONYXKEYS.COLLECTION.RULE}1`, ruleForPolicy('policy1', 'a@example.com'));
            await Onyx.set(`${ONYXKEYS.COLLECTION.RULE}2`, ruleForPolicy('policy2', 'b@example.com'));
        });
        await waitForBatchedUpdatesWithAct();

        // When reading the rules of one workspace
        const {result} = renderHook(() => usePolicyRules('policy1'));
        await waitForBatchedUpdatesWithAct();

        // Then only that workspace's rule comes back, because approver lookups must not walk the other workspaces' rules
        expect(result.current).toEqual({[`${ONYXKEYS.COLLECTION.RULE}1`]: ruleForPolicy('policy1', 'a@example.com')});
    });

    it('follows rule changes', async () => {
        // Given a workspace with one rule that a component is already reading
        await act(() => Onyx.set(`${ONYXKEYS.COLLECTION.RULE}1`, ruleForPolicy('policy1', 'a@example.com')));
        const {result} = renderHook(() => usePolicyRules('policy1'));
        await waitForBatchedUpdatesWithAct();

        // When the rule's approver changes
        await act(() => Onyx.merge(`${ONYXKEYS.COLLECTION.RULE}1`, {actions: {1: {name: CONST.RULES.ACTIONS.FORWARD_TO, approver: 'c@example.com'}}}));
        await waitForBatchedUpdatesWithAct();

        // Then the component gets the new approver, because the grouping is recomputed whenever a rule changes
        expect(result.current?.[`${ONYXKEYS.COLLECTION.RULE}1`]?.actions).toEqual({1: {name: CONST.RULES.ACTIONS.FORWARD_TO, approver: 'c@example.com'}});
    });
});

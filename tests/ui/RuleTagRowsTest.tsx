/** Saved rule tags remain visible when workspace tag lists are absent or only partly loaded. */
import {act, cleanup, render, screen} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {CurrentUserPersonalDetailsProvider} from '@components/CurrentUserPersonalDetailsProvider';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';

import * as API from '@libs/API';
import createPlatformStackNavigator from '@libs/Navigation/PlatformStackNavigation/createPlatformStackNavigator';
import type {SettingsNavigatorParamList} from '@libs/Navigation/types';
import {toIndexMap} from '@libs/RuleUtils';

import RulePageBase from '@pages/settings/Rules/RulePageBase';
import EditMerchantRulePage from '@pages/workspace/rules/MerchantRules/EditMerchantRulePage';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import SCREENS from '@src/SCREENS';

import {PortalProvider} from '@gorhom/portal';
import {NavigationContainer} from '@react-navigation/native';
import React from 'react';
import Onyx from 'react-native-onyx';

import createRandomPolicy from '../utils/collections/policies';
import {setPersonalDetailsList} from '../utils/PersonalDetailsTestUtils';
import {buildPersonalDetails} from '../utils/TestHelper';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

const POLICY_ID = 'tagRowsPolicy';
const RULE_ID = 'tagRowsRule';
const ADMIN_ACCOUNT_ID = 1;
const Stack = createPlatformStackNavigator<SettingsNavigatorParamList>();
const {FIELD} = CONST.RULES.EXPENSE_DEFAULT;

function PersonalRulePage() {
    return (
        <RulePageBase
            titleKey="common.tag"
            testID="PersonalRulePage"
        />
    );
}

describe('Rule tag rows', () => {
    beforeEach(async () => {
        jest.spyOn(API, 'makeRequestWithSideEffects').mockResolvedValue({jsonCode: CONST.JSON_CODE.NO_RESPONSE});
        await act(async () => {
            await Onyx.clear();
            await Onyx.set(ONYXKEYS.NVP_PREFERRED_LOCALE, CONST.LOCALES.EN);
            await Onyx.set(ONYXKEYS.NVP_ACTIVE_POLICY_ID, POLICY_ID);
            await Onyx.set(ONYXKEYS.SESSION, {email: 'admin@example.com', accountID: 1});
            await setPersonalDetailsList({[ADMIN_ACCOUNT_ID]: buildPersonalDetails('admin@example.com', ADMIN_ACCOUNT_ID, 'admin')});
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, {
                ...createRandomPolicy(0),
                id: POLICY_ID,
                type: CONST.POLICY.TYPE.CORPORATE,
                role: CONST.POLICY.ROLE.ADMIN,
                areRulesEnabled: true,
                areTagsEnabled: true,
                pendingAction: undefined,
            });
            await Onyx.set(ONYXKEYS.FORMS.EXPENSE_RULE_FORM, {merchantToMatch: 'Starbucks', tag: 'Sales::Client\\:West', category: 'Coffee'});
            await Onyx.set(`${ONYXKEYS.COLLECTION.RULE}${RULE_ID}`, {
                scope: CONST.RULES.SCOPE.POLICY,
                scopeID: POLICY_ID,
                triggers: toIndexMap([CONST.RULES.TRIGGERS.CREATE_TRANSACTION]),
                filters: {left: FIELD.MERCHANT, operator: CONST.SEARCH.SYNTAX_OPERATORS.CONTAINS, right: 'Starbucks'},
                actions: toIndexMap([
                    {name: CONST.RULES.ACTIONS.SET, field: FIELD.TAG, value: 'Sales::Client\\:West'},
                    {name: CONST.RULES.ACTIONS.SET, field: FIELD.CATEGORY, value: 'Coffee'},
                ]),
            });
        });
    });

    afterEach(async () => {
        cleanup();
        await act(async () => Onyx.clear());
        jest.restoreAllMocks();
    });

    it.each([SCREENS.SETTINGS.RULES.ADD, SCREENS.WORKSPACE.RULES_MERCHANT_EDIT] as const)('retains saved rows while tag lists disappear and hydrate on %s', async (initialRouteName) => {
        // Given saved tag levels with a gap and no loaded workspace tag lists.
        render(
            <ComposeProviders components={[OnyxListItemProvider, CurrentUserPersonalDetailsProvider, LocaleContextProvider]}>
                <PortalProvider>
                    <NavigationContainer>
                        <Stack.Navigator initialRouteName={initialRouteName}>
                            <Stack.Screen
                                name={SCREENS.SETTINGS.RULES.ADD}
                                component={PersonalRulePage}
                            />
                            <Stack.Screen
                                name={SCREENS.WORKSPACE.RULES_MERCHANT_EDIT}
                                component={EditMerchantRulePage}
                                initialParams={{policyID: POLICY_ID, ruleID: RULE_ID}}
                            />
                        </Stack.Navigator>
                    </NavigationContainer>
                </PortalProvider>
            </ComposeProviders>,
        );
        await waitForBatchedUpdatesWithAct();

        // When no lists are available, both saved values remain readable like Category.
        expect(screen.getByText('Sales')).toBeOnTheScreen();
        expect(screen.getByText('Client:West')).toBeOnTheScreen();
        expect(screen.getByText('Coffee')).toBeOnTheScreen();

        await act(async () => {
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${POLICY_ID}`, {
                Department: {name: 'Department', orderWeight: 0, required: false, tags: {}},
            });
            await Onyx.set(ONYXKEYS.NVP_ACTIVE_POLICY_ID, 'workspaceWithoutTags');
        });
        await waitForBatchedUpdatesWithAct();

        // Then a level with no list keeps its saved value without duplicating it. On the workspace page a loaded list
        // without the saved tag hides it, the same as a deleted tag.
        expect(screen.getAllByText('Client:West')).toHaveLength(1);
        if (initialRouteName === SCREENS.WORKSPACE.RULES_MERCHANT_EDIT) {
            expect(screen.getByText('Department')).toBeOnTheScreen();
            expect(screen.queryByText('Sales')).not.toBeOnTheScreen();
        } else {
            expect(screen.getAllByText('Sales')).toHaveLength(1);
        }
    });
    it.each([
        ['being deleted', {Sales: {name: 'Sales', enabled: true, pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE}, Ops: {name: 'Ops', enabled: true}}],
        ['already deleted', {Ops: {name: 'Ops', enabled: true}}],
    ] as const)('hides a saved tag that is %s on the workspace rule page', async (_, tags) => {
        // Given a workspace rule whose saved tag is gone from a tag list that still exists.
        await act(async () => {
            await Onyx.set(`${ONYXKEYS.COLLECTION.RULE}${RULE_ID}`, {
                scope: CONST.RULES.SCOPE.POLICY,
                scopeID: POLICY_ID,
                triggers: toIndexMap([CONST.RULES.TRIGGERS.CREATE_TRANSACTION]),
                filters: {left: FIELD.MERCHANT, operator: CONST.SEARCH.SYNTAX_OPERATORS.CONTAINS, right: 'Starbucks'},
                actions: toIndexMap([
                    {name: CONST.RULES.ACTIONS.SET, field: FIELD.TAG, value: 'Sales'},
                    {name: CONST.RULES.ACTIONS.SET, field: FIELD.CATEGORY, value: 'Coffee'},
                ]),
            });
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${POLICY_ID}`, {
                Department: {name: 'Department', orderWeight: 0, required: false, tags},
            });
        });

        // When opening the rule.
        render(
            <ComposeProviders components={[OnyxListItemProvider, CurrentUserPersonalDetailsProvider, LocaleContextProvider]}>
                <PortalProvider>
                    <NavigationContainer>
                        <Stack.Navigator initialRouteName={SCREENS.WORKSPACE.RULES_MERCHANT_EDIT}>
                            <Stack.Screen
                                name={SCREENS.WORKSPACE.RULES_MERCHANT_EDIT}
                                component={EditMerchantRulePage}
                                initialParams={{policyID: POLICY_ID, ruleID: RULE_ID}}
                            />
                        </Stack.Navigator>
                    </NavigationContainer>
                </PortalProvider>
            </ComposeProviders>,
        );
        await waitForBatchedUpdatesWithAct();

        // Then the tag row stays but without the deleted value, since the backend keeps it on the rule and the Rules table hides it too.
        expect(screen.getByText('Department')).toBeOnTheScreen();
        expect(screen.queryByText('Sales')).not.toBeOnTheScreen();
        expect(screen.getByText('Coffee')).toBeOnTheScreen();
    });
});

import {act, fireEvent, render, screen, waitFor} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';

import Navigation from '@libs/Navigation/Navigation';
import createPlatformStackNavigator from '@libs/Navigation/PlatformStackNavigation/createPlatformStackNavigator';
import type {SettingsNavigatorParamList} from '@libs/Navigation/types';

import AddRulePage from '@pages/settings/Rules/AddRulePage';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import SCREENS from '@src/SCREENS';
import EXPENSE_RULE_INPUT_IDS from '@src/types/form/ExpenseRuleForm';
import type {ExpenseRule} from '@src/types/onyx';

import {PortalProvider} from '@gorhom/portal';
import {NavigationContainer} from '@react-navigation/native';
import React from 'react';
import Onyx from 'react-native-onyx';

import getOnyxValue from '../utils/getOnyxValue';
import * as TestHelper from '../utils/TestHelper';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

TestHelper.setupGlobalFetchMock();

const Stack = createPlatformStackNavigator<SettingsNavigatorParamList>();

const EXISTING_RULE: ExpenseRule = {merchantToMatch: 'Starbucks', category: 'Meals'};
const NEW_RULE_MERCHANT = 'Costco';

function renderAddRulePage() {
    return render(
        <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider]}>
            <PortalProvider>
                <NavigationContainer>
                    <Stack.Navigator initialRouteName={SCREENS.SETTINGS.RULES.ADD}>
                        <Stack.Screen
                            name={SCREENS.SETTINGS.RULES.ADD}
                            component={AddRulePage}
                        />
                    </Stack.Navigator>
                </NavigationContainer>
            </PortalProvider>
        </ComposeProviders>,
    );
}

/** Presses the "Merchant to match" row, which is the first "Merchant" label on the page. MenuItem ignores a press that carries no event, so the press gets an event object. */
async function pressMerchantRow() {
    const [merchantRow] = screen.getAllByText(TestHelper.translateLocal('common.merchant'));
    fireEvent.press(merchantRow, {nativeEvent: {}});
    await waitForBatchedUpdatesWithAct();
}

describe('RulePageBase', () => {
    beforeEach(async () => {
        await act(async () => {
            await Onyx.clear();
            await Onyx.set(ONYXKEYS.NVP_PREFERRED_LOCALE, CONST.LOCALES.EN);
        });
    });

    afterEach(async () => {
        await act(async () => {
            await Onyx.clear();
        });
        jest.clearAllMocks();
        jest.restoreAllMocks();
    });

    it('saves the new rule next to the rules already stored', async () => {
        // Given a stored rule and a draft of a second rule, so the save has to keep the first one
        await act(async () => {
            await Onyx.set(ONYXKEYS.NVP_EXPENSE_RULES, [EXISTING_RULE]);
            await Onyx.set(ONYXKEYS.FORMS.EXPENSE_RULE_FORM, {merchantToMatch: NEW_RULE_MERCHANT, category: 'Groceries'});
        });
        const {unmount} = renderAddRulePage();
        await waitForBatchedUpdatesWithAct();

        // When the user saves the rule
        fireEvent.press(screen.getByText(TestHelper.translateLocal('expenseRulesPage.addRule.saveRule')));

        // Then the stored rule is still there and the new one is added after it, because the save appends to the stored list
        await waitFor(async () => {
            const rules = await getOnyxValue(ONYXKEYS.NVP_EXPENSE_RULES);
            expect(rules).toEqual([EXISTING_RULE, expect.objectContaining({merchantToMatch: NEW_RULE_MERCHANT, category: 'Groceries'})]);
        });

        unmount();
        await waitForBatchedUpdatesWithAct();
    });

    it('opens the merchant input for a signed-in user', async () => {
        // Given a session that is not anonymous, so the merchant row is allowed to navigate
        await act(async () => {
            await Onyx.set(ONYXKEYS.SESSION, {authToken: 'token', authTokenType: CONST.AUTH_TOKEN_TYPES.SUPPORT, accountID: 1});
        });
        const navigate = jest.spyOn(Navigation, 'navigate').mockImplementation(() => {});
        const {unmount} = renderAddRulePage();
        await waitForBatchedUpdatesWithAct();

        // When the user presses the merchant row
        await pressMerchantRow();

        // Then the merchant input opens, because a signed-in user is allowed to go there
        await waitFor(() => expect(navigate).toHaveBeenCalledWith(ROUTES.SETTINGS_RULES_ADD.getRoute(EXPENSE_RULE_INPUT_IDS.MERCHANT)));

        unmount();
        await waitForBatchedUpdatesWithAct();
    });

    it('does not open the merchant input for an anonymous user', async () => {
        // Given an anonymous session, which has to be sent to sign in instead of the merchant input
        await act(async () => {
            await Onyx.set(ONYXKEYS.SESSION, {authToken: 'token', authTokenType: CONST.AUTH_TOKEN_TYPES.ANONYMOUS, accountID: 1});
        });
        const navigate = jest.spyOn(Navigation, 'navigate').mockImplementation(() => {});
        const {unmount} = renderAddRulePage();
        await waitForBatchedUpdatesWithAct();

        // When the anonymous user presses the merchant row
        await pressMerchantRow();
        await waitForBatchedUpdatesWithAct();

        // Then the merchant input stays closed and the user is sent to sign in, because an anonymous user cannot open it
        expect(navigate).not.toHaveBeenCalledWith(ROUTES.SETTINGS_RULES_ADD.getRoute(EXPENSE_RULE_INPUT_IDS.MERCHANT));
        expect(navigate).toHaveBeenCalledWith(ROUTES.SIGN_IN_MODAL);

        unmount();
        await waitForBatchedUpdatesWithAct();
    });
});

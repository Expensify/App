import {act, cleanup, fireEvent, render, screen} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {CurrentUserPersonalDetailsProvider} from '@components/CurrentUserPersonalDetailsProvider';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';

import * as MerchantTypeRulesUtils from '@libs/MerchantTypeRulesUtils';
import {navigationRef} from '@libs/Navigation/Navigation';
import createPlatformStackNavigator from '@libs/Navigation/PlatformStackNavigation/createPlatformStackNavigator';
import type {SettingsNavigatorParamList} from '@libs/Navigation/types';

import EditMerchantTypeRulePage from '@pages/workspace/rules/MerchantTypeRules/EditMerchantTypeRulePage';
import MerchantTypeRuleCategoryPage from '@pages/workspace/rules/MerchantTypeRules/MerchantTypeRuleCategoryPage';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import SCREENS from '@src/SCREENS';
import INPUT_IDS from '@src/types/form/MerchantTypeRuleForm';
import type {Policy} from '@src/types/onyx';

import {PortalProvider} from '@gorhom/portal';
import {NavigationContainer} from '@react-navigation/native';
import React from 'react';
import Onyx from 'react-native-onyx';

import createRandomPolicy from '../utils/collections/policies';
import {setPersonalDetailsList} from '../utils/PersonalDetailsTestUtils';
import {buildPersonalDetails} from '../utils/TestHelper';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

const POLICY_ID = 'policy1';
const ACCOUNT_ID = 1;
const EMAIL = 'member@example.com';
const GROUP_ID = Object.keys(CONST.POLICY.DEFAULT_MCC_GROUPS).at(0) ?? '';
const CATEGORY = 'Coffee';
const Stack = createPlatformStackNavigator<SettingsNavigatorParamList>();

async function seedOnyx(role: Policy['role']) {
    await act(async () => {
        await Onyx.clear();
        await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, {
            ...createRandomPolicy(0),
            id: POLICY_ID,
            type: CONST.POLICY.TYPE.CORPORATE,
            role,
            employeeList: {[EMAIL]: {email: EMAIL, role}},
            areRulesEnabled: true,
            pendingAction: undefined,
            mccGroup: {[GROUP_ID]: {category: CATEGORY}},
        });
        await setPersonalDetailsList({[ACCOUNT_ID]: buildPersonalDetails(EMAIL, ACCOUNT_ID, 'member')});
        await Onyx.set(ONYXKEYS.NVP_PREFERRED_LOCALE, CONST.LOCALES.DEFAULT);
        await Onyx.merge(ONYXKEYS.SESSION, {email: EMAIL, accountID: ACCOUNT_ID});
        await waitForBatchedUpdatesWithAct();
    });
}

function renderMerchantTypeRulePage(shouldOpenCategory = false) {
    return render(
        <ComposeProviders components={[OnyxListItemProvider, CurrentUserPersonalDetailsProvider, LocaleContextProvider]}>
            <PortalProvider>
                <NavigationContainer ref={navigationRef}>
                    <Stack.Navigator initialRouteName={shouldOpenCategory ? SCREENS.WORKSPACE.RULES_MERCHANT_TYPE_CATEGORY : SCREENS.WORKSPACE.RULES_MERCHANT_TYPE_EDIT}>
                        <Stack.Screen
                            name={SCREENS.WORKSPACE.RULES_MERCHANT_TYPE_EDIT}
                            component={EditMerchantTypeRulePage}
                            initialParams={{policyID: POLICY_ID, groupID: GROUP_ID}}
                        />
                        <Stack.Screen
                            name={SCREENS.WORKSPACE.RULES_MERCHANT_TYPE_CATEGORY}
                            component={MerchantTypeRuleCategoryPage}
                            initialParams={{policyID: POLICY_ID, groupID: GROUP_ID}}
                        />
                    </Stack.Navigator>
                </NavigationContainer>
            </PortalProvider>
        </ComposeProviders>,
    );
}

describe('Merchant type rule page permissions', () => {
    afterEach(async () => {
        cleanup();
        await act(async () => {
            await Onyx.clear();
        });
        await waitForBatchedUpdatesWithAct();
        jest.restoreAllMocks();
    });

    it('lets an auditor view the rule without save or category editing controls', async () => {
        // Given auditors have Rules read access, but cannot change defaults
        await seedOnyx(CONST.POLICY.ROLE.AUDITOR);

        // When an auditor follows a merchant type rule link
        renderMerchantTypeRulePage();
        await waitForBatchedUpdatesWithAct();

        // Then the category stays visible without offering editing or saving
        expect(screen.getByTestId('EditMerchantTypeRulePage')).toBeOnTheScreen();
        expect(screen.getByText(CATEGORY)).toBeOnTheScreen();
        expect(screen.queryByRole('button', {name: /Save/})).toBeNull();
        expect(screen.queryByRole('button', {name: /Category/})).toBeNull();
    });

    it('still lets an admin save a changed category', async () => {
        // Given admins can write Rules and have selected a different category
        await seedOnyx(CONST.POLICY.ROLE.ADMIN);
        const saveSpy = jest.spyOn(MerchantTypeRulesUtils, 'saveMerchantTypeRule').mockImplementation(() => {});
        renderMerchantTypeRulePage();
        await waitForBatchedUpdatesWithAct();
        expect(screen.getByRole('button', {name: /Category/})).toBeOnTheScreen();
        await act(async () => {
            await Onyx.merge(ONYXKEYS.FORMS.MERCHANT_TYPE_RULE_FORM, {[INPUT_IDS.CATEGORY]: 'Travel'});
        });
        await waitForBatchedUpdatesWithAct();

        // When the admin saves through the page rather than calling the handler directly
        fireEvent.press(screen.getByRole('button', {name: /Save/}));
        await waitForBatchedUpdatesWithAct();

        // Then the changed default reaches the save action
        expect(saveSpy).toHaveBeenCalledWith(POLICY_ID, {[INPUT_IDS.GROUP_ID]: GROUP_ID, [INPUT_IDS.CATEGORY]: 'Travel'}, {[GROUP_ID]: {category: CATEGORY}});
    });

    it('refuses members without Rules access', async () => {
        // Given regular members have no Rules read permission
        await seedOnyx(CONST.POLICY.ROLE.USER);

        // When a member follows the same direct rule link
        renderMerchantTypeRulePage();
        await waitForBatchedUpdatesWithAct();

        // Then the shared access wrapper still rejects the page
        expect(screen.queryByTestId('EditMerchantTypeRulePage')).toBeNull();
        expect(screen.getByTestId('NotFoundPage')).toBeOnTheScreen();
    });

    it('still refuses auditors opening the category editor directly', async () => {
        // Given viewing a rule does not grant permission to change its category
        await seedOnyx(CONST.POLICY.ROLE.AUDITOR);

        // When an auditor follows the category editor link directly
        renderMerchantTypeRulePage(true);
        await waitForBatchedUpdatesWithAct();

        // Then the category editor keeps its write permission guard
        expect(screen.queryByTestId('MerchantTypeRuleCategoryPage')).toBeNull();
        expect(screen.getByTestId('NotFoundPage')).toBeOnTheScreen();
    });
});

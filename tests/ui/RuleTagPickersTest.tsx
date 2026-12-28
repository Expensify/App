/** Rule tag pickers keep saved values editable independently of workspace choices. */
import {act, fireEvent, render, screen} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';

import {getFlagForReviewDraftKey} from '@libs/FlagForReviewRulesUtils';
import createPlatformStackNavigator from '@libs/Navigation/PlatformStackNavigation/createPlatformStackNavigator';
import type {SettingsNavigatorParamList} from '@libs/Navigation/types';

import PersonalAddTagPage from '@pages/settings/Rules/Fields/AddTagPage';
import WorkspaceAddTagPage from '@pages/workspace/rules/MerchantRules/AddTagPage';
import AddTagToMatchPage from '@pages/workspace/rules/MerchantRules/AddTagToMatchPage';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import SCREENS from '@src/SCREENS';
import type {PolicyTagLists} from '@src/types/onyx';

import type {TupleToUnion} from 'type-fest';

import {PortalProvider} from '@gorhom/portal';
import {NavigationContainer} from '@react-navigation/native';
import React from 'react';
import Onyx from 'react-native-onyx';

import createRandomPolicy from '../utils/collections/policies';
import createMock from '../utils/createMock';
import {getOnyxData} from '../utils/TestHelper';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

const POLICY_ID = 'ruleTagPickerPolicy';
const Stack = createPlatformStackNavigator<SettingsNavigatorParamList>();
const pickerScreens = [SCREENS.SETTINGS.RULES.EDIT_TAG, SCREENS.WORKSPACE.RULES_MERCHANT_TAG, SCREENS.WORKSPACE.RULES_TAG_TO_MATCH] as const;

function renderPicker(initialRouteName: TupleToUnion<typeof pickerScreens>, {index = 0, flagCondition}: {index?: number; flagCondition?: 'flag'} = {}) {
    return render(
        <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider]}>
            <PortalProvider>
                <NavigationContainer>
                    <Stack.Navigator initialRouteName={initialRouteName}>
                        <Stack.Screen
                            name={SCREENS.SETTINGS.RULES.EDIT_TAG}
                            component={PersonalAddTagPage}
                            initialParams={{index}}
                        />
                        <Stack.Screen
                            name={SCREENS.WORKSPACE.RULES_MERCHANT_TAG}
                            component={WorkspaceAddTagPage}
                            initialParams={{policyID: POLICY_ID, ruleID: 'new', orderWeight: index}}
                        />
                        <Stack.Screen
                            name={SCREENS.WORKSPACE.RULES_TAG_TO_MATCH}
                            component={AddTagToMatchPage}
                            initialParams={{policyID: POLICY_ID, ruleID: 'new', flagCondition}}
                        />
                    </Stack.Navigator>
                </NavigationContainer>
            </PortalProvider>
        </ComposeProviders>,
    );
}

async function getSavedForm(initialRouteName: TupleToUnion<typeof pickerScreens>) {
    let savedForm: {tag?: string; category?: string} | undefined;
    if (initialRouteName === SCREENS.SETTINGS.RULES.EDIT_TAG) {
        await getOnyxData({
            key: ONYXKEYS.FORMS.EXPENSE_RULE_FORM,
            callback: (value) => {
                savedForm = value;
            },
        });
    } else {
        await getOnyxData({
            key: ONYXKEYS.FORMS.MERCHANT_RULE_FORM,
            callback: (value) => {
                savedForm = value;
            },
        });
    }
    return savedForm;
}

describe('Rule tag pickers', () => {
    beforeEach(async () => {
        await act(async () => {
            await Onyx.clear();
            await Onyx.set(ONYXKEYS.NVP_PREFERRED_LOCALE, CONST.LOCALES.EN);
            await Onyx.set(ONYXKEYS.NVP_ACTIVE_POLICY_ID, POLICY_ID);
            await Onyx.set(`${ONYXKEYS.COLLECTION.RAM_ONLY_POLICY_TAGS_LOADING_STATE}${POLICY_ID}`, {hasOnceLoaded: true, isLoading: false});
            await Onyx.set(
                `${ONYXKEYS.COLLECTION.POLICY_TAGS}${POLICY_ID}`,
                createMock<PolicyTagLists>({
                    Department: {
                        name: 'Department',
                        orderWeight: 0,
                        tags: {Sales: {name: 'Sales', enabled: true}, Disabled: {name: 'Disabled', enabled: false}},
                    },
                    Broken: {name: 'Broken', orderWeight: 99},
                }),
            );
        });
    });

    afterEach(async () => {
        await act(async () => {
            await Onyx.clear();
        });
    });

    it.each(pickerScreens)('offers healthy sibling tags with missing tags on %s', async (initialRouteName) => {
        // Given a policy containing an enabled sibling and a list without a nested map.
        // When opening either rule tag picker or the matching-tag condition picker.
        const {unmount} = renderPicker(initialRouteName);
        await waitForBatchedUpdatesWithAct();

        // Then the missing map does not prevent selection of the healthy level's enabled tag.
        expect(screen.getByText('Sales')).toBeOnTheScreen();
        expect(screen.queryByText('Disabled')).not.toBeOnTheScreen();
        unmount();
    });

    it('requires a new tag selection when adding a daily budget to a flag with an existing tag', async () => {
        // Given a flag whose existing tag has no list level.
        await act(async () => {
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, {
                ...createRandomPolicy(1, CONST.POLICY.TYPE.CORPORATE),
                id: POLICY_ID,
                role: CONST.POLICY.ROLE.ADMIN,
                areRulesEnabled: true,
                areTagsEnabled: true,
            });
            await Onyx.set(ONYXKEYS.FORMS.FLAG_FOR_REVIEW_RULE_FORM, {
                draftKey: getFlagForReviewDraftKey(POLICY_ID),
                dailyBudgetToMatch: '100.00 USD',
                tagsToMatch: ['Sales'],
            });
        });

        // When the admin opens the budget's tag picker.
        const {unmount} = renderPicker(SCREENS.WORKSPACE.RULES_TAG_TO_MATCH, {flagCondition: 'flag'});
        await waitForBatchedUpdatesWithAct();

        // Then saving stays disabled until the admin explicitly chooses a tag or Any.
        expect(screen.getByRole('button', {name: 'Save'})).toBeDisabled();
        fireEvent.press(screen.getByText('Any'));
        expect(screen.getByRole('button', {name: 'Save'})).not.toBeDisabled();
        unmount();
    });

    it.each([SCREENS.SETTINGS.RULES.EDIT_TAG, SCREENS.WORKSPACE.RULES_MERCHANT_TAG] as const)('shows and clears a saved tag at a missing level on %s', async (initialRouteName) => {
        // Given a saved multilevel tag whose second list is absent from the current workspace.
        const formKey = initialRouteName === SCREENS.SETTINGS.RULES.EDIT_TAG ? ONYXKEYS.FORMS.EXPENSE_RULE_FORM : ONYXKEYS.FORMS.MERCHANT_RULE_FORM;
        await act(async () => {
            await Onyx.set(formKey, {tag: 'Sales:Client\\:West', category: 'Coffee'});
        });

        // When opening the missing level, its saved value is still shown as the selected option.
        const {unmount} = renderPicker(initialRouteName, {index: 1});
        await waitForBatchedUpdatesWithAct();
        expect(screen.getByText('Client:West')).toBeOnTheScreen();

        // Then None clears only that level, preserving the other tag and rule updates.
        fireEvent.press(screen.getByText('None'));
        await waitForBatchedUpdatesWithAct();
        const form = await getSavedForm(initialRouteName);
        expect(form).toEqual(expect.objectContaining({tag: 'Sales', category: 'Coffee'}));
        unmount();
    });

    it.each([SCREENS.SETTINGS.RULES.EDIT_TAG, SCREENS.WORKSPACE.RULES_MERCHANT_TAG] as const)('clears lower saved levels with no workspace lists on %s', async (initialRouteName) => {
        // Given a saved multilevel tag and no tag lists, so whether its levels depend on each other is unknown.
        const formKey = initialRouteName === SCREENS.SETTINGS.RULES.EDIT_TAG ? ONYXKEYS.FORMS.EXPENSE_RULE_FORM : ONYXKEYS.FORMS.MERCHANT_RULE_FORM;
        await act(async () => {
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${POLICY_ID}`, {});
            await Onyx.set(formKey, {tag: 'Sales:Client', category: 'Coffee'});
        });

        // When opening the first level and clearing its saved value.
        const {unmount} = renderPicker(initialRouteName);
        await waitForBatchedUpdatesWithAct();

        // Then the levels below are cleared too, so a dependent child isn't left without its parent.
        fireEvent.press(screen.getByText('Sales'));
        await waitForBatchedUpdatesWithAct();
        const form = await getSavedForm(initialRouteName);
        expect(form).toEqual(expect.objectContaining({tag: '', category: 'Coffee'}));
        unmount();
    });

    it('does not select a saved tag that is being deleted on the workspace picker', async () => {
        // Given a workspace rule whose saved tag is being deleted from a list that still exists.
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${POLICY_ID}`, {
                Department: {tags: {Sales: {pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE}}},
            });
            await Onyx.set(ONYXKEYS.FORMS.MERCHANT_RULE_FORM, {tag: 'Sales'});
        });

        // When opening the picker for that level.
        const {unmount} = renderPicker(SCREENS.WORKSPACE.RULES_MERCHANT_TAG);
        await waitForBatchedUpdatesWithAct();

        // Then the deleted tag is neither offered nor selected, matching how the Rules table hides it.
        expect(screen.queryByText('Sales')).not.toBeOnTheScreen();
        unmount();
    });
});

import {act, cleanup, render, screen} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {CurrencyListContextProvider} from '@components/CurrencyListContextProvider';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import ThemeProvider from '@components/ThemeProvider';
import ThemeStylesProvider from '@components/ThemeStylesContextProvider';

import * as API from '@libs/API';

import RulesFlagForReviewTab from '@pages/workspace/rules/tabs/RulesFlagForReviewTab';

import CONST from '@src/CONST';
import en from '@src/languages/en';
import ONYXKEYS from '@src/ONYXKEYS';

import {NavigationContainer} from '@react-navigation/native';
import React from 'react';
import Onyx from 'react-native-onyx';
import Storage from 'react-native-onyx/dist/storage';

import createRandomPolicy from '../utils/collections/policies';
import buildCategoryFlagRule from '../utils/collections/rules';

jest.mock('@components/ImageSVG', () => () => null);
jest.mock('@hooks/useScreenWrapperTransitionStatus', () => ({__esModule: true, default: () => ({didScreenTransitionEnd: true})}));

type MockFetchRules = jest.SpiedFunction<typeof API.makeRequestWithSideEffects>;

const policy = createRandomPolicy(1);
const {title: emptyStateTitle} = en.workspace.rules.flagForReviewEmptyState;
const offlineTitle = en.common.youAppearToBeOffline;
const fetchErrorTitle = en.common.genericErrorMessage;

function renderFlagForReviewTab() {
    return render(
        <ComposeProviders components={[LocaleContextProvider, CurrencyListContextProvider, ThemeProvider, ThemeStylesProvider]}>
            <NavigationContainer>
                <RulesFlagForReviewTab
                    policyID={policy.id}
                    canWriteRules
                    selectedKeys={[]}
                    onSelectionChange={jest.fn()}
                    showReadOnlyModal={jest.fn()}
                />
            </NavigationContainer>
        </ComposeProviders>,
    );
}

describe('RulesFlagForReviewTab with incomplete workspace data', () => {
    let mockFetchRules: MockFetchRules;

    beforeEach(() => {
        mockFetchRules = jest.spyOn(API, 'makeRequestWithSideEffects').mockResolvedValue({jsonCode: CONST.JSON_CODE.NO_RESPONSE});
    });

    afterEach(async () => {
        cleanup();
        jest.restoreAllMocks();
        await act(async () => {
            await Onyx.clear();
        });
    });

    it.each([
        {scenario: 'shows the empty list offline with a confirmed empty snapshot', cachedPolicyID: policy.id, isOffline: true, hasUncachedCategory: false, expectedTitle: emptyStateTitle},
        {scenario: 'blocks offline if only another workspace has a snapshot', cachedPolicyID: 'otherPolicy', isOffline: true, hasUncachedCategory: false, expectedTitle: offlineTitle},
        {scenario: 'blocks offline if a flag refers to a missing category', cachedPolicyID: policy.id, isOffline: true, hasUncachedCategory: true, expectedTitle: offlineTitle},
        {scenario: 'blocks offline if the category fetch was interrupted', isOffline: true, hasUncachedCategory: true, didInterruptCategoryFetch: true, expectedTitle: offlineTitle},
        {scenario: 'shows the retry state when the fresh fetch fails online', cachedPolicyID: policy.id, isOffline: false, hasUncachedCategory: false, expectedTitle: fetchErrorTitle},
    ])('$scenario', async ({cachedPolicyID, isOffline, hasUncachedCategory, didInterruptCategoryFetch, expectedTitle}) => {
        // Given a prior empty snapshot after a reload or a rules fetch that finished before categories loaded.
        await act(async () => {
            await Onyx.set(ONYXKEYS.NETWORK, {shouldForceOffline: isOffline});
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, {...policy, areCategoriesEnabled: true});
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${policy.id}`, {Meals: {name: 'Meals', enabled: true}});
            if (cachedPolicyID) {
                await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY_CATEGORY_FLAG_SNAPSHOT}1`, cachedPolicyID);
            }
            if (didInterruptCategoryFetch) {
                await Onyx.set(`${ONYXKEYS.COLLECTION.RAM_ONLY_POLICY_RULES_FETCH_STATUS}${policy.id}`, CONST.RULES.FETCH_STATUS.LOADED);
                await Onyx.set(`${ONYXKEYS.COLLECTION.RAM_ONLY_POLICY_CATEGORIES_LOADING_STATE}${policy.id}`, {isLoading: true});
            }
            if (hasUncachedCategory) {
                await Onyx.set(`${ONYXKEYS.COLLECTION.RULE}1`, buildCategoryFlagRule(policy.id, 'Travel'));
            }
        });

        // When the Flag for review tab opens.
        renderFlagForReviewTab();

        // Then cached emptiness is trustworthy only offline, for this workspace, with no missing categories.
        expect(await screen.findByText(expectedTitle)).toBeOnTheScreen();
        const otherTitle = expectedTitle === emptyStateTitle ? offlineTitle : emptyStateTitle;
        expect(screen.queryByText(otherTitle)).not.toBeOnTheScreen();
    });

    it('shows the empty list after deleting the last flag rule and reloading offline', async () => {
        const ruleKey = `${ONYXKEYS.COLLECTION.RULE}1` as const;
        const categoriesKey = `${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${policy.id}` as const;
        const statusKey = `${ONYXKEYS.COLLECTION.RAM_ONLY_POLICY_RULES_FETCH_STATUS}${policy.id}` as const;

        // Given a workspace whose latest rules snapshot contains one flag rule.
        mockFetchRules.mockResolvedValue({jsonCode: CONST.JSON_CODE.SUCCESS, rules: {[ruleKey]: buildCategoryFlagRule(policy.id, 'Meals')}});
        await act(async () => {
            await Onyx.set(ONYXKEYS.NETWORK, {shouldForceOffline: false});
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, {...policy, areCategoriesEnabled: true});
            await Onyx.set(categoriesKey, {Meals: {name: 'Meals', enabled: true, maxExpenseAmount: 2000}});
        });
        const {unmount} = renderFlagForReviewTab();
        expect(await screen.findByText(/Category is "Meals"/)).toBeOnTheScreen();

        // When the deletion is confirmed after leaving the tab, then the user reloads offline.
        unmount();
        await act(async () => {
            await Onyx.set(ruleKey, null);
            await Onyx.set(categoriesKey, {Meals: {name: 'Meals', enabled: true}});
            await Onyx.set(ONYXKEYS.NETWORK, {shouldForceOffline: true});
            await Onyx.set(statusKey, null);
        });
        renderFlagForReviewTab();

        // Then the saved snapshot shows the empty state without an online fetch.
        expect(await screen.findByText(emptyStateTitle)).toBeOnTheScreen();
        const storedKeys = (await Storage.getAllKeys()).filter((storedKey) => storedKey.startsWith(ONYXKEYS.COLLECTION.POLICY_CATEGORY_FLAG_SNAPSHOT));
        expect(await Storage.multiGet(storedKeys)).toEqual([[expect.any(String), policy.id]]);
        expect(mockFetchRules).toHaveBeenCalledTimes(1);
    });

    it('explains a failed refresh without hiding cached rules', async () => {
        // Given a cached Meals rule and an unavailable rules endpoint.
        await act(async () => {
            await Onyx.set(ONYXKEYS.NETWORK, {shouldForceOffline: false});
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, {...policy, areCategoriesEnabled: true});
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${policy.id}`, {Meals: {name: 'Meals', enabled: true}});
            await Onyx.set(`${ONYXKEYS.COLLECTION.RULE}1`, buildCategoryFlagRule(policy.id, 'Meals'));
        });

        // When the Flag for review tab opens.
        renderFlagForReviewTab();

        // Then the error explains why the list may be stale, with a retry action and the cached rule still visible.
        expect(await screen.findByText(en.workspace.rules.categoryRules.loadError)).toBeOnTheScreen();
        expect(screen.getByText(en.common.tryAgain)).toBeOnTheScreen();
        expect(screen.getByText(/Category is "Meals"/)).toBeOnTheScreen();
    });
});

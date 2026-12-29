import {act, render, renderHook, screen} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {CurrencyListContextProvider} from '@components/CurrencyListContextProvider';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import {ModalProvider} from '@components/Modal/Global/ModalContext';
import OnyxListItemProvider from '@components/OnyxListItemProvider';

import {CurrentReportIDContextProvider} from '@hooks/useCurrentReportID';
import useThemeStyles from '@hooks/useThemeStyles';

import createPlatformStackNavigator from '@libs/Navigation/PlatformStackNavigation/createPlatformStackNavigator';
import type {SettingsNavigatorParamList} from '@libs/Navigation/types';

import WorkspaceCompanyCardsSettingsPage from '@pages/workspace/companyCards/WorkspaceCompanyCardsSettingsPage';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import SCREENS from '@src/SCREENS';

import {PortalProvider} from '@gorhom/portal';
import {NavigationContainer} from '@react-navigation/native';
import React from 'react';
import Onyx from 'react-native-onyx';

import findAncestorWithStyle from '../utils/findAncestorWithStyle';
import * as LHNTestUtils from '../utils/LHNTestUtils';
import * as TestHelper from '../utils/TestHelper';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

jest.mock('@hooks/useResponsiveLayout');

TestHelper.setupGlobalFetchMock();

const Stack = createPlatformStackNavigator<SettingsNavigatorParamList>();
const WORKSPACE_ACCOUNT_ID = 1234567;
const FEED = CONST.COMPANY_CARD.FEED_BANK_NAME.VISA;
const FEED_KEY = `${ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_DOMAIN_MEMBER}${WORKSPACE_ACCOUNT_ID}` as const;

function renderSettings(policyID: string) {
    return render(
        <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider, CurrencyListContextProvider, CurrentReportIDContextProvider]}>
            <PortalProvider>
                <ModalProvider>
                    <NavigationContainer>
                        <Stack.Navigator initialRouteName={SCREENS.WORKSPACE.COMPANY_CARDS_SETTINGS}>
                            <Stack.Screen
                                name={SCREENS.WORKSPACE.COMPANY_CARDS_SETTINGS}
                                component={WorkspaceCompanyCardsSettingsPage}
                                initialParams={{policyID}}
                            />
                        </Stack.Navigator>
                    </NavigationContainer>
                </ModalProvider>
            </PortalProvider>
        </ComposeProviders>,
    );
}

describe('WorkspaceCompanyCardsSettingsPage', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    afterEach(async () => {
        await act(async () => {
            await Onyx.clear();
        });
    });

    it('dims the transaction deletion description with its toggle until the pending update clears', async () => {
        // Given an offline admin with a pending transaction deletion setting on a company card feed
        await TestHelper.signInWithTestUser();
        const policy = {...LHNTestUtils.getFakePolicy(), role: CONST.POLICY.ROLE.ADMIN, areCompanyCardsEnabled: true, policyAccountID: WORKSPACE_ACCOUNT_ID};
        await act(async () => {
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);
            await Onyx.set(ONYXKEYS.NETWORK, {shouldForceOffline: true});
            await Onyx.set(FEED_KEY, {
                settings: {
                    companyCards: {
                        [FEED]: {
                            preferredPolicy: policy.id,
                            liabilityType: CONST.COMPANY_CARDS.DELETE_TRANSACTIONS.RESTRICT,
                            pendingFields: {liabilityType: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE},
                        },
                    },
                },
            });
        });

        // When the settings page renders the pending change
        const {result} = renderHook(() => useThemeStyles());
        const {unmount} = renderSettings(policy.id);
        await waitForBatchedUpdatesWithAct();

        // Then the description shares the toggle's dimmed feedback, rather than remaining fully opaque
        const description = screen.getByText(TestHelper.translateLocal('workspace.moreFeatures.companyCards.setTransactionLiabilityDescription'));
        const toggle = screen.getByRole(CONST.ROLE.SWITCH);
        const pendingOpacity = result.current.offlineFeedbackPending.opacity;
        const feedback = findAncestorWithStyle(toggle, 'opacity', pendingOpacity);
        expect(feedback).toBeDefined();
        const descriptionFeedback = findAncestorWithStyle(description, 'opacity', pendingOpacity);
        expect(descriptionFeedback).toBeDefined();
        expect(descriptionFeedback).toBe(feedback);

        // When synchronization clears the pending update
        await act(async () => {
            await Onyx.merge(FEED_KEY, {settings: {companyCards: {[FEED]: {pendingFields: {liabilityType: null}}}}});
        });
        await waitForBatchedUpdatesWithAct();

        // Then neither the description nor the toggle remains dimmed
        expect(findAncestorWithStyle(description, 'opacity', pendingOpacity)).toBeUndefined();
        expect(findAncestorWithStyle(toggle, 'opacity', pendingOpacity)).toBeUndefined();

        unmount();
        await waitForBatchedUpdatesWithAct();
    });
});

import {act, render} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';

import type * as ReportAttributes from '@hooks/useReportAttributes';

import {navigateToConciergeChat} from '@libs/actions/Report';
import Navigation from '@libs/Navigation/Navigation';
import createPlatformStackNavigator from '@libs/Navigation/PlatformStackNavigation/createPlatformStackNavigator';

import ConciergePage from '@pages/ConciergePage';
import HeaderView from '@pages/inbox/HeaderView';
import ReportHeader from '@pages/inbox/ReportHeader';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type {Route} from '@src/ROUTES';
import SCREENS from '@src/SCREENS';

import type * as ReactNavigationNative from '@react-navigation/native';

import {PortalProvider} from '@gorhom/portal';
import {NavigationContainer} from '@react-navigation/native';
import React from 'react';
import Onyx from 'react-native-onyx';

import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

jest.mock('@libs/actions/Report', () => ({
    navigateToConciergeChat: jest.fn(() => Promise.resolve()),
}));

let mockReportRouteParams: {reportID: string; backTo?: Route} | undefined;
let mockShouldUseNarrowLayout = false;
jest.mock('@react-navigation/native', () => {
    const actual = jest.requireActual<typeof ReactNavigationNative>('@react-navigation/native');
    return {
        ...actual,
        useRoute: () => (mockReportRouteParams ? {params: mockReportRouteParams} : actual.useRoute()),
    };
});
jest.mock('@hooks/useResponsiveLayout', () => () => ({
    shouldUseNarrowLayout: mockShouldUseNarrowLayout,
    isInNarrowPaneModal: false,
}));
jest.mock('@hooks/useIsInConciergePage', () => () => true);
jest.mock('@hooks/useIsInSidePanel', () => () => false);
jest.mock('@hooks/useDocumentTitle', () => jest.fn());
jest.mock('@hooks/useSidePanelActions', () => () => ({
    closeSidePanel: jest.fn(),
}));
jest.mock('@hooks/useReportAttributes', () => ({
    ...jest.requireActual<typeof ReportAttributes>('@hooks/useReportAttributes'),
    useReportName: () => '',
}));
jest.mock('@pages/inbox/HeaderView', () => jest.fn(() => null));
jest.mock('@components/MoneyReportHeader', () => jest.fn(() => null));
jest.mock('@components/MoneyRequestHeader', () => jest.fn(() => null));

jest.mock('@libs/Navigation/Navigation', () => ({
    navigate: jest.fn(),
    goBack: jest.fn(),
    isNavigationReady: jest.fn(() => Promise.resolve()),
    getActiveRoute: jest.fn(() => ''),
    getActiveRouteWithoutParams: jest.fn(() => ''),
}));

const mockNavigateToConciergeChat = jest.mocked(navigateToConciergeChat);

const ACCOUNT_ID = 12345;
const CONCIERGE_REPORT_ID = '98765';
const PARENT_CONVERSATION_REPORT_ID = 'parent-conversation';

type ConciergeStackParamList = {
    [SCREENS.CONCIERGE]: undefined;
};

const Stack = createPlatformStackNavigator<ConciergeStackParamList>();

function renderPage() {
    return render(
        <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider]}>
            <PortalProvider>
                <NavigationContainer>
                    <Stack.Navigator>
                        <Stack.Screen
                            name={SCREENS.CONCIERGE}
                            component={ConciergePage}
                        />
                    </Stack.Navigator>
                </NavigationContainer>
            </PortalProvider>
        </ComposeProviders>,
    );
}

async function seedSignedInAccount(hasCompletedGuidedSetupFlow: boolean) {
    await Onyx.set(ONYXKEYS.SESSION, {accountID: ACCOUNT_ID, authToken: 'token'});
    await Onyx.set(ONYXKEYS.IS_LOADING_REPORT_DATA, false);
    await Onyx.set(ONYXKEYS.CONCIERGE_REPORT_ID, CONCIERGE_REPORT_ID);
    await Onyx.set(ONYXKEYS.NVP_ONBOARDING, {hasCompletedGuidedSetupFlow});
}

describe('ConciergePage', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(() => {
        mockReportRouteParams = undefined;
        mockShouldUseNarrowLayout = false;
    });

    afterEach(async () => {
        await act(async () => {
            await Onyx.clear();
        });
        jest.clearAllMocks();
    });

    it('opens the Concierge chat for an account that has finished onboarding', async () => {
        // Given a signed-in account whose report data is loaded and onboarding is done
        await act(async () => {
            await seedSignedInAccount(true);
        });

        // When the page mounts
        renderPage();
        await waitForBatchedUpdatesWithAct();

        // Then it redirects to the chat, which is its whole job
        expect(mockNavigateToConciergeChat).toHaveBeenCalledWith(expect.objectContaining({conciergeReportID: CONCIERGE_REPORT_ID, shouldDismissModal: true}));
    });

    it('waits for onboarding to finish before opening the Concierge chat', async () => {
        // Given a new account that lands on this page while onboarding is still open on top of it
        await act(async () => {
            await seedSignedInAccount(false);
        });
        renderPage();
        await waitForBatchedUpdatesWithAct();

        // Then it does not redirect, because the redirect dismisses the top modal and would close onboarding
        expect(mockNavigateToConciergeChat).not.toHaveBeenCalled();

        // When onboarding completes
        await act(async () => {
            await Onyx.merge(ONYXKEYS.NVP_ONBOARDING, {hasCompletedGuidedSetupFlow: true});
        });
        await waitForBatchedUpdatesWithAct();

        // Then the chat opens
        expect(mockNavigateToConciergeChat).toHaveBeenCalledTimes(1);
    });

    it.each([
        ['a workspace member', ONYXKEYS.HAS_NON_PERSONAL_POLICY, true],
        ['an invited user', ONYXKEYS.NVP_INTRO_SELECTED, {inviteType: CONST.ONBOARDING_INVITE_TYPES.WORKSPACE}],
    ] as const)('opens the Concierge chat for %s who never finished onboarding', async (_, key, value) => {
        // Given an account the app never sends to onboarding, so its onboarding flag stays false for good
        await act(async () => {
            await seedSignedInAccount(false);
            await Onyx.set(key, value);
        });

        // When the page mounts
        renderPage();
        await waitForBatchedUpdatesWithAct();

        // Then it redirects instead of waiting for an onboarding that will never open
        expect(mockNavigateToConciergeChat).toHaveBeenCalledTimes(1);
    });

    it.each([
        {
            parentReportID: CONCIERGE_REPORT_ID,
            backTo: undefined,
            expectedBackTo: ROUTES.CONCIERGE_CHATS,
        },
        {
            parentReportID: PARENT_CONVERSATION_REPORT_ID,
            backTo: ROUTES.CONCIERGE_CONVERSATION.getRoute(PARENT_CONVERSATION_REPORT_ID),
            expectedBackTo: ROUTES.CONCIERGE_CONVERSATION.getRoute(PARENT_CONVERSATION_REPORT_ID),
        },
    ])('returns to $expectedBackTo from a narrow Concierge conversation', async ({parentReportID, backTo, expectedBackTo}) => {
        // Given a top-level conversation or a nested reply thread on the narrow Concierge page
        const reportID = 'conversation-thread';
        mockShouldUseNarrowLayout = true;
        mockReportRouteParams = {reportID, backTo};
        await act(async () => {
            await Onyx.set(ONYXKEYS.CONCIERGE_REPORT_ID, CONCIERGE_REPORT_ID);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`, {
                reportID,
                parentReportID,
                type: CONST.REPORT.TYPE.CHAT,
            });
        });
        render(<ReportHeader />);
        await waitForBatchedUpdatesWithAct();

        // When Back is pressed
        const onBack = jest.mocked(HeaderView).mock.calls.at(-1)?.[0].onNavigationMenuButtonClicked;
        expect(onBack).toBeDefined();
        act(() => onBack?.());

        // Then only the top-level conversation goes to history; a nested thread returns to its parent
        expect(Navigation.goBack).toHaveBeenCalledWith(expectedBackTo, undefined);
    });
});

import {act, fireEvent, render, screen} from '@testing-library/react-native';

import InsightsLaunchPromoImage from '@assets/images/insights-launch-promo.png';

import ActivityIndicator from '@components/ActivityIndicator';
import ComposeProviders from '@components/ComposeProviders';
import {CurrentUserPersonalDetailsProvider} from '@components/CurrentUserPersonalDetailsProvider';
import Image from '@components/Image';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';
import ProductMarketingWindowManager from '@components/ProductMarketingWindow/ProductMarketingWindowManager';
import ThemeProvider from '@components/ThemeProvider';
import ThemeStylesProvider from '@components/ThemeStylesContextProvider';

import useNetwork from '@hooks/useNetwork';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useSafeAreaPaddings from '@hooks/useSafeAreaPaddings';

import * as App from '@libs/actions/App';
import {restoreDelegateSession} from '@libs/actions/Delegate';
import {openPolicyAccountingPage} from '@libs/actions/PolicyConnections';
import {dismissMarketingWindow} from '@libs/actions/User';
import Navigation from '@libs/Navigation/Navigation';
import openExternalLink from '@libs/openExternalLink';
import clearPrefetchOnAppStart from '@libs/Prefetch/clearPrefetchOnAppStart';
import {getActiveProductMarketingAnnouncement, getProductMarketingAnnouncementEligibleAt} from '@libs/ProductMarketingWindowUtils';
import * as ProductMarketingWindowUtils from '@libs/ProductMarketingWindowUtils';

import colors from '@styles/theme/colors';
import type {ThemePreferenceWithoutSystem} from '@styles/theme/types';
import variables from '@styles/variables';

import CONST from '@src/CONST';
import en from '@src/languages/en';
import NAVIGATORS from '@src/NAVIGATORS';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import SCREENS from '@src/SCREENS';
import type {Policy} from '@src/types/onyx';

import {NavigationContainer} from '@react-navigation/native';
import React from 'react';
import Onyx from 'react-native-onyx';

import {buildPersonalDetails} from '../utils/TestHelper';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

const POLICY_ID = 'product-marketing-policy';
const USER_EMAIL = 'user@example.com';
const USER_ACCOUNT_ID = 7;
const SECOND_USER_EMAIL = 'second-user@example.com';
const SECOND_USER_ACCOUNT_ID = 8;
const OLDER_UPDATE_KEY = CONST.MARKETING_WINDOW_UPDATE_KEYS.PRODUCT_UPDATE_OCTOBER_2026;

jest.mock('@hooks/useResponsiveLayout', () => jest.fn());
jest.mock('@hooks/useSafeAreaPaddings', () => jest.fn());
jest.mock('@hooks/useNetwork', () => jest.fn());

jest.mock('@libs/actions/PolicyConnections', () => ({
    openPolicyAccountingPage: jest.fn(),
}));

jest.mock('@libs/Navigation/Navigation', () => ({
    clearSessionNavigationState: jest.fn(),
    navigate: jest.fn(),
    goBack: jest.fn(),
    isNavigationReady: jest.fn(() => Promise.resolve()),
}));

jest.mock('@libs/openExternalLink', () => jest.fn());
jest.mock('@libs/Prefetch/clearPrefetchOnAppStart', () => jest.fn().mockResolvedValue(undefined));

// The manager derives whether the 2FA setup flow is focused from the root navigation state, which the bare
// NavigationContainer below never populates. These tests cover the other visibility conditions, so the flag stays false.
jest.mock('@hooks/useRootNavigationState', () => jest.fn(() => false));

// Keep setNameValuePair's optimistic Onyx merge (so persistence behavior is exercised end-to-end) while
// dropping its API call and letting tests assert that the previous value is supplied for failure rollback.
jest.mock('@libs/actions/User', () => {
    const onyxKeys = jest.requireActual<{default: typeof ONYXKEYS}>('@src/ONYXKEYS').default;

    return {
        dismissMarketingWindow: jest.fn((updateKey: string) => {
            const OnyxModule = jest.requireActual<{default: typeof Onyx}>('react-native-onyx').default;
            OnyxModule.merge(onyxKeys.NVP_LAST_DISMISSED_MARKETING_WINDOW, updateKey);
        }),
    };
});

const announcement = getActiveProductMarketingAnnouncement(true);
if (!announcement) {
    throw new Error('These tests require an active product marketing announcement; update them if the active announcement is removed.');
}
const mockDismissMarketingWindow = jest.mocked(dismissMarketingWindow);
const mockNavigate = jest.mocked(Navigation.navigate);
const mockOpenExternalLink = jest.mocked(openExternalLink);
const mockOpenPolicyAccountingPage = jest.mocked(openPolicyAccountingPage);
const mockUseNetwork = jest.mocked(useNetwork);
const mockUseResponsiveLayout = jest.mocked(useResponsiveLayout);
const mockUseSafeAreaPaddings = jest.mocked(useSafeAreaPaddings);

const windowHeading = en.productMarketingWindow.insights.heading;
const windowBody = en.productMarketingWindow.insights.body;
const ctaLabel = en.productMarketingWindow.tryItOut;

function buildAdminPolicy(): Policy {
    return {
        id: POLICY_ID,
        name: 'Test Workspace',
        type: CONST.POLICY.TYPE.CORPORATE,
        role: CONST.POLICY.ROLE.ADMIN,
        owner: USER_EMAIL,
        outputCurrency: 'USD',
        employeeList: {
            [USER_EMAIL]: {
                email: USER_EMAIL,
                role: CONST.POLICY.ROLE.ADMIN,
            },
        },
    } as Policy;
}

const renderManager = (topmostRouteName?: string, theme: ThemePreferenceWithoutSystem = CONST.THEME.LIGHT) =>
    render(
        <NavigationContainer>
            <ThemeProvider theme={theme}>
                <ThemeStylesProvider>
                    <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider, CurrentUserPersonalDetailsProvider]}>
                        <ProductMarketingWindowManager topmostRouteName={topmostRouteName} />
                    </ComposeProviders>
                </ThemeStylesProvider>
            </ThemeProvider>
        </NavigationContainer>,
    );

async function setupOnyxBaseline() {
    await Onyx.clear();
    await Onyx.set(ONYXKEYS.IS_LOADING_APP, false);
    await Onyx.set(ONYXKEYS.NVP_ONBOARDING, {hasCompletedGuidedSetupFlow: true});
    // An old first sign-in so the account-age gate is satisfied by default, letting these baseline cases exercise the
    // other guards. Cases that specifically test the age gate override this marker.
    await Onyx.set(ONYXKEYS.NVP_PRIVATE_FIRST_SIGN_IN_DATE, '2026-01-01 00:00:00');
    await Onyx.set(ONYXKEYS.PERSONAL_DETAILS_LIST, {
        [USER_ACCOUNT_ID]: buildPersonalDetails(USER_EMAIL, USER_ACCOUNT_ID, 'User'),
    });
    await Onyx.merge(ONYXKEYS.SESSION, {
        email: USER_EMAIL,
        accountID: USER_ACCOUNT_ID,
    });
    await Onyx.set(ONYXKEYS.BETAS, []);
    await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, buildAdminPolicy());
}

describe('ProductMarketingWindowManager', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(() => {
        mockUseNetwork.mockReturnValue({isOffline: false});
        mockUseResponsiveLayout.mockReturnValue({
            ...CONST.NAVIGATION_TESTS.DEFAULT_USE_RESPONSIVE_LAYOUT_VALUE,
        });
        mockUseSafeAreaPaddings.mockReturnValue({
            paddingTop: 0,
            paddingBottom: 0,
            unmodifiedPaddings: {},
            insets: {top: 0, right: 0, bottom: 0, left: 0},
            safeAreaPaddingBottomStyle: {paddingBottom: 0},
        });
    });

    afterEach(async () => {
        jest.clearAllMocks();
        jest.restoreAllMocks();
        await act(async () => {
            await Onyx.clear();
            await waitForBatchedUpdatesWithAct();
        });
    });

    it('suppresses the window when onboarding is incomplete', async () => {
        await act(async () => {
            await setupOnyxBaseline();
            await Onyx.set(ONYXKEYS.NVP_ONBOARDING, {hasCompletedGuidedSetupFlow: false});
            await waitForBatchedUpdatesWithAct();
        });

        renderManager();
        await waitForBatchedUpdatesWithAct();

        expect(screen.queryByText(windowHeading)).toBeNull();
        expect(mockDismissMarketingWindow).not.toHaveBeenCalled();
    });

    it('keeps the window hidden after onboarding completes, then allows it after an authenticated-root remount', async () => {
        await act(async () => {
            await setupOnyxBaseline();
            await Onyx.set(ONYXKEYS.NVP_ONBOARDING, {hasCompletedGuidedSetupFlow: false});
            await waitForBatchedUpdatesWithAct();
        });

        const {unmount} = renderManager();
        await waitForBatchedUpdatesWithAct();
        expect(screen.queryByText(windowHeading)).toBeNull();

        await act(async () => {
            await Onyx.merge(ONYXKEYS.NVP_ONBOARDING, {hasCompletedGuidedSetupFlow: true});
            await waitForBatchedUpdatesWithAct();
        });

        expect(screen.queryByText(windowHeading)).toBeNull();
        expect(mockDismissMarketingWindow).not.toHaveBeenCalled();

        unmount();
        renderManager();
        await waitForBatchedUpdatesWithAct();

        expect(screen.getByText(windowHeading)).toBeTruthy();
    });

    it('does not leak the onboarding-session latch into a different account without a remount', async () => {
        await act(async () => {
            await setupOnyxBaseline();
            await Onyx.set(ONYXKEYS.NVP_ONBOARDING, {hasCompletedGuidedSetupFlow: false});
            await waitForBatchedUpdatesWithAct();
        });

        renderManager();
        await waitForBatchedUpdatesWithAct();
        expect(screen.queryByText(windowHeading)).toBeNull();

        await act(async () => {
            await Onyx.set(ONYXKEYS.IS_LOADING_APP, true);
            await Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, {
                [SECOND_USER_ACCOUNT_ID]: buildPersonalDetails(SECOND_USER_EMAIL, SECOND_USER_ACCOUNT_ID, 'Second User'),
            });
            await Onyx.merge(ONYXKEYS.SESSION, {
                email: SECOND_USER_EMAIL,
                accountID: SECOND_USER_ACCOUNT_ID,
            });
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, {
                owner: SECOND_USER_EMAIL,
                employeeList: {[SECOND_USER_EMAIL]: {email: SECOND_USER_EMAIL, role: CONST.POLICY.ROLE.ADMIN}},
            });
            await waitForBatchedUpdatesWithAct();
        });

        expect(screen.queryByText(windowHeading)).toBeNull();

        await act(async () => {
            await Onyx.set(ONYXKEYS.NVP_ONBOARDING, {hasCompletedGuidedSetupFlow: true});
            await Onyx.set(ONYXKEYS.IS_LOADING_APP, false);
            await waitForBatchedUpdatesWithAct();
        });

        expect(screen.getByText(windowHeading)).toBeTruthy();

        await act(async () => {
            await Onyx.set(ONYXKEYS.IS_LOADING_APP, true);
            await Onyx.merge(ONYXKEYS.SESSION, {
                email: USER_EMAIL,
                accountID: USER_ACCOUNT_ID,
            });
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, buildAdminPolicy());
            await Onyx.set(ONYXKEYS.BETAS, []);
            await waitForBatchedUpdatesWithAct();
        });

        expect(screen.queryByText(windowHeading)).toBeNull();

        await act(async () => {
            await Onyx.set(ONYXKEYS.IS_LOADING_APP, false);
            await waitForBatchedUpdatesWithAct();
        });

        expect(screen.queryByText(windowHeading)).toBeNull();
        expect(mockDismissMarketingWindow).not.toHaveBeenCalled();
    });

    it.each([false, true])('hides marketing before delegate/loading updates during Copilot entry (first session: %s)', async (isFirstSession) => {
        await act(async () => {
            await setupOnyxBaseline();
            await Onyx.set(ONYXKEYS.NVP_ONBOARDING, {hasCompletedGuidedSetupFlow: !isFirstSession});
            await waitForBatchedUpdatesWithAct();
        });

        renderManager();
        await waitForBatchedUpdatesWithAct();
        await act(async () => {
            await Onyx.merge(ONYXKEYS.NVP_ONBOARDING, {hasCompletedGuidedSetupFlow: true});
            await Onyx.set(ONYXKEYS.STASHED_SESSION, {accountID: USER_ACCOUNT_ID, email: USER_EMAIL});
            await waitForBatchedUpdatesWithAct();
        });
        expect(!!screen.queryByText(windowHeading)).toBe(!isFirstSession);

        // ConnectAsDelegate changes the session before loading and delegatedAccess are updated.
        // Preserve the still-eligible owner policy/login to exercise that intermediate render.
        await act(async () => {
            await Onyx.merge(ONYXKEYS.SESSION, {accountID: SECOND_USER_ACCOUNT_ID});
            await waitForBatchedUpdatesWithAct();
        });
        expect(screen.queryByText(windowHeading)).toBeNull();

        await act(async () => {
            await Onyx.set(ONYXKEYS.IS_LOADING_APP, true);
            await Onyx.set(ONYXKEYS.ACCOUNT, null);
            await waitForBatchedUpdatesWithAct();
        });
        expect(screen.queryByText(windowHeading)).toBeNull();

        await act(async () => {
            await Onyx.set(ONYXKEYS.ACCOUNT, {delegatedAccess: {delegate: USER_EMAIL}});
            await Onyx.set(ONYXKEYS.IS_LOADING_APP, false);
            await waitForBatchedUpdatesWithAct();
        });
        expect(screen.queryByText(windowHeading)).toBeNull();

        await act(async () => {
            await Onyx.merge(ONYXKEYS.SESSION, {accountID: USER_ACCOUNT_ID});
            await waitForBatchedUpdatesWithAct();
        });
        expect(screen.queryByText(windowHeading)).toBeNull();

        await act(async () => {
            await Onyx.set(ONYXKEYS.IS_LOADING_APP, true);
            await Onyx.set(ONYXKEYS.ACCOUNT, {});
            await Onyx.set(ONYXKEYS.STASHED_SESSION, null);
            await waitForBatchedUpdatesWithAct();
        });
        expect(screen.queryByText(windowHeading)).toBeNull();
        await act(async () => {
            await Onyx.set(ONYXKEYS.IS_LOADING_APP, false);
            await waitForBatchedUpdatesWithAct();
        });
        expect(!!screen.queryByText(windowHeading)).toBe(!isFirstSession);
        expect(mockDismissMarketingWindow).not.toHaveBeenCalled();
    });

    it('shows the announcement again when an admin returns from an agent with incomplete onboarding', async () => {
        // Given an eligible admin who enters Copilot without dismissing the announcement
        const admin = {accountID: USER_ACCOUNT_ID, email: USER_EMAIL};
        await setupOnyxBaseline();
        renderManager();
        await waitForBatchedUpdatesWithAct();
        expect(screen.getByText(windowHeading)).toBeTruthy();
        await act(async () => {
            await Onyx.multiSet({
                [ONYXKEYS.STASHED_SESSION]: admin,
                [ONYXKEYS.SESSION]: {accountID: SECOND_USER_ACCOUNT_ID, email: SECOND_USER_EMAIL},
                [ONYXKEYS.ACCOUNT]: {delegatedAccess: {delegate: USER_EMAIL}},
                [ONYXKEYS.NVP_ONBOARDING]: {hasCompletedGuidedSetupFlow: false},
            });
        });
        expect(screen.queryByText(windowHeading)).toBeNull();

        // When the delegate flag clears and the admin session returns before the agent's data is cleared
        const prefetch = Promise.withResolvers<void>();
        jest.mocked(clearPrefetchOnAppStart).mockReturnValueOnce(prefetch.promise);
        jest.spyOn(App, 'openApp').mockResolvedValue(undefined);
        let restore: Promise<void>;
        await act(async () => {
            await Onyx.set(ONYXKEYS.ACCOUNT, {});
            restore = restoreDelegateSession({...admin, stashedSession: admin});
            await waitForBatchedUpdatesWithAct();
        });
        expect(screen.queryByText(windowHeading)).toBeNull();

        // Then the agent's onboarding must not suppress the announcement once the admin's data loads
        await act(async () => {
            prefetch.resolve();
            await restore;
            await setupOnyxBaseline();
        });
        await waitForBatchedUpdatesWithAct();
        expect(screen.getByText(windowHeading)).toBeTruthy();
        expect(mockDismissMarketingWindow).not.toHaveBeenCalled();
    });

    it('keeps the original session eligible when a failed Copilot connection leaves a stashed session', async () => {
        const errorTimestamp = '1';
        await act(async () => {
            await setupOnyxBaseline();
            await Onyx.set(ONYXKEYS.STASHED_SESSION, {accountID: USER_ACCOUNT_ID, email: USER_EMAIL});
            await Onyx.set(ONYXKEYS.ACCOUNT, {delegatedAccess: {errorFields: {connect: {[SECOND_USER_EMAIL]: {[errorTimestamp]: 'Connection failed'}}}}});
            await waitForBatchedUpdatesWithAct();
        });
        renderManager();
        await waitForBatchedUpdatesWithAct();
        expect(screen.getByText(windowHeading)).toBeTruthy();
    });

    it.each([{authTokenType: CONST.AUTH_TOKEN_TYPES.SUPPORT}, {isSupportAuthTokenUsed: true}])(
        'preserves marketing eligibility and first-session suppression in Supportal (%j)',
        async (supportSession) => {
            await act(async () => {
                await setupOnyxBaseline();
                await Onyx.merge(ONYXKEYS.SESSION, supportSession);
                await Onyx.set(ONYXKEYS.STASHED_SESSION, {accountID: SECOND_USER_ACCOUNT_ID});
                await waitForBatchedUpdatesWithAct();
            });
            renderManager();
            await waitForBatchedUpdatesWithAct();
            expect(screen.getByText(windowHeading)).toBeTruthy();

            await act(async () => {
                await Onyx.set(ONYXKEYS.NVP_ONBOARDING, {hasCompletedGuidedSetupFlow: false});
                await waitForBatchedUpdatesWithAct();
            });
            expect(screen.queryByText(windowHeading)).toBeNull();
            await act(async () => {
                await Onyx.set(ONYXKEYS.NVP_ONBOARDING, {hasCompletedGuidedSetupFlow: true});
                await waitForBatchedUpdatesWithAct();
            });
            expect(screen.queryByText(windowHeading)).toBeNull();
            expect(mockDismissMarketingWindow).not.toHaveBeenCalled();
        },
    );

    it('does not latch onboarding from the destination during the pre-delegate transition gap', async () => {
        await act(async () => {
            await setupOnyxBaseline();
            await Onyx.set(ONYXKEYS.STASHED_SESSION, {accountID: SECOND_USER_ACCOUNT_ID});
            await Onyx.set(ONYXKEYS.NVP_ONBOARDING, {hasCompletedGuidedSetupFlow: false});
            await waitForBatchedUpdatesWithAct();
        });
        renderManager();
        await waitForBatchedUpdatesWithAct();
        expect(screen.queryByText(windowHeading)).toBeNull();

        await act(async () => {
            await Onyx.set(ONYXKEYS.IS_LOADING_APP, true);
            await Onyx.set(ONYXKEYS.NVP_ONBOARDING, {hasCompletedGuidedSetupFlow: true});
            await Onyx.set(ONYXKEYS.STASHED_SESSION, null);
            await waitForBatchedUpdatesWithAct();
        });
        await act(async () => {
            await Onyx.set(ONYXKEYS.IS_LOADING_APP, false);
            await waitForBatchedUpdatesWithAct();
        });
        expect(screen.getByText(windowHeading)).toBeTruthy();
    });

    it('does not latch incomplete onboarding observed while acting as a copilot', async () => {
        await act(async () => {
            await setupOnyxBaseline();
            await Onyx.set(ONYXKEYS.NVP_ONBOARDING, {hasCompletedGuidedSetupFlow: false});
            await Onyx.merge(ONYXKEYS.ACCOUNT, {
                delegatedAccess: {delegate: 'copilot@example.com'},
            });
            await waitForBatchedUpdatesWithAct();
        });

        renderManager();
        await waitForBatchedUpdatesWithAct();
        expect(screen.queryByText(windowHeading)).toBeNull();

        await act(async () => {
            await Onyx.set(ONYXKEYS.IS_LOADING_APP, true);
            await Onyx.set(ONYXKEYS.ACCOUNT, {});
            await Onyx.set(ONYXKEYS.NVP_ONBOARDING, {hasCompletedGuidedSetupFlow: true});
            await waitForBatchedUpdatesWithAct();
        });

        expect(screen.queryByText(windowHeading)).toBeNull();

        await act(async () => {
            await Onyx.set(ONYXKEYS.IS_LOADING_APP, false);
            await waitForBatchedUpdatesWithAct();
        });

        expect(screen.getByText(windowHeading)).toBeTruthy();
        expect(mockDismissMarketingWindow).not.toHaveBeenCalled();
    });

    it.each([
        ['empty', {}],
        ['migrated', {signupQualifier: CONST.ONBOARDING_SIGNUP_QUALIFIERS.VSB}],
    ] as const)('keeps %s completed-onboarding NVPs eligible', async (_accountType, onboarding) => {
        await act(async () => {
            await setupOnyxBaseline();
            await Onyx.set(ONYXKEYS.NVP_ONBOARDING, onboarding);
            await waitForBatchedUpdatesWithAct();
        });

        renderManager();
        await waitForBatchedUpdatesWithAct();

        expect(screen.getByText(windowHeading)).toBeTruthy();
    });

    it('renders the announcement heading, body, CTA label and promotional image', async () => {
        // Given an eligible account
        await act(async () => {
            await setupOnyxBaseline();
            await waitForBatchedUpdatesWithAct();
        });

        // When the marketing window is rendered
        renderManager();
        await waitForBatchedUpdatesWithAct();

        // Then the single set of announcement content is shown
        expect(screen.getByText(windowHeading)).toBeTruthy();
        expect(screen.getByText(windowBody)).toBeTruthy();
        expect(screen.getByText(ctaLabel)).toBeTruthy();
        expect(screen.UNSAFE_getByType(Image).props.source).toBe(InsightsLaunchPromoImage);
    });

    it('hides the announcement after losing the admin role and preserves dismissal when it is regained', async () => {
        // Given an admin who has not dismissed Insights
        await act(async () => {
            await setupOnyxBaseline();
            await waitForBatchedUpdatesWithAct();
        });

        renderManager();
        await waitForBatchedUpdatesWithAct();
        expect(screen.getByText(windowHeading)).toBeTruthy();

        // When their only admin workspace is removed
        await act(async () => {
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, null);
            await waitForBatchedUpdatesWithAct();
        });

        // Then there is no member announcement and losing eligibility does not dismiss Insights
        expect(screen.queryByTestId('ProductMarketingWindow')).toBeNull();
        expect(mockDismissMarketingWindow).not.toHaveBeenCalled();

        await act(async () => {
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, buildAdminPolicy());
            await waitForBatchedUpdatesWithAct();
        });
        fireEvent.press(screen.getByText(en.common.dismiss));
        await waitForBatchedUpdatesWithAct();

        await act(async () => {
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, null);
            await waitForBatchedUpdatesWithAct();
        });
        await act(async () => {
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, buildAdminPolicy());
            await waitForBatchedUpdatesWithAct();
        });

        // Then regaining the admin role cannot undo an explicit dismissal
        expect(mockDismissMarketingWindow).toHaveBeenCalledWith(announcement.updateKey);
        expect(screen.queryByTestId('ProductMarketingWindow')).toBeNull();
    });

    it.each(['member', 'no workspace'] as const)('renders nothing for a user with %s access', async (audience) => {
        // Given a user without any active admin workspace
        await act(async () => {
            await setupOnyxBaseline();
            await Onyx.set(
                `${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`,
                audience === 'member'
                    ? {
                          ...buildAdminPolicy(),
                          role: CONST.POLICY.ROLE.USER,
                          owner: SECOND_USER_EMAIL,
                          employeeList: {[USER_EMAIL]: {email: USER_EMAIL, role: CONST.POLICY.ROLE.USER}},
                      }
                    : null,
            );
            await waitForBatchedUpdatesWithAct();
        });

        // When the marketing manager is mounted
        renderManager();
        await waitForBatchedUpdatesWithAct();

        // Then members cannot see or dismiss the admin-only announcement
        expect(screen.queryByTestId('ProductMarketingWindow')).toBeNull();
        expect(mockDismissMarketingWindow).not.toHaveBeenCalled();
    });

    it('renders Insights even when the current user personal details are not hydrated yet', async () => {
        // Given an admin of an active workspace whose personal details have not loaded, so only the session knows their login
        await act(async () => {
            await setupOnyxBaseline();
            await Onyx.set(ONYXKEYS.PERSONAL_DETAILS_LIST, {});
            await waitForBatchedUpdatesWithAct();
        });

        // When the marketing window is rendered
        renderManager();
        await waitForBatchedUpdatesWithAct();

        // Then eligibility comes from the session login rather than personal details hydration
        expect(screen.getByText(windowHeading)).toBeTruthy();
    });

    it('shows a loading spinner until the promotional image finishes loading', async () => {
        await act(async () => {
            await setupOnyxBaseline();
            await waitForBatchedUpdatesWithAct();
        });

        renderManager();
        await waitForBatchedUpdatesWithAct();

        const image = screen.UNSAFE_getByType(Image);
        expect(screen.getByTestId('ProductMarketingWindowImageLoading')).toBeTruthy();
        expect(screen.UNSAFE_getByType(ActivityIndicator).props.color).toBe(colors.productDark900);

        fireEvent(image, 'onLoadEnd');
        await waitForBatchedUpdatesWithAct();

        expect(screen.queryByTestId('ProductMarketingWindowImageLoading')).toBeNull();
        expect(screen.UNSAFE_getByType(Image).props.source).toBe(InsightsLaunchPromoImage);

        fireEvent(image, 'onLoadStart');
        await waitForBatchedUpdatesWithAct();

        expect(screen.getByTestId('ProductMarketingWindowImageLoading')).toBeTruthy();

        fireEvent(image, 'onLoadEnd');
        await waitForBatchedUpdatesWithAct();

        expect(screen.queryByTestId('ProductMarketingWindowImageLoading')).toBeNull();
    });

    it('renders nothing on startup when the active update key was already dismissed', async () => {
        await act(async () => {
            await setupOnyxBaseline();
            await Onyx.set(ONYXKEYS.NVP_LAST_DISMISSED_MARKETING_WINDOW, announcement.updateKey);
            await waitForBatchedUpdatesWithAct();
        });

        renderManager();
        await waitForBatchedUpdatesWithAct();

        expect(screen.queryByText(windowHeading)).toBeNull();
    });

    it('still shows the window on startup when the last dismissed key belongs to an older update', async () => {
        await act(async () => {
            await setupOnyxBaseline();
            await Onyx.set(ONYXKEYS.NVP_LAST_DISMISSED_MARKETING_WINDOW, OLDER_UPDATE_KEY);
            await waitForBatchedUpdatesWithAct();
        });

        renderManager();
        await waitForBatchedUpdatesWithAct();

        expect(screen.getByText(windowHeading)).toBeTruthy();
    });

    it('renders nothing while the initial app data is still loading', async () => {
        await act(async () => {
            await setupOnyxBaseline();
            await Onyx.set(ONYXKEYS.IS_LOADING_APP, true);
            await waitForBatchedUpdatesWithAct();
        });

        renderManager();
        await waitForBatchedUpdatesWithAct();

        expect(screen.queryByText(windowHeading)).toBeNull();
    });

    it('renders nothing when the initial app load state was never written, as on a fresh sign-in', async () => {
        await act(async () => {
            // Deliberately do not write IS_LOADING_APP: the manager must treat the never-written key as still loading.
            await Onyx.clear();
            await Onyx.set(ONYXKEYS.PERSONAL_DETAILS_LIST, {
                [USER_ACCOUNT_ID]: buildPersonalDetails(USER_EMAIL, USER_ACCOUNT_ID, 'User'),
            });
            await Onyx.merge(ONYXKEYS.SESSION, {
                email: USER_EMAIL,
                accountID: USER_ACCOUNT_ID,
            });
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, buildAdminPolicy());
            await Onyx.set(ONYXKEYS.NVP_ONBOARDING, {hasCompletedGuidedSetupFlow: true});
            await waitForBatchedUpdatesWithAct();
        });

        renderManager();
        await waitForBatchedUpdatesWithAct();

        expect(screen.queryByText(windowHeading)).toBeNull();
    });

    it('renders nothing for anonymous (public room) sessions', async () => {
        await act(async () => {
            await setupOnyxBaseline();
            await Onyx.merge(ONYXKEYS.SESSION, {
                authTokenType: CONST.AUTH_TOKEN_TYPES.ANONYMOUS,
            });
            await waitForBatchedUpdatesWithAct();
        });

        renderManager();
        await waitForBatchedUpdatesWithAct();

        expect(screen.queryByText(windowHeading)).toBeNull();
    });

    it('renders nothing while acting as a copilot, so a delegate cannot dismiss the owner’s announcement', async () => {
        await act(async () => {
            await setupOnyxBaseline();
            await Onyx.merge(ONYXKEYS.ACCOUNT, {
                delegatedAccess: {delegate: 'copilot@example.com'},
            });
            await waitForBatchedUpdatesWithAct();
        });

        renderManager();
        await waitForBatchedUpdatesWithAct();

        expect(screen.queryByText(windowHeading)).toBeNull();
    });

    it('hides the window for a centered covering modal through closing and shows it again after final hide', async () => {
        await act(async () => {
            await setupOnyxBaseline();
            await Onyx.set(ONYXKEYS.NVP_LAST_DISMISSED_MARKETING_WINDOW, OLDER_UPDATE_KEY);
            await waitForBatchedUpdatesWithAct();
        });

        renderManager();
        await waitForBatchedUpdatesWithAct();
        expect(screen.getByText(windowHeading)).toBeTruthy();

        await act(async () => {
            await Onyx.merge(ONYXKEYS.RAM_ONLY_MODAL, {
                willAlertModalBecomeVisible: true,
                isPopover: false,
            });
            await Onyx.set(ONYXKEYS.RAM_ONLY_IS_PRODUCT_MARKETING_WINDOW_COVERED, true);
            await waitForBatchedUpdatesWithAct();
        });
        expect(screen.queryByText(windowHeading)).toBeNull();

        await act(async () => {
            await Onyx.merge(ONYXKEYS.RAM_ONLY_MODAL, {
                isVisible: true,
                type: CONST.MODAL.MODAL_TYPE.CONFIRM,
            });
            await waitForBatchedUpdatesWithAct();
        });
        expect(screen.queryByText(windowHeading)).toBeNull();

        await act(async () => {
            await Onyx.merge(ONYXKEYS.RAM_ONLY_MODAL, {
                willAlertModalBecomeVisible: false,
                isPopover: false,
            });
            await waitForBatchedUpdatesWithAct();
        });
        expect(screen.queryByText(windowHeading)).toBeNull();

        await act(async () => {
            await Onyx.merge(ONYXKEYS.RAM_ONLY_MODAL, {
                isVisible: false,
                type: null,
            });
            await Onyx.set(ONYXKEYS.RAM_ONLY_IS_PRODUCT_MARKETING_WINDOW_COVERED, false);
            await waitForBatchedUpdatesWithAct();
        });
        expect(screen.getByText(windowHeading)).toBeTruthy();
    });

    it('does not hide the window for ordinary popover modals', async () => {
        await act(async () => {
            await setupOnyxBaseline();
            await Onyx.merge(ONYXKEYS.RAM_ONLY_MODAL, {
                willAlertModalBecomeVisible: true,
                isPopover: true,
            });
            await Onyx.set(ONYXKEYS.RAM_ONLY_IS_PRODUCT_MARKETING_WINDOW_COVERED, false);
            await waitForBatchedUpdatesWithAct();
        });

        renderManager();
        await waitForBatchedUpdatesWithAct();

        expect(screen.getByText(windowHeading)).toBeTruthy();

        await act(async () => {
            await Onyx.merge(ONYXKEYS.RAM_ONLY_MODAL, {
                isVisible: true,
                type: CONST.MODAL.MODAL_TYPE.POPOVER,
            });
            await waitForBatchedUpdatesWithAct();
        });
        expect(screen.getByText(windowHeading)).toBeTruthy();

        await act(async () => {
            await Onyx.merge(ONYXKEYS.RAM_ONLY_MODAL, {
                willAlertModalBecomeVisible: false,
                isPopover: false,
            });
            await waitForBatchedUpdatesWithAct();
        });
        expect(screen.getByText(windowHeading)).toBeTruthy();
    });

    it('does not hide the window for a responsive bottom-docked popover during pre-show, visible, or closing states', async () => {
        await act(async () => {
            await setupOnyxBaseline();
            await Onyx.merge(ONYXKEYS.RAM_ONLY_MODAL, {
                willAlertModalBecomeVisible: true,
                isVisible: false,
                type: CONST.MODAL.MODAL_TYPE.BOTTOM_DOCKED,
                isPopover: true,
            });
            await Onyx.set(ONYXKEYS.RAM_ONLY_IS_PRODUCT_MARKETING_WINDOW_COVERED, false);
            await waitForBatchedUpdatesWithAct();
        });

        renderManager();
        await waitForBatchedUpdatesWithAct();
        expect(screen.getByText(windowHeading)).toBeTruthy();

        await act(async () => {
            await Onyx.merge(ONYXKEYS.RAM_ONLY_MODAL, {isVisible: true});
            await waitForBatchedUpdatesWithAct();
        });
        expect(screen.getByText(windowHeading)).toBeTruthy();

        await act(async () => {
            await Onyx.merge(ONYXKEYS.RAM_ONLY_MODAL, {
                willAlertModalBecomeVisible: false,
                isPopover: false,
            });
            await waitForBatchedUpdatesWithAct();
        });
        expect(screen.getByText(windowHeading)).toBeTruthy();
    });

    it('hides the window for an opted-in bottom-docked confirmation through closing and restores it after final hide', async () => {
        await act(async () => {
            await setupOnyxBaseline();
            await waitForBatchedUpdatesWithAct();
        });

        renderManager();
        await waitForBatchedUpdatesWithAct();
        expect(screen.getByText(windowHeading)).toBeTruthy();

        await act(async () => {
            await Onyx.merge(ONYXKEYS.RAM_ONLY_MODAL, {
                willAlertModalBecomeVisible: true,
                isVisible: false,
                isPopover: true,
            });
            await Onyx.set(ONYXKEYS.RAM_ONLY_IS_PRODUCT_MARKETING_WINDOW_COVERED, true);
            await waitForBatchedUpdatesWithAct();
        });
        expect(screen.queryByText(windowHeading)).toBeNull();

        await act(async () => {
            await Onyx.merge(ONYXKEYS.RAM_ONLY_MODAL, {
                isVisible: true,
                type: CONST.MODAL.MODAL_TYPE.BOTTOM_DOCKED,
            });
            await waitForBatchedUpdatesWithAct();
        });
        expect(screen.queryByText(windowHeading)).toBeNull();

        await act(async () => {
            await Onyx.merge(ONYXKEYS.RAM_ONLY_MODAL, {
                willAlertModalBecomeVisible: false,
                isPopover: false,
            });
            await waitForBatchedUpdatesWithAct();
        });
        expect(screen.queryByText(windowHeading)).toBeNull();

        await act(async () => {
            await Onyx.merge(ONYXKEYS.RAM_ONLY_MODAL, {
                isVisible: false,
                type: null,
            });
            await Onyx.set(ONYXKEYS.RAM_ONLY_IS_PRODUCT_MARKETING_WINDOW_COVERED, false);
            await waitForBatchedUpdatesWithAct();
        });
        expect(screen.getByText(windowHeading)).toBeTruthy();
    });

    it('does not hide the window for route-backed right-docked navigation state', async () => {
        await act(async () => {
            await setupOnyxBaseline();
            await Onyx.merge(ONYXKEYS.RAM_ONLY_MODAL, {
                isVisible: true,
                type: CONST.MODAL.MODAL_TYPE.RIGHT_DOCKED,
            });
            await waitForBatchedUpdatesWithAct();
        });

        renderManager();
        await waitForBatchedUpdatesWithAct();

        expect(screen.getByText(windowHeading)).toBeTruthy();
    });

    it('hides the window while a screen-based centered modal navigator is on top of the root stack', async () => {
        await act(async () => {
            await setupOnyxBaseline();
            await waitForBatchedUpdatesWithAct();
        });

        renderManager(NAVIGATORS.ONBOARDING_MODAL_NAVIGATOR);
        await waitForBatchedUpdatesWithAct();

        expect(screen.queryByText(windowHeading)).toBeNull();
    });

    it('shows the window for regular topmost routes', async () => {
        await act(async () => {
            await setupOnyxBaseline();
            await waitForBatchedUpdatesWithAct();
        });

        renderManager(SCREENS.CONCIERGE);
        await waitForBatchedUpdatesWithAct();

        expect(screen.getByText(windowHeading)).toBeTruthy();
    });

    it('stores the current update key and stays hidden across a remount after Dismiss is pressed', async () => {
        await act(async () => {
            await setupOnyxBaseline();
            await waitForBatchedUpdatesWithAct();
        });

        const {unmount} = renderManager();
        await waitForBatchedUpdatesWithAct();

        fireEvent.press(screen.getByText(en.common.dismiss));
        await waitForBatchedUpdatesWithAct();

        expect(mockDismissMarketingWindow).toHaveBeenCalledTimes(1);
        expect(mockDismissMarketingWindow).toHaveBeenCalledWith(announcement.updateKey);
        expect(mockNavigate).not.toHaveBeenCalled();
        expect(mockOpenExternalLink).not.toHaveBeenCalled();
        // The optimistic NVP write hides the window immediately.
        expect(screen.queryByText(windowHeading)).toBeNull();

        unmount();
        renderManager();
        await waitForBatchedUpdatesWithAct();
        expect(screen.queryByText(windowHeading)).toBeNull();
    });

    it('dismisses before navigating to Insights Spend and stays hidden after remounting', async () => {
        // Given an eligible account that has not dismissed the announcement
        await act(async () => {
            await setupOnyxBaseline();
            await waitForBatchedUpdatesWithAct();
        });

        const {unmount} = renderManager();
        await waitForBatchedUpdatesWithAct();

        // When the CTA is pressed
        fireEvent.press(screen.getByText(ctaLabel));
        await waitForBatchedUpdatesWithAct();

        // Then dismissal precedes internal navigation so the window cannot flash back on the destination
        expect(mockDismissMarketingWindow).toHaveBeenCalledTimes(1);
        expect(mockDismissMarketingWindow).toHaveBeenCalledWith(announcement.updateKey);
        expect(mockNavigate).toHaveBeenCalledTimes(1);
        expect(mockNavigate).toHaveBeenCalledWith(ROUTES.INSIGHTS.getRoute(CONST.INSIGHTS.DASHBOARD.SPEND));
        expect(mockOpenExternalLink).not.toHaveBeenCalled();

        const dismissCallOrder = mockDismissMarketingWindow.mock.invocationCallOrder.at(0) ?? Number.NaN;
        const navigateCallOrder = mockNavigate.mock.invocationCallOrder.at(0) ?? Number.NaN;
        expect(dismissCallOrder).toBeLessThan(navigateCallOrder);

        expect(screen.queryByText(windowHeading)).toBeNull();
        unmount();
        renderManager();
        await waitForBatchedUpdatesWithAct();
        expect(screen.queryByText(windowHeading)).toBeNull();
    });

    it('never fetches workspace connections and enables the CTA immediately', async () => {
        // Given an admin of a connections-enabled workspace that is not the active one, which is the shape that used to trigger a connections prefetch
        await act(async () => {
            await setupOnyxBaseline();
            await Onyx.set(ONYXKEYS.BETAS, [CONST.BETAS.VENDOR_MATCHING]);
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, {
                ...buildAdminPolicy(),
                areConnectionsEnabled: true,
            });
            await Onyx.set(ONYXKEYS.NVP_ACTIVE_POLICY_ID, 'non-admin-policy');
            await waitForBatchedUpdatesWithAct();
        });

        renderManager();
        await waitForBatchedUpdatesWithAct();

        // Then targeting does not depend on the selected workspace or fetching its connections
        expect(mockOpenPolicyAccountingPage).not.toHaveBeenCalled();

        // When the CTA is pressed on the very first render
        expect(screen.getByText(ctaLabel)).not.toBeDisabled();
        fireEvent.press(screen.getByText(ctaLabel));
        await waitForBatchedUpdatesWithAct();

        // Then the fixed Spend destination works without waiting for workspace connections
        expect(mockNavigate).toHaveBeenCalledWith(ROUTES.INSIGHTS.getRoute(CONST.INSIGHTS.DASHBOARD.SPEND));
    });

    it('still dismisses before opening an external-link destination', async () => {
        // Given a future campaign that uses the existing external-link destination
        const externalUrl = 'https://help.expensify.com';
        jest.spyOn(ProductMarketingWindowUtils, 'getActiveProductMarketingAnnouncement').mockReturnValue({
            ...announcement,
            ctaDestination: {type: 'externalLink', url: externalUrl},
        });
        await act(async () => {
            await setupOnyxBaseline();
            await waitForBatchedUpdatesWithAct();
        });
        renderManager();
        await waitForBatchedUpdatesWithAct();

        // When the CTA is pressed
        fireEvent.press(screen.getByText(ctaLabel));
        await waitForBatchedUpdatesWithAct();

        // Then the route branch does not intercept external links or bypass dismissal
        expect(mockOpenExternalLink).toHaveBeenCalledWith(externalUrl);
        expect(mockNavigate).not.toHaveBeenCalled();
        expect(mockDismissMarketingWindow.mock.invocationCallOrder.at(0)).toBeLessThan(mockOpenExternalLink.mock.invocationCallOrder.at(0) ?? Number.NaN);
        expect(screen.queryByText(windowHeading)).toBeNull();
    });

    it('uses the fixed-width bottom-right overlay on wide layouts', async () => {
        mockUseResponsiveLayout.mockReturnValue({
            ...CONST.NAVIGATION_TESTS.DEFAULT_USE_RESPONSIVE_LAYOUT_VALUE,
            shouldUseNarrowLayout: false,
            isSmallScreenWidth: false,
        });
        await act(async () => {
            await setupOnyxBaseline();
            await waitForBatchedUpdatesWithAct();
        });

        renderManager();
        await waitForBatchedUpdatesWithAct();

        expect(screen.getByTestId('ProductMarketingWindowAnchor')).toHaveStyle({
            bottom: variables.productMarketingWindowOffset,
            right: variables.productMarketingWindowOffset,
            zIndex: variables.modalBaseZIndex,
        });
        expect(screen.getByTestId('ProductMarketingWindow')).toHaveStyle({
            width: variables.productMarketingWindowWidth,
            padding: 20,
        });
        expect(screen.getByTestId('ProductMarketingWindowVisual')).toHaveStyle({
            aspectRatio: variables.productMarketingWindowVisualAspectRatio,
            marginBottom: 16,
        });
        expect(screen.getByText(windowBody)).toHaveStyle({marginTop: 2});
        expect(screen.getByTestId('ProductMarketingWindowActions')).toHaveStyle({
            marginTop: 16,
        });
        expect(screen.getByTestId('ProductMarketingWindowDismiss')).toHaveStyle({
            minHeight: variables.componentSizeSmall,
        });
        expect(screen.getByTestId('ProductMarketingWindowCTA')).toHaveStyle({
            minHeight: variables.componentSizeSmall,
        });

        const buttons = screen.getAllByRole('button');
        expect(buttons).toHaveLength(2);
        expect(buttons.at(0)).toBe(screen.getByTestId('ProductMarketingWindowDismiss'));
        expect(buttons.at(1)).toBe(screen.getByTestId('ProductMarketingWindowCTA'));
    });

    it.each([
        [CONST.THEME.LIGHT, colors.green800, colors.productDark900, colors.productDark800],
        [CONST.THEME.LIGHT_CONTRAST, colors.green800, colors.productDark900, colors.productDark800],
        [CONST.THEME.DARK, colors.productLight100, colors.productLight900, colors.productLight800],
        [CONST.THEME.DARK_CONTRAST, colors.productLight100, colors.productLight900, colors.productLight800],
    ] as const)('uses the opposite product palette for the %s app theme', async (themePreference, backgroundColor, headingColor, bodyColor) => {
        await act(async () => {
            await setupOnyxBaseline();
            await waitForBatchedUpdatesWithAct();
        });

        renderManager(undefined, themePreference);
        await waitForBatchedUpdatesWithAct();

        expect(screen.getByTestId('ProductMarketingWindow')).toHaveStyle({
            backgroundColor,
        });
        expect(screen.getByText(windowHeading)).toHaveStyle({
            color: headingColor,
        });
        expect(screen.getByText(windowBody)).toHaveStyle({color: bodyColor});
        expect(screen.getByText(en.common.dismiss)).toHaveStyle({
            color: headingColor,
        });
    });

    it('places the narrow card above the tab bar safe area and margin', async () => {
        mockUseSafeAreaPaddings.mockReturnValue({
            paddingTop: 0,
            paddingBottom: 23.8,
            unmodifiedPaddings: {},
            insets: {top: 0, right: 0, bottom: 34, left: 0},
            safeAreaPaddingBottomStyle: {paddingBottom: 23.8},
        });
        await act(async () => {
            await setupOnyxBaseline();
            await waitForBatchedUpdatesWithAct();
        });

        renderManager();
        await waitForBatchedUpdatesWithAct();

        expect(screen.getByTestId('ProductMarketingWindowAnchor')).toHaveStyle({
            left: variables.productMarketingWindowHorizontalOffsetNarrow,
            right: variables.productMarketingWindowHorizontalOffsetNarrow,
            bottom: 23.8 + variables.productMarketingWindowOffsetNarrow,
            alignItems: 'center',
        });
        expect(mockUseSafeAreaPaddings).toHaveBeenCalledWith(true);
        // Full width up to the cap, so phones keep the near-full-width card while tablet-width viewports get a centered, clamped card.
        expect(screen.getByTestId('ProductMarketingWindow')).toHaveStyle({
            width: '100%',
            maxWidth: variables.productMarketingWindowMaxWidthNarrow,
            padding: 20,
        });
        expect(screen.getByTestId('ProductMarketingWindowDismiss')).toHaveStyle({
            minHeight: variables.componentSizeNormal,
        });
        expect(screen.getByTestId('ProductMarketingWindowCTA')).toHaveStyle({
            minHeight: variables.componentSizeNormal,
        });
    });

    it('uses the compact card width on extra-short landscape layouts', async () => {
        mockUseResponsiveLayout.mockReturnValue({
            ...CONST.NAVIGATION_TESTS.DEFAULT_USE_RESPONSIVE_LAYOUT_VALUE,
            shouldUseNarrowLayout: true,
            isExtraSmallScreenHeight: true,
            isInLandscapeMode: true,
        });
        await act(async () => {
            await setupOnyxBaseline();
            await waitForBatchedUpdatesWithAct();
        });

        renderManager();
        await waitForBatchedUpdatesWithAct();

        expect(screen.getByTestId('ProductMarketingWindowAnchor')).toHaveStyle({
            bottom: variables.productMarketingWindowOffsetNarrow,
        });
        expect(screen.getByTestId('ProductMarketingWindow')).toHaveStyle({
            width: '100%',
            maxWidth: variables.productMarketingWindowWidth,
            padding: 20,
        });
        expect(screen.getByTestId('ProductMarketingWindowVisual')).toHaveStyle({
            width: '100%',
            aspectRatio: variables.productMarketingWindowVisualAspectRatio,
        });
    });

    it('renders nothing while the Require 2FA page is showing', async () => {
        await act(async () => {
            await setupOnyxBaseline();
            await Onyx.merge(ONYXKEYS.ACCOUNT, {
                needsTwoFactorAuthSetup: true,
                requiresTwoFactorAuth: false,
            });
            await waitForBatchedUpdatesWithAct();
        });

        renderManager();
        await waitForBatchedUpdatesWithAct();

        expect(screen.queryByText(windowHeading)).toBeNull();

        // Once 2FA is set up the requirement page goes away, so the window is free to show again.
        await act(async () => {
            await Onyx.merge(ONYXKEYS.ACCOUNT, {
                needsTwoFactorAuthSetup: false,
                requiresTwoFactorAuth: true,
            });
            await waitForBatchedUpdatesWithAct();
        });

        expect(screen.getByText(windowHeading)).toBeTruthy();
    });

    it('hides the window while the first sign-in date is unavailable', async () => {
        // Given a signed-in account whose first-sign-in marker is missing
        await act(async () => {
            await setupOnyxBaseline();
            await Onyx.set(ONYXKEYS.NVP_PRIVATE_FIRST_SIGN_IN_DATE, null);
            await waitForBatchedUpdatesWithAct();
        });

        // When the manager renders
        renderManager();
        await waitForBatchedUpdatesWithAct();

        // Then the window stays hidden and no dismissal fires, because account age can't be proven without the marker
        expect(screen.queryByText(windowHeading)).toBeNull();
        expect(mockDismissMarketingWindow).not.toHaveBeenCalled();
    });

    it('hides the window for accounts that signed in less than seven days ago', async () => {
        // Given an announcement released after the first sign-in, so only the seven-day rule can hide the window,
        // and a first sign-in only three days ago, inside the seven-day shield
        const now = Date.now();
        const toUTCMarker = (time: number) => new Date(time).toISOString().replace('T', ' ').slice(0, 19);
        jest.spyOn(ProductMarketingWindowUtils, 'getActiveProductMarketingAnnouncement').mockReturnValue({
            ...announcement,
            releasedAt: toUTCMarker(now - 2 * 24 * 60 * 60 * 1000),
        });
        await act(async () => {
            await setupOnyxBaseline();
            await Onyx.set(ONYXKEYS.NVP_PRIVATE_FIRST_SIGN_IN_DATE, toUTCMarker(now - 3 * 24 * 60 * 60 * 1000));
            await waitForBatchedUpdatesWithAct();
        });

        // When the manager renders
        renderManager();
        await waitForBatchedUpdatesWithAct();

        // Then the window stays hidden and no dismissal fires, because new accounts are shielded for their first seven days
        expect(screen.queryByText(windowHeading)).toBeNull();
        expect(mockDismissMarketingWindow).not.toHaveBeenCalled();
    });

    it('hides the window when the announcement was released before the account first signed in', async () => {
        // Given a first sign-in that happened after the announcement was released
        await act(async () => {
            await setupOnyxBaseline();
            await Onyx.set(ONYXKEYS.NVP_PRIVATE_FIRST_SIGN_IN_DATE, '2026-12-02 00:00:00');
            await waitForBatchedUpdatesWithAct();
        });

        // When the manager renders
        renderManager();
        await waitForBatchedUpdatesWithAct();

        // Then the window stays hidden and no dismissal fires, because the announcement predates the account
        expect(screen.queryByText(windowHeading)).toBeNull();
        expect(mockDismissMarketingWindow).not.toHaveBeenCalled();
    });
});

describe('getProductMarketingAnnouncementEligibleAt', () => {
    const SEVEN_DAYS_IN_MS = 7 * 24 * 60 * 60 * 1000;
    const eligibleAnnouncement = getActiveProductMarketingAnnouncement(true);
    const releasedMs = Date.parse('2026-12-01T00:00:00Z');

    it('returns undefined when there is no announcement', () => {
        // Given no active announcement
        // When the eligibility timestamp is computed
        // Then it is undefined, because there is nothing that could ever become eligible
        expect(getProductMarketingAnnouncementEligibleAt(null, '2020-01-01 00:00:00')).toBeUndefined();
    });

    it('returns undefined when the first sign-in date is missing', () => {
        // Given an announcement but no first-sign-in marker
        // When the eligibility timestamp is computed
        // Then it is undefined, because the seven-day gate can't be anchored without a first sign-in
        expect(getProductMarketingAnnouncementEligibleAt(eligibleAnnouncement, undefined)).toBeUndefined();
    });

    it('returns undefined when the first sign-in date is invalid', () => {
        // Given a first-sign-in marker that is not a valid date
        // When the eligibility timestamp is computed
        // Then it is undefined, because an unparseable marker can't anchor the gate
        expect(getProductMarketingAnnouncementEligibleAt(eligibleAnnouncement, 'not-a-date')).toBeUndefined();
    });

    it('returns null (never) for an announcement released before the first sign-in', () => {
        // Given a first sign-in that happened after the announcement was released
        // When the eligibility timestamp is computed
        // Then it is null, because the announcement predates the account and must never show for it
        expect(getProductMarketingAnnouncementEligibleAt(eligibleAnnouncement, '2026-12-02 00:00:00')).toBeNull();
    });

    it('becomes eligible at the release when that is later than seven days after first sign-in', () => {
        // Given a first sign-in long before release, so the seven-day gate clears before the release date
        // When the eligibility timestamp is computed
        // Then it equals the release time, because that is the later of the two bounds
        expect(getProductMarketingAnnouncementEligibleAt(eligibleAnnouncement, '2026-11-01 00:00:00')).toBe(releasedMs);
    });

    it('becomes eligible seven days after first sign-in when that is later than the release', () => {
        // Given a first sign-in close enough to release that the seven-day gate clears after the release date
        // When the eligibility timestamp is computed
        // Then it equals first sign-in plus seven days, because that is the later of the two bounds
        expect(getProductMarketingAnnouncementEligibleAt(eligibleAnnouncement, '2026-11-28 00:00:00')).toBe(Date.parse('2026-11-28T00:00:00Z') + SEVEN_DAYS_IN_MS);
    });

    it('treats a release equal to first sign-in as eligible exactly seven days later', () => {
        // Given a first sign-in at the exact release moment, so both bounds coincide
        // When the eligibility timestamp is computed
        // Then it equals release plus seven days, because the seven-day gate is the binding bound
        expect(getProductMarketingAnnouncementEligibleAt(eligibleAnnouncement, '2026-12-01 00:00:00')).toBe(releasedMs + SEVEN_DAYS_IN_MS);
    });
});

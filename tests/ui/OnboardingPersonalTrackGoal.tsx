import {act, render, renderHook, screen, userEvent, waitFor} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';

import {CurrentReportIDContextProvider} from '@hooks/useCurrentReportID';
import * as useResponsiveLayoutModule from '@hooks/useResponsiveLayout';
import type ResponsiveLayoutResult from '@hooks/useResponsiveLayout/types';
import useTheme from '@hooks/useTheme';

import Navigation from '@libs/Navigation/Navigation';
import createPlatformStackNavigator from '@libs/Navigation/PlatformStackNavigation/createPlatformStackNavigator';
import type {OnboardingModalNavigatorParamList} from '@libs/Navigation/types';

import OnboardingPersonalTrackGoal from '@pages/OnboardingPersonalTrackGoal';

import {completeOnboarding} from '@userActions/Report';

import CONST from '@src/CONST';
import IntlStore from '@src/languages/IntlStore';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import SCREENS from '@src/SCREENS';

import type {ValueOf} from 'type-fest';

import {PortalProvider} from '@gorhom/portal';
import {NavigationContainer} from '@react-navigation/native';
import React from 'react';
import Onyx from 'react-native-onyx';

import getOnyxValue from '../utils/getOnyxValue';
import * as TestHelper from '../utils/TestHelper';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

const mockCompleteOnboarding = jest.mocked(completeOnboarding);
let mockIsHovered = false;

jest.mock('@components/Hoverable', () => ({
    __esModule: true,
    default: ({children}: {children: ((isHovered: boolean) => React.ReactNode) | React.ReactNode}) => (typeof children === 'function' ? children(mockIsHovered) : children),
}));

jest.mock('@userActions/Report', () => {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
    const actual = jest.requireActual('@userActions/Report');
    // eslint-disable-next-line @typescript-eslint/no-unsafe-return
    return {
        ...actual,
        completeOnboarding: jest.fn(),
    };
});

jest.mock('@userActions/Policy/Policy', () => {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
    const actual = jest.requireActual('@userActions/Policy/Policy');
    // eslint-disable-next-line @typescript-eslint/no-unsafe-return
    return {
        ...actual,
        createWorkspace: jest.fn().mockReturnValue({
            policyID: 'test-policy-id',
            adminsChatReportID: 'test-admins-report-id',
        }),
    };
});

TestHelper.setupGlobalFetchMock();

const translateGoal = (goal: ValueOf<typeof CONST.ONBOARDING_PERSONAL_TRACK_GOALS>) => TestHelper.translateLocal(`onboarding.personalTrackGoal.${goal}`);

const Stack = createPlatformStackNavigator<OnboardingModalNavigatorParamList>();

const navigate = jest.spyOn(Navigation, 'navigate');

const renderOnboardingPersonalTrackGoalPage = (
    initialRouteName: typeof SCREENS.ONBOARDING.PERSONAL_TRACK_GOAL,
    initialParams: OnboardingModalNavigatorParamList[typeof SCREENS.ONBOARDING.PERSONAL_TRACK_GOAL],
) => {
    return render(
        <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider, CurrentReportIDContextProvider]}>
            <PortalProvider>
                <NavigationContainer>
                    <Stack.Navigator initialRouteName={initialRouteName}>
                        <Stack.Screen
                            name={SCREENS.ONBOARDING.PERSONAL_TRACK_GOAL}
                            component={OnboardingPersonalTrackGoal}
                            initialParams={initialParams}
                        />
                    </Stack.Navigator>
                </NavigationContainer>
            </PortalProvider>
        </ComposeProviders>,
    );
};

describe('OnboardingPersonalTrackGoal Page', () => {
    beforeAll(() => {
        Onyx.init({
            keys: ONYXKEYS,
        });
        return IntlStore.load(CONST.LOCALES.EN);
    });

    beforeEach(() => {
        mockIsHovered = false;
        jest.spyOn(useResponsiveLayoutModule, 'default').mockReturnValue({
            isSmallScreenWidth: false,
            shouldUseNarrowLayout: false,
            isInNarrowPaneModal: false,
            isExtraSmallScreenHeight: false,
            isMediumScreenWidth: false,
            isLargeScreenWidth: false,
            isExtraLargeScreenWidth: false,
            isExtraSmallScreenWidth: false,
            isSmallScreen: false,
            onboardingIsMediumOrLargerScreenWidth: false,
            isInLandscapeMode: false,
        } satisfies ResponsiveLayoutResult);
    });

    afterEach(async () => {
        await act(async () => {
            await Onyx.clear();
        });
        jest.clearAllMocks();
    });

    it('should navigate to personal details page when user selects a goal and is from public domain', async () => {
        await TestHelper.signInWithTestUser();

        await act(async () => {
            await Onyx.merge(ONYXKEYS.ACCOUNT, {
                isFromPublicDomain: true,
                hasAccessibleDomainPolicies: false,
            });
        });

        const {unmount} = renderOnboardingPersonalTrackGoalPage(SCREENS.ONBOARDING.PERSONAL_TRACK_GOAL, {backTo: ''});

        await waitForBatchedUpdatesWithAct();

        const user = userEvent.setup();
        const goalLabel = translateGoal(CONST.ONBOARDING_PERSONAL_TRACK_GOALS.INVESTMENT_TRACKING);
        await user.press(screen.getByLabelText(goalLabel));

        await waitFor(() => {
            expect(navigate).toHaveBeenCalledWith(ROUTES.ONBOARDING_PERSONAL_DETAILS.getRoute(''));
        });

        unmount();
        await waitForBatchedUpdatesWithAct();
    });

    it('should complete the track workspace with the selected goal when user is from private domain with name set', async () => {
        jest.spyOn(Navigation, 'dismissModal').mockImplementation(() => {});
        jest.spyOn(Navigation, 'setNavigationActionToMicrotaskQueue').mockImplementation((callback: () => void) => callback());

        await TestHelper.signInWithTestUser();

        await act(async () => {
            await Onyx.merge(ONYXKEYS.ACCOUNT, {
                isFromPublicDomain: false,
                hasAccessibleDomainPolicies: true,
            });
            await Onyx.merge(ONYXKEYS.FORMS.ONBOARDING_PERSONAL_DETAILS_FORM, {
                firstName: 'Test',
                lastName: 'User',
            });
        });

        const {unmount} = renderOnboardingPersonalTrackGoalPage(SCREENS.ONBOARDING.PERSONAL_TRACK_GOAL, {backTo: ''});

        await waitForBatchedUpdatesWithAct();

        const user = userEvent.setup();
        const goalLabel = translateGoal(CONST.ONBOARDING_PERSONAL_TRACK_GOALS.INVESTMENT_TRACKING);
        await user.press(screen.getByLabelText(goalLabel));

        await waitFor(() => {
            expect(mockCompleteOnboarding).toHaveBeenCalledWith(
                expect.objectContaining({
                    engagementChoice: CONST.ONBOARDING_CHOICES.TRACK_PERSONAL,
                    firstName: 'Test',
                    lastName: 'User',
                    personalTrackGoal: CONST.ONBOARDING_PERSONAL_TRACK_GOALS.INVESTMENT_TRACKING,
                }),
            );
        });

        // Private-domain users already entered their name, so they should not be sent back to the personal details screen.
        expect(navigate).not.toHaveBeenCalledWith(ROUTES.ONBOARDING_PERSONAL_DETAILS.getRoute(''));

        unmount();
        await waitForBatchedUpdatesWithAct();
    });

    it.each([
        {title: 'has no accessible domain policies', account: {isFromPublicDomain: false, hasAccessibleDomainPolicies: false}, form: {firstName: 'Test', lastName: 'User'}},
        {title: 'has not entered a name', account: {isFromPublicDomain: false, hasAccessibleDomainPolicies: true}, form: {}},
    ])('should send a private-domain user who $title to the personal details screen instead of completing', async ({account, form}) => {
        // Given a private-domain user who is missing one of the two conditions for completing the track workspace from this screen
        await TestHelper.signInWithTestUser();

        await act(async () => {
            await Onyx.merge(ONYXKEYS.ACCOUNT, account);
            await Onyx.merge(ONYXKEYS.FORMS.ONBOARDING_PERSONAL_DETAILS_FORM, form);
        });

        const {unmount} = renderOnboardingPersonalTrackGoalPage(SCREENS.ONBOARDING.PERSONAL_TRACK_GOAL, {backTo: ''});
        await waitForBatchedUpdatesWithAct();

        // When the user picks a goal
        const user = userEvent.setup();
        await user.press(screen.getByLabelText(translateGoal(CONST.ONBOARDING_PERSONAL_TRACK_GOALS.INVESTMENT_TRACKING)));

        // Then the personal details screen opens
        await waitFor(() => {
            expect(navigate).toHaveBeenCalledWith(ROUTES.ONBOARDING_PERSONAL_DETAILS.getRoute(''));
        });
        // And the track workspace is not completed without them
        expect(mockCompleteOnboarding).not.toHaveBeenCalled();

        unmount();
        await waitForBatchedUpdatesWithAct();
    });

    it('should not select or save a goal when an anonymous user presses it', async () => {
        // Given an anonymous session, which is what the press handler has to read when the user presses a goal
        await TestHelper.signInWithTestUser();
        await act(async () => {
            await Onyx.merge(ONYXKEYS.SESSION, {authTokenType: CONST.AUTH_TOKEN_TYPES.ANONYMOUS});
        });
        const {unmount} = renderOnboardingPersonalTrackGoalPage(SCREENS.ONBOARDING.PERSONAL_TRACK_GOAL, {backTo: ''});
        await waitForBatchedUpdatesWithAct();

        // When they press a goal
        const user = userEvent.setup();
        await user.press(screen.getByLabelText(translateGoal(CONST.ONBOARDING_PERSONAL_TRACK_GOALS.INVESTMENT_TRACKING)));
        await waitForBatchedUpdatesWithAct();

        // Then the goal is not saved and onboarding does not continue, since anonymous users are sent to sign in instead
        expect(navigate).not.toHaveBeenCalledWith(ROUTES.ONBOARDING_PERSONAL_DETAILS.getRoute(''));
        expect(mockCompleteOnboarding).not.toHaveBeenCalled();
        expect(await getOnyxValue(ONYXKEYS.ONBOARDING_PERSONAL_TRACK_GOAL)).toBeUndefined();

        unmount();
        await waitForBatchedUpdatesWithAct();
    });

    it.each([false, true])('should restore a custom goal and keep its selected background (hovered: %s)', async (isHovered) => {
        // Given a persisted custom goal, which selects Something else on return
        await TestHelper.signInWithTestUser();

        const customGoal = 'My custom tracking goal';
        await act(async () => {
            await Onyx.set(ONYXKEYS.ONBOARDING_PERSONAL_TRACK_GOAL, customGoal);
        });

        // When the selected card is rendered with or without hover
        mockIsHovered = isHovered;
        const {result: theme} = renderHook(useTheme);
        const {unmount} = renderOnboardingPersonalTrackGoalPage(SCREENS.ONBOARDING.PERSONAL_TRACK_GOAL, {backTo: ''});

        await waitForBatchedUpdatesWithAct();

        // Then both the restored input and the active background remain visible
        await waitFor(() => {
            expect(screen.getByDisplayValue(customGoal)).toBeOnTheScreen();
            expect(screen.getByLabelText(translateGoal(CONST.ONBOARDING_PERSONAL_TRACK_GOALS.SOMETHING_ELSE))).toHaveStyle({backgroundColor: theme.current.hoverComponentBG});
        });

        unmount();
        await waitForBatchedUpdatesWithAct();
    });

    it('should validate and submit a custom goal without navigating when the option is first selected', async () => {
        // Given a signed-in user choosing how to track personal expenses
        await TestHelper.signInWithTestUser();
        const {unmount} = renderOnboardingPersonalTrackGoalPage(SCREENS.ONBOARDING.PERSONAL_TRACK_GOAL, {backTo: ''});
        await waitForBatchedUpdatesWithAct();
        const user = userEvent.setup();

        // When they select Something else, the row reveals the input instead of completing onboarding
        await user.press(screen.getByLabelText(translateGoal(CONST.ONBOARDING_PERSONAL_TRACK_GOALS.SOMETHING_ELSE)));

        // Then submitting an empty input shows the validation error without navigating
        expect(navigate).not.toHaveBeenCalled();
        await user.press(screen.getByText(TestHelper.translateLocal('common.continue')));
        expect(screen.getByText(TestHelper.translateLocal('common.error.fieldRequired'))).toBeOnTheScreen();
        expect(navigate).not.toHaveBeenCalled();

        // When they enter their goal and continue
        await user.type(screen.getByLabelText(TestHelper.translateLocal('onboarding.personalTrackGoal.somethingElsePlaceholder')), '  My custom goal  ');
        await user.press(screen.getByText(TestHelper.translateLocal('common.continue')));

        // Then the trimmed goal is persisted and the next step opens
        await waitFor(() => {
            expect(navigate).toHaveBeenCalledWith(ROUTES.ONBOARDING_PERSONAL_DETAILS.getRoute(''));
        });
        expect(screen.queryByText(TestHelper.translateLocal('common.error.fieldRequired'))).not.toBeOnTheScreen();
        const storedGoal = await getOnyxValue(ONYXKEYS.ONBOARDING_PERSONAL_TRACK_GOAL);
        expect(storedGoal).toBe('My custom goal');

        unmount();
        await waitForBatchedUpdatesWithAct();
    });
});

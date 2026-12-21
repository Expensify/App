import {act, render, screen, userEvent, waitFor} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';

import {CurrentReportIDContextProvider} from '@hooks/useCurrentReportID';
import * as useResponsiveLayoutModule from '@hooks/useResponsiveLayout';
import type ResponsiveLayoutResult from '@hooks/useResponsiveLayout/types';

import Navigation from '@libs/Navigation/Navigation';
import createPlatformStackNavigator from '@libs/Navigation/PlatformStackNavigation/createPlatformStackNavigator';
import type {OnboardingModalNavigatorParamList} from '@libs/Navigation/types';

import OnboardingPurpose from '@pages/OnboardingPurpose';

import {createWorkspace} from '@userActions/Policy/Policy';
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

import createMock from '../utils/createMock';
import getOnyxValue from '../utils/getOnyxValue';
import * as TestHelper from '../utils/TestHelper';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

const mockCompleteOnboarding = jest.mocked(completeOnboarding);
const mockCreateWorkspace = jest.mocked(createWorkspace);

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

// Helper to translate onboarding purpose keys that use dynamic CONST values
const translatePurpose = (choice: ValueOf<typeof CONST.SELECTABLE_ONBOARDING_CHOICES>) => TestHelper.translateLocal(`onboarding.purpose.${choice}`);

const Stack = createPlatformStackNavigator<OnboardingModalNavigatorParamList>();

const navigate = jest.spyOn(Navigation, 'navigate');

const renderOnboardingPurposePage = (initialRouteName: typeof SCREENS.ONBOARDING.PURPOSE, initialParams: OnboardingModalNavigatorParamList[typeof SCREENS.ONBOARDING.PURPOSE]) => {
    return render(
        <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider, CurrentReportIDContextProvider]}>
            <PortalProvider>
                <NavigationContainer>
                    <Stack.Navigator initialRouteName={initialRouteName}>
                        <Stack.Screen
                            name={SCREENS.ONBOARDING.PURPOSE}
                            component={OnboardingPurpose}
                            initialParams={initialParams}
                        />
                    </Stack.Navigator>
                </NavigationContainer>
            </PortalProvider>
        </ComposeProviders>,
    );
};

describe('OnboardingPurpose Page', () => {
    beforeAll(() => {
        Onyx.init({
            keys: ONYXKEYS,
        });
        return IntlStore.load(CONST.LOCALES.EN);
    });

    beforeEach(() => {
        jest.spyOn(useResponsiveLayoutModule, 'default').mockReturnValue(
            createMock<ResponsiveLayoutResult>({
                isSmallScreenWidth: false,
                shouldUseNarrowLayout: false,
            }),
        );
    });

    afterEach(async () => {
        await act(async () => {
            await Onyx.clear();
        });
        jest.clearAllMocks();
    });

    it('should navigate to personal details page when user selects a purpose and is from public domain', async () => {
        await TestHelper.signInWithTestUser();

        await act(async () => {
            await Onyx.merge(ONYXKEYS.ACCOUNT, {
                isFromPublicDomain: true,
                hasAccessibleDomainPolicies: false,
            });
        });

        const {unmount} = renderOnboardingPurposePage(SCREENS.ONBOARDING.PURPOSE, {backTo: ''});

        await waitForBatchedUpdatesWithAct();

        const user = userEvent.setup();
        const employerLabel = translatePurpose(CONST.ONBOARDING_CHOICES.EMPLOYER);
        const employerOption = screen.getByLabelText(employerLabel);
        await user.press(employerOption);

        await waitFor(() => {
            expect(navigate).toHaveBeenCalledWith(ROUTES.ONBOARDING_PERSONAL_DETAILS.getRoute(''));
        });

        unmount();
        await waitForBatchedUpdatesWithAct();
    });

    it('should navigate to employees page when user selects MANAGE_TEAM', async () => {
        await TestHelper.signInWithTestUser();

        await act(async () => {
            await Onyx.merge(ONYXKEYS.ACCOUNT, {
                isFromPublicDomain: false,
                hasAccessibleDomainPolicies: true,
            });
        });

        const {unmount} = renderOnboardingPurposePage(SCREENS.ONBOARDING.PURPOSE, {backTo: ''});

        await waitForBatchedUpdatesWithAct();

        const user = userEvent.setup();
        const manageTeamLabel = translatePurpose(CONST.ONBOARDING_CHOICES.MANAGE_TEAM);
        const manageTeamOption = screen.getByLabelText(manageTeamLabel);
        await user.press(manageTeamOption);

        await waitFor(() => {
            expect(navigate).toHaveBeenCalledWith(ROUTES.ONBOARDING_EMPLOYEES.getRoute(''));
        });

        unmount();
        await waitForBatchedUpdatesWithAct();
    });

    it('should navigate to the workspace list only once when Join Workspace is pressed twice', async () => {
        const testEmail = 'test@user.com';
        await TestHelper.signInWithTestUser();
        await act(async () => {
            await Onyx.merge(ONYXKEYS.ACCOUNT, {
                isFromPublicDomain: false,
                hasAccessibleDomainPolicies: true,
            });
            await Onyx.merge(ONYXKEYS.LOGINS, {
                [`1_${testEmail}`]: {
                    partnerID: 1,
                    partnerUserID: testEmail,
                    validatedDate: 'fake-validatedDate',
                },
            });
        });

        const {unmount} = renderOnboardingPurposePage(SCREENS.ONBOARDING.PURPOSE, {backTo: ''});
        await waitForBatchedUpdatesWithAct();
        navigate.mockClear();

        const user = userEvent.setup();
        const joinWorkspaceOption = screen.getByLabelText(translatePurpose(CONST.ONBOARDING_CHOICES.JOIN_WORKSPACE));
        await user.press(joinWorkspaceOption);
        await user.press(joinWorkspaceOption);

        await waitFor(() => {
            expect(navigate).toHaveBeenCalledTimes(1);
            expect(navigate).toHaveBeenCalledWith(ROUTES.ONBOARDING_WORKSPACES.getRoute(ROUTES.ONBOARDING_PERSONAL_DETAILS.getRoute()));
        });

        unmount();
        await waitForBatchedUpdatesWithAct();
    });

    it('should clear a stale merge-blocked flag when a public-domain user selects Join Workspace', async () => {
        // Given a public-domain user whose earlier work email merge was blocked
        await TestHelper.signInWithTestUser(1, 'test@gmail.com');
        await act(async () => {
            await Onyx.merge(ONYXKEYS.NVP_ONBOARDING, {isMergingAccountBlocked: true});
        });

        const {unmount} = renderOnboardingPurposePage(SCREENS.ONBOARDING.PURPOSE, {backTo: ''});
        await waitForBatchedUpdatesWithAct();

        // When they select Join Workspace
        const user = userEvent.setup();
        await user.press(screen.getByLabelText(translatePurpose(CONST.ONBOARDING_CHOICES.JOIN_WORKSPACE)));
        await waitForBatchedUpdatesWithAct();

        // Then the flag is cleared so the work email step shows the form instead of the blocked view
        expect(navigate).toHaveBeenCalledWith(ROUTES.ONBOARDING_WORK_EMAIL.getRoute());
        const onboarding = await getOnyxValue(ONYXKEYS.NVP_ONBOARDING);
        expect(onboarding?.isMergingAccountBlocked).toBe(false);

        unmount();
        await waitForBatchedUpdatesWithAct();
    });

    it('should hide retained merge guidance while still displaying transient purpose errors', async () => {
        // Given persisted merge guidance left behind after Got it, with the email still in the form
        const workEmail = 'tester@applause.expensifail.com';
        await TestHelper.signInWithTestUser(1, 'test@gmail.com');
        await act(async () => {
            await Onyx.merge(ONYXKEYS.FORMS.ONBOARDING_WORK_EMAIL_FORM, {onboardingWorkEmail: workEmail});
            await Onyx.set(ONYXKEYS.ONBOARDING_MERGE_ACCOUNT_BLOCKED_TRANSLATION_KEY, 'onboarding.mergeBlockScreen.domainControlledSubtitle');
        });

        // When the next onboarding screen renders
        const {unmount} = renderOnboardingPurposePage(SCREENS.ONBOARDING.PURPOSE, {backTo: ''});
        await waitForBatchedUpdatesWithAct();

        // Then blocked guidance is hidden without suppressing unrelated form/navigation feedback
        expect(screen.queryByText(TestHelper.translateLocal('onboarding.mergeBlockScreen.domainControlledSubtitle', workEmail))).not.toBeOnTheScreen();
        expect(screen.queryByText(/undefined is a domain controlled login/)).not.toBeOnTheScreen();
        await act(async () => {
            await Onyx.set(ONYXKEYS.ONBOARDING_ERROR_MESSAGE_TRANSLATION_KEY, 'onboarding.purpose.errorBackButton');
        });
        expect(screen.getByText(TestHelper.translateLocal('onboarding.purpose.errorBackButton'))).toBeOnTheScreen();
        expect(await getOnyxValue(ONYXKEYS.ONBOARDING_MERGE_ACCOUNT_BLOCKED_TRANSLATION_KEY)).toBe('onboarding.mergeBlockScreen.domainControlledSubtitle');

        unmount();
        await waitForBatchedUpdatesWithAct();
    });

    it('should show the work email in the domain controlled merge error', async () => {
        // Given a work email saved in the onboarding form, because the merge-block message names the email the user tried to merge
        const workEmail = 'tester@applause.expensifail.com';
        await TestHelper.signInWithTestUser(1, 'test@gmail.com');
        await act(async () => {
            await Onyx.merge(ONYXKEYS.FORMS.ONBOARDING_WORK_EMAIL_FORM, {onboardingWorkEmail: workEmail});
        });
        const {unmount} = renderOnboardingPurposePage(SCREENS.ONBOARDING.PURPOSE, {backTo: ''});
        await waitForBatchedUpdatesWithAct();

        // When the domain controlled error is shown on the purpose screen
        await act(async () => {
            await Onyx.set(ONYXKEYS.ONBOARDING_ERROR_MESSAGE_TRANSLATION_KEY, 'onboarding.mergeBlockScreen.domainControlledSubtitle');
        });

        // Then the message names the saved work email, so the user knows which login is domain controlled
        expect(screen.getByText(TestHelper.translateLocal('onboarding.mergeBlockScreen.domainControlledSubtitle', workEmail))).toBeOnTheScreen();

        unmount();
        await waitForBatchedUpdatesWithAct();
    });

    it('should navigate to personal details page when user selects EMPLOYER and is from public domain', async () => {
        await TestHelper.signInWithTestUser();

        await act(async () => {
            await Onyx.merge(ONYXKEYS.ACCOUNT, {
                isFromPublicDomain: true,
                hasAccessibleDomainPolicies: false,
            });
        });

        const {unmount} = renderOnboardingPurposePage(SCREENS.ONBOARDING.PURPOSE, {backTo: ''});

        await waitForBatchedUpdatesWithAct();

        const user = userEvent.setup();
        const employerLabel = translatePurpose(CONST.ONBOARDING_CHOICES.EMPLOYER);
        const employerOption = screen.getByLabelText(employerLabel);
        await user.press(employerOption);

        await waitFor(() => {
            expect(navigate).toHaveBeenCalledWith(ROUTES.ONBOARDING_PERSONAL_DETAILS.getRoute(''));
        });

        unmount();
        await waitForBatchedUpdatesWithAct();
    });

    it('should create a Submit workspace when user selects EMPLOYER and is from private domain with name set', async () => {
        jest.spyOn(Navigation, 'dismissModal').mockImplementation(({afterTransition} = {}) => {
            afterTransition?.();
        });
        jest.spyOn(Navigation, 'setNavigationActionToMicrotaskQueue').mockImplementation((callback: () => void) => callback());

        const testEmail = 'test@user.com';
        await TestHelper.signInWithTestUser();

        await act(async () => {
            await Onyx.merge(ONYXKEYS.ACCOUNT, {
                isFromPublicDomain: false,
                hasAccessibleDomainPolicies: true,
            });
            await Onyx.merge(ONYXKEYS.LOGINS, {
                [`1_${testEmail}`]: {
                    partnerID: 1,
                    partnerUserID: testEmail,
                    validatedDate: 'fake-validatedDate',
                },
            });
            await Onyx.merge(ONYXKEYS.FORMS.ONBOARDING_PERSONAL_DETAILS_FORM, {
                firstName: 'Test',
                lastName: 'User',
            });
        });

        const {unmount} = renderOnboardingPurposePage(SCREENS.ONBOARDING.PURPOSE, {backTo: ''});

        await waitForBatchedUpdatesWithAct();

        const user = userEvent.setup();
        const employerLabel = translatePurpose(CONST.ONBOARDING_CHOICES.EMPLOYER);
        const employerOption = screen.getByLabelText(employerLabel);
        await user.press(employerOption);

        await waitFor(() => {
            expect(mockCreateWorkspace).toHaveBeenCalledWith(
                expect.objectContaining({
                    type: CONST.POLICY.TYPE.SUBMIT,
                    engagementChoice: CONST.ONBOARDING_CHOICES.EMPLOYER,
                }),
            );
        });

        // Then the user is not also sent to the personal details screen, because a saved name means the workspace is created from here
        await waitForBatchedUpdatesWithAct();
        expect(navigate).not.toHaveBeenCalledWith(ROUTES.ONBOARDING_PERSONAL_DETAILS.getRoute(''));

        unmount();
        await waitForBatchedUpdatesWithAct();
    });

    it('should create a Submit workspace from Purpose when EMPLOYER is selected and personal details already exist', async () => {
        jest.spyOn(Navigation, 'dismissModal').mockImplementation(({afterTransition} = {}) => {
            afterTransition?.();
        });
        jest.spyOn(Navigation, 'setNavigationActionToMicrotaskQueue').mockImplementation((callback: () => void) => callback());

        await TestHelper.signInWithTestUser();

        await act(async () => {
            await Onyx.merge(ONYXKEYS.ACCOUNT, {
                isFromPublicDomain: true,
                hasAccessibleDomainPolicies: false,
            });
            await Onyx.merge(ONYXKEYS.FORMS.ONBOARDING_PERSONAL_DETAILS_FORM, {
                firstName: 'Test',
                lastName: 'User',
            });
            await Onyx.set(ONYXKEYS.CONCIERGE_REPORT_ID, 'concierge-report-id');
        });

        const onyxSetSpy = jest.spyOn(Onyx, 'set');
        onyxSetSpy.mockClear();

        const {unmount} = renderOnboardingPurposePage(SCREENS.ONBOARDING.PURPOSE, {backTo: ''});

        await waitForBatchedUpdatesWithAct();

        const user = userEvent.setup();
        const employerLabel = translatePurpose(CONST.ONBOARDING_CHOICES.EMPLOYER);
        const employerOption = screen.getByLabelText(employerLabel);
        await user.press(employerOption);

        await waitFor(() => {
            expect(mockCreateWorkspace).toHaveBeenCalledWith(
                expect.objectContaining({
                    type: CONST.POLICY.TYPE.SUBMIT,
                    engagementChoice: CONST.ONBOARDING_CHOICES.EMPLOYER,
                }),
            );
        });

        await waitFor(() => {
            expect(mockCompleteOnboarding).toHaveBeenCalledWith(
                expect.objectContaining({
                    engagementChoice: CONST.ONBOARDING_CHOICES.EMPLOYER,
                    onboardingPolicyID: 'test-policy-id',
                }),
            );
        });

        // Then Employer onboarding lands on the Concierge DM, where the Submit welcome is posted, because #admins stays hidden
        await waitFor(() => {
            expect(navigate).toHaveBeenCalledWith(ROUTES.REPORT_WITH_ID.getRoute('concierge-report-id'));
        });
        expect(onyxSetSpy).not.toHaveBeenCalledWith(ONYXKEYS.NVP_ONBOARDING_RHP_VARIANT, CONST.ONBOARDING_RHP_VARIANT.RHP_ADMINS_ROOM);

        // And the side panel stays closed, so there is no second onboarding place
        expect((await getOnyxValue(ONYXKEYS.NVP_SIDE_PANEL))?.open).toBeFalsy();

        onyxSetSpy.mockRestore();
        unmount();
        await waitForBatchedUpdatesWithAct();
    });

    it('should navigate to personal details page when user selects TRACK_BUSINESS and is from public domain', async () => {
        await TestHelper.signInWithTestUser();

        await act(async () => {
            await Onyx.merge(ONYXKEYS.ACCOUNT, {
                isFromPublicDomain: true,
                hasAccessibleDomainPolicies: false,
            });
        });

        const {unmount} = renderOnboardingPurposePage(SCREENS.ONBOARDING.PURPOSE, {backTo: ''});

        await waitForBatchedUpdatesWithAct();

        const user = userEvent.setup();
        const trackBusinessLabel = translatePurpose(CONST.ONBOARDING_CHOICES.TRACK_BUSINESS);
        const trackBusinessOption = screen.getByLabelText(trackBusinessLabel);
        await user.press(trackBusinessOption);

        await waitFor(() => {
            expect(navigate).toHaveBeenCalledWith(ROUTES.ONBOARDING_PERSONAL_DETAILS.getRoute(''));
        });

        unmount();
        await waitForBatchedUpdatesWithAct();
    });

    it('should navigate to personal track goal page when user selects TRACK_PERSONAL and is from public domain', async () => {
        await TestHelper.signInWithTestUser();

        await act(async () => {
            await Onyx.merge(ONYXKEYS.ACCOUNT, {
                isFromPublicDomain: true,
                hasAccessibleDomainPolicies: false,
            });
        });

        const {unmount} = renderOnboardingPurposePage(SCREENS.ONBOARDING.PURPOSE, {backTo: ''});

        await waitForBatchedUpdatesWithAct();

        const user = userEvent.setup();
        const trackPersonalLabel = translatePurpose(CONST.ONBOARDING_CHOICES.TRACK_PERSONAL);
        const trackPersonalOption = screen.getByLabelText(trackPersonalLabel);
        await user.press(trackPersonalOption);

        await waitFor(() => {
            expect(navigate).toHaveBeenCalledWith(ROUTES.ONBOARDING_PERSONAL_TRACK_GOAL.getRoute(''));
        });

        unmount();
        await waitForBatchedUpdatesWithAct();
    });

    it('should call completeOnboarding with introSelected when user is from private domain and selects a direct-complete choice', async () => {
        await TestHelper.signInWithTestUser();

        const introSelectedValue = {
            choice: CONST.ONBOARDING_CHOICES.EMPLOYER,
            inviteType: CONST.ONBOARDING_INVITE_TYPES.CHAT,
            companySize: CONST.ONBOARDING_COMPANY_SIZE.LEGACY_MICRO,
        };

        await act(async () => {
            await Onyx.merge(ONYXKEYS.ACCOUNT, {
                isFromPublicDomain: false,
                hasAccessibleDomainPolicies: true,
            });
            await Onyx.merge(ONYXKEYS.FORMS.ONBOARDING_PERSONAL_DETAILS_FORM, {
                firstName: 'Test',
                lastName: 'User',
            });
            await Onyx.set(ONYXKEYS.NVP_INTRO_SELECTED, introSelectedValue);
            await Onyx.set(ONYXKEYS.NVP_ONBOARDING, {selfTourViewed: true});
        });

        const {unmount} = renderOnboardingPurposePage(SCREENS.ONBOARDING.PURPOSE, {backTo: ''});

        await waitForBatchedUpdatesWithAct();

        // Select EMPLOYER which triggers completeOnboarding directly for private domain users
        const user = userEvent.setup();
        const employerLabel = translatePurpose(CONST.ONBOARDING_CHOICES.EMPLOYER);
        const employerOption = screen.getByLabelText(employerLabel);
        await user.press(employerOption);

        await waitFor(() => {
            expect(mockCompleteOnboarding).toHaveBeenCalledWith(
                expect.objectContaining({
                    engagementChoice: CONST.ONBOARDING_CHOICES.EMPLOYER,
                    firstName: 'Test',
                    lastName: 'User',
                    introSelected: introSelectedValue,
                    isSelfTourViewed: true,
                }),
            );
        });

        mockCompleteOnboarding.mockClear();
        unmount();
        await waitForBatchedUpdatesWithAct();
    });

    it('should pass the onboarding data stored when the user selects LOOKING_AROUND to completeOnboarding', async () => {
        // Given a private-domain user signed in with a non-default account ID, whose #admins chat and Concierge chat ID were stored when the page opened,
        // because the page subscribes to those two to build its keys, and whose other onboarding data is stored only after that
        const ACCOUNT_ID = 4242;
        const FIRST_NAME = 'Ada';
        const LAST_NAME = 'Lovelace';
        const ONBOARDING_POLICY_ID = 'onboarding-policy-id';
        const ADMINS_CHAT_REPORT_ID = 'onboarding-admins-chat-report-id';
        const CONCIERGE_REPORT_ID = 'concierge-chat-report-id';
        const COMPANY_SIZE = CONST.ONBOARDING_COMPANY_SIZE.MEDIUM;
        const INTRO_SELECTED = {
            choice: CONST.ONBOARDING_CHOICES.LOOKING_AROUND,
            inviteType: CONST.ONBOARDING_INVITE_TYPES.CHAT,
            companySize: COMPANY_SIZE,
        };
        mockCompleteOnboarding.mockResolvedValueOnce(undefined);
        await TestHelper.signInWithTestUser(ACCOUNT_ID, 'ada@private-domain.com');

        await act(async () => {
            await Onyx.set(ONYXKEYS.ONBOARDING_ADMINS_CHAT_REPORT_ID, ADMINS_CHAT_REPORT_ID);
            await Onyx.set(ONYXKEYS.CONCIERGE_REPORT_ID, CONCIERGE_REPORT_ID);
        });

        const {unmount} = renderOnboardingPurposePage(SCREENS.ONBOARDING.PURPOSE, {backTo: ''});
        await waitForBatchedUpdatesWithAct();

        // When the name, onboarding workspace, company size, intro selection, tour state and Concierge chat are stored after the page opened,
        // so each value is distinguishable from its fallback, and then the user selects LOOKING_AROUND, the only purpose that completes onboarding straight from this page
        await act(async () => {
            await Onyx.merge(ONYXKEYS.ACCOUNT, {
                isFromPublicDomain: false,
                hasAccessibleDomainPolicies: true,
            });
            await Onyx.merge(ONYXKEYS.FORMS.ONBOARDING_PERSONAL_DETAILS_FORM, {
                firstName: FIRST_NAME,
                lastName: LAST_NAME,
            });
            await Onyx.set(ONYXKEYS.ONBOARDING_POLICY_ID, ONBOARDING_POLICY_ID);
            await Onyx.set(ONYXKEYS.ONBOARDING_COMPANY_SIZE, COMPANY_SIZE);
            await Onyx.set(ONYXKEYS.NVP_INTRO_SELECTED, INTRO_SELECTED);
            await Onyx.set(ONYXKEYS.NVP_ONBOARDING, {selfTourViewed: true});
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${CONCIERGE_REPORT_ID}`, {
                reportID: CONCIERGE_REPORT_ID,
            });
        });
        const user = userEvent.setup();
        await user.press(screen.getByLabelText(translatePurpose(CONST.ONBOARDING_CHOICES.LOOKING_AROUND)));
        await waitForBatchedUpdatesWithAct();

        // Then the name, onboarding workspace, #admins chat, company size, intro selection, tour state, Concierge chat and
        // signed-in account reach completeOnboarding, so the backend sets up onboarding for this user and not with fallbacks
        expect(mockCompleteOnboarding).toHaveBeenCalledWith(
            expect.objectContaining({
                engagementChoice: CONST.ONBOARDING_CHOICES.LOOKING_AROUND,
                firstName: FIRST_NAME,
                lastName: LAST_NAME,
                onboardingPolicyID: ONBOARDING_POLICY_ID,
                adminsChatReportID: ADMINS_CHAT_REPORT_ID,
                companySize: COMPANY_SIZE,
                introSelected: INTRO_SELECTED,
                isSelfTourViewed: true,
                conciergeChat: expect.objectContaining({
                    reportID: CONCIERGE_REPORT_ID,
                }),
                currentUserAccountID: ACCOUNT_ID,
            }),
        );

        unmount();
        await waitForBatchedUpdatesWithAct();
    });

    it('gives each purpose option its own Sentry label', async () => {
        // Given the purpose page with every selectable option
        await TestHelper.signInWithTestUser();
        const {unmount} = renderOnboardingPurposePage(SCREENS.ONBOARDING.PURPOSE, {backTo: ''});
        await waitForBatchedUpdatesWithAct();

        // When reading the Sentry label of each option
        const labels = Object.values(CONST.SELECTABLE_ONBOARDING_CHOICES).map((choice): unknown => {
            const option = screen.getByLabelText(translatePurpose(choice));
            const dataSet: unknown = option.props.dataSet;
            const dataSetLabel = typeof dataSet === 'object' && dataSet !== null && 'sentryLabel' in dataSet ? dataSet.sentryLabel : undefined;
            const propLabel: unknown = option.props.sentryLabel;
            return propLabel ?? dataSetLabel;
        });

        // Then every option has a distinct label in the Onboarding-PurposeItem group, so analytics can tell them apart without the accessibility label
        expect(labels).toEqual(Object.values(CONST.SENTRY_LABEL.ONBOARDING.PURPOSE_ITEM));

        unmount();
        await waitForBatchedUpdatesWithAct();
    });
});

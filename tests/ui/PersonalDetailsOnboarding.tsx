import {act, fireEvent, render, screen, waitFor} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {CurrentUserPersonalDetailsProvider} from '@components/CurrentUserPersonalDetailsProvider';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';

import {CurrentReportIDContextProvider} from '@hooks/useCurrentReportID';
import * as useResponsiveLayoutModule from '@hooks/useResponsiveLayout';
import type ResponsiveLayoutResult from '@hooks/useResponsiveLayout/types';

import Navigation from '@libs/Navigation/Navigation';
import createPlatformStackNavigator from '@libs/Navigation/PlatformStackNavigation/createPlatformStackNavigator';

import type {OnboardingModalNavigatorParamList} from '@navigation/types';

import OnboardingPersonalDetails from '@pages/OnboardingPersonalDetails';

import {createWorkspace} from '@userActions/Policy/Policy';
import {completeOnboarding} from '@userActions/Report';

import CONST from '@src/CONST';
import IntlStore from '@src/languages/IntlStore';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import SCREENS from '@src/SCREENS';
import type {Policy} from '@src/types/onyx';

import {PortalProvider} from '@gorhom/portal';
import {NavigationContainer} from '@react-navigation/native';
import React from 'react';
import Onyx from 'react-native-onyx';

import createMock from '../utils/createMock';
import * as TestHelper from '../utils/TestHelper';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

const mockCreateWorkspace = jest.mocked(createWorkspace);
const mockCompleteOnboarding = jest.mocked(completeOnboarding);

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

const Stack = createPlatformStackNavigator<OnboardingModalNavigatorParamList>();

const navigate = jest.spyOn(Navigation, 'navigate');

const fakeEmail = 'fake@gmail.com';
const mockLoginList = {
    [`1_${fakeEmail}`]: {
        partnerID: 1,
        partnerUserID: fakeEmail,
        validatedDate: 'fake-validatedDate',
    },
};

const renderOnboardingPersonalDetailsPage = (
    initialRouteName: typeof SCREENS.ONBOARDING.PERSONAL_DETAILS,
    initialParams: OnboardingModalNavigatorParamList[typeof SCREENS.ONBOARDING.PERSONAL_DETAILS],
) => {
    return render(
        <ComposeProviders components={[OnyxListItemProvider, CurrentUserPersonalDetailsProvider, LocaleContextProvider, CurrentReportIDContextProvider]}>
            <PortalProvider>
                <NavigationContainer>
                    <Stack.Navigator initialRouteName={initialRouteName}>
                        <Stack.Screen
                            name={SCREENS.ONBOARDING.PERSONAL_DETAILS}
                            component={OnboardingPersonalDetails}
                            initialParams={initialParams}
                        />
                    </Stack.Navigator>
                </NavigationContainer>
            </PortalProvider>
        </ComposeProviders>,
    );
};

describe('OnboardingPersonalDetails Page', () => {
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

    it('should navigate to Onboarding Private Domain page when submitting form and user is routed app via VSB with unvalidated account and private domain', async () => {
        await TestHelper.signInWithTestUser();

        // Setup account as private domain and has accessible policies
        await act(async () => {
            await Onyx.merge(ONYXKEYS.ACCOUNT, {
                isFromPublicDomain: false,
                hasAccessibleDomainPolicies: true,
            });
            await Onyx.merge(ONYXKEYS.LOGINS, mockLoginList);
            await Onyx.merge(ONYXKEYS.NVP_ONBOARDING, {
                signupQualifier: CONST.ONBOARDING_SIGNUP_QUALIFIERS.VSB,
            });
            await Onyx.merge(ONYXKEYS.ONBOARDING_PURPOSE_SELECTED, CONST.ONBOARDING_CHOICES.MANAGE_TEAM);
        });

        const {unmount} = renderOnboardingPersonalDetailsPage(SCREENS.ONBOARDING.PERSONAL_DETAILS, {backTo: ''});

        await waitForBatchedUpdatesWithAct();

        // Submit the form
        fireEvent.press(screen.getByText(TestHelper.translateLocal('common.continue')));
        await waitForBatchedUpdatesWithAct();

        await waitFor(() => {
            expect(navigate).toHaveBeenCalledWith(ROUTES.ONBOARDING_PRIVATE_DOMAIN.getRoute());
        });

        unmount();
        await waitForBatchedUpdatesWithAct();
    });

    it('should navigate to Onboarding workspaces page when submitting form and user is routed app via SMB with unvalidated account and private domain', async () => {
        await TestHelper.signInWithTestUser();

        // Setup account as private domain and has accessible policies
        await act(async () => {
            await Onyx.merge(ONYXKEYS.ACCOUNT, {
                isFromPublicDomain: false,
                hasAccessibleDomainPolicies: true,
            });
            await Onyx.merge(ONYXKEYS.LOGINS, mockLoginList);
            await Onyx.merge(ONYXKEYS.NVP_ONBOARDING, {
                signupQualifier: CONST.ONBOARDING_SIGNUP_QUALIFIERS.SMB,
            });
            await Onyx.merge(ONYXKEYS.ONBOARDING_PURPOSE_SELECTED, CONST.ONBOARDING_CHOICES.MANAGE_TEAM);
        });

        const {unmount} = renderOnboardingPersonalDetailsPage(SCREENS.ONBOARDING.PERSONAL_DETAILS, {backTo: ''});

        await waitForBatchedUpdatesWithAct();

        // Submit the form
        fireEvent.press(screen.getByText(TestHelper.translateLocal('common.continue')));
        await waitForBatchedUpdatesWithAct();

        await waitFor(() => {
            expect(navigate).toHaveBeenCalledWith(ROUTES.ONBOARDING_PRIVATE_DOMAIN.getRoute());
        });

        unmount();
        await waitForBatchedUpdatesWithAct();
    });

    it('should navigate to Onboarding workspaces page when submitting form with EMPLOYER and validated private domain', async () => {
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
            await Onyx.set(ONYXKEYS.ONBOARDING_PURPOSE_SELECTED, CONST.ONBOARDING_CHOICES.EMPLOYER);
        });

        const {unmount} = renderOnboardingPersonalDetailsPage(SCREENS.ONBOARDING.PERSONAL_DETAILS, {backTo: ''});

        await waitForBatchedUpdatesWithAct();

        fireEvent.press(screen.getByText(TestHelper.translateLocal('common.continue')));

        await waitFor(() => {
            expect(navigate).toHaveBeenCalledWith(ROUTES.ONBOARDING_WORKSPACES.getRoute());
        });

        unmount();
        await waitForBatchedUpdatesWithAct();
    });

    it('should create a Submit workspace when submitting form with EMPLOYER and public domain', async () => {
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
            await Onyx.set(ONYXKEYS.ONBOARDING_PURPOSE_SELECTED, CONST.ONBOARDING_CHOICES.EMPLOYER);
            await Onyx.set(ONYXKEYS.CONCIERGE_REPORT_ID, 'concierge-report-id');
        });

        const {unmount} = renderOnboardingPersonalDetailsPage(SCREENS.ONBOARDING.PERSONAL_DETAILS, {backTo: ''});

        await waitForBatchedUpdatesWithAct();

        fireEvent.press(screen.getByText(TestHelper.translateLocal('common.continue')));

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
                }),
            );
        });

        // Then the user lands on the Concierge DM, where the Submit welcome is posted
        await waitFor(() => {
            expect(navigate).toHaveBeenCalledWith(ROUTES.REPORT_WITH_ID.getRoute('concierge-report-id'));
        });

        unmount();
        await waitForBatchedUpdatesWithAct();
    });

    it('should create an Add work email task when a validated public-domain user joins a workspace', async () => {
        await TestHelper.signInWithTestUser(1, fakeEmail);

        await act(async () => {
            await Onyx.merge(ONYXKEYS.ACCOUNT, {
                isFromPublicDomain: true,
            });
            await Onyx.merge(ONYXKEYS.LOGINS, mockLoginList);
            await Onyx.merge(ONYXKEYS.FORMS.ONBOARDING_PERSONAL_DETAILS_FORM, {
                firstName: 'Test',
            });
            await Onyx.set(ONYXKEYS.ONBOARDING_PURPOSE_SELECTED, CONST.ONBOARDING_CHOICES.JOIN_WORKSPACE);
        });

        const {unmount} = renderOnboardingPersonalDetailsPage(SCREENS.ONBOARDING.PERSONAL_DETAILS, {backTo: ''});

        await waitForBatchedUpdatesWithAct();

        fireEvent.press(screen.getByText(TestHelper.translateLocal('common.continue')));

        await waitFor(() => {
            const onboardingMessage = mockCompleteOnboarding.mock.calls.at(-1)?.[0]?.onboardingMessage;
            expect(onboardingMessage?.tasks.at(0)?.type).toBe(CONST.ONBOARDING_TASK_TYPE.ADD_WORK_EMAIL);
        });

        unmount();
        await waitForBatchedUpdatesWithAct();
    });

    it('should complete onboarding without claiming ownership of a workspace the user joined', async () => {
        const policyID = 'joined-policy-id';
        const testEmail = 'test@user.com';
        await TestHelper.signInWithTestUser(1, testEmail);

        await act(async () => {
            await Onyx.merge(ONYXKEYS.ACCOUNT, {isFromPublicDomain: false, hasAccessibleDomainPolicies: true});
            await Onyx.merge(ONYXKEYS.LOGINS, {
                [`1_${testEmail}`]: {
                    partnerID: 1,
                    partnerUserID: testEmail,
                    validatedDate: 'fake-validatedDate',
                },
            });
            await Onyx.set(ONYXKEYS.ONBOARDING_PURPOSE_SELECTED, CONST.ONBOARDING_CHOICES.JOIN_WORKSPACE);
            await Onyx.set(ONYXKEYS.ONBOARDING_POLICY_ID, policyID);
            await Onyx.set(
                `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                createMock<Policy>({
                    id: policyID,
                    name: 'Joined workspace',
                    type: CONST.POLICY.TYPE.CORPORATE,
                    role: CONST.POLICY.ROLE.USER,
                }),
            );
        });

        const {unmount} = renderOnboardingPersonalDetailsPage(SCREENS.ONBOARDING.PERSONAL_DETAILS, {backTo: ''});
        await waitForBatchedUpdatesWithAct();

        fireEvent.changeText(screen.getByLabelText(TestHelper.translateLocal('common.firstName')), 'Test');
        fireEvent.changeText(screen.getByLabelText(TestHelper.translateLocal('common.lastName')), 'User');
        fireEvent.press(screen.getByText(TestHelper.translateLocal('common.continue')));

        await waitFor(() => {
            expect(mockCompleteOnboarding).toHaveBeenCalled();
        });
        const completionParams = mockCompleteOnboarding.mock.calls.at(-1)?.[0];
        expect(completionParams).not.toHaveProperty('onboardingPolicyID');
        expect(completionParams?.onboardingMessage.tasks).toHaveLength(0);

        unmount();
        await waitForBatchedUpdatesWithAct();
    });

    it('should send no join message and land on Concierge after auto-joining a Submit workspace with the Join Workspace intent', async () => {
        jest.spyOn(Navigation, 'dismissModal').mockImplementation(({afterTransition} = {}) => {
            afterTransition?.();
        });
        jest.spyOn(Navigation, 'setNavigationActionToMicrotaskQueue').mockImplementation((callback: () => void) => callback());

        const policyID = 'submit-policy-id';
        const testEmail = 'test@user.com';
        await TestHelper.signInWithTestUser(1, testEmail);

        // Given a user who picked "Join workspace" and auto-joined a Submit workspace from the list before entering their name
        await act(async () => {
            await Onyx.merge(ONYXKEYS.ACCOUNT, {isFromPublicDomain: false, hasAccessibleDomainPolicies: true});
            await Onyx.merge(ONYXKEYS.LOGINS, {
                [`1_${testEmail}`]: {
                    partnerID: 1,
                    partnerUserID: testEmail,
                    validatedDate: 'fake-validatedDate',
                },
            });
            await Onyx.set(ONYXKEYS.ONBOARDING_PURPOSE_SELECTED, CONST.ONBOARDING_CHOICES.JOIN_WORKSPACE);
            await Onyx.set(ONYXKEYS.ONBOARDING_POLICY_ID, policyID);
            await Onyx.set(ONYXKEYS.CONCIERGE_REPORT_ID, 'concierge-report-id');
            await Onyx.set(ONYXKEYS.JOINABLE_POLICIES, {
                [policyID]: {
                    policyID,
                    policyName: 'Submit workspace',
                    policyOwner: 'owner@user.com',
                    employeeCount: 2,
                    hasPendingAccess: false,
                    automaticJoiningEnabled: true,
                    policyType: CONST.POLICY.TYPE.SUBMIT,
                },
            });
        });

        const {unmount} = renderOnboardingPersonalDetailsPage(SCREENS.ONBOARDING.PERSONAL_DETAILS, {backTo: ''});
        await waitForBatchedUpdatesWithAct();

        // When they submit their name
        fireEvent.changeText(screen.getByLabelText(TestHelper.translateLocal('common.firstName')), 'Test');
        fireEvent.changeText(screen.getByLabelText(TestHelper.translateLocal('common.lastName')), 'User');
        fireEvent.press(screen.getByText(TestHelper.translateLocal('common.continue')));

        // Then onboarding posts no join-workspace message, because the server sends the Submit welcome in Concierge
        await waitFor(() => {
            expect(mockCompleteOnboarding).toHaveBeenCalledWith(
                expect.objectContaining({
                    engagementChoice: CONST.ONBOARDING_CHOICES.JOIN_WORKSPACE,
                    onboardingMessage: {message: '', tasks: []},
                    shouldSkipConciergeOnboarding: true,
                }),
            );
        });

        // And the user lands on the Concierge DM
        await waitFor(() => {
            expect(navigate).toHaveBeenCalledWith(ROUTES.REPORT_WITH_ID.getRoute('concierge-report-id'));
        });

        unmount();
        await waitForBatchedUpdatesWithAct();
    });

    it('should send no join message and land on Concierge when the joined Submit workspace has left the joinable list', async () => {
        jest.spyOn(Navigation, 'dismissModal').mockImplementation(({afterTransition} = {}) => {
            afterTransition?.();
        });
        jest.spyOn(Navigation, 'setNavigationActionToMicrotaskQueue').mockImplementation((callback: () => void) => callback());

        const policyID = 'joined-submit-policy-id';
        const testEmail = 'test@user.com';
        await TestHelper.signInWithTestUser(1, testEmail);

        // Given a user who picked "Join workspace" and joined a Submit workspace, whose join response already removed it
        // from the joinable list and loaded the workspace itself
        await act(async () => {
            await Onyx.merge(ONYXKEYS.ACCOUNT, {isFromPublicDomain: false, hasAccessibleDomainPolicies: true});
            await Onyx.merge(ONYXKEYS.LOGINS, {
                [`1_${testEmail}`]: {
                    partnerID: 1,
                    partnerUserID: testEmail,
                    validatedDate: 'fake-validatedDate',
                },
            });
            await Onyx.set(ONYXKEYS.ONBOARDING_PURPOSE_SELECTED, CONST.ONBOARDING_CHOICES.JOIN_WORKSPACE);
            await Onyx.set(ONYXKEYS.ONBOARDING_POLICY_ID, policyID);
            await Onyx.set(ONYXKEYS.CONCIERGE_REPORT_ID, 'concierge-report-id');
            await Onyx.set(ONYXKEYS.JOINABLE_POLICIES, {});
            await Onyx.set(
                `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                createMock<Policy>({
                    id: policyID,
                    name: 'Submit workspace',
                    type: CONST.POLICY.TYPE.SUBMIT,
                    role: CONST.POLICY.ROLE.EDITOR,
                }),
            );
        });

        const {unmount} = renderOnboardingPersonalDetailsPage(SCREENS.ONBOARDING.PERSONAL_DETAILS, {backTo: ''});
        await waitForBatchedUpdatesWithAct();

        // When they submit their name
        fireEvent.changeText(screen.getByLabelText(TestHelper.translateLocal('common.firstName')), 'Test');
        fireEvent.changeText(screen.getByLabelText(TestHelper.translateLocal('common.lastName')), 'User');
        fireEvent.press(screen.getByText(TestHelper.translateLocal('common.continue')));

        // Then onboarding still recognizes the Submit workspace, posts no join-workspace message and lands on the Concierge DM
        await waitFor(() => {
            expect(mockCompleteOnboarding).toHaveBeenCalledWith(
                expect.objectContaining({
                    engagementChoice: CONST.ONBOARDING_CHOICES.JOIN_WORKSPACE,
                    onboardingMessage: {message: '', tasks: []},
                    shouldSkipConciergeOnboarding: true,
                }),
            );
        });
        await waitFor(() => {
            expect(navigate).toHaveBeenCalledWith(ROUTES.REPORT_WITH_ID.getRoute('concierge-report-id'));
        });

        unmount();
        await waitForBatchedUpdatesWithAct();
    });

    it.each([
        {requestState: 'pending', policy: {isJoinRequestPending: true}, engagementChoice: CONST.ONBOARDING_CHOICES.SUBMIT, taskType: CONST.ONBOARDING_TASK_TYPE.SUBMIT_EXPENSE},
        {requestState: 'failed', policy: undefined, engagementChoice: CONST.ONBOARDING_CHOICES.JOIN_WORKSPACE, taskType: CONST.ONBOARDING_TASK_TYPE.JOIN_WORKSPACE},
    ])('should complete onboarding with $engagementChoice when the join request is $requestState', async ({policy, engagementChoice, taskType}) => {
        // Given a user who picked "Join workspace" and asked to join one before entering their name
        const policyID = 'requested-policy-id';
        const testEmail = 'test@user.com';
        await TestHelper.signInWithTestUser(1, testEmail);
        await act(async () => {
            await Onyx.merge(ONYXKEYS.ACCOUNT, {isFromPublicDomain: false, hasAccessibleDomainPolicies: true});
            await Onyx.merge(ONYXKEYS.LOGINS, {
                [`1_${testEmail}`]: {
                    partnerID: 1,
                    partnerUserID: testEmail,
                    validatedDate: 'fake-validatedDate',
                },
            });
            await Onyx.set(ONYXKEYS.ONBOARDING_PURPOSE_SELECTED, CONST.ONBOARDING_CHOICES.JOIN_WORKSPACE);
            await Onyx.set(ONYXKEYS.ONBOARDING_POLICY_ID, policyID);
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, policy ? createMock<Policy>(policy) : null);
        });
        const {unmount} = renderOnboardingPersonalDetailsPage(SCREENS.ONBOARDING.PERSONAL_DETAILS, {backTo: ''});
        await waitForBatchedUpdatesWithAct();

        // When they submit their name
        fireEvent.changeText(screen.getByLabelText(TestHelper.translateLocal('common.firstName')), 'Test');
        fireEvent.changeText(screen.getByLabelText(TestHelper.translateLocal('common.lastName')), 'User');
        fireEvent.press(screen.getByText(TestHelper.translateLocal('common.continue')));

        // Then only a request an admin can still approve records the Submit intent, and neither claims a workspace the user never joined
        await waitFor(() => {
            expect(mockCompleteOnboarding).toHaveBeenCalledWith(expect.objectContaining({engagementChoice, shouldSkipConciergeOnboarding: false}));
        });
        const completeOnboardingArgs = mockCompleteOnboarding.mock.calls.at(-1)?.[0];
        expect(completeOnboardingArgs).not.toHaveProperty('onboardingPolicyID');

        // And the only task is the next useful step: creating an expense while they wait, or joining when they still have to ask again
        expect(completeOnboardingArgs?.onboardingMessage.tasks.map((task) => task.type)).toEqual([taskType]);

        unmount();
        await waitForBatchedUpdatesWithAct();
    });
});

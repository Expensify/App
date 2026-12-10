import {act, fireEvent, render, screen, waitFor} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import HTMLEngineProvider from '@components/HTMLEngineProvider';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';
import ValidateCodeForm from '@components/ValidateCodeActionModal/ValidateCodeForm';

import {CurrentReportIDContextProvider} from '@hooks/useCurrentReportID';
import * as useOnyxModule from '@hooks/useOnyx';
import * as useResponsiveLayoutModule from '@hooks/useResponsiveLayout';
import type ResponsiveLayoutResult from '@hooks/useResponsiveLayout/types';

import {openOldDotLink} from '@libs/actions/Link';
import {addWorkEmail} from '@libs/actions/Session';
import * as SessionActions from '@libs/actions/Session';
import * as TaskActions from '@libs/actions/Task';
import {SIDE_EFFECT_REQUEST_COMMANDS} from '@libs/API/types';
import HttpUtils from '@libs/HttpUtils';
import Navigation from '@libs/Navigation/Navigation';
import createPlatformStackNavigator from '@libs/Navigation/PlatformStackNavigation/createPlatformStackNavigator';

import type {OnboardingModalNavigatorParamList} from '@navigation/types';

import OnboardingPrivateDomain from '@pages/OnboardingPrivateDomain';
import OnboardingWorkEmail from '@pages/OnboardingWorkEmail';
import OnboardingWorkEmailValidation from '@pages/OnboardingWorkEmailValidation';

import * as PolicyActions from '@userActions/Policy/Policy';
import {completeOnboarding} from '@userActions/Report';
import * as WelcomeActions from '@userActions/Welcome';

import CONST from '@src/CONST';
import {MergeIntoAccountAndLogin} from '@src/libs/actions/Session';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import SCREENS from '@src/SCREENS';
import type {Report, ReportAction, Response as OnyxResponse} from '@src/types/onyx';

import {PortalProvider} from '@gorhom/portal';
import {NavigationContainer} from '@react-navigation/native';
import React from 'react';
import Onyx from 'react-native-onyx';

import createMock from '../utils/createMock';
import getOnyxValue from '../utils/getOnyxValue';
import * as TestHelper from '../utils/TestHelper';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

// cspell:ignore privateemail
jest.mock('@libs/actions/Link', () => ({
    openOldDotLink: jest.fn(),
    getInternalNewExpensifyPath: jest.fn(() => '/mock-path'),
    getInternalExpensifyPath: jest.fn(() => '/mock-path'),
}));

jest.mock('@userActions/Report', () => {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
    const actual = jest.requireActual('@userActions/Report');
    // eslint-disable-next-line @typescript-eslint/no-unsafe-return
    return {
        ...actual,
        completeOnboarding: jest.fn().mockResolvedValue(undefined),
    };
});

jest.mock('@rnmapbox/maps', () => {
    return {
        default: jest.fn(),
        MarkerView: jest.fn(),
        setAccessToken: jest.fn(),
    };
});

TestHelper.setupGlobalFetchMock();

const Stack = createPlatformStackNavigator<OnboardingModalNavigatorParamList>();
const workEmail = 'testprivateemail@privateEmail.com';

function HTMLProviderWrapper({children}: {children: React.ReactNode}) {
    return <HTMLEngineProvider>{children}</HTMLEngineProvider>;
}

const renderOnboardingWorkEmailPage = (initialRouteName: typeof SCREENS.ONBOARDING.WORK_EMAIL, initialParams?: OnboardingModalNavigatorParamList[typeof SCREENS.ONBOARDING.WORK_EMAIL]) => {
    return render(
        <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider, CurrentReportIDContextProvider]}>
            <PortalProvider>
                <NavigationContainer>
                    <Stack.Navigator initialRouteName={initialRouteName}>
                        <Stack.Screen
                            name={SCREENS.ONBOARDING.WORK_EMAIL}
                            component={OnboardingWorkEmail}
                            initialParams={initialParams}
                        />
                    </Stack.Navigator>
                </NavigationContainer>
            </PortalProvider>
        </ComposeProviders>,
        {wrapper: HTMLProviderWrapper},
    );
};

const renderOnboardingWorkEmailValidationPage = (
    initialRouteName: typeof SCREENS.ONBOARDING.WORK_EMAIL_VALIDATION,
    initialParams?: OnboardingModalNavigatorParamList[typeof SCREENS.ONBOARDING.WORK_EMAIL_VALIDATION],
) => {
    return render(
        <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider, CurrentReportIDContextProvider]}>
            <PortalProvider>
                <NavigationContainer>
                    <Stack.Navigator initialRouteName={initialRouteName}>
                        <Stack.Screen
                            name={SCREENS.ONBOARDING.WORK_EMAIL_VALIDATION}
                            component={OnboardingWorkEmailValidation}
                            initialParams={initialParams}
                        />
                    </Stack.Navigator>
                </NavigationContainer>
            </PortalProvider>
        </ComposeProviders>,
        {wrapper: HTMLProviderWrapper},
    );
};

const renderOnboardingPrivateDomainPage = (
    initialRouteName: typeof SCREENS.ONBOARDING.PRIVATE_DOMAIN,
    initialParams?: OnboardingModalNavigatorParamList[typeof SCREENS.ONBOARDING.PRIVATE_DOMAIN],
) => {
    return render(
        <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider, CurrentReportIDContextProvider]}>
            <PortalProvider>
                <NavigationContainer>
                    <Stack.Navigator initialRouteName={initialRouteName}>
                        <Stack.Screen
                            name={SCREENS.ONBOARDING.PRIVATE_DOMAIN}
                            component={OnboardingPrivateDomain}
                            initialParams={initialParams}
                        />
                    </Stack.Navigator>
                </NavigationContainer>
            </PortalProvider>
        </ComposeProviders>,
        {wrapper: HTMLProviderWrapper},
    );
};

const navigate = jest.spyOn(Navigation, 'navigate');
const mockCompleteOnboarding = jest.mocked(completeOnboarding);

function MergeIntoAccountAndLoginBlockMerge(jsonCode = 501) {
    const originalXhr = HttpUtils.xhr;
    HttpUtils.xhr = jest.fn().mockImplementation(() => {
        const mockedResponse: OnyxResponse<typeof ONYXKEYS.NVP_ONBOARDING> = {
            jsonCode,
            onyxData: [
                {
                    onyxMethod: Onyx.METHOD.MERGE,
                    key: ONYXKEYS.NVP_ONBOARDING,
                    value: {
                        isMergeAccountStepCompleted: true,
                        shouldRedirectToClassicAfterMerge: false,
                        isMergingAccountBlocked: true,
                    },
                },
            ],
        };

        // Return a Promise that resolves with the mocked response
        return Promise.resolve(mockedResponse);
    });
    MergeIntoAccountAndLogin(workEmail, '123456', 1);
    return waitForBatchedUpdates().then(() => (HttpUtils.xhr = originalXhr));
}

function MergeIntoAccountAndLoginSuccessful() {
    const originalXhr = HttpUtils.xhr;
    HttpUtils.xhr = jest.fn().mockImplementation(() => {
        const mockedResponse: OnyxResponse<typeof ONYXKEYS.NVP_ONBOARDING> = {
            jsonCode: 401,
            onyxData: [
                {
                    onyxMethod: Onyx.METHOD.MERGE,
                    key: ONYXKEYS.NVP_ONBOARDING,
                    value: {
                        isMergeAccountStepCompleted: true,
                    },
                },
            ],
        };

        // Return a Promise that resolves with the mocked response
        return Promise.resolve(mockedResponse);
    });
    MergeIntoAccountAndLogin(workEmail, '123456', 1);
    return waitForBatchedUpdates().then(() => (HttpUtils.xhr = originalXhr));
}

function MergeIntoAccountAndLoginRedirectToClassic() {
    const originalXhr = HttpUtils.xhr;
    HttpUtils.xhr = jest.fn().mockImplementation(() => {
        const mockedResponse: OnyxResponse<typeof ONYXKEYS.NVP_ONBOARDING> = {
            jsonCode: 200,
            onyxData: [
                {
                    onyxMethod: Onyx.METHOD.MERGE,
                    key: ONYXKEYS.NVP_ONBOARDING,
                    value: {
                        isMergeAccountStepCompleted: true,
                        shouldRedirectToClassicAfterMerge: true,
                    },
                },
            ],
        };

        // Return a Promise that resolves with the mocked response
        return Promise.resolve(mockedResponse);
    });
    MergeIntoAccountAndLogin(workEmail, '123456', 1);
    return waitForBatchedUpdates().then(() => (HttpUtils.xhr = originalXhr));
}

function AddWorkEmailShouldValidateFailure() {
    const originalXhr = HttpUtils.xhr;
    HttpUtils.xhr = jest.fn().mockImplementation(() => {
        const mockedResponse: OnyxResponse<typeof ONYXKEYS.NVP_ONBOARDING> = {
            jsonCode: 200,
            onyxData: [
                {
                    onyxMethod: Onyx.METHOD.MERGE,
                    key: ONYXKEYS.NVP_ONBOARDING,
                    value: {
                        shouldValidate: false,
                    },
                },
            ],
        };

        // Return a Promise that resolves with the mocked response
        return Promise.resolve(mockedResponse);
    });
    addWorkEmail(workEmail);
    return waitForBatchedUpdates().then(() => (HttpUtils.xhr = originalXhr));
}

function AddWorkEmailShouldValidate() {
    const originalXhr = HttpUtils.xhr;
    HttpUtils.xhr = jest.fn().mockImplementation(() => {
        const mockedResponse: OnyxResponse<typeof ONYXKEYS.NVP_ONBOARDING> = {
            jsonCode: 200,
            onyxData: [
                {
                    onyxMethod: Onyx.METHOD.MERGE,
                    key: ONYXKEYS.NVP_ONBOARDING,
                    value: {
                        shouldValidate: true,
                    },
                },
            ],
        };

        // Return a Promise that resolves with the mocked response
        return Promise.resolve(mockedResponse);
    });
    addWorkEmail(workEmail);
    return waitForBatchedUpdates().then(() => (HttpUtils.xhr = originalXhr));
}

function AddWorkEmailWith2FAError(message: string, title: string) {
    const originalXhr = HttpUtils.xhr;
    HttpUtils.xhr = jest.fn().mockImplementation(() => {
        const mockedResponse: OnyxResponse<typeof ONYXKEYS.NVP_ONBOARDING> = {
            jsonCode: CONST.JSON_CODE.EXP_ERROR,
            message,
            title,
        };

        return Promise.resolve(mockedResponse);
    });
    addWorkEmail(workEmail);
    return waitForBatchedUpdates().then(() => (HttpUtils.xhr = originalXhr));
}

function AddWorkEmailWithSingleSignOnError() {
    const originalXhr = HttpUtils.xhr;
    HttpUtils.xhr = jest.fn().mockImplementation(() => {
        const mockedResponse: OnyxResponse<typeof ONYXKEYS.NVP_ONBOARDING> = {
            jsonCode: CONST.JSON_CODE.EXP_ERROR,
            message: `${workEmail} ${CONST.MERGE_ACCOUNT_SINGLE_SIGN_ON_ERROR}`,
            title: '401 work account uses SAML',
            onyxData: [],
        };

        return Promise.resolve(mockedResponse);
    });
    addWorkEmail(workEmail);
    return waitForBatchedUpdates().then(() => (HttpUtils.xhr = originalXhr));
}

function AddWorkEmailWithValidatedAccountError() {
    const originalXhr = HttpUtils.xhr;
    HttpUtils.xhr = jest.fn().mockImplementation(() => {
        const mockedResponse: OnyxResponse<typeof ONYXKEYS.NVP_ONBOARDING> = {
            jsonCode: CONST.JSON_CODE.EXP_ERROR,
            message: '403 Forbidden',
            title: CONST.WORK_DOMAIN_CONTROLLED_ERROR,
        };

        return Promise.resolve(mockedResponse);
    });
    addWorkEmail(workEmail, {reportID: '123'});
    return waitForBatchedUpdates().then(() => (HttpUtils.xhr = originalXhr));
}

function AddWorkEmailWithDomainControlledError() {
    const originalXhr = HttpUtils.xhr;
    HttpUtils.xhr = jest.fn().mockImplementation(() => {
        const mockedResponse: OnyxResponse<typeof ONYXKEYS.NVP_ONBOARDING> = {
            jsonCode: CONST.JSON_CODE.EXP_ERROR,
            message: CONST.WORK_DOMAIN_CONTROLLED_ERROR,
            title: CONST.WORK_DOMAIN_CONTROLLED_ERROR,
        };

        return Promise.resolve(mockedResponse);
    });
    addWorkEmail(workEmail);
    return waitForBatchedUpdates().then(() => (HttpUtils.xhr = originalXhr));
}

async function renderWorkEmailPageWithTypedEmail(email: string) {
    await TestHelper.signInWithTestUser();
    await act(async () => {
        await Onyx.merge(ONYXKEYS.ACCOUNT, {validated: false, isFromPublicDomain: true});
        await Onyx.merge(ONYXKEYS.NVP_ONBOARDING, {hasCompletedGuidedSetupFlow: false});
    });
    const result = renderOnboardingWorkEmailPage(SCREENS.ONBOARDING.WORK_EMAIL, undefined);
    await waitForBatchedUpdatesWithAct();
    fireEvent.changeText(screen.getByLabelText(TestHelper.translateLocal('common.workEmail')), email);
    await waitForBatchedUpdatesWithAct();
    return result;
}

// The device back button, the browser back button and a deep link opened during onboarding all only set this message
async function pressBackButton() {
    await act(async () => {
        await Onyx.set(ONYXKEYS.ONBOARDING_ERROR_MESSAGE_TRANSLATION_KEY, 'onboarding.purpose.errorBackButton');
    });
    await waitForBatchedUpdatesWithAct();
}

async function pressAddWorkEmail() {
    fireEvent.press(screen.getByRole('button', {name: TestHelper.translateLocal('onboarding.workEmail.addWorkEmail')}));
    await waitForBatchedUpdatesWithAct();
}

async function waitForMilliseconds(milliseconds: number) {
    await act(async () => {
        await new Promise((resolve) => {
            setTimeout(resolve, milliseconds);
        });
    });
}

// FormProvider ignores presses that come within a second of the previous one, so a second press must wait it out to reach the submit at all
async function waitForSubmitDebounce() {
    await waitForMilliseconds(1100);
}

// A press reaches onSubmit only after a timeout and the keyboard dismissal, so a check that nothing was sent must wait for both
async function waitForSubmitToSettle() {
    await waitForMilliseconds(300);
}

function getAddWorkEmailRequestCount(xhrSpy: jest.SpyInstance) {
    return xhrSpy.mock.calls.filter(([command]) => command === SIDE_EFFECT_REQUEST_COMMANDS.ADD_WORK_EMAIL).length;
}

function mockPendingAddWorkEmail() {
    let resolveAddWorkEmail: (response: OnyxResponse<typeof ONYXKEYS.NVP_ONBOARDING>) => void = () => {};
    const xhrSpy = jest.spyOn(HttpUtils, 'xhr').mockImplementation((command) => {
        if (command !== SIDE_EFFECT_REQUEST_COMMANDS.ADD_WORK_EMAIL) {
            return Promise.resolve({jsonCode: 200});
        }
        return new Promise((resolve) => {
            resolveAddWorkEmail = resolve;
        });
    });
    return {xhrSpy, answerAddWorkEmail: () => resolveAddWorkEmail({jsonCode: 200})};
}

describe('OnboardingWorkEmail Page', () => {
    beforeAll(() => {
        Onyx.init({
            keys: ONYXKEYS,
        });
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
        if (jest.isMockFunction(useOnyxModule.default)) {
            jest.mocked(useOnyxModule.default).mockRestore();
        }
        await act(async () => {
            await Onyx.clear();
        });
        jest.clearAllMocks();
    });

    it('should display onboarding work email screen content correctly', async () => {
        await TestHelper.signInWithTestUser();

        await act(async () => {
            await Onyx.merge(ONYXKEYS.NVP_ONBOARDING, {
                hasCompletedGuidedSetupFlow: false,
            });
        });

        const {unmount} = renderOnboardingWorkEmailPage(SCREENS.ONBOARDING.WORK_EMAIL, undefined);

        await waitForBatchedUpdatesWithAct();

        expect(screen.getByText(TestHelper.translateLocal('onboarding.workEmail.title'))).toBeOnTheScreen();
        await waitFor(() => {
            expect(screen.getByText(TestHelper.translateLocal('onboarding.workEmail.addWorkEmail'))).toBeOnTheScreen();
        });

        await waitFor(() => {
            expect(screen.getByText(TestHelper.translateLocal('common.skip'))).toBeOnTheScreen();
        });

        unmount();
        await waitForBatchedUpdatesWithAct();
    });

    it('should navigate to Onboarding purpose page when skip is pressed and there is no signupQualifier', async () => {
        await TestHelper.signInWithTestUser();

        await act(async () => {
            await Onyx.merge(ONYXKEYS.NVP_ONBOARDING, {
                hasCompletedGuidedSetupFlow: false,
            });
        });

        const {unmount} = renderOnboardingWorkEmailPage(SCREENS.ONBOARDING.WORK_EMAIL, undefined);

        await waitForBatchedUpdatesWithAct();

        const skipButton = screen.getByTestId('onboardingPrivateEmailSkipButton');

        const mockEvent = {
            nativeEvent: {},
            type: 'press',
            target: skipButton,
            currentTarget: skipButton,
        };

        fireEvent.press(skipButton, mockEvent);

        await waitFor(() => {
            expect(navigate).toHaveBeenCalledWith(ROUTES.ONBOARDING_PURPOSE.getRoute(), {forceReplace: true});
        });

        unmount();
        await waitForBatchedUpdatesWithAct();
    });

    it('should navigate to Onboarding private domain page when email is entered but shouldValidate is set to false', async () => {
        await TestHelper.signInWithTestUser();

        await act(async () => {
            await Onyx.merge(ONYXKEYS.NVP_ONBOARDING, {
                hasCompletedGuidedSetupFlow: false,
            });
        });

        const {unmount} = renderOnboardingWorkEmailPage(SCREENS.ONBOARDING.WORK_EMAIL, undefined);

        await waitForBatchedUpdatesWithAct();

        AddWorkEmailShouldValidateFailure();

        await waitForBatchedUpdatesWithAct();

        await waitFor(() => {
            expect(navigate).toHaveBeenCalledWith(ROUTES.ONBOARDING_PRIVATE_DOMAIN.getRoute(), {forceReplace: true});
        });

        unmount();
        await waitForBatchedUpdatesWithAct();
    });

    it('should navigate to Onboarding work email validation page when email is entered and shouldValidate is set to true', async () => {
        await TestHelper.signInWithTestUser();

        await act(async () => {
            await Onyx.merge(ONYXKEYS.NVP_ONBOARDING, {
                hasCompletedGuidedSetupFlow: false,
            });
            // AddWorkEmail is gated on an unvalidated caller; signInWithTestUser sets validated:true by default.
            await Onyx.merge(ONYXKEYS.ACCOUNT, {validated: false});
        });

        const {unmount} = renderOnboardingWorkEmailPage(SCREENS.ONBOARDING.WORK_EMAIL, undefined);

        await waitForBatchedUpdatesWithAct();

        AddWorkEmailShouldValidate();

        await waitForBatchedUpdatesWithAct();

        await waitFor(() => {
            expect(navigate).toHaveBeenCalledWith(ROUTES.ONBOARDING_WORK_EMAIL_VALIDATION.getRoute(), {forceReplace: true});
        });

        unmount();
        await waitForBatchedUpdatesWithAct();
    });

    it('should navigate to Onboarding employee page when skip is pressed and user is routed app via smb', async () => {
        await TestHelper.signInWithTestUser();

        await act(async () => {
            await Onyx.merge(ONYXKEYS.NVP_ONBOARDING, {
                hasCompletedGuidedSetupFlow: false,
                signupQualifier: CONST.ONBOARDING_SIGNUP_QUALIFIERS.SMB,
            });
        });

        const {unmount} = renderOnboardingWorkEmailPage(SCREENS.ONBOARDING.WORK_EMAIL, undefined);

        await waitForBatchedUpdatesWithAct();

        const skipButton = screen.getByTestId('onboardingPrivateEmailSkipButton');

        const mockEvent = {
            nativeEvent: {},
            type: 'press',
            target: skipButton,
            currentTarget: skipButton,
        };

        fireEvent.press(skipButton, mockEvent);

        await waitFor(() => {
            expect(navigate).toHaveBeenCalledWith(ROUTES.ONBOARDING_EMPLOYEES.getRoute(), {forceReplace: true});
        });

        unmount();
        await waitForBatchedUpdatesWithAct();
    });

    it('should navigate to Onboarding employees page when skip is pressed and user is routed app via vsb', async () => {
        await TestHelper.signInWithTestUser();

        await act(async () => {
            await Onyx.merge(ONYXKEYS.NVP_ONBOARDING, {
                hasCompletedGuidedSetupFlow: false,
                signupQualifier: CONST.ONBOARDING_SIGNUP_QUALIFIERS.VSB,
            });
        });

        const {unmount} = renderOnboardingWorkEmailPage(SCREENS.ONBOARDING.WORK_EMAIL, undefined);

        await waitForBatchedUpdatesWithAct();

        fireEvent.press(screen.getByTestId('onboardingPrivateEmailSkipButton'));

        await waitFor(() => {
            expect(navigate).toHaveBeenCalledWith(ROUTES.ONBOARDING_EMPLOYEES.getRoute(), {forceReplace: true});
        });

        unmount();
        await waitForBatchedUpdatesWithAct();
    });

    it('should navigate VSB users to Onboarding employees page when merge is blocked and Got it is pressed', async () => {
        await TestHelper.signInWithTestUser();

        await act(async () => {
            await Onyx.merge(ONYXKEYS.NVP_ONBOARDING, {
                hasCompletedGuidedSetupFlow: false,
                signupQualifier: CONST.ONBOARDING_SIGNUP_QUALIFIERS.VSB,
                isMergingAccountBlocked: true,
            });
            await Onyx.merge(ONYXKEYS.FORMS.ONBOARDING_WORK_EMAIL_FORM, {
                onboardingWorkEmail: workEmail,
            });
        });

        const {unmount} = renderOnboardingWorkEmailPage(SCREENS.ONBOARDING.WORK_EMAIL, undefined);

        await waitForBatchedUpdatesWithAct();

        const gotItButton = screen.getByText(TestHelper.translateLocal('common.buttonConfirm'));

        const mockEvent = {
            nativeEvent: {},
            type: 'press',
            target: gotItButton,
            currentTarget: gotItButton,
        };

        fireEvent.press(gotItButton, mockEvent);

        await waitFor(() => {
            expect(navigate).toHaveBeenCalledWith(ROUTES.ONBOARDING_EMPLOYEES.getRoute(), {forceReplace: true});
        });

        unmount();
        await waitForBatchedUpdatesWithAct();
    });

    it('should still navigate to Onboarding work email validation page when caller is on a public domain', async () => {
        await TestHelper.signInWithTestUser();

        await act(async () => {
            await Onyx.merge(ONYXKEYS.NVP_ONBOARDING, {
                hasCompletedGuidedSetupFlow: false,
            });
            // Public-domain users with a merge target must still reach WORK_EMAIL_VALIDATION so MergeIntoAccountAndLogIn can run.
            await Onyx.merge(ONYXKEYS.ACCOUNT, {validated: false, isFromPublicDomain: true});
        });

        const {unmount} = renderOnboardingWorkEmailPage(SCREENS.ONBOARDING.WORK_EMAIL, undefined);

        await waitForBatchedUpdatesWithAct();

        AddWorkEmailShouldValidate();

        await waitForBatchedUpdatesWithAct();

        await waitFor(() => {
            expect(navigate).toHaveBeenCalledWith(ROUTES.ONBOARDING_WORK_EMAIL_VALIDATION.getRoute(), {forceReplace: true});
        });

        unmount();
        await waitForBatchedUpdatesWithAct();
    });

    it('should navigate to Onboarding private domain when an unvalidated public-domain user adds a work email with no existing account', async () => {
        await TestHelper.signInWithTestUser();

        await act(async () => {
            await Onyx.merge(ONYXKEYS.NVP_ONBOARDING, {
                hasCompletedGuidedSetupFlow: false,
            });
            // Match staging: an unvalidated public-domain user submitting a non-merge work email still sees PRIVATE_DOMAIN after the primary swap.
            await Onyx.merge(ONYXKEYS.ACCOUNT, {validated: false, isFromPublicDomain: true});
        });

        const {unmount} = renderOnboardingWorkEmailPage(SCREENS.ONBOARDING.WORK_EMAIL, undefined);

        await waitForBatchedUpdatesWithAct();

        AddWorkEmailShouldValidateFailure();

        await waitForBatchedUpdatesWithAct();

        await waitFor(() => {
            expect(navigate).toHaveBeenCalledWith(ROUTES.ONBOARDING_PRIVATE_DOMAIN.getRoute(), {forceReplace: true});
        });

        unmount();
        await waitForBatchedUpdatesWithAct();
    });

    it('should continue a Concierge add-work-email task to validation after a direct add', async () => {
        const taskReportID = 'add-work-email-task-report';
        const getFocusedReportId = jest.spyOn(Navigation, 'getFocusedReportId').mockReturnValue(taskReportID);
        const getTopmostReportId = jest.spyOn(Navigation, 'getTopmostReportId').mockReturnValue(undefined);
        await TestHelper.signInWithTestUser();

        await act(async () => {
            await Onyx.merge(ONYXKEYS.NVP_ONBOARDING, {
                hasCompletedGuidedSetupFlow: true,
                shouldValidate: false,
            });
            await Onyx.set(ONYXKEYS.NVP_INTRO_SELECTED, {choice: CONST.ONBOARDING_CHOICES.JOIN_WORKSPACE});
            await Onyx.merge(ONYXKEYS.ACCOUNT, {validated: false, isFromPublicDomain: true});
        });

        const {unmount} = renderOnboardingWorkEmailPage(SCREENS.ONBOARDING.WORK_EMAIL, {isJoinWorkspaceTask: 'true'});

        await waitForBatchedUpdatesWithAct();

        const originalXhr = HttpUtils.xhr;
        HttpUtils.xhr = jest.fn().mockResolvedValue({
            jsonCode: 200,
            onyxData: [{onyxMethod: Onyx.METHOD.MERGE, key: ONYXKEYS.NVP_ONBOARDING, value: {shouldValidate: false}}],
        });

        fireEvent.changeText(screen.getByLabelText(TestHelper.translateLocal('common.workEmail')), workEmail);
        fireEvent.press(screen.getByText(TestHelper.translateLocal('onboarding.workEmail.addWorkEmail')));

        expect(navigate).not.toHaveBeenCalledWith(ROUTES.ONBOARDING_PRIVATE_DOMAIN.getRoute(undefined, true, taskReportID), {forceReplace: true});
        await waitForBatchedUpdatesWithAct();

        await waitFor(() => {
            expect(navigate).toHaveBeenCalledWith(ROUTES.ONBOARDING_PRIVATE_DOMAIN.getRoute(undefined, true, taskReportID), {forceReplace: true});
        });

        HttpUtils.xhr = originalXhr;
        getFocusedReportId.mockRestore();
        getTopmostReportId.mockRestore();

        unmount();
        await waitForBatchedUpdatesWithAct();
    });

    it('should restore Escape dismissal when closing a Concierge add-work-email task', async () => {
        const taskReportID = 'add-work-email-task-report';
        const getTopmostReportId = jest.spyOn(Navigation, 'getTopmostReportId').mockReturnValue(taskReportID);
        const dismissModalWithReport = jest.spyOn(Navigation, 'dismissModalWithReport').mockImplementation(() => {});
        await TestHelper.signInWithTestUser();

        await act(async () => {
            await Onyx.merge(ONYXKEYS.NVP_ONBOARDING, {hasCompletedGuidedSetupFlow: true});
            await Onyx.set(ONYXKEYS.NVP_INTRO_SELECTED, {choice: CONST.ONBOARDING_CHOICES.JOIN_WORKSPACE});
            await Onyx.merge(ONYXKEYS.ACCOUNT, {validated: false, isFromPublicDomain: true});
            await Onyx.merge(ONYXKEYS.MODAL, {disableDismissOnEscape: true});
        });

        const {unmount} = renderOnboardingWorkEmailPage(SCREENS.ONBOARDING.WORK_EMAIL, {isJoinWorkspaceTask: 'true'});
        await waitForBatchedUpdatesWithAct();

        fireEvent.press(screen.getByLabelText(TestHelper.translateLocal('common.close')));

        await waitFor(() => {
            expect(dismissModalWithReport).toHaveBeenCalledWith({reportID: taskReportID});
        });
        expect(await getOnyxValue(ONYXKEYS.MODAL)).toEqual(expect.objectContaining({disableDismissOnEscape: false}));

        getTopmostReportId.mockRestore();
        dismissModalWithReport.mockRestore();
        unmount();
        await waitForBatchedUpdatesWithAct();
    });

    it('should show the work-email form when reopening a completed task with an unvalidated primary login', async () => {
        const taskReportID = '123';

        await TestHelper.signInWithTestUser();

        await act(async () => {
            await Onyx.merge(ONYXKEYS.NVP_ONBOARDING, {
                hasCompletedGuidedSetupFlow: true,
            });
            await Onyx.set(ONYXKEYS.ONBOARDING_PURPOSE_SELECTED, CONST.ONBOARDING_CHOICES.JOIN_WORKSPACE);
            await Onyx.set(ONYXKEYS.NVP_INTRO_SELECTED, {
                choice: CONST.ONBOARDING_CHOICES.JOIN_WORKSPACE,
                addWorkEmail: taskReportID,
            });
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${taskReportID}`, {
                reportID: taskReportID,
                statusNum: CONST.REPORT.STATUS_NUM.APPROVED,
            });
            await Onyx.merge(ONYXKEYS.ACCOUNT, {validated: false, isFromPublicDomain: true});
        });

        const {unmount} = renderOnboardingWorkEmailPage(SCREENS.ONBOARDING.WORK_EMAIL, undefined);

        await waitForBatchedUpdatesWithAct();

        expect(screen.getByText(TestHelper.translateLocal('onboarding.workEmail.title'))).toBeOnTheScreen();
        expect(navigate).not.toHaveBeenCalled();

        unmount();
        await waitForBatchedUpdatesWithAct();
    });

    it('should resume validation when the current unvalidated work email is resubmitted', async () => {
        const pendingWorkEmail = 'pending@privateemail.com';

        await TestHelper.signInWithTestUser(1, pendingWorkEmail);

        await act(async () => {
            await Onyx.merge(ONYXKEYS.NVP_ONBOARDING, {
                hasCompletedGuidedSetupFlow: true,
            });
            await Onyx.set(ONYXKEYS.ONBOARDING_PURPOSE_SELECTED, CONST.ONBOARDING_CHOICES.JOIN_WORKSPACE);
            await Onyx.set(ONYXKEYS.NVP_INTRO_SELECTED, {choice: CONST.ONBOARDING_CHOICES.JOIN_WORKSPACE});
            await Onyx.merge(ONYXKEYS.ACCOUNT, {validated: false, isFromPublicDomain: false});
        });

        const {unmount} = renderOnboardingWorkEmailPage(SCREENS.ONBOARDING.WORK_EMAIL, {isJoinWorkspaceTask: 'true'});

        await waitForBatchedUpdatesWithAct();

        fireEvent.changeText(screen.getByLabelText(TestHelper.translateLocal('common.workEmail')), pendingWorkEmail);
        fireEvent.press(screen.getByText(TestHelper.translateLocal('onboarding.workEmail.addWorkEmail')));

        await waitFor(() => {
            expect(navigate).toHaveBeenCalledWith(ROUTES.ONBOARDING_PRIVATE_DOMAIN.getRoute(undefined, true), {forceReplace: true});
        });

        unmount();
        await waitForBatchedUpdatesWithAct();
    });

    it('should not move a completed user forward from work-email', async () => {
        // Given a validated user whose guided setup was completed elsewhere while this onboarding step was open
        await TestHelper.signInWithTestUser();

        await act(async () => {
            await Onyx.merge(ONYXKEYS.NVP_ONBOARDING, {
                hasCompletedGuidedSetupFlow: true,
            });
            await Onyx.merge(ONYXKEYS.ACCOUNT, {validated: true, isFromPublicDomain: true});
        });

        // When the work-email page renders
        const {unmount} = renderOnboardingWorkEmailPage(SCREENS.ONBOARDING.WORK_EMAIL, undefined);

        await waitForBatchedUpdatesWithAct();

        // Then it does not advance to another onboarding step, leaving the onboarding router to dismiss the finished flow
        expect(navigate).not.toHaveBeenCalled();

        unmount();
        await waitForBatchedUpdatesWithAct();
    });

    it('should stay on work-email for a validated public-domain user during incomplete guided setup', async () => {
        await TestHelper.signInWithTestUser();

        await act(async () => {
            await Onyx.merge(ONYXKEYS.NVP_ONBOARDING, {
                hasCompletedGuidedSetupFlow: false,
            });
            await Onyx.merge(ONYXKEYS.ACCOUNT, {validated: true, isFromPublicDomain: true});
        });

        const {unmount} = renderOnboardingWorkEmailPage(SCREENS.ONBOARDING.WORK_EMAIL, undefined);

        await waitForBatchedUpdatesWithAct();

        expect(navigate).not.toHaveBeenCalled();

        unmount();
        await waitForBatchedUpdatesWithAct();
    });

    it('should reopen workspace selection for a validated join-workspace task', async () => {
        await TestHelper.signInWithTestUser();

        await act(async () => {
            await Onyx.merge(ONYXKEYS.NVP_ONBOARDING, {
                hasCompletedGuidedSetupFlow: true,
            });
            await Onyx.set(ONYXKEYS.ONBOARDING_PURPOSE_SELECTED, CONST.ONBOARDING_CHOICES.JOIN_WORKSPACE);
            await Onyx.set(ONYXKEYS.NVP_INTRO_SELECTED, {choice: CONST.ONBOARDING_CHOICES.JOIN_WORKSPACE});
            await Onyx.merge(ONYXKEYS.ACCOUNT, {validated: true, isFromPublicDomain: false});
        });

        const {unmount} = renderOnboardingWorkEmailPage(SCREENS.ONBOARDING.WORK_EMAIL, {isJoinWorkspaceTask: 'true'});

        await waitFor(() => {
            expect(navigate).toHaveBeenCalledWith(ROUTES.ONBOARDING_WORKSPACES.getRoute(undefined, true, true), {forceReplace: true});
        });

        unmount();
        await waitForBatchedUpdatesWithAct();
    });

    it('should preserve merge guidance while onboarding loads and then resolves as blocked', async () => {
        // Given a persisted explanation while the onboarding subscription is still loading
        await TestHelper.signInWithTestUser(1, 'test@gmail.com');
        await Onyx.set(ONYXKEYS.ONBOARDING_MERGE_ACCOUNT_BLOCKED_TRANSLATION_KEY, 'onboarding.mergeBlockScreen.validatedPublicDomainSubtitle');
        await Onyx.merge(ONYXKEYS.FORMS.ONBOARDING_WORK_EMAIL_FORM, {onboardingWorkEmail: workEmail});
        const useActualOnyx = useOnyxModule.default;
        let isOnboardingLoading = true;
        const useOnyxSpy = jest.spyOn(useOnyxModule, 'default').mockImplementation((key, options) => {
            const result = useActualOnyx(key, options);
            return key === ONYXKEYS.NVP_ONBOARDING && isOnboardingLoading ? [undefined, {status: 'loading'}] : result;
        });
        const {unmount} = renderOnboardingWorkEmailPage(SCREENS.ONBOARDING.WORK_EMAIL);
        await waitForBatchedUpdatesWithAct();

        // When effects run before the blocked onboarding state is available
        expect(await getOnyxValue(ONYXKEYS.ONBOARDING_MERGE_ACCOUNT_BLOCKED_TRANSLATION_KEY)).toBe('onboarding.mergeBlockScreen.validatedPublicDomainSubtitle');
        isOnboardingLoading = false;
        await act(async () => {
            await Onyx.merge(ONYXKEYS.NVP_ONBOARDING, {isMergingAccountBlocked: true, shouldValidate: false, isMergeAccountStepCompleted: true});
        });

        // Then the specific guidance survives hydration and completed-step cleanup without navigating away
        await waitFor(() => {
            expect(screen.getByText(TestHelper.translateLocal('onboarding.mergeBlockScreen.validatedPublicDomainSubtitle', workEmail))).toBeOnTheScreen();
        });
        expect(navigate).not.toHaveBeenCalled();
        unmount();
        useOnyxSpy.mockRestore();
        await waitForBatchedUpdatesWithAct();
    });

    it.each(['onboarding.mergeBlockScreen.validatedPublicDomainSubtitle', 'onboarding.mergeBlockScreen.domainControlledSubtitle'] as const)(
        'should retain %s after Got it, transient errors, and remount with delayed hydration',
        async (guidanceKey) => {
            // Given a specific persisted blocking explanation during ordinary onboarding
            await TestHelper.signInWithTestUser(1, 'test@gmail.com');
            await Onyx.set(ONYXKEYS.NVP_ONBOARDING, {hasCompletedGuidedSetupFlow: false, isMergingAccountBlocked: true});
            await Onyx.merge(ONYXKEYS.FORMS.ONBOARDING_WORK_EMAIL_FORM, {onboardingWorkEmail: workEmail});
            await Onyx.set(ONYXKEYS.ONBOARDING_MERGE_ACCOUNT_BLOCKED_TRANSLATION_KEY, guidanceKey);
            const {unmount} = renderOnboardingWorkEmailPage(SCREENS.ONBOARDING.WORK_EMAIL, undefined);
            await waitForBatchedUpdatesWithAct();

            // When Got it navigates away and a subsequent screen replaces its transient error
            fireEvent.press(screen.getByText(TestHelper.translateLocal('common.buttonConfirm')));
            await waitForBatchedUpdatesWithAct();
            expect(navigate).toHaveBeenCalledWith(ROUTES.ONBOARDING_PURPOSE.getRoute());
            expect(screen.getByText(TestHelper.translateLocal(guidanceKey, workEmail))).toBeOnTheScreen();
            await act(async () => {
                await Onyx.set(ONYXKEYS.ONBOARDING_ERROR_MESSAGE_TRANSLATION_KEY, 'onboarding.purpose.errorBackButton');
            });

            // Then the departing view never falls back and its guidance survives a remount like browser Back/refresh
            expect(await getOnyxValue(ONYXKEYS.ONBOARDING_MERGE_ACCOUNT_BLOCKED_TRANSLATION_KEY)).toBe(guidanceKey);
            expect(screen.queryByText(TestHelper.translateLocal('onboarding.mergeBlockScreen.subtitle', workEmail))).not.toBeOnTheScreen();
            unmount();
            const useActualOnyx = useOnyxModule.default;
            let isGuidanceLoading = true;
            const useOnyxSpy = jest.spyOn(useOnyxModule, 'default').mockImplementation((key, options) => {
                const result = useActualOnyx(key, options);
                return key === ONYXKEYS.ONBOARDING_MERGE_ACCOUNT_BLOCKED_TRANSLATION_KEY && isGuidanceLoading ? [undefined, {status: 'loading'}] : result;
            });
            const {unmount: unmountReopened} = renderOnboardingWorkEmailPage(SCREENS.ONBOARDING.WORK_EMAIL, undefined);
            await waitForBatchedUpdatesWithAct();
            expect(screen.queryByText(TestHelper.translateLocal('onboarding.mergeBlockScreen.subtitle', workEmail))).not.toBeOnTheScreen();
            isGuidanceLoading = false;
            await act(async () => {
                await Onyx.merge(ONYXKEYS.NVP_ONBOARDING, {isMergeAccountStepCompleted: true});
            });
            await waitFor(() => {
                expect(screen.getByText(TestHelper.translateLocal(guidanceKey, workEmail))).toBeOnTheScreen();
            });
            unmountReopened();
            useOnyxSpy.mockRestore();
            await waitForBatchedUpdatesWithAct();
        },
    );

    it('should clear stale transient errors once onboarding loads without a merge block', async () => {
        // Given stale guidance and a loading onboarding subscription
        await TestHelper.signInWithTestUser(1, 'test@gmail.com');
        await Onyx.set(ONYXKEYS.NVP_ONBOARDING, null);
        await Onyx.set(ONYXKEYS.ONBOARDING_ERROR_MESSAGE_TRANSLATION_KEY, 'onboarding.mergeBlockScreen.validatedPublicDomainSubtitle');
        const useActualOnyx = useOnyxModule.default;
        let isOnboardingLoading = true;
        const useOnyxSpy = jest.spyOn(useOnyxModule, 'default').mockImplementation((key, options) => {
            const result = useActualOnyx(key, options);
            return key === ONYXKEYS.NVP_ONBOARDING && isOnboardingLoading ? [undefined, {status: 'loading'}] : result;
        });
        const {unmount} = renderOnboardingWorkEmailPage(SCREENS.ONBOARDING.WORK_EMAIL);
        await waitForBatchedUpdatesWithAct();
        expect(await getOnyxValue(ONYXKEYS.ONBOARDING_ERROR_MESSAGE_TRANSLATION_KEY)).toBe('onboarding.mergeBlockScreen.validatedPublicDomainSubtitle');

        // When onboarding finishes loading without a merge block
        isOnboardingLoading = false;
        await act(async () => {
            await Onyx.set(ONYXKEYS.NVP_ONBOARDING, {isMergingAccountBlocked: false});
        });
        await waitForBatchedUpdatesWithAct();

        // Then normal cleanup resumes rather than keeping a stale explanation forever
        expect(await getOnyxValue(ONYXKEYS.ONBOARDING_ERROR_MESSAGE_TRANSLATION_KEY)).toBeUndefined();
        unmount();
        useOnyxSpy.mockRestore();
        await waitForBatchedUpdatesWithAct();
    });

    it('should show merge guidance when a validated public-domain user submits regular onboarding', async () => {
        // Given regular onboarding with no Concierge task report
        await TestHelper.signInWithTestUser(1, 'test@gmail.com');
        await act(async () => {
            await Onyx.merge(ONYXKEYS.NVP_ONBOARDING, {hasCompletedGuidedSetupFlow: false});
            await Onyx.merge(ONYXKEYS.ACCOUNT, {validated: true, isFromPublicDomain: true});
            await Onyx.merge(ONYXKEYS.FORMS.ONBOARDING_WORK_EMAIL_FORM, {onboardingWorkEmail: workEmail});
        });
        const {unmount} = renderOnboardingWorkEmailPage(SCREENS.ONBOARDING.WORK_EMAIL, undefined);
        await waitForBatchedUpdatesWithAct();

        // When the work email belongs to an existing account
        await AddWorkEmailWithValidatedAccountError();

        // Then the blocked screen explains how to merge with the entered email
        await waitFor(() => {
            expect(screen.getByText(TestHelper.translateLocal('onboarding.mergeBlockScreen.validatedPublicDomainSubtitle', workEmail))).toBeOnTheScreen();
        });
        expect(navigate).not.toHaveBeenCalled();

        // When the backend also marks the blocked merge step completed
        await act(async () => {
            await Onyx.merge(ONYXKEYS.NVP_ONBOARDING, {isMergeAccountStepCompleted: true, shouldValidate: false});
        });
        await waitForBatchedUpdatesWithAct();

        // Then completion cleanup must not erase the explanation or navigate away
        expect(screen.getByText(TestHelper.translateLocal('onboarding.mergeBlockScreen.validatedPublicDomainSubtitle', workEmail))).toBeOnTheScreen();
        expect(navigate).not.toHaveBeenCalled();
        unmount();
        await waitForBatchedUpdatesWithAct();
    });

    it('should show merge guidance when a validated public-domain user submits the Concierge task', async () => {
        const taskReportID = '123';
        const getTopmostReportId = jest.spyOn(Navigation, 'getTopmostReportId').mockReturnValue(taskReportID);
        const dismissModalWithReport = jest.spyOn(Navigation, 'dismissModalWithReport').mockImplementation(() => {});
        // The primary login must be on a public domain, otherwise the task sends a validated user straight to the workspace list.
        await TestHelper.signInWithTestUser(1, 'test@gmail.com');

        await act(async () => {
            await Onyx.merge(ONYXKEYS.NVP_ONBOARDING, {
                hasCompletedGuidedSetupFlow: true,
            });
            await Onyx.set(ONYXKEYS.NVP_INTRO_SELECTED, {choice: CONST.ONBOARDING_CHOICES.JOIN_WORKSPACE});
            await Onyx.merge(ONYXKEYS.FORMS.ONBOARDING_WORK_EMAIL_FORM, {
                onboardingWorkEmail: workEmail,
            });
            await Onyx.merge(ONYXKEYS.ACCOUNT, {validated: true, isFromPublicDomain: true});
        });

        const {unmount} = renderOnboardingWorkEmailPage(SCREENS.ONBOARDING.WORK_EMAIL, {isJoinWorkspaceTask: 'true'});

        await waitForBatchedUpdatesWithAct();

        expect(screen.getByText(TestHelper.translateLocal('onboarding.workEmail.title'))).toBeOnTheScreen();
        expect(navigate).not.toHaveBeenCalledWith(ROUTES.ONBOARDING_WORKSPACES.getRoute(), {forceReplace: true});

        await AddWorkEmailWithValidatedAccountError();

        await waitFor(() => {
            expect(screen.getByText(TestHelper.translateLocal('onboarding.mergeBlockScreen.validatedPublicDomainSubtitle', workEmail))).toBeOnTheScreen();
        });

        fireEvent.press(screen.getByText(TestHelper.translateLocal('common.buttonConfirm')));

        await waitFor(() => {
            expect(dismissModalWithReport).toHaveBeenCalledWith({reportID: taskReportID});
        });

        getTopmostReportId.mockRestore();
        dismissModalWithReport.mockRestore();
        unmount();
        await waitForBatchedUpdatesWithAct();

        const {unmount: unmountReopenedTask} = renderOnboardingWorkEmailPage(SCREENS.ONBOARDING.WORK_EMAIL, {isJoinWorkspaceTask: 'true'});

        await waitFor(() => {
            expect(screen.getByText(TestHelper.translateLocal('onboarding.workEmail.title'))).toBeOnTheScreen();
        });
        expect(screen.queryByText(TestHelper.translateLocal('onboarding.mergeBlockScreen.validatedPublicDomainSubtitle', workEmail))).not.toBeOnTheScreen();

        unmountReopenedTask();
        await waitForBatchedUpdatesWithAct();
    });

    it.each([
        {message: `${workEmail} ${CONST.MERGE_ACCOUNT_2FA_ERROR}`, title: '401 work account uses 2FA', expectedKey: 'onboarding.workEmail2FAError'},
        {
            message: `${workEmail} is from a domain that requires Two-Factor Authentication (2FA).`,
            title: '401 work domain requires 2FA',
            expectedKey: 'onboarding.workEmail2FAError',
        },
    ] as const)('should display a single specific 2FA error for $title', async ({message, title, expectedKey}) => {
        // Given an unvalidated signup account on the work-email form
        await TestHelper.signInWithTestUser();

        await act(async () => {
            await Onyx.merge(ONYXKEYS.NVP_ONBOARDING, {
                hasCompletedGuidedSetupFlow: false,
            });
            await Onyx.merge(ONYXKEYS.ACCOUNT, {validated: false});
        });

        const {unmount} = renderOnboardingWorkEmailPage(SCREENS.ONBOARDING.WORK_EMAIL, undefined);

        await waitForBatchedUpdatesWithAct();

        // When either the work account or its domain requires 2FA
        await AddWorkEmailWith2FAError(message, title);

        await waitForBatchedUpdatesWithAct();

        // Then the specific error appears once and the form remains available instead of a generic merge block
        await waitFor(() => {
            expect(screen.getAllByText(TestHelper.translateLocal(expectedKey))).toHaveLength(1);
        });
        expect(screen.getByText(TestHelper.translateLocal('onboarding.workEmail.title'))).toBeOnTheScreen();
        expect(screen.queryByText(TestHelper.translateLocal('twoFactorAuth.twoFactorAuthIsRequiredCompany'))).not.toBeOnTheScreen();
        expect(screen.queryByText(TestHelper.translateLocal('onboarding.mergeBlockScreen.subtitle', workEmail))).not.toBeOnTheScreen();
        expect(screen.queryByText(TestHelper.translateLocal('onboarding.mergeBlockScreen.validatedPublicDomainSubtitle', workEmail))).not.toBeOnTheScreen();

        unmount();
        await waitForBatchedUpdatesWithAct();
    });

    it('should display correct error message when an existing work email is submitted with SSO enabled', async () => {
        await TestHelper.signInWithTestUser();

        await act(async () => {
            await Onyx.merge(ONYXKEYS.NVP_ONBOARDING, {
                hasCompletedGuidedSetupFlow: false,
            });
            await Onyx.merge(ONYXKEYS.ACCOUNT, {validated: false});
        });

        const {unmount} = renderOnboardingWorkEmailPage(SCREENS.ONBOARDING.WORK_EMAIL, undefined);

        await waitForBatchedUpdatesWithAct();

        AddWorkEmailWithSingleSignOnError();

        await waitForBatchedUpdatesWithAct();

        await waitFor(() => {
            expect(screen.getByText(TestHelper.translateLocal('onboarding.singleSignOnError'))).toBeOnTheScreen();
        });

        unmount();
        await waitForBatchedUpdatesWithAct();
    });

    it('should display correct error message when a domain-controlled work email is submitted', async () => {
        await TestHelper.signInWithTestUser();

        await act(async () => {
            await Onyx.merge(ONYXKEYS.NVP_ONBOARDING, {
                hasCompletedGuidedSetupFlow: false,
            });
            await Onyx.merge(ONYXKEYS.ACCOUNT, {validated: false});
        });

        const {unmount} = renderOnboardingWorkEmailPage(SCREENS.ONBOARDING.WORK_EMAIL, undefined);

        await waitForBatchedUpdatesWithAct();

        AddWorkEmailWithDomainControlledError();

        await waitForBatchedUpdatesWithAct();

        await waitFor(() => {
            expect(screen.getByText(TestHelper.translateLocal('onboarding.mergeBlockScreen.domainControlledSubtitle', workEmail))).toBeOnTheScreen();
        });

        unmount();
        await waitForBatchedUpdatesWithAct();
    });

    it('should move on to Onboarding private domain without an error or a new request when the prefilled work email is already the account login', async () => {
        await TestHelper.signInWithTestUser();

        // Given the state after an unvalidated public-domain user added a work email and went back from the private domain screen:
        // AddWorkEmail made the work email the account's login, going back cleared shouldValidate, and the form still holds the email
        await act(async () => {
            await Onyx.merge(ONYXKEYS.SESSION, {email: workEmail});
            await Onyx.merge(ONYXKEYS.ACCOUNT, {validated: false, isFromPublicDomain: true});
            await Onyx.merge(ONYXKEYS.NVP_ONBOARDING, {hasCompletedGuidedSetupFlow: false});
            await Onyx.merge(ONYXKEYS.FORMS.ONBOARDING_WORK_EMAIL_FORM, {onboardingWorkEmail: workEmail});
            await Onyx.merge(ONYXKEYS.FORMS.ONBOARDING_WORK_EMAIL_FORM_DRAFT, {onboardingWorkEmail: workEmail});
        });
        const xhrSpy = jest.spyOn(HttpUtils, 'xhr');

        const {unmount} = renderOnboardingWorkEmailPage(SCREENS.ONBOARDING.WORK_EMAIL, undefined);
        await waitForBatchedUpdatesWithAct();
        expect(screen.getByDisplayValue(workEmail)).toBeOnTheScreen();

        // When the user submits the prefilled email again
        fireEvent.press(screen.getByRole('button', {name: TestHelper.translateLocal('onboarding.workEmail.addWorkEmail')}));
        await waitForBatchedUpdatesWithAct();

        // Then the email is not rejected as the signup email, it is not sent again (the backend would treat the account's own login as an account to merge),
        // and the user moves on to the private domain screen just like after the first submit
        await waitFor(() => {
            expect(navigate).toHaveBeenCalledWith(ROUTES.ONBOARDING_PRIVATE_DOMAIN.getRoute(), {forceReplace: true});
        });
        expect(screen.queryByText(TestHelper.translateLocal('onboarding.workEmailValidationError.sameAsSignupEmail'))).not.toBeOnTheScreen();
        expect(getAddWorkEmailRequestCount(xhrSpy)).toBe(0);

        xhrSpy.mockRestore();
        unmount();
        await waitForBatchedUpdatesWithAct();
    });

    it('should still send AddWorkEmail when a different work email is entered after the account login was switched to a work email', async () => {
        await TestHelper.signInWithTestUser();

        // Given an account whose login was already switched to a work email by an earlier AddWorkEmail
        await act(async () => {
            await Onyx.merge(ONYXKEYS.SESSION, {email: workEmail});
            await Onyx.merge(ONYXKEYS.ACCOUNT, {validated: false, isFromPublicDomain: true});
            await Onyx.merge(ONYXKEYS.NVP_ONBOARDING, {hasCompletedGuidedSetupFlow: false});
        });
        const xhrSpy = jest.spyOn(HttpUtils, 'xhr').mockImplementation(() => {
            const mockedResponse: OnyxResponse<typeof ONYXKEYS.NVP_ONBOARDING> = {
                jsonCode: 200,
                onyxData: [{onyxMethod: Onyx.METHOD.MERGE, key: ONYXKEYS.NVP_ONBOARDING, value: {shouldValidate: false}}],
            };
            return Promise.resolve(mockedResponse);
        });

        const {unmount} = renderOnboardingWorkEmailPage(SCREENS.ONBOARDING.WORK_EMAIL, undefined);
        await waitForBatchedUpdatesWithAct();

        // When the user enters a different work email and submits it
        fireEvent.changeText(screen.getByLabelText(TestHelper.translateLocal('common.workEmail')), 'anotherworkemail@privateEmail.com');
        await waitForBatchedUpdatesWithAct();
        fireEvent.press(screen.getByRole('button', {name: TestHelper.translateLocal('onboarding.workEmail.addWorkEmail')}));
        await waitForBatchedUpdatesWithAct();

        // Then the new email is sent to the backend, because only the email that is already the account's login skips the request
        await waitFor(() => {
            expect(getAddWorkEmailRequestCount(xhrSpy)).toBe(1);
        });
        await waitFor(() => {
            expect(navigate).toHaveBeenCalledWith(ROUTES.ONBOARDING_PRIVATE_DOMAIN.getRoute(), {forceReplace: true});
        });

        xhrSpy.mockRestore();
        unmount();
        await waitForBatchedUpdatesWithAct();
    });

    it('should reject the public signup email with the signup email message and other public emails with the public domain message', async () => {
        const publicSignupEmail = 'testsignup@gmail.com';
        await TestHelper.signInWithTestUser();

        // Given an unvalidated user who signed up with a public-domain email and hasn't added a work email yet
        await act(async () => {
            await Onyx.merge(ONYXKEYS.SESSION, {email: publicSignupEmail});
            await Onyx.merge(ONYXKEYS.ACCOUNT, {validated: false, isFromPublicDomain: true});
            await Onyx.merge(ONYXKEYS.NVP_ONBOARDING, {hasCompletedGuidedSetupFlow: false});
        });
        const xhrSpy = jest.spyOn(HttpUtils, 'xhr');

        const {unmount} = renderOnboardingWorkEmailPage(SCREENS.ONBOARDING.WORK_EMAIL, undefined);
        await waitForBatchedUpdatesWithAct();

        // When the user submits their signup email as the work email
        fireEvent.changeText(screen.getByLabelText(TestHelper.translateLocal('common.workEmail')), publicSignupEmail);
        await waitForBatchedUpdatesWithAct();
        fireEvent.press(screen.getByRole('button', {name: TestHelper.translateLocal('onboarding.workEmail.addWorkEmail')}));
        await waitForBatchedUpdatesWithAct();

        // Then it is rejected with the message that points at the signup email
        await waitFor(() => {
            expect(screen.getByText(TestHelper.translateLocal('onboarding.workEmailValidationError.sameAsSignupEmail'))).toBeOnTheScreen();
        });

        // When the user changes it to a different public-domain email
        fireEvent.changeText(screen.getByLabelText(TestHelper.translateLocal('common.workEmail')), 'someoneelse@gmail.com');
        await waitForBatchedUpdatesWithAct();

        // Then it is rejected with the public domain message, and neither email was sent to the backend
        await waitFor(() => {
            expect(screen.getByText(TestHelper.translateLocal('onboarding.workEmailValidationError.publicEmail'))).toBeOnTheScreen();
        });
        expect(getAddWorkEmailRequestCount(xhrSpy)).toBe(0);

        xhrSpy.mockRestore();
        unmount();
        await waitForBatchedUpdatesWithAct();
    });

    it('should show the back button message once and still let the user submit a work email', async () => {
        // Given an unvalidated user who typed a work email and then pressed the device or browser back button
        const {unmount} = await renderWorkEmailPageWithTypedEmail(workEmail);
        const xhrSpy = jest.spyOn(HttpUtils, 'xhr').mockImplementation(() => {
            const mockedResponse: OnyxResponse<typeof ONYXKEYS.NVP_ONBOARDING> = {
                jsonCode: 200,
                onyxData: [{onyxMethod: Onyx.METHOD.MERGE, key: ONYXKEYS.NVP_ONBOARDING, value: {shouldValidate: false}}],
            };
            return Promise.resolve(mockedResponse);
        });
        try {
            await pressBackButton();

            // Then the message shows once, and never as an error on the form, which is what would block the submit
            expect(screen.getAllByText(TestHelper.translateLocal('onboarding.purpose.errorBackButton'))).toHaveLength(1);
            expect((await getOnyxValue(ONYXKEYS.FORMS.ONBOARDING_WORK_EMAIL_FORM))?.errors).toBeFalsy();

            // When the user presses "Add work email" without editing the email
            await pressAddWorkEmail();

            // Then the email is sent, because the back button message doesn't count as an error on the form
            await waitFor(() => {
                expect(getAddWorkEmailRequestCount(xhrSpy)).toBe(1);
            });
        } finally {
            xhrSpy.mockRestore();
            unmount();
            await waitForBatchedUpdatesWithAct();
        }
    });

    it('should keep the work email form loading while its request is pending after the back button message was shown', async () => {
        // Given the back button message is showing and the AddWorkEmail request doesn't answer until the end of the test
        const {unmount} = await renderWorkEmailPageWithTypedEmail(workEmail);
        const {xhrSpy, answerAddWorkEmail} = mockPendingAddWorkEmail();
        try {
            await pressBackButton();

            // When the user submits
            await pressAddWorkEmail();

            // Then the back button message is gone, and clearing it doesn't stop the loading while the request is still pending
            await waitFor(() => {
                expect(getAddWorkEmailRequestCount(xhrSpy)).toBe(1);
            });
            expect(screen.queryByText(TestHelper.translateLocal('onboarding.purpose.errorBackButton'))).not.toBeOnTheScreen();
            expect((await getOnyxValue(ONYXKEYS.FORMS.ONBOARDING_WORK_EMAIL_FORM))?.isLoading).toBe(true);

            // When the user presses "Add work email" again before the request answers
            await waitForSubmitDebounce();
            await pressAddWorkEmail();
            await waitForSubmitToSettle();

            // Then the same email isn't sent a second time
            expect(getAddWorkEmailRequestCount(xhrSpy)).toBe(1);
        } finally {
            answerAddWorkEmail();
            await waitForBatchedUpdatesWithAct();
            xhrSpy.mockRestore();
            unmount();
            await waitForBatchedUpdatesWithAct();
        }
    });

    it('should keep the work email form loading when the back button is pressed while its request is pending', async () => {
        // Given an unvalidated user who submitted a work email whose AddWorkEmail request doesn't answer until the end of the test
        const {unmount} = await renderWorkEmailPageWithTypedEmail(workEmail);
        const {xhrSpy, answerAddWorkEmail} = mockPendingAddWorkEmail();
        try {
            await pressAddWorkEmail();
            await waitFor(() => {
                expect(getAddWorkEmailRequestCount(xhrSpy)).toBe(1);
            });

            // When the user presses the device or browser back button before the request answers
            await pressBackButton();

            // Then the message shows once, the form gets no error, and the form stays loading
            expect(screen.getAllByText(TestHelper.translateLocal('onboarding.purpose.errorBackButton'))).toHaveLength(1);
            const form = await getOnyxValue(ONYXKEYS.FORMS.ONBOARDING_WORK_EMAIL_FORM);
            expect(form?.errors).toBeFalsy();
            expect(form?.isLoading).toBe(true);

            // When the user presses "Add work email" again before the request answers
            await waitForSubmitDebounce();
            await pressAddWorkEmail();
            await waitForSubmitToSettle();

            // Then the same email isn't sent a second time
            expect(getAddWorkEmailRequestCount(xhrSpy)).toBe(1);
        } finally {
            answerAddWorkEmail();
            await waitForBatchedUpdatesWithAct();
            xhrSpy.mockRestore();
            unmount();
            await waitForBatchedUpdatesWithAct();
        }
    });

    it('should clear the back button message when the user submits an email that fails validation', async () => {
        // Given an unvalidated user with an invalid email typed and the back button message showing
        const {unmount} = await renderWorkEmailPageWithTypedEmail('not-an-email');
        const xhrSpy = jest.spyOn(HttpUtils, 'xhr');
        try {
            await pressBackButton();

            // When the user presses "Add work email"
            await pressAddWorkEmail();

            // Then only the validation error shows, because pressing the button replaces the back button message, and nothing is sent
            await waitFor(() => {
                expect(screen.getByText(TestHelper.translateLocal('onboarding.workEmailValidationError.publicEmail'))).toBeOnTheScreen();
            });
            expect(screen.queryByText(TestHelper.translateLocal('onboarding.purpose.errorBackButton'))).not.toBeOnTheScreen();
            expect(getAddWorkEmailRequestCount(xhrSpy)).toBe(0);
        } finally {
            xhrSpy.mockRestore();
            unmount();
            await waitForBatchedUpdatesWithAct();
        }
    });
});

describe('OnboardingWorkEmailValidation Page', () => {
    beforeAll(() => {
        Onyx.init({
            keys: ONYXKEYS,
        });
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

    it('should display onboarding work email screen content correctly', async () => {
        await TestHelper.signInWithTestUser();

        await act(async () => {
            await Onyx.merge(ONYXKEYS.NVP_ONBOARDING, {
                hasCompletedGuidedSetupFlow: false,
                shouldValidate: true,
            });
            await Onyx.merge(ONYXKEYS.FORMS.ONBOARDING_WORK_EMAIL_FORM, {
                onboardingWorkEmail: workEmail,
            });
        });

        const {unmount} = renderOnboardingWorkEmailValidationPage(SCREENS.ONBOARDING.WORK_EMAIL_VALIDATION, undefined);

        await waitForBatchedUpdatesWithAct();

        await waitFor(() => {
            expect(screen.getByText(TestHelper.translateLocal('onboarding.workEmailValidation.securityCodeSent', workEmail))).toBeOnTheScreen();
        });

        unmount();
        await waitForBatchedUpdatesWithAct();
    });

    it.each([501, CONST.JSON_CODE.EXP_ERROR])('should display merge guidance for a blocked merge with jsonCode %s', async (jsonCode) => {
        // Given a user validating an existing work account during onboarding
        await TestHelper.signInWithTestUser();

        await act(async () => {
            await Onyx.merge(ONYXKEYS.NVP_ONBOARDING, {
                hasCompletedGuidedSetupFlow: false,
                shouldValidate: true,
            });
            await Onyx.merge(ONYXKEYS.FORMS.ONBOARDING_WORK_EMAIL_FORM, {
                onboardingWorkEmail: workEmail,
            });
        });

        const {unmount} = renderOnboardingWorkEmailValidationPage(SCREENS.ONBOARDING.WORK_EMAIL_VALIDATION, undefined);

        await waitForBatchedUpdatesWithAct();

        // When the backend blocks merging through either response format
        await MergeIntoAccountAndLoginBlockMerge(jsonCode);

        await waitForBatchedUpdatesWithAct();

        // Then the guidance includes the work email and remains visible until confirmation
        await waitFor(() => {
            expect(screen.getByText(TestHelper.translateLocal('onboarding.mergeBlockScreen.validatedPublicDomainSubtitle', workEmail))).toBeOnTheScreen();
        });
        expect(navigate).not.toHaveBeenCalled();

        // When Got it clears transient feedback, the departing screen still retains its specific explanation
        fireEvent.press(screen.getByText(TestHelper.translateLocal('common.buttonConfirm')));
        await waitForBatchedUpdatesWithAct();
        expect(await getOnyxValue(ONYXKEYS.ONBOARDING_MERGE_ACCOUNT_BLOCKED_TRANSLATION_KEY)).toBe('onboarding.mergeBlockScreen.validatedPublicDomainSubtitle');
        expect(screen.getByText(TestHelper.translateLocal('onboarding.mergeBlockScreen.validatedPublicDomainSubtitle', workEmail))).toBeOnTheScreen();
        expect(screen.queryByText(TestHelper.translateLocal('onboarding.mergeBlockScreen.subtitle', workEmail))).not.toBeOnTheScreen();

        unmount();
        await waitForBatchedUpdatesWithAct();
    });

    it('should create a validation task that resumes the skipped account merge', async () => {
        const createJoinWorkspaceOnboardingContent = jest.spyOn(WelcomeActions, 'createJoinWorkspaceOnboardingContent').mockReturnValue('validate-task-report');
        await TestHelper.signInWithTestUser(1, 'test@gmail.com');

        await act(async () => {
            await Onyx.merge(ONYXKEYS.NVP_ONBOARDING, {
                hasCompletedGuidedSetupFlow: true,
                shouldValidate: true,
            });
            await Onyx.set(ONYXKEYS.NVP_INTRO_SELECTED, {choice: CONST.ONBOARDING_CHOICES.JOIN_WORKSPACE});
            await Onyx.merge(ONYXKEYS.ACCOUNT, {validated: false});
            await Onyx.merge(ONYXKEYS.FORMS.ONBOARDING_WORK_EMAIL_FORM, {onboardingWorkEmail: workEmail});
            await Onyx.merge(ONYXKEYS.MODAL, {disableDismissOnEscape: true});
        });

        const {unmount} = renderOnboardingWorkEmailValidationPage(SCREENS.ONBOARDING.WORK_EMAIL_VALIDATION, {isJoinWorkspaceTask: 'true'});
        await waitForBatchedUpdatesWithAct();

        fireEvent.press(screen.getByText(TestHelper.translateLocal('common.skip')));

        expect(createJoinWorkspaceOnboardingContent).toHaveBeenCalledWith('validateEmail', 'privateemail.com', workEmail, undefined, undefined, true);
        expect(await getOnyxValue(ONYXKEYS.MODAL)).toEqual(expect.objectContaining({disableDismissOnEscape: false}));

        unmount();
        await waitForBatchedUpdatesWithAct();
    });

    it('should update the existing validation task when the work email changes', async () => {
        const validateTaskReportID = 'validate-task-report';
        const validateTaskReport = createMock<Report>({
            reportID: validateTaskReportID,
            parentReportID: 'concierge-report',
            type: CONST.REPORT.TYPE.TASK,
            description: 'Enter the code we sent to employee@acme.com',
        });
        const editTask = jest.spyOn(TaskActions, 'editTask').mockImplementation(() => {});
        const createJoinWorkspaceOnboardingContent = jest.spyOn(WelcomeActions, 'createJoinWorkspaceOnboardingContent');
        await TestHelper.signInWithTestUser(1, 'test@gmail.com');

        await act(async () => {
            await Onyx.merge(ONYXKEYS.NVP_ONBOARDING, {
                hasCompletedGuidedSetupFlow: true,
                shouldValidate: true,
            });
            await Onyx.set(ONYXKEYS.NVP_INTRO_SELECTED, {
                choice: CONST.ONBOARDING_CHOICES.JOIN_WORKSPACE,
                validateEmail: validateTaskReportID,
            });
            await Onyx.merge(ONYXKEYS.ACCOUNT, {validated: false});
            await Onyx.merge(ONYXKEYS.FORMS.ONBOARDING_WORK_EMAIL_FORM, {onboardingWorkEmail: 'someone@acme.com'});
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${validateTaskReportID}`, validateTaskReport);
        });

        const {unmount} = renderOnboardingWorkEmailValidationPage(SCREENS.ONBOARDING.WORK_EMAIL_VALIDATION, {isJoinWorkspaceTask: 'true'});
        await waitForBatchedUpdatesWithAct();

        fireEvent.press(screen.getByText(TestHelper.translateLocal('common.skip')));

        const editTaskArgs = editTask.mock.calls.at(-1);
        expect(editTaskArgs?.[0]).toBe(validateTaskReport);
        expect(editTaskArgs?.[1].description).toContain('someone@acme.com');
        expect(editTaskArgs?.[2]).toBeUndefined();
        expect(createJoinWorkspaceOnboardingContent).not.toHaveBeenCalled();

        editTask.mockRestore();
        createJoinWorkspaceOnboardingContent.mockRestore();
        unmount();
        await waitForBatchedUpdatesWithAct();
    });

    it('should complete the validation task and reopen workspaces after the account merge refreshes', async () => {
        // Given an open Add Work Email task and a separate Validate Email task for a merge.
        const validateTaskReportID = 'validate-task-report';
        const addWorkEmailTaskReportID = 'add-work-email-task-report';
        const sourceParentReportID = 'source-concierge-report';
        const targetParentReportID = 'target-concierge-report';
        const addWorkEmailParentReportActionID = 'add-work-email-parent-action';
        const completedTaskReportActionID = '123456789';
        const validateTaskReport = createMock<Report>({
            reportID: validateTaskReportID,
            parentReportID: sourceParentReportID,
            type: CONST.REPORT.TYPE.TASK,
            stateNum: CONST.REPORT.STATE_NUM.OPEN,
            statusNum: CONST.REPORT.STATUS_NUM.OPEN,
        });
        const addWorkEmailTaskReport = createMock<Report>({
            reportID: addWorkEmailTaskReportID,
            parentReportID: sourceParentReportID,
            parentReportActionID: addWorkEmailParentReportActionID,
            type: CONST.REPORT.TYPE.TASK,
            stateNum: CONST.REPORT.STATE_NUM.OPEN,
            statusNum: CONST.REPORT.STATUS_NUM.OPEN,
        });
        const addWorkEmailParentReportAction = createMock<ReportAction>({
            reportActionID: addWorkEmailParentReportActionID,
            childStateNum: CONST.REPORT.STATE_NUM.OPEN,
            childStatusNum: CONST.REPORT.STATUS_NUM.OPEN,
        });
        const mergeIntoAccountAndLogin = jest
            .spyOn(SessionActions, 'MergeIntoAccountAndLogin')
            .mockResolvedValueOnce({didMerge: true, shouldRedirectToClassicAfterMerge: false, conciergeReportID: targetParentReportID});
        const completeTask = jest.spyOn(TaskActions, 'completeTask').mockReturnValue({});
        const getAccessiblePolicies = jest.spyOn(PolicyActions, 'getAccessiblePolicies').mockReturnValue('accessible-policies-request');
        await TestHelper.signInWithTestUser(1, 'test@gmail.com');

        await act(async () => {
            await Onyx.merge(ONYXKEYS.NVP_ONBOARDING, {
                hasCompletedGuidedSetupFlow: true,
                shouldValidate: true,
            });
            await Onyx.set(ONYXKEYS.NVP_INTRO_SELECTED, {
                choice: CONST.ONBOARDING_CHOICES.JOIN_WORKSPACE,
                addWorkEmail: addWorkEmailTaskReportID,
                validateEmail: validateTaskReportID,
            });
            await Onyx.merge(ONYXKEYS.ACCOUNT, {validated: false});
            await Onyx.merge(ONYXKEYS.FORMS.ONBOARDING_WORK_EMAIL_FORM, {
                onboardingWorkEmail: workEmail,
                completedTaskReportActionID,
            });
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${validateTaskReportID}`, validateTaskReport);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${addWorkEmailTaskReportID}`, addWorkEmailTaskReport);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${sourceParentReportID}`, createMock<Report>({reportID: sourceParentReportID, hasOutstandingChildTask: true}));
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${sourceParentReportID}`, {[addWorkEmailParentReportActionID]: addWorkEmailParentReportAction});
        });

        const {unmount} = renderOnboardingWorkEmailValidationPage(SCREENS.ONBOARDING.WORK_EMAIL_VALIDATION, {isJoinWorkspaceTask: 'true'});
        await waitForBatchedUpdatesWithAct();

        // When the account merge succeeds and returns the surviving Concierge report.
        await act(async () => {
            // eslint-disable-next-line @typescript-eslint/no-unsafe-call
            screen.UNSAFE_getByType(ValidateCodeForm).props.handleSubmitForm('123456');
            await waitForBatchedUpdates();
        });

        // Then both tasks are completed locally, the workspace lookup starts, and the flow advances.
        expect(mergeIntoAccountAndLogin).toHaveBeenCalledWith(workEmail, '123456', 1, completedTaskReportActionID);
        expect(completeTask).toHaveBeenCalledWith(validateTaskReport, true, false, undefined, undefined, undefined, true, true, CONST.ACCOUNT_ID.CONCIERGE);
        expect(getAccessiblePolicies).toHaveBeenCalledTimes(1);
        expect(await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${addWorkEmailTaskReportID}`)).toEqual(
            expect.objectContaining({stateNum: CONST.REPORT.STATE_NUM.APPROVED, statusNum: CONST.REPORT.STATUS_NUM.APPROVED}),
        );
        expect(await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${addWorkEmailTaskReportID}`)).toEqual(
            expect.objectContaining({
                [completedTaskReportActionID]: expect.objectContaining({actionName: CONST.REPORT.ACTIONS.TYPE.TASK_COMPLETED}),
            }),
        );
        expect(await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${targetParentReportID}`)).toEqual(
            expect.objectContaining({
                [addWorkEmailParentReportActionID]: expect.objectContaining({
                    childStateNum: CONST.REPORT.STATE_NUM.APPROVED,
                    childStatusNum: CONST.REPORT.STATUS_NUM.APPROVED,
                }),
            }),
        );
        expect(navigate).toHaveBeenCalledWith(ROUTES.ONBOARDING_WORKSPACES.getRoute(undefined, true, true), {forceReplace: true});

        mergeIntoAccountAndLogin.mockRestore();
        completeTask.mockRestore();
        getAccessiblePolicies.mockRestore();
        unmount();
        await waitForBatchedUpdatesWithAct();
    });

    it('should leave the validation task open when the account merge fails', async () => {
        const mergeIntoAccountAndLogin = jest
            .spyOn(SessionActions, 'MergeIntoAccountAndLogin')
            .mockResolvedValueOnce({didMerge: false, shouldRedirectToClassicAfterMerge: false, conciergeReportID: undefined});
        const completeTask = jest.spyOn(TaskActions, 'completeTask').mockReturnValue({});
        await TestHelper.signInWithTestUser(1, 'test@gmail.com');

        await act(async () => {
            await Onyx.merge(ONYXKEYS.NVP_ONBOARDING, {
                hasCompletedGuidedSetupFlow: true,
                shouldValidate: true,
            });
            await Onyx.set(ONYXKEYS.NVP_INTRO_SELECTED, {choice: CONST.ONBOARDING_CHOICES.JOIN_WORKSPACE});
            await Onyx.merge(ONYXKEYS.ACCOUNT, {validated: false});
            await Onyx.merge(ONYXKEYS.FORMS.ONBOARDING_WORK_EMAIL_FORM, {onboardingWorkEmail: workEmail});
        });

        const {unmount} = renderOnboardingWorkEmailValidationPage(SCREENS.ONBOARDING.WORK_EMAIL_VALIDATION, {isJoinWorkspaceTask: 'true'});
        await waitForBatchedUpdatesWithAct();

        await act(async () => {
            // eslint-disable-next-line @typescript-eslint/no-unsafe-call
            screen.UNSAFE_getByType(ValidateCodeForm).props.handleSubmitForm('123456');
            await waitForBatchedUpdates();
        });

        expect(completeTask).not.toHaveBeenCalled();
        expect(navigate).not.toHaveBeenCalledWith(ROUTES.ONBOARDING_WORKSPACES.getRoute(undefined, true, true), {forceReplace: true});

        mergeIntoAccountAndLogin.mockRestore();
        completeTask.mockRestore();
        unmount();
        await waitForBatchedUpdatesWithAct();
    });

    it('should not resume workspaces when the validation task is closed during the account merge', async () => {
        type MergeResult = Awaited<ReturnType<typeof SessionActions.MergeIntoAccountAndLogin>>;
        let resolveMerge: (result: MergeResult) => void = () => {};
        const pendingMerge = new Promise<MergeResult>((resolve) => {
            resolveMerge = resolve;
        });
        const mergeIntoAccountAndLogin = jest.spyOn(SessionActions, 'MergeIntoAccountAndLogin').mockReturnValueOnce(pendingMerge);
        const completeTask = jest.spyOn(TaskActions, 'completeTask').mockReturnValue({});
        const createJoinWorkspaceOnboardingContent = jest.spyOn(WelcomeActions, 'createJoinWorkspaceOnboardingContent').mockReturnValue('validate-task-report');
        await TestHelper.signInWithTestUser(1, 'test@gmail.com');

        await act(async () => {
            await Onyx.merge(ONYXKEYS.NVP_ONBOARDING, {
                hasCompletedGuidedSetupFlow: true,
                shouldValidate: true,
            });
            await Onyx.set(ONYXKEYS.NVP_INTRO_SELECTED, {choice: CONST.ONBOARDING_CHOICES.JOIN_WORKSPACE});
            await Onyx.merge(ONYXKEYS.ACCOUNT, {validated: false});
            await Onyx.merge(ONYXKEYS.FORMS.ONBOARDING_WORK_EMAIL_FORM, {onboardingWorkEmail: workEmail});
        });

        const {unmount} = renderOnboardingWorkEmailValidationPage(SCREENS.ONBOARDING.WORK_EMAIL_VALIDATION, {isJoinWorkspaceTask: 'true'});
        await waitForBatchedUpdatesWithAct();

        // eslint-disable-next-line @typescript-eslint/no-unsafe-call
        screen.UNSAFE_getByType(ValidateCodeForm).props.handleSubmitForm('123456');
        fireEvent.press(screen.getByLabelText(TestHelper.translateLocal('common.close')));
        await act(async () => {
            resolveMerge({didMerge: true, shouldRedirectToClassicAfterMerge: false, conciergeReportID: 'target-concierge-report'});
            await pendingMerge;
        });

        expect(completeTask).not.toHaveBeenCalled();
        expect(navigate).not.toHaveBeenCalledWith(ROUTES.ONBOARDING_WORKSPACES.getRoute(undefined, true, true), {forceReplace: true});

        mergeIntoAccountAndLogin.mockRestore();
        completeTask.mockRestore();
        createJoinWorkspaceOnboardingContent.mockRestore();
        unmount();
        await waitForBatchedUpdatesWithAct();
    });

    it('should display onboarding closed account screen content correctly', async () => {
        await TestHelper.signInWithTestUser();

        await act(async () => {
            await Onyx.merge(ONYXKEYS.ONBOARDING_MERGE_ACCOUNT_BLOCKED_TRANSLATION_KEY, 'onboarding.mergeBlockScreen.workAccountClosedSubtitle');
            await Onyx.merge(ONYXKEYS.NVP_ONBOARDING, {
                isMergingAccountBlocked: true,
            });
        });

        const {unmount} = renderOnboardingWorkEmailValidationPage(SCREENS.ONBOARDING.WORK_EMAIL_VALIDATION, undefined);

        await waitForBatchedUpdatesWithAct();

        await waitFor(() => {
            expect(screen.getByText(TestHelper.translateLocal('onboarding.mergeBlockScreen.workAccountClosedSubtitle'))).toBeOnTheScreen();
        });

        unmount();
        await waitForBatchedUpdatesWithAct();
    });

    it('should navigate to Onboarding purpose page when skip is pressed and there is no signupQualifier', async () => {
        await TestHelper.signInWithTestUser();

        await act(async () => {
            await Onyx.merge(ONYXKEYS.NVP_ONBOARDING, {
                hasCompletedGuidedSetupFlow: false,
                shouldValidate: true,
            });
            await Onyx.merge(ONYXKEYS.FORMS.ONBOARDING_WORK_EMAIL_FORM, {
                onboardingWorkEmail: workEmail,
            });
        });

        const {unmount} = renderOnboardingWorkEmailValidationPage(SCREENS.ONBOARDING.WORK_EMAIL_VALIDATION, undefined);

        await waitForBatchedUpdatesWithAct();
        const skipButton = screen.getByText(TestHelper.translateLocal('common.skip'));

        const mockEvent = {
            nativeEvent: {},
            type: 'press',
            target: skipButton,
            currentTarget: skipButton,
        };

        fireEvent.press(skipButton, mockEvent);

        await waitFor(() => {
            expect(navigate).toHaveBeenCalledWith(ROUTES.ONBOARDING_PURPOSE.getRoute(), {forceReplace: true});
        });

        unmount();
        await waitForBatchedUpdatesWithAct();
    });

    it('should navigate to Onboarding workspaces page when validate code step is successful and there is no signupQualifier', async () => {
        await TestHelper.signInWithTestUser();

        await act(async () => {
            await Onyx.merge(ONYXKEYS.NVP_ONBOARDING, {
                hasCompletedGuidedSetupFlow: false,
                shouldValidate: true,
            });
            await Onyx.merge(ONYXKEYS.FORMS.ONBOARDING_WORK_EMAIL_FORM, {
                onboardingWorkEmail: workEmail,
            });
        });

        const {unmount} = renderOnboardingWorkEmailValidationPage(SCREENS.ONBOARDING.WORK_EMAIL_VALIDATION, undefined);

        await waitForBatchedUpdatesWithAct();

        MergeIntoAccountAndLoginSuccessful();

        await waitForBatchedUpdatesWithAct();

        await waitFor(() => {
            expect(navigate).toHaveBeenCalledWith(ROUTES.ONBOARDING_WORKSPACES.getRoute(), {forceReplace: true});
        });

        unmount();
        await waitForBatchedUpdatesWithAct();
    });

    it('should reopen workspace selection for a validated join-workspace validation task', async () => {
        await TestHelper.signInWithTestUser();

        await act(async () => {
            await Onyx.merge(ONYXKEYS.NVP_ONBOARDING, {
                hasCompletedGuidedSetupFlow: true,
            });
            await Onyx.set(ONYXKEYS.ONBOARDING_PURPOSE_SELECTED, CONST.ONBOARDING_CHOICES.JOIN_WORKSPACE);
            await Onyx.set(ONYXKEYS.NVP_INTRO_SELECTED, {choice: CONST.ONBOARDING_CHOICES.JOIN_WORKSPACE});
            await Onyx.merge(ONYXKEYS.ACCOUNT, {validated: true});
            await Onyx.merge(ONYXKEYS.FORMS.ONBOARDING_WORK_EMAIL_FORM, {
                onboardingWorkEmail: workEmail,
            });
        });

        const {unmount} = renderOnboardingWorkEmailValidationPage(SCREENS.ONBOARDING.WORK_EMAIL_VALIDATION, {isJoinWorkspaceTask: 'true'});

        await waitFor(() => {
            expect(navigate).toHaveBeenCalledWith(ROUTES.ONBOARDING_WORKSPACES.getRoute(undefined, true, true), {forceReplace: true});
        });

        unmount();
        await waitForBatchedUpdatesWithAct();
    });

    it('should ignore the header back button while the magic code is being submitted', async () => {
        const goBack = jest.spyOn(Navigation, 'goBack').mockImplementation(() => {});

        // Given the validation screen with a merge request in flight. The request cannot be cancelled, so leaving now
        // would let the work email screen consume its success and skip "Join a workspace".
        await TestHelper.signInWithTestUser();

        await act(async () => {
            await Onyx.merge(ONYXKEYS.NVP_ONBOARDING, {
                hasCompletedGuidedSetupFlow: false,
                shouldValidate: true,
            });
            await Onyx.merge(ONYXKEYS.FORMS.ONBOARDING_WORK_EMAIL_FORM, {
                onboardingWorkEmail: workEmail,
            });
            await Onyx.merge(ONYXKEYS.ACCOUNT, {isLoading: true, loadingForm: CONST.FORMS.VALIDATE_CODE_FORM});
        });

        const {unmount} = renderOnboardingWorkEmailValidationPage(SCREENS.ONBOARDING.WORK_EMAIL_VALIDATION, undefined);

        await waitForBatchedUpdatesWithAct();

        // When the header back button is pressed
        fireEvent.press(screen.getByLabelText(TestHelper.translateLocal('common.back')));

        await waitForBatchedUpdatesWithAct();

        // Then the user stays on validation and `shouldValidate` is untouched, so the merge response routes as normal
        expect(goBack).not.toHaveBeenCalled();
        let shouldValidateWhileSubmitting: boolean | undefined;
        await TestHelper.getOnyxData({
            key: ONYXKEYS.NVP_ONBOARDING,
            callback: (value) => {
                shouldValidateWhileSubmitting = value?.shouldValidate;
            },
        });
        expect(shouldValidateWhileSubmitting).toBe(true);

        // When the request settles and the header back button is pressed again
        await act(async () => {
            await Onyx.merge(ONYXKEYS.ACCOUNT, {isLoading: false});
        });
        fireEvent.press(screen.getByLabelText(TestHelper.translateLocal('common.back')));

        await waitForBatchedUpdatesWithAct();

        // Then it goes back to the work email screen, so the first press was blocked by the submit guard alone
        await waitFor(() => {
            expect(goBack).toHaveBeenCalledWith(ROUTES.ONBOARDING_WORK_EMAIL.getRoute());
        });

        unmount();
        await waitForBatchedUpdatesWithAct();
        goBack.mockRestore();
    });

    it('should redirect to classic when merging is completed and shouldRedirectToClassicAfterMerge is returned as `true` by the API', async () => {
        await TestHelper.signInWithTestUser();

        await act(async () => {
            await Onyx.merge(ONYXKEYS.NVP_ONBOARDING, {
                hasCompletedGuidedSetupFlow: false,
                shouldValidate: true,
            });
            await Onyx.merge(ONYXKEYS.FORMS.ONBOARDING_WORK_EMAIL_FORM, {
                onboardingWorkEmail: workEmail,
            });
        });

        const {unmount} = renderOnboardingWorkEmailValidationPage(SCREENS.ONBOARDING.WORK_EMAIL_VALIDATION, undefined);

        await waitForBatchedUpdatesWithAct();

        MergeIntoAccountAndLoginRedirectToClassic();

        await waitForBatchedUpdatesWithAct();

        await waitFor(() => {
            expect(openOldDotLink).toHaveBeenCalledWith(CONST.OLDDOT_URLS.INBOX, true);
        });

        unmount();
        await waitForBatchedUpdatesWithAct();
    });

    it('should navigate to Onboarding employee page when validate code step is successful and user is routed app via smb', async () => {
        await TestHelper.signInWithTestUser();

        await act(async () => {
            await Onyx.merge(ONYXKEYS.NVP_ONBOARDING, {
                hasCompletedGuidedSetupFlow: false,
                shouldValidate: true,
                signupQualifier: CONST.ONBOARDING_SIGNUP_QUALIFIERS.SMB,
            });
            await Onyx.merge(ONYXKEYS.FORMS.ONBOARDING_WORK_EMAIL_FORM, {
                onboardingWorkEmail: workEmail,
            });
        });

        const {unmount} = renderOnboardingWorkEmailValidationPage(SCREENS.ONBOARDING.WORK_EMAIL_VALIDATION, undefined);

        await waitForBatchedUpdatesWithAct();

        MergeIntoAccountAndLoginSuccessful();

        await waitForBatchedUpdatesWithAct();

        await waitFor(() => {
            expect(navigate).toHaveBeenCalledWith(ROUTES.ONBOARDING_EMPLOYEES.getRoute(), {forceReplace: true});
        });

        unmount();
        await waitForBatchedUpdatesWithAct();
    });

    it('should navigate to Onboarding employees page when validate code step is successful and user is routed app via vsb', async () => {
        await TestHelper.signInWithTestUser();

        await act(async () => {
            await Onyx.merge(ONYXKEYS.NVP_ONBOARDING, {
                hasCompletedGuidedSetupFlow: false,
                shouldValidate: true,
                signupQualifier: CONST.ONBOARDING_SIGNUP_QUALIFIERS.VSB,
            });
            await Onyx.merge(ONYXKEYS.FORMS.ONBOARDING_WORK_EMAIL_FORM, {
                onboardingWorkEmail: workEmail,
            });
        });

        const {unmount} = renderOnboardingWorkEmailValidationPage(SCREENS.ONBOARDING.WORK_EMAIL_VALIDATION, undefined);

        await waitForBatchedUpdatesWithAct();

        MergeIntoAccountAndLoginSuccessful();

        await waitForBatchedUpdatesWithAct();

        await waitFor(() => {
            expect(navigate).toHaveBeenCalledWith(ROUTES.ONBOARDING_EMPLOYEES.getRoute(), {forceReplace: true});
        });

        unmount();
        await waitForBatchedUpdatesWithAct();
    });

    it('should display specific blocked guidance independently of transient form errors', async () => {
        await TestHelper.signInWithTestUser();

        const specificErrorMessage = 'onboarding.errorSelection';

        await act(async () => {
            await Onyx.merge(ONYXKEYS.NVP_ONBOARDING, {
                hasCompletedGuidedSetupFlow: false,
                shouldValidate: true,
                isMergingAccountBlocked: true,
            });
            await Onyx.merge(ONYXKEYS.FORMS.ONBOARDING_WORK_EMAIL_FORM, {
                onboardingWorkEmail: 'test@company.com',
            });
            await Onyx.merge(ONYXKEYS.ONBOARDING_MERGE_ACCOUNT_BLOCKED_TRANSLATION_KEY, specificErrorMessage);
        });

        const {unmount} = renderOnboardingWorkEmailValidationPage(SCREENS.ONBOARDING.WORK_EMAIL_VALIDATION, undefined);

        await waitForBatchedUpdatesWithAct();

        await waitFor(() => {
            expect(screen.getByText(TestHelper.translateLocal(specificErrorMessage))).toBeOnTheScreen();
        });

        unmount();
        await waitForBatchedUpdatesWithAct();
    });

    it('should fallback to generic error message when ONBOARDING_ERROR_MESSAGE is not set', async () => {
        await TestHelper.signInWithTestUser();

        await act(async () => {
            await Onyx.merge(ONYXKEYS.NVP_ONBOARDING, {
                hasCompletedGuidedSetupFlow: false,
                shouldValidate: true,
                isMergingAccountBlocked: true,
            });
            await Onyx.merge(ONYXKEYS.FORMS.ONBOARDING_WORK_EMAIL_FORM, {
                onboardingWorkEmail: workEmail,
            });
        });

        const {unmount} = renderOnboardingWorkEmailValidationPage(SCREENS.ONBOARDING.WORK_EMAIL_VALIDATION, undefined);

        await waitForBatchedUpdatesWithAct();

        await waitFor(() => {
            expect(screen.getByText(TestHelper.translateLocal('onboarding.mergeBlockScreen.subtitle', workEmail))).toBeOnTheScreen();
        });

        unmount();
        await waitForBatchedUpdatesWithAct();
    });

    it('should navigate VSB users to Onboarding employees page from validation when merge is blocked and Got it is pressed', async () => {
        await TestHelper.signInWithTestUser();

        await act(async () => {
            await Onyx.merge(ONYXKEYS.NVP_ONBOARDING, {
                hasCompletedGuidedSetupFlow: false,
                shouldValidate: true,
                signupQualifier: CONST.ONBOARDING_SIGNUP_QUALIFIERS.VSB,
                isMergingAccountBlocked: true,
            });
            await Onyx.merge(ONYXKEYS.FORMS.ONBOARDING_WORK_EMAIL_FORM, {
                onboardingWorkEmail: workEmail,
            });
        });

        const {unmount} = renderOnboardingWorkEmailValidationPage(SCREENS.ONBOARDING.WORK_EMAIL_VALIDATION, undefined);

        await waitForBatchedUpdatesWithAct();

        const gotItButton = screen.getByText(TestHelper.translateLocal('common.buttonConfirm'));

        const mockEvent = {
            nativeEvent: {},
            type: 'press',
            target: gotItButton,
            currentTarget: gotItButton,
        };

        fireEvent.press(gotItButton, mockEvent);

        await waitFor(() => {
            expect(navigate).toHaveBeenCalledWith(ROUTES.ONBOARDING_EMPLOYEES.getRoute(), {forceReplace: true});
        });

        unmount();
        await waitForBatchedUpdatesWithAct();
    });
});

describe('OnboardingPrivateDomain Page', () => {
    beforeAll(() => {
        Onyx.init({
            keys: ONYXKEYS,
        });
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

    it('should redirect a public-domain user away to the purpose step', async () => {
        await TestHelper.signInWithTestUser(1, 'test@gmail.com');

        await act(async () => {
            await Onyx.merge(ONYXKEYS.NVP_ONBOARDING, {
                hasCompletedGuidedSetupFlow: false,
            });
            await Onyx.merge(ONYXKEYS.ACCOUNT, {isFromPublicDomain: true});
        });

        const {unmount} = renderOnboardingPrivateDomainPage(SCREENS.ONBOARDING.PRIVATE_DOMAIN, {backTo: ''});

        await waitForBatchedUpdatesWithAct();

        await waitFor(() => {
            expect(navigate).toHaveBeenCalledWith(ROUTES.ONBOARDING_PURPOSE.getRoute(ROUTES.ONBOARDING_PERSONAL_DETAILS.getRoute()), {forceReplace: true});
        });

        unmount();
        await waitForBatchedUpdatesWithAct();
    });

    it('should redirect a public-domain SMB user away to the employees step', async () => {
        await TestHelper.signInWithTestUser(1, 'test@gmail.com');

        await act(async () => {
            await Onyx.merge(ONYXKEYS.NVP_ONBOARDING, {
                hasCompletedGuidedSetupFlow: false,
                signupQualifier: CONST.ONBOARDING_SIGNUP_QUALIFIERS.SMB,
            });
            await Onyx.merge(ONYXKEYS.ACCOUNT, {isFromPublicDomain: true});
        });

        const {unmount} = renderOnboardingPrivateDomainPage(SCREENS.ONBOARDING.PRIVATE_DOMAIN, {backTo: ''});

        await waitForBatchedUpdatesWithAct();

        await waitFor(() => {
            expect(navigate).toHaveBeenCalledWith(ROUTES.ONBOARDING_EMPLOYEES.getRoute(ROUTES.ONBOARDING_PERSONAL_DETAILS.getRoute()), {forceReplace: true});
        });

        unmount();
        await waitForBatchedUpdatesWithAct();
    });

    it('should redirect a public-domain VSB user away to the employees step', async () => {
        await TestHelper.signInWithTestUser(1, 'test@gmail.com');

        await act(async () => {
            await Onyx.merge(ONYXKEYS.NVP_ONBOARDING, {
                hasCompletedGuidedSetupFlow: false,
                signupQualifier: CONST.ONBOARDING_SIGNUP_QUALIFIERS.VSB,
            });
            await Onyx.merge(ONYXKEYS.ACCOUNT, {isFromPublicDomain: true});
        });

        const {unmount} = renderOnboardingPrivateDomainPage(SCREENS.ONBOARDING.PRIVATE_DOMAIN, {backTo: ''});

        await waitForBatchedUpdatesWithAct();

        await waitFor(() => {
            expect(navigate).toHaveBeenCalledWith(ROUTES.ONBOARDING_EMPLOYEES.getRoute(ROUTES.ONBOARDING_PERSONAL_DETAILS.getRoute()), {forceReplace: true});
        });

        unmount();
        await waitForBatchedUpdatesWithAct();
    });

    it('should complete Join Workspace onboarding with saved personal details after skipping verification', async () => {
        // Given a user already supplied a name before selecting Join Workspace, skipping verification must not ask for that name again.
        await TestHelper.signInWithTestUser(1, 'test@privatecompany.com');

        await act(async () => {
            await Onyx.merge(ONYXKEYS.NVP_ONBOARDING, {hasCompletedGuidedSetupFlow: false});
            await Onyx.set(ONYXKEYS.ONBOARDING_PURPOSE_SELECTED, CONST.ONBOARDING_CHOICES.JOIN_WORKSPACE);
            await Onyx.merge(ONYXKEYS.FORMS.ONBOARDING_PERSONAL_DETAILS_FORM, {firstName: 'Saved', lastName: 'Name'});
        });

        const {unmount} = renderOnboardingPrivateDomainPage(SCREENS.ONBOARDING.PRIVATE_DOMAIN, {backTo: ''});
        await waitForBatchedUpdatesWithAct();

        // When the user skips private-domain verification, complete onboarding using the already saved name.
        fireEvent.press(screen.getByText(TestHelper.translateLocal('common.skip')));

        // Then completion receives the saved name and Join Workspace intent instead of opening Personal Details again.
        await waitFor(() => {
            expect(mockCompleteOnboarding).toHaveBeenCalledWith(
                expect.objectContaining({
                    engagementChoice: CONST.ONBOARDING_CHOICES.JOIN_WORKSPACE,
                    firstName: 'Saved',
                    lastName: 'Name',
                }),
            );
        });
        expect(navigate).not.toHaveBeenCalledWith(ROUTES.ONBOARDING_PERSONAL_DETAILS.getRoute(), expect.anything());

        unmount();
        await waitForBatchedUpdatesWithAct();
    });

    it('should ask for personal details before completing Join Workspace onboarding when no name is saved', async () => {
        // Given a user with a Join Workspace intent and no saved name, the existing personal-details step is still required.
        await TestHelper.signInWithTestUser(1, 'test@privatecompany.com');

        await act(async () => {
            await Onyx.merge(ONYXKEYS.NVP_ONBOARDING, {hasCompletedGuidedSetupFlow: false});
            await Onyx.set(ONYXKEYS.ONBOARDING_PURPOSE_SELECTED, CONST.ONBOARDING_CHOICES.JOIN_WORKSPACE);
        });

        const {unmount} = renderOnboardingPrivateDomainPage(SCREENS.ONBOARDING.PRIVATE_DOMAIN, {backTo: ''});
        await waitForBatchedUpdatesWithAct();

        // When the user skips verification, continue to the required personal-details form.
        fireEvent.press(screen.getByText(TestHelper.translateLocal('common.skip')));

        // Then onboarding is not completed without the user's name.
        await waitFor(() => {
            expect(navigate).toHaveBeenCalledWith(ROUTES.ONBOARDING_PERSONAL_DETAILS.getRoute(), undefined);
        });
        expect(mockCompleteOnboarding).not.toHaveBeenCalled();

        unmount();
        await waitForBatchedUpdatesWithAct();
    });

    it('should restore Escape dismissal when skipping a Concierge validation task', async () => {
        const createJoinWorkspaceOnboardingContent = jest.spyOn(WelcomeActions, 'createJoinWorkspaceOnboardingContent').mockReturnValue('validate-task-report');
        await TestHelper.signInWithTestUser(1, 'newperson@privatecompany.com');

        await act(async () => {
            await Onyx.merge(ONYXKEYS.NVP_ONBOARDING, {hasCompletedGuidedSetupFlow: true});
            await Onyx.set(ONYXKEYS.NVP_INTRO_SELECTED, {choice: CONST.ONBOARDING_CHOICES.JOIN_WORKSPACE});
            await Onyx.merge(ONYXKEYS.ACCOUNT, {validated: false, isFromPublicDomain: false});
            await Onyx.merge(ONYXKEYS.MODAL, {disableDismissOnEscape: true});
        });

        const {unmount} = renderOnboardingPrivateDomainPage(SCREENS.ONBOARDING.PRIVATE_DOMAIN, {backTo: '', isJoinWorkspaceTask: 'true'});
        await waitForBatchedUpdatesWithAct();

        fireEvent.press(screen.getByText(TestHelper.translateLocal('common.skip')));

        expect(await getOnyxValue(ONYXKEYS.MODAL)).toEqual(expect.objectContaining({disableDismissOnEscape: false}));

        createJoinWorkspaceOnboardingContent.mockRestore();
        unmount();
        await waitForBatchedUpdatesWithAct();
    });
});

import {act, fireEvent, render, screen, waitFor} from '@testing-library/react-native';

import ActivityIndicator from '@components/ActivityIndicator';
import ComposeProviders from '@components/ComposeProviders';
import {CurrentUserPersonalDetailsProvider} from '@components/CurrentUserPersonalDetailsProvider';
import HTMLEngineProvider from '@components/HTMLEngineProvider';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';
import PersonalDetailsByLoginProvider from '@components/PersonalDetailsByLoginProvider';

import {CurrentReportIDContextProvider} from '@hooks/useCurrentReportID';

import type * as DomainActions from '@libs/actions/Domain';
import type * as ImportTransactionsActions from '@libs/actions/ImportTransactions';
import type * as SuggestedFollowupActions from '@libs/actions/Report/SuggestedFollowup';
import type * as VacationDelegateActions from '@libs/actions/VacationDelegate';
import Log from '@libs/Log';
import Navigation from '@libs/Navigation/Navigation';
import navigationRef from '@libs/Navigation/navigationRef';
import createPlatformStackNavigator from '@libs/Navigation/PlatformStackNavigation/createPlatformStackNavigator';
import type {OnboardingModalNavigatorParamList, SettingsNavigatorParamList} from '@libs/Navigation/types';

import MoveUsersBetweenGroupsPage from '@pages/domain/Members/MoveUsersBetweenGroupsPage';
import ChatActionableButtons from '@pages/inbox/report/actionContents/ChatActionableButtons';
import MentionWhisperContent from '@pages/inbox/report/actionContents/MentionWhisperContent';
import OnboardingAccounting from '@pages/OnboardingAccounting';
import OnboardingInterestedFeatures from '@pages/OnboardingInterestedFeatures';
import OnboardingWorkEmail from '@pages/OnboardingWorkEmail';
import OnboardingWorkspaces from '@pages/OnboardingWorkspaces';
import VacationDelegateMissingWorkspacesPage from '@pages/settings/Profile/CustomStatus/VacationDelegateMissingWorkspacesPage';
import TransactionsImportedPage from '@pages/settings/Wallet/TransactionsImportedPage';

import type * as MemberActions from '@userActions/Policy/Member';
import type * as ReportActions from '@userActions/Report';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import SCREENS from '@src/SCREENS';
import type {Domain, Policy, Report, ReportAction} from '@src/types/onyx';

import type {OnyxMultiSetInput} from 'react-native-onyx';

import {PortalProvider} from '@gorhom/portal';
import {NavigationContainer, StackActions} from '@react-navigation/native';
import React from 'react';
import {View} from 'react-native';
import Onyx from 'react-native-onyx';

import createRandomPolicy from '../utils/collections/policies';
import createMock from '../utils/createMock';
import * as TestHelper from '../utils/TestHelper';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

const ACCOUNT_ID = 960001;
const EMAIL = 'admin@test.com';
const MEMBER_ACCOUNT_ID = 960002;
const MEMBER_EMAIL = 'member@test.com';
const DOMAIN_ACCOUNT_ID = 960003;
const POLICY_ID = 'policy960';
const REPORT_ID = '960';

/** Stands in for the work behind every button, with what the button asked for */
const mockWork = jest.fn<unknown, [string]>();
const mockJoin = jest.fn<void, [string]>();
const mockShowImportResult = jest.fn<Promise<boolean>, []>();

jest.mock('@userActions/Report', () => ({
    ...jest.requireActual<typeof ReportActions>('@userActions/Report'),
    resolveActionableMentionWhisper: (report: unknown, action: unknown, resolution: string) => mockWork(resolution),
    resolveConciergeCategoryOptions: (report: unknown, reportID: unknown, actionID: unknown, option: string) => mockWork(option),
    completeOnboarding: () => mockWork('complete onboarding'),
}));
jest.mock('@libs/actions/Report/SuggestedFollowup', () => ({
    ...jest.requireActual<typeof SuggestedFollowupActions>('@libs/actions/Report/SuggestedFollowup'),
    resolveSuggestedFollowup: (report: unknown, reportID: unknown, action: unknown, followup: {text: string}) => mockWork(followup.text),
}));
jest.mock('@libs/actions/Domain', () => ({
    ...jest.requireActual<typeof DomainActions>('@libs/actions/Domain'),
    changeDomainSecurityGroup: () => mockWork('move member'),
}));
jest.mock('@libs/actions/VacationDelegate', () => ({
    ...jest.requireActual<typeof VacationDelegateActions>('@libs/actions/VacationDelegate'),
    inviteVacationDelegateToWorkspaces: () => mockWork('invite delegate'),
    setVacationDelegate: jest.fn(),
}));
jest.mock('@userActions/Policy/Member', () => ({
    ...jest.requireActual<typeof MemberActions>('@userActions/Policy/Member'),
    askToJoinPolicy: (policyID: string) => mockJoin(policyID),
    joinAccessiblePolicy: (policyID: string) => mockJoin(policyID),
}));
jest.mock('@libs/actions/ImportTransactions', () => ({
    ...jest.requireActual<typeof ImportTransactionsActions>('@libs/actions/ImportTransactions'),
    __esModule: true,
    default: () => mockWork('import'),
}));
jest.mock('@hooks/useImportSpreadsheetConfirmModal', () => () => mockShowImportResult);
jest.mock('@hooks/useCompleteOnboarding', () => () => ({completeOnboardingFlow: () => mockWork('complete onboarding'), isLoading: false}));

TestHelper.setupGlobalFetchMock();

type TestStackParamList = SettingsNavigatorParamList &
    OnboardingModalNavigatorParamList & {Home: undefined; Previous: undefined; Whisper: undefined; Options: undefined; Followups: undefined};

const Stack = createPlatformStackNavigator<TestStackParamList>();
const translate = TestHelper.translateLocal;

const report = createMock<Report>({reportID: REPORT_ID, type: CONST.REPORT.TYPE.CHAT, participants: {[ACCOUNT_ID]: {notificationPreference: 'always'}}});
type SecurityGroup = Domain[`${typeof CONST.DOMAIN.DOMAIN_SECURITY_GROUP_PREFIX}${string}`];
const FINANCE_GROUP_KEY = `${CONST.DOMAIN.DOMAIN_SECURITY_GROUP_PREFIX}2` as const;
const domain = createMock<Domain>({accountID: DOMAIN_ACCOUNT_ID, validated: true, email: '+@test.com'});
domain[`${CONST.DOMAIN.EXPENSIFY_ADMIN_ACCESS_PREFIX}${ACCOUNT_ID}`] = ACCOUNT_ID;
domain[`${CONST.DOMAIN.DOMAIN_SECURITY_GROUP_PREFIX}1`] = createMock<SecurityGroup>({name: 'Everyone', shared: {[MEMBER_ACCOUNT_ID]: 'read'}});
domain[FINANCE_GROUP_KEY] = createMock<SecurityGroup>({name: 'Finance', shared: {}});
const buildAction = (action: Partial<ReportAction>) =>
    createMock<ReportAction>({reportActionID: '1', created: '2026-12-31 09:00:00.000', message: [{type: 'COMMENT', html: 'message', text: 'message'}], ...action});
const whisper = createMock<ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.ACTIONABLE_MENTION_WHISPER>>({
    reportActionID: '1',
    created: '2026-12-31 09:00:00.000',
    actionName: CONST.REPORT.ACTIONS.TYPE.ACTIONABLE_MENTION_WHISPER,
    message: [{type: 'COMMENT', html: 'message', text: 'message'}],
    originalMessage: {inviteeAccountIDs: [MEMBER_ACCOUNT_ID], inviteeEmails: [MEMBER_EMAIL], whisperedTo: [ACCOUNT_ID]},
});

function WhisperScreen() {
    return (
        <MentionWhisperContent
            action={whisper}
            originalReportID={REPORT_ID}
            actionOwnerReportStable={report}
            policyID={undefined}
        />
    );
}

function OptionsScreen() {
    return (
        <ChatActionableButtons
            action={buildAction({actionName: CONST.REPORT.ACTIONS.TYPE.CONCIERGE_CATEGORY_OPTIONS, originalMessage: {options: ['Travel', 'Meals']}})}
            originalReportID={REPORT_ID}
            reportID={REPORT_ID}
            hasPendingFollowupListSkeleton={false}
        />
    );
}

function FollowupsScreen() {
    const html =
        'Answer<followup-list><followup><followup-text>How do I submit?</followup-text></followup><followup><followup-text>How do I approve?</followup-text></followup></followup-list>';
    return (
        <ChatActionableButtons
            action={buildAction({actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT, message: [{type: 'COMMENT', html, text: 'Answer'}]})}
            originalReportID={REPORT_ID}
            reportID={REPORT_ID}
            hasPendingFollowupListSkeleton={false}
        />
    );
}

type SpinnerCase = {
    name: string;
    screenName: keyof TestStackParamList;
    params?: Record<string, unknown>;
    buttonText: () => string;
    onyxData?: OnyxMultiSetInput;
    prepare?: () => Promise<void>;
};

const pressText = async (text: string) => {
    fireEvent.press(screen.getByText(text));
    await waitForBatchedUpdatesWithAct();
};

const joinIntent: OnyxMultiSetInput = {
    [ONYXKEYS.NVP_ONBOARDING]: {hasCompletedGuidedSetupFlow: false},
    [ONYXKEYS.ONBOARDING_PURPOSE_SELECTED]: CONST.ONBOARDING_CHOICES.JOIN_WORKSPACE,
    [ONYXKEYS.FORMS.ONBOARDING_PERSONAL_DETAILS_FORM]: {firstName: 'Test', lastName: 'User'},
    [ONYXKEYS.JOINABLE_POLICIES]: {
        A1: {policyID: 'A1', policyOwner: 'boss@test.com', policyName: 'Boss Co', employeeCount: 12, automaticJoiningEnabled: false, hasPendingAccess: false},
    },
};
const joinWorkspaceSkip: SpinnerCase = {
    name: 'Skip on Join a workspace',
    screenName: SCREENS.ONBOARDING.WORKSPACES,
    params: {backTo: ''},
    buttonText: () => translate('onboarding.skipForNow'),
    onyxData: joinIntent,
};
const askToJoin: SpinnerCase = {...joinWorkspaceSkip, name: 'Ask to join on Join a workspace', buttonText: () => translate('workspace.workspaceList.askToJoin')};
const workEmailSkip: SpinnerCase = {name: 'Skip on Work email', screenName: SCREENS.ONBOARDING.WORK_EMAIL, buttonText: () => translate('common.skip'), onyxData: joinIntent};
const featuresContinue: SpinnerCase = {
    name: 'Continue on Features',
    screenName: SCREENS.ONBOARDING.INTERESTED_FEATURES,
    buttonText: () => translate('common.continue'),
    prepare: async () => {
        fireEvent.press(screen.getByRole(CONST.ROLE.CHECKBOX, {name: translate('workspace.moreFeatures.connections.title')}));
        await waitForBatchedUpdatesWithAct();
    },
};
const accountingContinue: SpinnerCase = {
    name: 'Continue on Accounting',
    screenName: SCREENS.ONBOARDING.ACCOUNTING,
    buttonText: () => translate('common.continue'),
    onyxData: {[ONYXKEYS.ONBOARDING_ACCOUNTING_DRAFT]: {integration: 'xero'}},
};
const moveMembers: SpinnerCase = {
    name: 'Move domain members',
    screenName: SCREENS.DOMAIN.MEMBERS_MOVE_TO_GROUP,
    params: {domainAccountID: DOMAIN_ACCOUNT_ID},
    buttonText: () => translate('common.save'),
    prepare: () => pressText('Finance'),
};
const inviteDelegate: SpinnerCase = {
    name: 'Invite a vacation delegate',
    screenName: SCREENS.SETTINGS.PROFILE.VACATION_DELEGATE_MISSING_WORKSPACES,
    buttonText: () => translate('common.invite'),
    onyxData: {
        [ONYXKEYS.NVP_PRIVATE_VACATION_DELEGATE]: {creator: EMAIL, delegate: '', pendingDelegate: MEMBER_EMAIL, policyDiff: {adminPolicies: [POLICY_ID], nonAdminPolicies: []}},
    },
};
const inviteToChat: SpinnerCase = {name: 'Invite to chat', screenName: 'Whisper', buttonText: () => translate('actionableMentionWhisperOptions.inviteToChat')};
const conciergeOption: SpinnerCase = {name: 'Concierge option', screenName: 'Options', buttonText: () => '1 - Travel'};
const suggestedFollowup: SpinnerCase = {name: 'Suggested follow-up', screenName: 'Followups', buttonText: () => 'How do I submit?'};
const importTransactions: SpinnerCase = {
    name: 'Import card transactions',
    screenName: SCREENS.SETTINGS.WALLET.TRANSACTIONS_IMPORTED,
    params: {},
    buttonText: () => translate('common.import'),
    onyxData: {
        [ONYXKEYS.IMPORTED_SPREADSHEET]: {
            data: [
                ['Date', '2026-12-01'],
                ['Merchant', 'Shop'],
                ['Amount', '1.50'],
            ],
            columns: {0: CONST.CSV_IMPORT_COLUMNS.DATE, 1: CONST.CSV_IMPORT_COLUMNS.MERCHANT, 2: CONST.CSV_IMPORT_COLUMNS.AMOUNT},
            containsHeader: true,
        },
    },
};
const CASES: SpinnerCase[] = [
    inviteToChat,
    conciergeOption,
    suggestedFollowup,
    joinWorkspaceSkip,
    askToJoin,
    workEmailSkip,
    featuresContinue,
    accountingContinue,
    moveMembers,
    inviteDelegate,
    importTransactions,
];

/** Opens the page on top of two screens, so closing one too many would be visible */
const openPage = async ({screenName, params, onyxData, prepare}: SpinnerCase) => {
    await act(async () => {
        await Onyx.multiSet(onyxData ?? {});
    });
    render(
        <ComposeProviders
            components={[
                OnyxListItemProvider,
                LocaleContextProvider,
                HTMLEngineProvider,
                CurrentUserPersonalDetailsProvider,
                PersonalDetailsByLoginProvider,
                CurrentReportIDContextProvider,
                PortalProvider,
            ]}
        >
            <NavigationContainer ref={navigationRef}>
                <Stack.Navigator>
                    <Stack.Screen
                        name="Home"
                        component={View}
                    />
                    <Stack.Screen
                        name="Previous"
                        component={View}
                    />
                    <Stack.Screen
                        name="Whisper"
                        component={WhisperScreen}
                    />
                    <Stack.Screen
                        name="Options"
                        component={OptionsScreen}
                    />
                    <Stack.Screen
                        name="Followups"
                        component={FollowupsScreen}
                    />
                    <Stack.Screen
                        name={SCREENS.ONBOARDING.WORKSPACES}
                        component={OnboardingWorkspaces}
                    />
                    <Stack.Screen
                        name={SCREENS.ONBOARDING.WORK_EMAIL}
                        component={OnboardingWorkEmail}
                    />
                    <Stack.Screen
                        name={SCREENS.ONBOARDING.INTERESTED_FEATURES}
                        component={OnboardingInterestedFeatures}
                    />
                    <Stack.Screen
                        name={SCREENS.ONBOARDING.ACCOUNTING}
                        component={OnboardingAccounting}
                    />
                    <Stack.Screen
                        name={SCREENS.DOMAIN.MEMBERS_MOVE_TO_GROUP}
                        component={MoveUsersBetweenGroupsPage}
                    />
                    <Stack.Screen
                        name={SCREENS.SETTINGS.WALLET.TRANSACTIONS_IMPORTED}
                        component={TransactionsImportedPage}
                    />
                    <Stack.Screen
                        name={SCREENS.SETTINGS.PROFILE.VACATION_DELEGATE_MISSING_WORKSPACES}
                        component={VacationDelegateMissingWorkspacesPage}
                    />
                </Stack.Navigator>
            </NavigationContainer>
        </ComposeProviders>,
    );
    act(() => navigationRef.dispatch(StackActions.push('Previous')));
    act(() => navigationRef.dispatch(StackActions.push(screenName, params)));
    await waitForBatchedUpdatesWithAct();
    await prepare?.();
};

const pressButton = ({buttonText}: SpinnerCase) => fireEvent.press(screen.getByRole(CONST.ROLE.BUTTON, {name: buttonText()}));
/** Holds the work back between the press and its start, which is when the spinner has to show */
const stopTimers = () => jest.useFakeTimers({doNotFake: ['setImmediate', 'nextTick', 'queueMicrotask']});
const restartTimers = async () => {
    await act(async () => jest.runOnlyPendingTimersAsync());
    jest.useRealTimers();
    await waitForBatchedUpdatesWithAct();
};
/** Lets stored data arrive without letting any timer run */
const flushPromises = () =>
    act(
        async () =>
            new Promise<void>((resolve) => {
                setImmediate(resolve);
            }),
    );
const isSpinning = () => screen.UNSAFE_queryAllByType(ActivityIndicator).length > 0;

describe('Chat, onboarding and settings buttons spinner', () => {
    let goBackSpy: jest.SpyInstance<void, Parameters<typeof Navigation.goBack>>;
    let dismissModalSpy: jest.SpyInstance;
    let navigateSpy: jest.SpyInstance<void, Parameters<typeof Navigation.navigate>>;

    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        mockWork.mockReset();
        mockJoin.mockReset();
        mockShowImportResult.mockReset();
        mockShowImportResult.mockResolvedValue(false);
        // The routes the pages go to live in navigators this small stack doesn't have
        goBackSpy = jest.spyOn(Navigation, 'goBack').mockImplementation(() => navigationRef.goBack());
        dismissModalSpy = jest.spyOn(Navigation, 'dismissModal').mockImplementation(() => {});
        navigateSpy = jest.spyOn(Navigation, 'navigate').mockImplementation(() => {});
        await act(async () => {
            await Onyx.clear();
            await Onyx.multiSet({
                [ONYXKEYS.SESSION]: {accountID: ACCOUNT_ID, email: EMAIL},
                [ONYXKEYS.IS_LOADING_APP]: false,
                [ONYXKEYS.PERSONAL_DETAILS_LIST]: {
                    [ACCOUNT_ID]: {accountID: ACCOUNT_ID, login: EMAIL},
                    [MEMBER_ACCOUNT_ID]: {accountID: MEMBER_ACCOUNT_ID, login: MEMBER_EMAIL},
                },
                [ONYXKEYS.RAM_ONLY_DOMAIN_MEMBERS_SELECTED_FOR_MOVE]: [String(MEMBER_ACCOUNT_ID)],
                [`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}` as const]: report,
                [`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}` as const]: createMock<Policy>({
                    ...createRandomPolicy(1, CONST.POLICY.TYPE.TEAM),
                    id: POLICY_ID,
                    role: CONST.POLICY.ROLE.USER,
                    employeeList: {[EMAIL]: {email: EMAIL, role: CONST.POLICY.ROLE.USER}},
                }),
                [`${ONYXKEYS.COLLECTION.DOMAIN}${DOMAIN_ACCOUNT_ID}` as const]: domain,
            });
        });
    });

    afterEach(() => {
        jest.useRealTimers();
        jest.restoreAllMocks();
    });

    describe.each(CASES)('$name', (spinnerCase) => {
        it('shows the spinner before the work starts and does it once', async () => {
            // Given the button on its page
            await openPage(spinnerCase);
            expect(isSpinning()).toBe(false);

            // When the user presses it twice, with the timers stopped so that the work can't start yet
            stopTimers();
            pressButton(spinnerCase);
            pressButton(spinnerCase);
            await flushPromises();

            // Then the spinner is up before the work starts, because nothing can be drawn while a large account is updated
            expect(isSpinning()).toBe(true);
            expect(mockWork).not.toHaveBeenCalled();

            // And the work runs once, because the second press is ignored while the first one waits
            await restartTimers();
            expect(mockWork).toHaveBeenCalledTimes(1);
        });
    });

    // The import is left out, because its request reports a failure in its result and never throws
    describe.each(CASES.filter((spinnerCase) => spinnerCase !== importTransactions))('$name', (spinnerCase) => {
        it('clears the spinner when the work throws', async () => {
            // Given work that throws
            const alertSpy = jest.spyOn(Log, 'alert').mockImplementation(() => {});
            jest.spyOn(Log, 'warn').mockImplementation(() => {});
            mockWork.mockImplementationOnce(() => {
                throw new Error('work failed');
            });
            await openPage(spinnerCase);

            // When the user presses the button
            pressButton(spinnerCase);
            await waitFor(() => expect(mockWork).toHaveBeenCalledTimes(1));
            await waitForBatchedUpdatesWithAct();

            // Then the spinner is gone, because one that stays would look like the work is still going on
            await waitFor(() => expect(isSpinning()).toBe(false));
            expect(alertSpy.mock.calls.length).toBeLessThanOrEqual(1);
        });
    });

    it.each([
        {spinnerCase: inviteToChat, otherButton: () => translate('actionableMentionWhisperOptions.nothing'), firstChoice: CONST.REPORT.ACTIONABLE_MENTION_WHISPER_RESOLUTION.INVITE},
        {spinnerCase: conciergeOption, otherButton: () => '2 - Meals', firstChoice: 'Travel'},
        {spinnerCase: suggestedFollowup, otherButton: () => 'How do I approve?', firstChoice: 'How do I submit?'},
    ])('$spinnerCase.name ignores another button of the same message until the first one is done', async ({spinnerCase, otherButton, firstChoice}) => {
        // Given a message that offers more than one button
        await openPage(spinnerCase);

        // When the user presses one and then another before the work of the first one has started
        stopTimers();
        pressButton(spinnerCase);
        fireEvent.press(screen.getByRole(CONST.ROLE.BUTTON, {name: otherButton()}));

        // Then only the first one spins and only its choice is sent, because the message takes one answer
        expect(screen.UNSAFE_queryAllByType(ActivityIndicator)).toHaveLength(1);
        await restartTimers();
        expect(mockWork.mock.calls).toEqual([[firstChoice]]);
    });

    it.each([
        {name: 'Skip', first: joinWorkspaceSkip, otherName: 'Join now', other: () => translate('workspace.workspaceList.joinNow'), joined: []},
        {name: 'Ask to join', first: askToJoin, otherName: 'Skip', other: () => translate('onboarding.skipForNow'), joined: [['A1']]},
        {name: 'Ask to join', first: askToJoin, otherName: 'Join now', other: () => translate('workspace.workspaceList.joinNow'), joined: [['A1']]},
    ])('Join a workspace finishes onboarding once when $name is pressed right before $otherName', async ({first, other, joined}) => {
        // Given two workspaces to join
        await openPage({
            ...first,
            onyxData: {
                ...joinIntent,
                [ONYXKEYS.JOINABLE_POLICIES]: {
                    A1: {policyID: 'A1', policyOwner: 'boss@test.com', policyName: 'Boss Co', employeeCount: 12, automaticJoiningEnabled: false, hasPendingAccess: false},
                    B1: {policyID: 'B1', policyOwner: 'other@test.com', policyName: 'Other Co', employeeCount: 5, automaticJoiningEnabled: true, hasPendingAccess: false},
                },
            },
        });

        // When the user presses one button and then another before the first one has started
        stopTimers();
        pressButton(first);
        fireEvent.press(screen.getByRole(CONST.ROLE.BUTTON, {name: other()}));
        await restartTimers();

        // Then only the first one counts, because onboarding is finished once and the user must not end up in a workspace they pressed by accident
        expect(mockJoin.mock.calls).toEqual(joined);
        expect(mockWork).toHaveBeenCalledTimes(1);
    });

    it.each([
        {spinnerCase: moveMembers, getCloseSpy: () => goBackSpy},
        {spinnerCase: inviteDelegate, getCloseSpy: () => dismissModalSpy},
    ])('$spinnerCase.name closes the page after the save', async ({spinnerCase, getCloseSpy}) => {
        // Given the page with something to save
        await openPage(spinnerCase);

        // When the user presses the button and stays
        pressButton(spinnerCase);

        // Then the page closes once
        await waitFor(() => expect(getCloseSpy()).toHaveBeenCalledTimes(1));
    });

    it.each([moveMembers, inviteDelegate])('$name still saves when the user leaves before the save has started, and closes nothing else', async (spinnerCase) => {
        // Given the page with something to save
        await openPage(spinnerCase);

        // When the user presses the button and leaves before the save has started, which can happen on a busy device
        stopTimers();
        pressButton(spinnerCase);
        await flushPromises();
        expect(mockWork).not.toHaveBeenCalled();
        act(() => navigationRef.goBack());
        await restartTimers();

        // Then what the user confirmed is still saved, and the screen they went back to stays open
        expect(mockWork).toHaveBeenCalledTimes(1);
        expect(goBackSpy).not.toHaveBeenCalled();
        expect(dismissModalSpy).not.toHaveBeenCalled();
        expect(navigationRef.getCurrentRoute()?.name).toBe('Previous');
    });

    it('Invite a vacation delegate keeps the invite when the user presses Skip before it has started', async () => {
        // Given the page that offers both Invite and Skip
        await openPage(inviteDelegate);

        // When the user presses Invite and then Skip before the invite has started
        stopTimers();
        pressButton(inviteDelegate);
        fireEvent.press(screen.getByRole(CONST.ROLE.BUTTON, {name: translate('common.skip')}));
        await restartTimers();

        // Then the delegate is invited, because the first press counts, and the page closes once
        expect(mockWork.mock.calls).toEqual([['invite delegate']]);
        expect(dismissModalSpy).toHaveBeenCalledTimes(1);
    });

    it('Move domain members explains a blocked move without a spinner', async () => {
        // Given a group whose workspace the user doesn't administer
        await act(async () => {
            await Onyx.set(`${ONYXKEYS.COLLECTION.DOMAIN}${DOMAIN_ACCOUNT_ID}`, {
                ...domain,
                [FINANCE_GROUP_KEY]: createMock<SecurityGroup>({name: 'Finance', shared: {}, enableRestrictedPrimaryPolicy: true, restrictedPrimaryPolicyID: POLICY_ID}),
            });
        });
        await openPage(moveMembers);

        // When the user presses Save, with the timers stopped so that a spinner would stay
        stopTimers();
        pressButton(moveMembers);
        await flushPromises();

        // Then no spinner shows and nobody is moved, because the user has to pick another group first
        expect(isSpinning()).toBe(false);
        await restartTimers();
        expect(mockWork).not.toHaveBeenCalled();
        expect(goBackSpy).not.toHaveBeenCalled();
    });

    it.each([
        {
            name: 'Skip on Join a workspace, small business',
            spinnerCase: {
                ...joinWorkspaceSkip,
                onyxData: {
                    ...joinIntent,
                    [ONYXKEYS.ONBOARDING_PURPOSE_SELECTED]: null,
                    [ONYXKEYS.NVP_ONBOARDING]: {hasCompletedGuidedSetupFlow: false, signupQualifier: CONST.ONBOARDING_SIGNUP_QUALIFIERS.SMB},
                },
            },
            getRoute: () => ROUTES.ONBOARDING_EMPLOYEES.getRoute(''),
        },
        {
            name: 'Skip on Work email without a saved name',
            spinnerCase: {...workEmailSkip, onyxData: {...joinIntent, [ONYXKEYS.FORMS.ONBOARDING_PERSONAL_DETAILS_FORM]: null}},
            getRoute: () => ROUTES.ONBOARDING_PERSONAL_DETAILS.getRoute(),
        },
        {
            name: 'Continue on Features with accounting',
            spinnerCase: {...featuresContinue, prepare: undefined},
            getRoute: () => ROUTES.ONBOARDING_ACCOUNTING.getRoute(),
        },
    ])('$name opens the next step right away without a spinner', async ({spinnerCase, getRoute}) => {
        // Given a step of onboarding that is followed by another one
        await openPage(spinnerCase);
        navigateSpy.mockClear();

        // When the user presses the button, with the timers stopped so that a spinner would stay
        stopTimers();
        pressButton(spinnerCase);

        // Then the next step opens at once, because there is no work to wait for
        expect(isSpinning()).toBe(false);
        expect(navigateSpy.mock.calls.at(0)?.at(0)).toBe(getRoute());
        await restartTimers();
        expect(mockWork).not.toHaveBeenCalled();
    });

    it('Import card transactions shows the error without a spinner when a column is missing', async () => {
        // Given a file without a column for the amount
        await openPage({
            ...importTransactions,
            onyxData: {
                [ONYXKEYS.IMPORTED_SPREADSHEET]: {
                    data: [
                        ['Date', '2026-12-01'],
                        ['Merchant', 'Shop'],
                    ],
                    columns: {0: CONST.CSV_IMPORT_COLUMNS.DATE, 1: CONST.CSV_IMPORT_COLUMNS.MERCHANT},
                    containsHeader: true,
                },
            },
        });

        // When the user presses Import, with the timers stopped so that a spinner would stay
        stopTimers();
        pressButton(importTransactions);
        await flushPromises();

        // Then only the error shows, because there is nothing to import yet
        expect(isSpinning()).toBe(false);
        await restartTimers();
        expect(screen.getByText(translate('spreadsheet.fieldNotMapped', translate('iou.amount')))).toBeOnTheScreen();
        expect(mockWork).not.toHaveBeenCalled();
    });

    it('Import card transactions keeps the spinner until the result is shown', async () => {
        // Given an import that waits for the server
        const {promise, resolve} = Promise.withResolvers<void>();
        mockWork.mockReturnValue(promise);
        await openPage(importTransactions);

        // When the user presses Import
        pressButton(importTransactions);
        await waitFor(() => expect(mockWork).toHaveBeenCalledTimes(1));
        await waitForBatchedUpdatesWithAct();

        // Then the spinner stays while the server works, and is gone after the result, so that a refused file can be sent again
        expect(isSpinning()).toBe(true);
        expect(mockShowImportResult).not.toHaveBeenCalled();
        await act(async () => resolve());
        await waitFor(() => expect(mockShowImportResult).toHaveBeenCalledTimes(1));
        await waitFor(() => expect(isSpinning()).toBe(false));
    });

    it('Continue on Accounting shows the error without a spinner when nothing is selected', async () => {
        // Given the accounting step without an answer
        const spinnerCase = {...accountingContinue, onyxData: undefined};
        await openPage(spinnerCase);

        // When the user presses Continue, with the timers stopped so that a spinner would stay
        stopTimers();
        pressButton(spinnerCase);
        await flushPromises();

        // Then only the error shows, because onboarding can't be finished yet
        expect(isSpinning()).toBe(false);
        await restartTimers();
        expect(screen.getAllByText(translate('onboarding.errorSelection')).length).toBeGreaterThan(0);
        expect(mockWork).not.toHaveBeenCalled();
    });
});

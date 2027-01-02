import {act, fireEvent, render, screen, waitFor, within} from '@testing-library/react-native';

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
import * as API from '@libs/API';
import {SIDE_EFFECT_REQUEST_COMMANDS} from '@libs/API/types';
import KeyboardShortcut from '@libs/KeyboardShortcut';
import Log from '@libs/Log';
import Navigation from '@libs/Navigation/Navigation';
import navigationRef from '@libs/Navigation/navigationRef';
import createPlatformStackNavigator from '@libs/Navigation/PlatformStackNavigation/createPlatformStackNavigator';
import type {OnboardingModalNavigatorParamList, SettingsNavigatorParamList} from '@libs/Navigation/types';

import MoveUsersBetweenGroupsPage from '@pages/domain/Members/MoveUsersBetweenGroupsPage';
import ActionContentRouter from '@pages/inbox/report/actionContents/ActionContentRouter';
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
    resolveConciergeDescriptionOptions: (report: unknown, reportID: unknown, actionID: unknown, option: string) => mockWork(option),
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
    default: (spreadsheet: unknown, accountID: number) => mockWork(`import for ${accountID}`),
}));
jest.mock('@hooks/useImportSpreadsheetConfirmModal', () => () => mockShowImportResult);

TestHelper.setupGlobalFetchMock();

type TestStackParamList = SettingsNavigatorParamList &
    OnboardingModalNavigatorParamList & {Home: undefined; Previous: undefined; Whisper: undefined; Options: undefined; Descriptions: undefined; Followups: undefined};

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

const FOLLOWUPS_HTML =
    'Answer<followup-list><followup><followup-text>How do I submit?</followup-text></followup><followup><followup-text>How do I approve?</followup-text></followup></followup-list>';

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

function DescriptionsScreen() {
    return (
        <ChatActionableButtons
            action={buildAction({actionName: CONST.REPORT.ACTIONS.TYPE.CONCIERGE_DESCRIPTION_OPTIONS, originalMessage: {options: ['Client dinner', 'Team lunch']}})}
            originalReportID={REPORT_ID}
            reportID={REPORT_ID}
            hasPendingFollowupListSkeleton={false}
        />
    );
}

function FollowupsScreen() {
    return (
        <ChatActionableButtons
            action={buildAction({actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT, message: [{type: 'COMMENT', html: FOLLOWUPS_HTML, text: 'Answer'}]})}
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
const employeeSkip: SpinnerCase = {
    ...joinWorkspaceSkip,
    name: 'Skip on Join a workspace as an employee',
    onyxData: {...joinIntent, [ONYXKEYS.ONBOARDING_PURPOSE_SELECTED]: CONST.ONBOARDING_CHOICES.EMPLOYER},
};
const askToJoin: SpinnerCase = {...joinWorkspaceSkip, name: 'Ask to join on Join a workspace', buttonText: () => translate('workspace.workspaceList.askToJoin')};
const joinablePolicy = {policyID: 'A1', policyOwner: 'boss@test.com', policyName: 'Boss Co', employeeCount: 12, automaticJoiningEnabled: true, hasPendingAccess: false};
const joinNow: SpinnerCase = {
    ...joinWorkspaceSkip,
    name: 'Join now on Join a workspace',
    buttonText: () => translate('workspace.workspaceList.joinNow'),
    onyxData: {...joinIntent, [ONYXKEYS.JOINABLE_POLICIES]: {A1: joinablePolicy}},
};
const workEmailSkip: SpinnerCase = {name: 'Skip on Work email', screenName: SCREENS.ONBOARDING.WORK_EMAIL, buttonText: () => translate('common.skip'), onyxData: joinIntent};
const manageTeam: OnyxMultiSetInput = {
    [ONYXKEYS.NVP_ONBOARDING]: {hasCompletedGuidedSetupFlow: false},
    [ONYXKEYS.ONBOARDING_PURPOSE_SELECTED]: CONST.ONBOARDING_CHOICES.MANAGE_TEAM,
    [ONYXKEYS.ONBOARDING_COMPANY_SIZE]: CONST.ONBOARDING_COMPANY_SIZE.SMALL,
    // The workspace exists already, so finishing only sends the completion
    [ONYXKEYS.ONBOARDING_POLICY_ID]: POLICY_ID,
};
const featuresContinue: SpinnerCase = {
    name: 'Continue on Features',
    screenName: SCREENS.ONBOARDING.INTERESTED_FEATURES,
    buttonText: () => translate('common.continue'),
    onyxData: manageTeam,
    prepare: async () => {
        fireEvent.press(screen.getByRole(CONST.ROLE.CHECKBOX, {name: translate('workspace.moreFeatures.connections.title')}));
        await waitForBatchedUpdatesWithAct();
    },
};
const accountingContinue: SpinnerCase = {
    name: 'Continue on Accounting',
    screenName: SCREENS.ONBOARDING.ACCOUNTING,
    buttonText: () => translate('common.continue'),
    onyxData: {...manageTeam, [ONYXKEYS.ONBOARDING_ACCOUNTING_DRAFT]: {integration: 'xero'}},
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
const dismissWhisper: SpinnerCase = {name: 'Do nothing', screenName: 'Whisper', buttonText: () => translate('actionableMentionWhisperOptions.nothing')};
const descriptionOption: SpinnerCase = {name: 'Concierge description option', screenName: 'Descriptions', buttonText: () => '1 - Client dinner'};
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
            columns: {...[CONST.CSV_IMPORT_COLUMNS.DATE, CONST.CSV_IMPORT_COLUMNS.MERCHANT, CONST.CSV_IMPORT_COLUMNS.AMOUNT]},
            containsHeader: true,
        },
    },
};
const CASES: SpinnerCase[] = [
    inviteToChat,
    dismissWhisper,
    conciergeOption,
    descriptionOption,
    suggestedFollowup,
    joinWorkspaceSkip,
    employeeSkip,
    askToJoin,
    joinNow,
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
                        name="Descriptions"
                        component={DescriptionsScreen}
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

    // Two are left out: an import reports a failure in its result, and an employee moves on to Concierge even when finishing onboarding fails
    describe.each(CASES.filter((spinnerCase) => spinnerCase !== importTransactions && spinnerCase !== employeeSkip))('$name', (spinnerCase) => {
        it('clears the spinner when the work throws, and the button works again', async () => {
            // Given work that throws the first time
            jest.spyOn(Log, 'alert').mockImplementation(() => {});
            jest.spyOn(Log, 'warn').mockImplementation(() => {});
            mockWork.mockImplementationOnce(() => {
                throw new Error('work failed');
            });
            await openPage(spinnerCase);

            // When the user presses the button
            pressButton(spinnerCase);
            await waitFor(() => expect(mockWork).toHaveBeenCalledTimes(1));

            // Then the spinner is gone, because one that stays would look like the work is still going on
            await waitFor(() => expect(isSpinning()).toBe(false));

            // And a second press does the work, because a button that looks normal has to work
            pressButton(spinnerCase);
            await waitFor(() => expect(mockWork).toHaveBeenCalledTimes(2));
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

    it('Concierge option keeps the spinner on the answer that is sent when two are pressed before the next render', async () => {
        // Given a question with two answers
        await openPage(conciergeOption);
        const travel = screen.getByRole(CONST.ROLE.BUTTON, {name: '1 - Travel'});
        const meals = screen.getByRole(CONST.ROLE.BUTTON, {name: '2 - Meals'});

        // When both presses arrive before React renders the first one
        stopTimers();
        // eslint-disable-next-line testing-library/no-unnecessary-act -- each press renders by itself without it, and this is about two presses in one render
        act(() => {
            fireEvent.press(travel);
            fireEvent.press(meals);
        });

        // Then the first answer spins and is the one that is sent, because anything else would show the wrong choice
        expect(within(travel).UNSAFE_queryAllByType(ActivityIndicator)).toHaveLength(1);
        expect(within(meals).UNSAFE_queryAllByType(ActivityIndicator)).toHaveLength(0);
        await restartTimers();
        expect(mockWork.mock.calls).toEqual([['Travel']]);
    });

    it.each([
        {spinnerCase: inviteToChat, action: whisper},
        {spinnerCase: conciergeOption, action: buildAction({actionName: CONST.REPORT.ACTIONS.TYPE.CONCIERGE_CATEGORY_OPTIONS, originalMessage: {options: ['Travel', 'Meals']}})},
        {spinnerCase: suggestedFollowup, action: buildAction({actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT, message: [{type: 'COMMENT', html: FOLLOWUPS_HTML, text: 'Answer'}]})},
    ])('$spinnerCase.name does not pass its spinner on to the next message shown in the same row', async ({spinnerCase, action}) => {
        // Given a row that the message list reuses for another message without mounting it again
        const renderRow = (reportActionID: string) => (
            <ComposeProviders
                components={[
                    OnyxListItemProvider,
                    LocaleContextProvider,
                    HTMLEngineProvider,
                    CurrentUserPersonalDetailsProvider,
                    PersonalDetailsByLoginProvider,
                    CurrentReportIDContextProvider,
                ]}
            >
                <NavigationContainer>
                    <ActionContentRouter
                        action={{...action, reportActionID}}
                        report={report}
                        chatReport={undefined}
                        iouReport={undefined}
                        originalReportID={REPORT_ID}
                        reportID={REPORT_ID}
                        displayAsGroup={false}
                        draftMessage={undefined}
                        isWhisper={false}
                        hovered={false}
                        isHidden={false}
                        updateHiddenState={() => {}}
                        isHarvestCreatedExpenseReport={false}
                        isOnSearch={false}
                        isLatestConciergeFeedbackAction={false}
                        setIsPaymentMethodPopoverActive={() => {}}
                    />
                </NavigationContainer>
            </ComposeProviders>
        );
        const {rerender} = render(renderRow('1'));
        await waitForBatchedUpdatesWithAct();

        // When the user answers the first message and its row shows the next one before the work has started
        stopTimers();
        pressButton(spinnerCase);
        expect(isSpinning()).toBe(true);
        rerender(renderRow('2'));

        // Then the next message has no spinner and can be answered, because nobody pressed it yet
        expect(isSpinning()).toBe(false);
        pressButton(spinnerCase);
        await restartTimers();
        expect(mockWork).toHaveBeenCalledTimes(2);
    });

    it('Skip on Join a workspace finishes onboarding once when the last workspace disappears before it has started', async () => {
        // Given a finished lookup with one workspace
        await openPage({...joinWorkspaceSkip, onyxData: {...joinIntent, [ONYXKEYS.VALIDATE_USER_AND_GET_ACCESSIBLE_POLICIES]: {loading: false}}});

        // When the user presses Skip and the list is empty before the work has started
        stopTimers();
        pressButton(joinWorkspaceSkip);
        act(() => {
            Onyx.set(ONYXKEYS.JOINABLE_POLICIES, {});
        });
        await flushPromises();

        // Then the empty list doesn't finish onboarding by itself, because the user already chose to
        expect(mockWork).not.toHaveBeenCalled();
        await restartTimers();
        expect(mockWork.mock.calls).toEqual([['complete onboarding']]);
    });

    it.each([
        {name: 'an employee', onyxData: {[ONYXKEYS.ONBOARDING_PURPOSE_SELECTED]: CONST.ONBOARDING_CHOICES.EMPLOYER}},
        {
            name: 'a small business',
            onyxData: {
                [ONYXKEYS.ONBOARDING_PURPOSE_SELECTED]: null,
                [ONYXKEYS.NVP_ONBOARDING]: {hasCompletedGuidedSetupFlow: false, signupQualifier: CONST.ONBOARDING_SIGNUP_QUALIFIERS.SMB},
            },
        },
    ])('Skip is ignored while the join of $name waits', async ({onyxData}) => {
        // Given someone for whom Skip does something else than for a user who joins their company
        await openPage({...askToJoin, onyxData: {...joinIntent, ...onyxData}});
        navigateSpy.mockClear();

        // When they press Ask to join and then Skip before the join has started
        stopTimers();
        pressButton(askToJoin);
        pressButton(joinWorkspaceSkip);

        // Then only the join counts, because Skip would open another step or finish onboarding a second time
        expect(navigateSpy).not.toHaveBeenCalled();
        await restartTimers();
        expect(mockJoin.mock.calls).toEqual([['A1']]);
        expect(mockWork).toHaveBeenCalledTimes(1);
    });

    it('Skip on Work email ignores Add work email until onboarding is finished', async () => {
        // Given a typed work email, on a page that closes when onboarding is finished, like in the app
        const requestSpy = jest.spyOn(API, 'makeRequestWithSideEffects').mockResolvedValue(undefined);
        dismissModalSpy.mockImplementation(() => navigationRef.goBack());
        await openPage(workEmailSkip);
        fireEvent.changeText(screen.getByLabelText(translate('common.workEmail')), 'person@work-company.com');
        await waitForBatchedUpdatesWithAct();

        // When the user presses Skip and then Add work email before the work of Skip has started
        stopTimers();
        pressButton(workEmailSkip);
        fireEvent.press(screen.getByRole(CONST.ROLE.BUTTON, {name: translate('onboarding.workEmail.addWorkEmail')}));
        await restartTimers();
        await waitForBatchedUpdatesWithAct();

        // Then the email is not added, because the user skipped it first
        expect(mockWork.mock.calls).toEqual([['complete onboarding']]);
        expect(requestSpy.mock.calls.map(([command]) => command)).not.toContain(SIDE_EFFECT_REQUEST_COMMANDS.ADD_WORK_EMAIL);
    });

    it('Skip on Work email keeps its spinner until onboarding is finished', async () => {
        // Given a completion that takes a while to be stored
        const {promise, resolve} = Promise.withResolvers<void>();
        mockWork.mockReturnValue(promise);
        await openPage(workEmailSkip);

        // When the user presses Skip
        pressButton(workEmailSkip);
        await waitFor(() => expect(mockWork).toHaveBeenCalledTimes(1));
        await waitForBatchedUpdatesWithAct();

        // Then the spinner stays while the page is still open, because a button that looks normal seems to have done nothing
        expect(dismissModalSpy).not.toHaveBeenCalled();
        expect(isSpinning()).toBe(true);
        await act(async () => resolve());
        await waitFor(() => expect(dismissModalSpy).toHaveBeenCalledTimes(1));
        await waitFor(() => expect(isSpinning()).toBe(false));
    });

    it('Add work email works again when Skip could not finish onboarding', async () => {
        // Given a typed work email and a completion that fails
        jest.spyOn(Log, 'warn').mockImplementation(() => {});
        // eslint-disable-next-line rulesdir/no-multiple-api-calls -- This only spies on the request; the rule counts API references across independent tests.
        const requestSpy = jest.spyOn(API, 'makeRequestWithSideEffects').mockResolvedValue(undefined);
        mockWork.mockImplementationOnce(() => Promise.reject(new Error('completion failed')));
        await openPage(workEmailSkip);
        fireEvent.changeText(screen.getByLabelText(translate('common.workEmail')), 'person@work-company.com');
        await waitForBatchedUpdatesWithAct();
        pressButton(workEmailSkip);
        await waitFor(() => expect(mockWork).toHaveBeenCalledTimes(1));
        await waitFor(() => expect(isSpinning()).toBe(false));

        // When the user adds the work email instead
        fireEvent.press(screen.getByRole(CONST.ROLE.BUTTON, {name: translate('onboarding.workEmail.addWorkEmail')}));
        await waitForBatchedUpdatesWithAct();

        // Then it is sent, because the page stayed open and the other way out has to work
        await waitFor(() => expect(requestSpy.mock.calls.map(([command]) => command)).toContain(SIDE_EFFECT_REQUEST_COMMANDS.ADD_WORK_EMAIL));
    });

    it('Ask to join of an employee finishes onboarding once when the list empties and a default workspace exists', async () => {
        // Given an employee with a default workspace and a finished lookup
        const spinnerCase: SpinnerCase = {
            ...askToJoin,
            onyxData: {
                ...joinIntent,
                [ONYXKEYS.ONBOARDING_PURPOSE_SELECTED]: CONST.ONBOARDING_CHOICES.EMPLOYER,
                [ONYXKEYS.VALIDATE_USER_AND_GET_ACCESSIBLE_POLICIES]: {loading: false},
                [ONYXKEYS.NVP_ACTIVE_POLICY_ID]: POLICY_ID,
                [`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`]: createMock<Policy>({
                    ...createRandomPolicy(1, CONST.POLICY.TYPE.TEAM),
                    id: POLICY_ID,
                    pendingAction: null,
                }),
            },
        };
        await openPage(spinnerCase);

        // When they press Ask to join and the list is empty before the join has started
        stopTimers();
        pressButton(spinnerCase);
        act(() => {
            Onyx.set(ONYXKEYS.JOINABLE_POLICIES, {});
        });
        await flushPromises();

        // Then the default workspace doesn't finish onboarding on its own, because the join they asked for does
        expect(mockWork).not.toHaveBeenCalled();
        await restartTimers();
        expect(mockJoin.mock.calls).toEqual([['A1']]);
        expect(mockWork).toHaveBeenCalledTimes(1);
    });

    it('Join a workspace can still be left with Skip when another screen covered it while the join waited', async () => {
        // Given the list of workspaces opened from a Concierge task
        const dismissWithReportSpy = jest.spyOn(Navigation, 'dismissModalWithReport').mockImplementation(() => {});
        await openPage({
            ...askToJoin,
            params: {backTo: '', isJoinWorkspaceTask: 'true'},
            onyxData: {...joinIntent, [ONYXKEYS.NVP_ONBOARDING]: {hasCompletedGuidedSetupFlow: true}},
        });

        // When another screen opens on top before the join has started, and the user comes back and presses Skip
        stopTimers();
        pressButton(askToJoin);
        act(() => navigationRef.dispatch(StackActions.push('Previous')));
        await restartTimers();
        expect(mockJoin.mock.calls).toEqual([['A1']]);
        act(() => navigationRef.goBack());
        await waitForBatchedUpdatesWithAct();
        expect(isSpinning()).toBe(false);
        pressButton(joinWorkspaceSkip);
        await waitForBatchedUpdatesWithAct();

        // Then the page closes, because a button that looks normal has to work
        expect(dismissModalSpy.mock.calls.length + dismissWithReportSpy.mock.calls.length).toBe(1);
    });

    it('Ask to join can be pressed again when the join itself throws', async () => {
        // Given a join that throws the first time
        jest.spyOn(Log, 'alert').mockImplementation(() => {});
        mockJoin.mockImplementationOnce(() => {
            throw new Error('join failed');
        });
        await openPage(askToJoin);
        pressButton(askToJoin);
        await waitFor(() => expect(mockJoin).toHaveBeenCalledTimes(1));
        await waitFor(() => expect(isSpinning()).toBe(false));

        // When the user presses the button again
        pressButton(askToJoin);

        // Then the join is sent and onboarding is finished, because the first try did neither
        await waitFor(() => expect(mockWork).toHaveBeenCalledTimes(1));
        expect(mockJoin).toHaveBeenCalledTimes(2);
    });

    it.each([
        {
            name: 'opened from a Concierge task',
            spinnerCase: {
                ...askToJoin,
                params: {backTo: '', isJoinWorkspaceTask: 'true'},
                onyxData: {...joinIntent, [ONYXKEYS.NVP_ONBOARDING]: {hasCompletedGuidedSetupFlow: true}},
            },
        },
        {name: 'without a saved name', spinnerCase: {...askToJoin, onyxData: {...joinIntent, [ONYXKEYS.FORMS.ONBOARDING_PERSONAL_DETAILS_FORM]: null}}},
    ])('Ask to join $name still joins when the user leaves first, and moves them nowhere', async ({spinnerCase}) => {
        // Given the list of workspaces
        const dismissWithReportSpy = jest.spyOn(Navigation, 'dismissModalWithReport').mockImplementation(() => {});
        await openPage(spinnerCase);

        // When the user presses Ask to join and leaves before the join has started
        stopTimers();
        pressButton(spinnerCase);
        await flushPromises();
        act(() => navigationRef.goBack());
        navigateSpy.mockClear();
        await restartTimers();

        // Then the join is sent, and the screen they went to stays as it is
        expect(mockJoin.mock.calls).toEqual([['A1']]);
        expect(navigateSpy).not.toHaveBeenCalled();
        expect(dismissModalSpy).not.toHaveBeenCalled();
        expect(dismissWithReportSpy).not.toHaveBeenCalled();
    });

    it.each([
        {name: 'Join now', spinnerCase: {...joinNow, onyxData: {...joinNow.onyxData, [ONYXKEYS.ONBOARDING_PURPOSE_SELECTED]: CONST.ONBOARDING_CHOICES.EMPLOYER}}},
        {name: 'Ask to join', spinnerCase: {...askToJoin, onyxData: {...askToJoin.onyxData, [ONYXKEYS.ONBOARDING_PURPOSE_SELECTED]: CONST.ONBOARDING_CHOICES.EMPLOYER}}},
        {name: 'Skip', spinnerCase: employeeSkip},
        {name: 'Skip of someone who joins their company', spinnerCase: joinWorkspaceSkip},
        {name: 'Skip on Work email', spinnerCase: workEmailSkip},
    ])('$name still closes onboarding when the user goes back a step before it is finished', async ({spinnerCase}) => {
        // Given the last step of onboarding, with the step before it underneath. Onboarding closes as a whole, whichever step is open.
        dismissModalSpy.mockImplementation(() => navigationRef.dispatch(StackActions.popToTop()));
        await openPage(spinnerCase);

        // When the user presses the button and goes back before onboarding is finished
        stopTimers();
        pressButton(spinnerCase);
        await flushPromises();
        act(() => navigationRef.goBack());
        expect(navigationRef.getCurrentRoute()?.name).toBe('Previous');
        await restartTimers();

        // Then onboarding is finished once and closes, because the app doesn't close a finished onboarding by itself, and the user would be left in its steps
        expect(mockWork.mock.calls).toEqual([['complete onboarding']]);
        expect(dismissModalSpy).toHaveBeenCalledTimes(1);
        expect(navigationRef.getCurrentRoute()?.name).toBe('Home');
    });

    it('Move domain members closes without a spinner when everyone is in the group already', async () => {
        // Given the group the selected member is in
        const spinnerCase: SpinnerCase = {...moveMembers, prepare: () => pressText('Everyone')};
        await openPage(spinnerCase);

        // When the user presses Save, with the timers stopped so that a spinner would stay
        stopTimers();
        pressButton(spinnerCase);

        // Then the page closes at once, because there is nothing to save
        expect(isSpinning()).toBe(false);
        expect(goBackSpy).toHaveBeenCalledTimes(1);
        await restartTimers();
        expect(mockWork).not.toHaveBeenCalled();
    });

    it('Import card transactions uses the account that was signed in at the press', async () => {
        // Given a file opened by one account
        await openPage(importTransactions);

        // When another account is signed in before the import has started
        stopTimers();
        pressButton(importTransactions);
        await flushPromises();
        await act(async () => {
            await Onyx.merge(ONYXKEYS.SESSION, {accountID: MEMBER_ACCOUNT_ID, email: MEMBER_EMAIL});
        });
        await restartTimers();

        // Then the file never goes to the other account
        expect(mockWork.mock.calls).toEqual([[`import for ${ACCOUNT_ID}`]]);
    });

    describe.each([featuresContinue, accountingContinue, moveMembers, importTransactions])('$name with Enter', (spinnerCase) => {
        it('shows the spinner before the work starts and does it once', async () => {
            // Given the page, and the Enter handlers that are subscribed while it is open
            let enterHandlers: Array<Parameters<typeof KeyboardShortcut.subscribe>[1]> = [];
            const subscribe = KeyboardShortcut.subscribe;
            jest.spyOn(KeyboardShortcut, 'subscribe').mockImplementation((...args) => {
                const [key, handler, , modifiers] = args;
                const unsubscribe = subscribe(...args);
                if (key !== CONST.KEYBOARD_SHORTCUTS.ENTER.shortcutKey || (Array.isArray(modifiers) && modifiers.length > 0)) {
                    return unsubscribe;
                }
                enterHandlers.push(handler);
                return () => {
                    enterHandlers = enterHandlers.filter((current) => current !== handler);
                    unsubscribe();
                };
            });
            await openPage(spinnerCase);

            // When the user presses Enter and then the button before the work has started
            stopTimers();
            act(() => enterHandlers.at(-1)?.());
            const isSpinningAfterEnter = isSpinning();
            pressButton(spinnerCase);
            await flushPromises();

            // Then the key acts like the button, and both together do the work once
            expect(isSpinningAfterEnter).toBe(true);
            expect(mockWork).not.toHaveBeenCalled();
            await restartTimers();
            expect(mockWork).toHaveBeenCalledTimes(1);
        });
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

    it('Move domain members leaves the screen opened on top alone, and closes when the user comes back', async () => {
        // Given the page with a group picked
        await openPage(moveMembers);
        navigateSpy.mockClear();

        // When the user presses Save and opens another screen, like the keyboard shortcuts, before the save has started
        stopTimers();
        pressButton(moveMembers);
        await flushPromises();
        act(() => navigationRef.dispatch(StackActions.push('Home')));
        await restartTimers();

        // Then the members are moved and nothing navigates, because clearing the selection must not close what the user just opened
        expect(mockWork).toHaveBeenCalledTimes(1);
        expect(goBackSpy).not.toHaveBeenCalled();
        expect(navigateSpy).not.toHaveBeenCalled();

        // And going back leads to the members page, because this page has nobody left to move
        act(() => navigationRef.goBack());
        await waitForBatchedUpdatesWithAct();
        expect(navigateSpy.mock.calls).toEqual([[ROUTES.DOMAIN_MEMBERS.getRoute(DOMAIN_ACCOUNT_ID)]]);
    });

    it('Invite a vacation delegate leaves the screen opened on top alone, and closes when the user comes back', async () => {
        // Given the page that asks to invite the delegate
        await openPage(inviteDelegate);

        // When the user presses Invite and opens another screen before the invite has started
        stopTimers();
        pressButton(inviteDelegate);
        await flushPromises();
        act(() => navigationRef.dispatch(StackActions.push('Home')));
        await restartTimers();

        // Then the delegate is invited and the panel stays open, because closing it would also close what the user just opened
        expect(mockWork.mock.calls).toEqual([['invite delegate']]);
        expect(dismissModalSpy).not.toHaveBeenCalled();

        // And going back closes the page, because the delegate is saved already and its buttons do nothing anymore
        act(() => navigationRef.goBack());
        await waitForBatchedUpdatesWithAct();
        expect(dismissModalSpy).toHaveBeenCalledTimes(1);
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
                    columns: {...[CONST.CSV_IMPORT_COLUMNS.DATE, CONST.CSV_IMPORT_COLUMNS.MERCHANT]},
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

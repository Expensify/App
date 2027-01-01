import {act, fireEvent, render, screen, waitFor} from '@testing-library/react-native';

import ActivityIndicator from '@components/ActivityIndicator';
import ComposeProviders from '@components/ComposeProviders';
import {CurrencyListContextProvider} from '@components/CurrencyListContextProvider';
import {CurrentUserPersonalDetailsProvider} from '@components/CurrentUserPersonalDetailsProvider';
import HTMLEngineProvider from '@components/HTMLEngineProvider';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import {ModalActions} from '@components/Modal/Global/ModalContext';
import OnyxListItemProvider from '@components/OnyxListItemProvider';
import PersonalDetailsByLoginProvider from '@components/PersonalDetailsByLoginProvider';

import type * as MergeActions from '@libs/actions/connections/merge';
import type * as MergeATSActions from '@libs/actions/connections/merge/ATS';
import type * as MergeHRActions from '@libs/actions/connections/merge/HR';
import type * as QuickbooksDesktopActions from '@libs/actions/connections/QuickbooksDesktop';
import type * as CategoryActions from '@libs/actions/Policy/Category';
import type * as CopyActions from '@libs/actions/Policy/CopyPolicySettings';
import type * as DistanceRateActions from '@libs/actions/Policy/DistanceRate';
import type * as MemberActions from '@libs/actions/Policy/Member';
import type * as PolicyActions from '@libs/actions/Policy/Policy';
import type * as TaxRateActions from '@libs/actions/TaxRate';
import KeyboardShortcut from '@libs/KeyboardShortcut';
import Log from '@libs/Log';
import Navigation from '@libs/Navigation/Navigation';
import navigationRef from '@libs/Navigation/navigationRef';
import createPlatformStackNavigator from '@libs/Navigation/PlatformStackNavigation/createPlatformStackNavigator';
import type {MergeATSApprovalNavigatorParamList, MergeATSFiltersNavigatorParamList, PolicyCopySettingsNavigatorParamList, SettingsNavigatorParamList} from '@libs/Navigation/types';

import QuickBooksDesktopSetupFlowSyncPage from '@pages/workspace/accounting/qbd/QuickBooksDesktopSetupFlowSyncPage';
import QuickBooksDesktopSetupPage from '@pages/workspace/accounting/qbd/QuickBooksDesktopSetupPage';
import CopyPolicySettingsConfirmPage from '@pages/workspace/copyPolicySettings/CopyPolicySettingsConfirmPage';
import MergeHRGroupsPage from '@pages/workspace/hr/merge/MergeHRGroupsPage';
import DynamicWorkspaceOwnerChangeErrorPage from '@pages/workspace/members/DynamicWorkspaceOwnerChangeErrorPage';
import WorkArrangementPage from '@pages/workspace/members/WorkArrangementPage';
import WorkspaceMemberDetailsRolePage from '@pages/workspace/members/WorkspaceMemberDetailsRolePage';
import WorkspaceMemberOfficeLocationPage from '@pages/workspace/members/WorkspaceMemberOfficeLocationPage';
import WorkspaceMembersChangeOfficeLocationPage from '@pages/workspace/members/WorkspaceMembersChangeOfficeLocationPage';
import WorkspaceMembersChangeWorkArrangementPage from '@pages/workspace/members/WorkspaceMembersChangeWorkArrangementPage';
import WorkspaceMembersRolePage from '@pages/workspace/members/WorkspaceMembersRolePage';
import {MergeATSApprovalDraftProvider} from '@pages/workspace/recruiting/approver/MergeATSApprovalDraftContext';
import MergeATSApprovalModePage from '@pages/workspace/recruiting/approver/MergeATSApprovalModePage';
import {MergeATSFiltersDraftProvider} from '@pages/workspace/recruiting/merge/filters/MergeATSFiltersDraftContext';
import MergeATSFiltersPage from '@pages/workspace/recruiting/merge/filters/MergeATSFiltersPage';
import RulesRequireFieldsPage from '@pages/workspace/rules/RulesRequireFieldsPage';
import ValuePage from '@pages/workspace/taxes/ValuePage';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import SCREENS from '@src/SCREENS';
import type {Policy} from '@src/types/onyx';
import type {MergeApprovalMode} from '@src/types/onyx/Policy';

import type {ComponentType} from 'react';
import type {OnyxMultiSetInput} from 'react-native-onyx';

import {PortalProvider} from '@gorhom/portal';
import {NavigationContainer, StackActions} from '@react-navigation/native';
import React from 'react';
import {View} from 'react-native';
import Onyx from 'react-native-onyx';

import createRandomPolicy from '../utils/collections/policies';
import createMock from '../utils/createMock';
import getOnyxValue from '../utils/getOnyxValue';
import * as TestHelper from '../utils/TestHelper';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

const POLICY_ID = 'policy950';
const TARGET_POLICY_ID = 'policy951';
const ADMIN_ACCOUNT_ID = 950001;
const ADMIN_EMAIL = 'admin@test.com';
const MEMBER_ACCOUNT_ID = 950002;
const MEMBER_EMAIL = 'member@test.com';
const TAX_ID = 'id_TAX_1';

const mockAction = jest.fn();
const mockShowConfirmModal = jest.fn();

jest.mock('@hooks/useConfirmModal', () => ({__esModule: true, default: () => ({showConfirmModal: mockShowConfirmModal, closeModal: jest.fn(), showModal: jest.fn()})}));
jest.mock('@libs/actions/Policy/Category', () => ({
    ...jest.requireActual<typeof CategoryActions>('@libs/actions/Policy/Category'),
    setWorkspaceRequiresCategory: () => mockAction() as unknown,
}));
jest.mock('@libs/actions/Policy/Member', () => ({
    ...jest.requireActual<typeof MemberActions>('@libs/actions/Policy/Member'),
    updateWorkspaceMembersRole: () => mockAction() as unknown,
    clearWorkspaceOwnerChangeFlow: () => mockAction() as unknown,
}));
jest.mock('@libs/actions/Policy/DistanceRate', () => ({
    ...jest.requireActual<typeof DistanceRateActions>('@libs/actions/Policy/DistanceRate'),
    updateEmployeeOfficeLocation: () => mockAction() as unknown,
    setEmployeeWorkArrangement: () => mockAction() as unknown,
}));
jest.mock('@libs/actions/Policy/Policy', () => ({
    ...jest.requireActual<typeof PolicyActions>('@libs/actions/Policy/Policy'),
    enablePolicyTaxes: jest.fn(),
}));
jest.mock('@libs/actions/Policy/CopyPolicySettings', () => ({
    ...jest.requireActual<typeof CopyActions>('@libs/actions/Policy/CopyPolicySettings'),
    copyPolicySettings: (...args: unknown[]) => mockAction(...args) as unknown,
}));
jest.mock('@libs/actions/TaxRate', () => ({
    ...jest.requireActual<typeof TaxRateActions>('@libs/actions/TaxRate'),
    updatePolicyTaxValue: () => mockAction() as unknown,
}));
jest.mock('@libs/actions/connections/merge', () => ({
    ...jest.requireActual<typeof MergeActions>('@libs/actions/connections/merge'),
    updateMergeApprovalMode: () => mockAction() as unknown,
}));
jest.mock('@libs/actions/connections/merge/ATS', () => ({
    ...jest.requireActual<typeof MergeATSActions>('@libs/actions/connections/merge/ATS'),
    updateMergeATSFilters: () => mockAction() as unknown,
}));
jest.mock('@libs/actions/connections/merge/HR', () => ({
    ...jest.requireActual<typeof MergeHRActions>('@libs/actions/connections/merge/HR'),
    updateMergeHRGroups: () => mockAction() as unknown,
}));
jest.mock('@libs/actions/connections/QuickbooksDesktop', () => ({
    ...jest.requireActual<typeof QuickbooksDesktopActions>('@libs/actions/connections/QuickbooksDesktop'),
    getQuickbooksDesktopCodatSetupLink: () => Promise.resolve({jsonCode: 200, setupUrl: 'https://example.com'}),
}));

TestHelper.setupGlobalFetchMock();

type TestStackParamList = SettingsNavigatorParamList &
    PolicyCopySettingsNavigatorParamList &
    MergeATSApprovalNavigatorParamList &
    MergeATSFiltersNavigatorParamList & {Home: undefined; Workspace: undefined; QuickBooksSync: {policyID: string}};

const Stack = createPlatformStackNavigator<TestStackParamList>();

// These three type their route so that no stack in a test can accept them, although they read the same params as the app gives them
// eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- only the route type differs, see above
const TaxValueScreen = ValuePage as unknown as ComponentType;
// eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- only the route type differs, see above
const WorkArrangementScreen = WorkArrangementPage as unknown as ComponentType;
// eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- only the route type differs, see above
const QuickBooksSyncScreen = QuickBooksDesktopSetupFlowSyncPage as unknown as ComponentType;

const policy = createMock<Policy>({
    ...createRandomPolicy(1, CONST.POLICY.TYPE.CORPORATE),
    id: POLICY_ID,
    role: CONST.POLICY.ROLE.ADMIN,
    owner: ADMIN_EMAIL,
    ownerAccountID: ADMIN_ACCOUNT_ID,
    pendingAction: undefined,
    errorFields: undefined,
    areCategoriesEnabled: true,
    areDistanceRatesEnabled: true,
    areRulesEnabled: true,
    isHREnabled: true,
    isRecruitingEnabled: true,
    tax: {trackingEnabled: true},
    taxRates: {taxes: {[TAX_ID]: {name: 'Tax', value: '10%'}}},
    requiresCategory: false,
    isChangeOwnerFailed: true,
    employeeList: {
        [ADMIN_EMAIL]: {email: ADMIN_EMAIL, role: CONST.POLICY.ROLE.ADMIN},
        [MEMBER_EMAIL]: {email: MEMBER_EMAIL, role: CONST.POLICY.ROLE.USER},
    },
    officeLocations: {
        north: {name: 'North office', isDefault: true, address: {addressStreet: '1 Main', city: 'Portland', state: 'OR', zipCode: '97201', country: 'US'}},
        south: {name: 'South office', address: {addressStreet: '2 Main', city: 'Portland', state: 'OR', zipCode: '97202', country: 'US'}},
    },
    commuterExclusions: {method: CONST.POLICY.COMMUTER_EXCLUSION_METHOD.HOME_AND_OFFICE, isOfficeWorkArrangement: false},
});

const connectedHR = createMock<Policy>({
    connections: {
        [CONST.POLICY.CONNECTIONS.NAME.MERGE_HR]: {
            config: {integration: 'workday', groups: []},
            data: {groups: [{id: 'g1', name: 'Group one', type: 'TEAM'}]},
            lastSync: {isConnected: true, isSuccessful: true},
        },
    },
});
const withATSFilters = (stages: string[], approvalMode: MergeApprovalMode = CONST.MERGE.APPROVAL_MODE.BASIC) =>
    createMock<Policy>({
        connections: {
            [CONST.POLICY.CONNECTIONS.NAME.MERGE_ATS]: {
                config: {integration: 'greenhouse', approvalMode, finalApprover: MEMBER_EMAIL, filters: {stages, tags: [], offices: []}},
                lastSync: {isConnected: true, isSuccessful: true},
            },
        },
    });
const connectedATS = withATSFilters(['Interview']);

const translate = TestHelper.translateLocal;
const pressText = (text: string) => async () => {
    fireEvent.press(screen.getByText(text));
    await waitForBatchedUpdatesWithAct();
};
const pressFirstSwitch = async () => {
    fireEvent.press(screen.getAllByRole(CONST.ROLE.SWITCH).at(0) ?? screen.root);
    await waitForBatchedUpdatesWithAct();
};

type SpinnerCase = {
    name: string;
    screenName: keyof TestStackParamList;
    params?: Record<string, string>;
    buttonText: () => string;
    /** The route the page goes back to. Without one it closes itself */
    backTo?: string;
    policyData?: Partial<Policy>;
    onyxData?: OnyxMultiSetInput;
    /** Makes a change on the page, so that the button has something to save */
    makeChange?: () => Promise<void>;
};

const save = () => translate('common.save');
const confirm = () => translate('common.confirm');
const member = {accountID: String(MEMBER_ACCOUNT_ID)};

const SAVE_CASES: SpinnerCase[] = [
    {name: 'Require fields', screenName: SCREENS.WORKSPACE.RULES_REQUIRE_FIELDS, buttonText: () => translate('workspace.rules.requireFields.save'), makeChange: pressFirstSwitch},
    {
        name: 'Role of a member',
        screenName: SCREENS.WORKSPACE.MEMBER_DETAILS_ROLE,
        backTo: ROUTES.WORKSPACE_MEMBER_DETAILS.getRoute(POLICY_ID, MEMBER_ACCOUNT_ID),
        params: member,
        buttonText: save,
        makeChange: () => pressText(translate('workspace.common.roleName', CONST.POLICY.ROLE.AUDITOR))(),
    },
    {
        name: 'Role of the selected members',
        screenName: SCREENS.WORKSPACE.MEMBERS_ROLE,
        backTo: ROUTES.WORKSPACE_MEMBERS.getRoute(POLICY_ID),
        buttonText: save,
        onyxData: {[ONYXKEYS.RAM_ONLY_WORKSPACE_MEMBERS_SELECTED_FOR_ROLE_CHANGE]: {policyID: POLICY_ID, logins: [MEMBER_EMAIL]}},
        makeChange: () => pressText(translate('workspace.common.roleName', CONST.POLICY.ROLE.AUDITOR))(),
    },
    {
        name: 'Office of a member',
        screenName: SCREENS.WORKSPACE.MEMBER_OFFICE_LOCATION,
        backTo: ROUTES.WORKSPACE_MEMBER_DETAILS.getRoute(POLICY_ID, MEMBER_ACCOUNT_ID),
        params: member,
        buttonText: confirm,
        makeChange: pressText('South office'),
    },
    {
        name: 'Office of the selected members',
        screenName: SCREENS.WORKSPACE.MEMBERS_CHANGE_OFFICE_LOCATION,
        backTo: ROUTES.WORKSPACE_MEMBERS.getRoute(POLICY_ID),
        buttonText: confirm,
        onyxData: {[ONYXKEYS.RAM_ONLY_WORKSPACE_MEMBERS_SELECTED_FOR_BULK_EDIT]: {policyID: POLICY_ID, accountIDs: [MEMBER_ACCOUNT_ID]}},
        makeChange: pressText('South office'),
    },
    {
        name: 'Work arrangement of a member',
        screenName: SCREENS.WORKSPACE.MEMBER_WORK_ARRANGEMENT,
        backTo: ROUTES.WORKSPACE_MEMBER_DETAILS.getRoute(POLICY_ID, MEMBER_ACCOUNT_ID),
        params: member,
        buttonText: confirm,
        makeChange: () => pressText(translate('workspace.people.workArrangementPage.optionOfficeBasedHelp'))(),
    },
    {
        name: 'Work arrangement of the selected members',
        screenName: SCREENS.WORKSPACE.MEMBERS_CHANGE_WORK_ARRANGEMENT,
        backTo: ROUTES.WORKSPACE_MEMBERS.getRoute(POLICY_ID),
        buttonText: confirm,
        onyxData: {[ONYXKEYS.RAM_ONLY_WORKSPACE_MEMBERS_SELECTED_FOR_BULK_EDIT]: {policyID: POLICY_ID, accountIDs: [MEMBER_ACCOUNT_ID]}},
        makeChange: () => pressText(translate('workspace.people.workArrangementPage.optionOfficeBasedHelp'))(),
    },
    {name: 'Failed owner change', screenName: SCREENS.WORKSPACE.DYNAMIC_OWNER_CHANGE_ERROR, backTo: 'Workspace', buttonText: () => translate('common.buttonConfirm')},
    {name: 'HR groups', screenName: SCREENS.WORKSPACE.HR_MERGE_GROUPS, buttonText: save, policyData: connectedHR},
    {name: 'Recruiting approval mode', screenName: SCREENS.WORKSPACE.RECRUITING_MERGE_APPROVAL_MODE, buttonText: save, policyData: connectedATS},
    {name: 'Recruiting filters', screenName: SCREENS.WORKSPACE.RECRUITING_MERGE_IMPORT_SETTINGS, buttonText: save, policyData: connectedATS},
    {
        name: 'Tax value',
        screenName: SCREENS.WORKSPACE.TAX_VALUE,
        backTo: ROUTES.WORKSPACE_TAX_EDIT.getRoute(POLICY_ID, TAX_ID),
        params: {taxID: TAX_ID},
        buttonText: () => translate('workspace.editor.save'),
        makeChange: async () => {
            fireEvent.changeText(screen.getByDisplayValue('10'), '12');
            await waitForBatchedUpdatesWithAct();
        },
    },
];
const QUICKBOOKS_CASE: SpinnerCase = {
    name: 'QuickBooks Desktop setup',
    screenName: SCREENS.WORKSPACE.ACCOUNTING.QUICKBOOKS_DESKTOP_SETUP_REQUIRED_DEVICE_MODAL,
    buttonText: () => translate('common.done'),
};
const COPY_CASE: SpinnerCase = {
    name: 'Copy settings',
    screenName: SCREENS.POLICY_COPY_SETTINGS.CONFIRM,
    buttonText: () => translate('workspace.copyPolicySettings.title'),
    onyxData: {[ONYXKEYS.COPY_POLICY_SETTINGS]: {sourcePolicyID: POLICY_ID, targetPolicyIDs: [TARGET_POLICY_ID], parts: ['categories']}},
};

/** Opens the page on top of two screens, so a second close would be visible */
const openPage = async ({screenName, params, policyData, onyxData, makeChange}: SpinnerCase) => {
    await act(async () => {
        await Onyx.multiSet({[`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}` as const]: {...policy, ...policyData}, ...onyxData});
    });
    render(
        <ComposeProviders
            components={[
                OnyxListItemProvider,
                LocaleContextProvider,
                CurrencyListContextProvider,
                HTMLEngineProvider,
                CurrentUserPersonalDetailsProvider,
                PersonalDetailsByLoginProvider,
                MergeATSApprovalDraftProvider,
                MergeATSFiltersDraftProvider,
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
                        name="Workspace"
                        component={View}
                    />
                    <Stack.Screen
                        name={SCREENS.WORKSPACE.RULES_REQUIRE_FIELDS}
                        component={RulesRequireFieldsPage}
                    />
                    <Stack.Screen
                        name={SCREENS.WORKSPACE.MEMBER_DETAILS_ROLE}
                        component={WorkspaceMemberDetailsRolePage}
                    />
                    <Stack.Screen
                        name={SCREENS.WORKSPACE.MEMBERS_ROLE}
                        component={WorkspaceMembersRolePage}
                    />
                    <Stack.Screen
                        name={SCREENS.WORKSPACE.MEMBER_OFFICE_LOCATION}
                        component={WorkspaceMemberOfficeLocationPage}
                    />
                    <Stack.Screen
                        name={SCREENS.WORKSPACE.MEMBERS_CHANGE_OFFICE_LOCATION}
                        component={WorkspaceMembersChangeOfficeLocationPage}
                    />
                    <Stack.Screen
                        name={SCREENS.WORKSPACE.MEMBER_WORK_ARRANGEMENT}
                        component={WorkArrangementScreen}
                    />
                    <Stack.Screen
                        name={SCREENS.WORKSPACE.INVITE_WORK_ARRANGEMENT}
                        component={WorkArrangementScreen}
                    />
                    <Stack.Screen
                        name={SCREENS.WORKSPACE.MEMBERS_CHANGE_WORK_ARRANGEMENT}
                        component={WorkspaceMembersChangeWorkArrangementPage}
                    />
                    <Stack.Screen
                        name={SCREENS.WORKSPACE.DYNAMIC_OWNER_CHANGE_ERROR}
                        component={DynamicWorkspaceOwnerChangeErrorPage}
                    />
                    <Stack.Screen
                        name={SCREENS.WORKSPACE.HR_MERGE_GROUPS}
                        component={MergeHRGroupsPage}
                    />
                    <Stack.Screen
                        name={SCREENS.WORKSPACE.RECRUITING_MERGE_APPROVAL_MODE}
                        component={MergeATSApprovalModePage}
                    />
                    <Stack.Screen
                        name={SCREENS.WORKSPACE.RECRUITING_MERGE_IMPORT_SETTINGS}
                        component={MergeATSFiltersPage}
                    />
                    <Stack.Screen
                        name={SCREENS.WORKSPACE.TAX_VALUE}
                        component={TaxValueScreen}
                    />
                    <Stack.Screen
                        name={SCREENS.POLICY_COPY_SETTINGS.CONFIRM}
                        component={CopyPolicySettingsConfirmPage}
                    />
                    <Stack.Screen
                        name={SCREENS.WORKSPACE.ACCOUNTING.QUICKBOOKS_DESKTOP_SETUP_REQUIRED_DEVICE_MODAL}
                        component={QuickBooksDesktopSetupPage}
                    />
                    <Stack.Screen
                        name="QuickBooksSync"
                        component={QuickBooksSyncScreen}
                    />
                </Stack.Navigator>
            </NavigationContainer>
        </ComposeProviders>,
    );
    act(() => navigationRef.dispatch(StackActions.push('Workspace')));
    act(() => navigationRef.dispatch(StackActions.push(screenName, {policyID: POLICY_ID, ...params})));
    await waitForBatchedUpdatesWithAct();
    await makeChange?.();
};

const pressButton = ({buttonText}: SpinnerCase) => fireEvent.press(screen.getByRole(CONST.ROLE.BUTTON, {name: buttonText()}));
/** Holds a save back between the press and its start, which is when the spinner has to show */
const stopTimers = () => jest.useFakeTimers({doNotFake: ['setImmediate', 'nextTick', 'queueMicrotask']});
const restartTimers = async () => {
    await act(async () => jest.runOnlyPendingTimersAsync());
    jest.useRealTimers();
    await waitForBatchedUpdatesWithAct();
};
/** Lets the stored data the handlers read arrive, without letting any timer run */
const flushPromises = () =>
    act(
        async () =>
            new Promise<void>((resolve) => {
                setImmediate(resolve);
            }),
    );
const isSpinning = () => screen.UNSAFE_queryByType(ActivityIndicator) !== null;

describe('Workspace settings buttons spinner', () => {
    let goBackSpy: jest.SpyInstance<void, Parameters<typeof Navigation.goBack>>;

    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        mockAction.mockReset();
        mockShowConfirmModal.mockReset();
        // The routes the pages go back to live in navigators this small stack doesn't have, so going back pops one screen
        goBackSpy = jest.spyOn(Navigation, 'goBack').mockImplementation(() => navigationRef.goBack());
        await act(async () => {
            await Onyx.clear();
            await Onyx.multiSet({
                [ONYXKEYS.SESSION]: {accountID: ADMIN_ACCOUNT_ID, email: ADMIN_EMAIL},
                [ONYXKEYS.IS_LOADING_APP]: false,
                [ONYXKEYS.BETAS]: [CONST.BETAS.COMMUTER_EXCLUSIONS_ARRANGEMENTS, CONST.BETAS.MERGE_ATS],
                [ONYXKEYS.PERSONAL_DETAILS_LIST]: {
                    [ADMIN_ACCOUNT_ID]: {accountID: ADMIN_ACCOUNT_ID, login: ADMIN_EMAIL},
                    [MEMBER_ACCOUNT_ID]: {accountID: MEMBER_ACCOUNT_ID, login: MEMBER_EMAIL},
                },
                [`${ONYXKEYS.COLLECTION.POLICY}${TARGET_POLICY_ID}` as const]: {...policy, id: TARGET_POLICY_ID},
                [`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${POLICY_ID}` as const]: {
                    Travel: {name: 'Travel', enabled: true, unencodedName: 'Travel', areCommentsRequired: false, externalID: '', origin: ''},
                },
            });
        });
    });

    afterEach(() => {
        jest.useRealTimers();
        jest.restoreAllMocks();
    });

    describe.each([...SAVE_CASES, COPY_CASE])('$name', (spinnerCase) => {
        it('shows the spinner before the save starts and saves once', async () => {
            // Given the page with a change to save
            await openPage(spinnerCase);
            expect(isSpinning()).toBe(false);

            // When the user presses the button twice, with the timers stopped so that the save can't start yet
            stopTimers();
            pressButton(spinnerCase);
            pressButton(spinnerCase);
            await flushPromises();

            // Then the spinner is up before the save starts, because nothing can be drawn while a large workspace is updated
            expect(isSpinning()).toBe(true);
            expect(mockAction).not.toHaveBeenCalled();

            // And the save runs once, because the second press is ignored while the first one waits
            await restartTimers();
            expect(mockAction).toHaveBeenCalledTimes(1);
        });
    });

    // The failed owner change page is left out, because it closes before it does anything that can throw
    describe.each([...SAVE_CASES, COPY_CASE].filter(({name}) => name !== 'Failed owner change'))('$name', (spinnerCase) => {
        it('clears the spinner when the save throws, so the user can try again', async () => {
            // Given a save that throws the first time
            const alertSpy = jest.spyOn(Log, 'alert').mockImplementation(() => {});
            mockAction.mockImplementationOnce(() => {
                throw new Error('save failed');
            });
            await openPage(spinnerCase);

            // When the user presses the button
            pressButton(spinnerCase);

            // Then the failure is logged and the spinner is gone
            await waitFor(() => expect(alertSpy).toHaveBeenCalledTimes(1));
            await waitFor(() => expect(isSpinning()).toBe(false));

            // And a second press saves
            pressButton(spinnerCase);
            await waitFor(() => expect(mockAction).toHaveBeenCalledTimes(2));
        });
    });

    describe.each(SAVE_CASES)('$name', (spinnerCase) => {
        it('closes the page after the save', async () => {
            // Given the page with a change to save
            await openPage(spinnerCase);

            // When the user presses the button
            pressButton(spinnerCase);

            // Then the page closes once and returns to where it was opened from
            await waitFor(() => expect(goBackSpy).toHaveBeenCalledTimes(1));
            expect(goBackSpy.mock.calls.at(0)?.at(0)).toBe(spinnerCase.backTo);
        });

        it('still saves when the user leaves before the save has started, and closes nothing else', async () => {
            // Given the page with a change to save
            await openPage(spinnerCase);

            // When the user presses the button and leaves before the save has started, which can happen on a busy device
            stopTimers();
            pressButton(spinnerCase);
            await flushPromises();
            expect(mockAction).not.toHaveBeenCalled();
            act(() => navigationRef.goBack());
            await restartTimers();

            // Then the change the user confirmed is still saved, and the screen they went back to stays open
            expect(mockAction).toHaveBeenCalledTimes(1);
            expect(goBackSpy).not.toHaveBeenCalled();
            expect(navigationRef.getCurrentRoute()?.name).toBe('Workspace');
        });
    });

    const findCase = (name: string) => {
        const spinnerCase = [...SAVE_CASES, COPY_CASE].find((item) => item.name === name);
        if (!spinnerCase) {
            throw new Error(`No case named ${name}`);
        }
        return spinnerCase;
    };

    it.each([
        'Require fields',
        'Tax value',
        'Office of a member',
        'Office of the selected members',
        'Work arrangement of a member',
        'Work arrangement of the selected members',
        'Role of the selected members',
    ])('%s closes right away without a spinner when nothing changed', async (name) => {
        // Given the page without a change
        const spinnerCase = {...findCase(name), makeChange: undefined};
        await openPage(spinnerCase);

        // When the user presses the button, with the timers stopped so that a spinner would stay
        stopTimers();
        pressButton(spinnerCase);

        // Then the page closes at once, because there is nothing to wait for
        expect(isSpinning()).toBe(false);
        expect(goBackSpy).toHaveBeenCalledTimes(1);
        await restartTimers();
        expect(mockAction).not.toHaveBeenCalled();
    });

    it('Work arrangement of an invite closes right away without a spinner', async () => {
        // Given the same page opened while inviting a member, with another arrangement picked
        const spinnerCase: SpinnerCase = {...findCase('Work arrangement of a member'), screenName: SCREENS.WORKSPACE.INVITE_WORK_ARRANGEMENT, params: undefined};
        await openPage(spinnerCase);

        // When the user confirms, with the timers stopped so that a spinner would stay
        stopTimers();
        pressButton(spinnerCase);

        // Then the page closes at once and the draft has the new arrangement, because storing a draft is instant
        expect(isSpinning()).toBe(false);
        expect(goBackSpy).toHaveBeenCalledTimes(1);
        await restartTimers();
        expect(await getOnyxValue(`${ONYXKEYS.COLLECTION.WORKSPACE_INVITE_WORK_ARRANGEMENT_DRAFT}${POLICY_ID}`)).toBe(true);
    });

    it.each([
        {
            name: 'Tax value',
            changes: {
                makeChange: async () => {
                    fireEvent.changeText(screen.getByDisplayValue('10'), '150');
                    await waitForBatchedUpdatesWithAct();
                },
            },
            error: () => translate('workspace.taxes.error.valuePercentageRange'),
        },
        {
            name: 'Recruiting filters',
            changes: {policyData: withATSFilters([])},
            error: () => translate('workspace.recruiting.filters.enableJobStagesOrTags'),
        },
        {
            name: 'Role of the selected members',
            changes: {
                onyxData: {[ONYXKEYS.RAM_ONLY_WORKSPACE_MEMBERS_SELECTED_FOR_ROLE_CHANGE]: {policyID: POLICY_ID, logins: [MEMBER_EMAIL, ADMIN_EMAIL]}},
                makeChange: undefined,
            },
            error: () => translate('common.error.pleaseSelectOne'),
        },
    ])('$name shows the error without a spinner when the input is wrong', async ({name, changes, error}) => {
        // Given the page with something that can't be saved
        const spinnerCase = {...findCase(name), ...changes};
        await openPage(spinnerCase);

        // When the user presses the button, with the timers stopped so that a spinner would stay
        stopTimers();
        pressButton(spinnerCase);
        await flushPromises();

        // Then only the error shows, because nothing is being saved
        expect(isSpinning()).toBe(false);
        await restartTimers();
        expect(screen.getAllByText(error()).length).toBeGreaterThan(0);
        expect(mockAction).not.toHaveBeenCalled();
        expect(goBackSpy).not.toHaveBeenCalled();
    });

    it('Recruiting approval mode keeps the spinner off while it asks, and shows it once the user confirms', async () => {
        // Given an approval mode that replaces the workflows the admin set up by hand, which opens a question first
        const {promise, resolve} = Promise.withResolvers<{action: string}>();
        mockShowConfirmModal.mockReturnValue(promise);
        const spinnerCase = {
            ...findCase('Recruiting approval mode'),
            policyData: withATSFilters(['Interview'], CONST.MERGE.APPROVAL_MODE.CUSTOM),
            makeChange: () => pressText(translate('workspace.merge.approvalModes.advanced'))(),
        };
        await openPage(spinnerCase);

        // When the user presses the button
        pressButton(spinnerCase);
        await waitFor(() => expect(mockShowConfirmModal).toHaveBeenCalledTimes(1));

        // Then no spinner shows behind the question, because nothing is being saved yet
        expect(isSpinning()).toBe(false);

        // When the user confirms, with the timers stopped so that the save can't start yet
        stopTimers();
        await act(async () => resolve({action: ModalActions.CONFIRM}));
        await flushPromises();

        // Then the spinner is up before the save starts, and the save runs once
        expect(isSpinning()).toBe(true);
        expect(mockAction).not.toHaveBeenCalled();
        await restartTimers();
        expect(mockAction).toHaveBeenCalledTimes(1);
    });

    it('Recruiting approval mode is ready again when the user cancels the question', async () => {
        // Given a user who cancels the question about replacing the workflows
        mockShowConfirmModal.mockResolvedValue({action: ModalActions.CLOSE});
        const spinnerCase = {
            ...findCase('Recruiting approval mode'),
            policyData: withATSFilters(['Interview'], CONST.MERGE.APPROVAL_MODE.CUSTOM),
            makeChange: () => pressText(translate('workspace.merge.approvalModes.advanced'))(),
        };
        await openPage(spinnerCase);
        pressButton(spinnerCase);
        await waitFor(() => expect(mockShowConfirmModal).toHaveBeenCalledTimes(1));
        await waitForBatchedUpdatesWithAct();

        // When the user presses the button again
        pressButton(spinnerCase);

        // Then the question opens again and nothing was saved, because cancelling must leave the button ready
        await waitFor(() => expect(mockShowConfirmModal).toHaveBeenCalledTimes(2));
        expect(mockAction).not.toHaveBeenCalled();
    });

    it('Copy settings still copies when the user goes back before the copy has started, and keeps the step they went back to open', async () => {
        // Given the last step of the copy
        const dismissModalSpy = jest.spyOn(Navigation, 'dismissModal').mockImplementation(() => {});
        await openPage(COPY_CASE);

        // When the user confirms and goes back before the copy has started, which can happen on a busy device
        stopTimers();
        pressButton(COPY_CASE);
        await flushPromises();
        act(() => navigationRef.goBack());
        await restartTimers();

        // Then the settings are copied, and the panel stays open because the user is on another step of it
        expect(mockAction).toHaveBeenCalledTimes(1);
        expect(dismissModalSpy).not.toHaveBeenCalled();
    });

    it('Copy settings keeps a change to the target workspace that arrives before the copy has started', async () => {
        // Given the last step of the copy
        jest.spyOn(Navigation, 'dismissModal').mockImplementation(() => {});
        await openPage(COPY_CASE);

        // When another admin renames the target workspace after the press and before the copy starts
        stopTimers();
        pressButton(COPY_CASE);
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${TARGET_POLICY_ID}`, {name: 'Renamed workspace'});
        });
        await restartTimers();

        // Then the copy starts from the renamed workspace, because it replaces the whole workspace and would bring the old name back
        expect(mockAction).toHaveBeenCalledTimes(1);
        expect(mockAction).toHaveBeenCalledWith(expect.anything(), [expect.objectContaining({name: 'Renamed workspace'})], ...Array<unknown>(5).fill(expect.anything()));
    });

    it('Copy settings leaves a workspace out that was deleted before the copy has started', async () => {
        // Given the last step of the copy
        const dismissModalSpy = jest.spyOn(Navigation, 'dismissModal').mockImplementation(() => {});
        await openPage(COPY_CASE);

        // When the user confirms, and the target workspace is deleted on another device before the copy has started
        stopTimers();
        pressButton(COPY_CASE);
        await act(async () => {
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${TARGET_POLICY_ID}`, null);
        });
        await restartTimers();

        // Then nothing is copied, because the copy writes the whole workspace and would bring the deleted one back, and the panel still closes
        expect(mockAction).not.toHaveBeenCalled();
        expect(dismissModalSpy).toHaveBeenCalledTimes(1);
    });

    it('Copy settings closes the panel after the copy', async () => {
        // Given the last step of the copy
        const dismissModalSpy = jest.spyOn(Navigation, 'dismissModal').mockImplementation(() => {});
        await openPage(COPY_CASE);

        // When the user confirms and stays
        pressButton(COPY_CASE);

        // Then the panel closes once
        await waitFor(() => expect(dismissModalSpy).toHaveBeenCalledTimes(1));
        expect(mockAction).toHaveBeenCalledTimes(1);
    });

    it('Copy settings opens the upgrade step without a spinner when a workspace needs an upgrade', async () => {
        // Given a target workspace on the Collect plan and a setting that needs the Control plan
        const navigateSpy = jest.spyOn(Navigation, 'navigate').mockImplementation(() => {});
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${TARGET_POLICY_ID}`, {type: CONST.POLICY.TYPE.TEAM});
        });
        const spinnerCase: SpinnerCase = {...COPY_CASE, onyxData: {[ONYXKEYS.COPY_POLICY_SETTINGS]: {sourcePolicyID: POLICY_ID, targetPolicyIDs: [TARGET_POLICY_ID], parts: ['perDiem']}}};
        await openPage(spinnerCase);

        // When the user presses the button, with the timers stopped so that a spinner would stay
        stopTimers();
        pressButton(spinnerCase);

        // Then the upgrade step opens at once and nothing is copied
        expect(navigateSpy).toHaveBeenCalledWith(ROUTES.POLICY_COPY_SETTINGS_UPGRADE.getRoute(POLICY_ID));
        expect(isSpinning()).toBe(false);
        await restartTimers();
        expect(mockAction).not.toHaveBeenCalled();
    });

    it('QuickBooks Desktop setup shows the spinner before it opens the sync, and is ready again when the user comes back', async () => {
        // Given the setup page with its link loaded
        const navigateSpy = jest.spyOn(Navigation, 'navigate').mockImplementation(() => navigationRef.dispatch(StackActions.push('Workspace')));
        await openPage(QUICKBOOKS_CASE);

        // When the user presses Done, with the timers stopped so that the sync page can't open yet
        stopTimers();
        pressButton(QUICKBOOKS_CASE);

        // Then the spinner is up first, because opening the page draws all connections
        expect(isSpinning()).toBe(true);
        expect(navigateSpy).not.toHaveBeenCalled();
        await restartTimers();
        expect(navigateSpy).toHaveBeenCalledTimes(1);

        // And the button works again after going back, because this page stays open underneath
        act(() => navigationRef.goBack());
        await waitForBatchedUpdatesWithAct();
        expect(isSpinning()).toBe(false);
    });

    it('QuickBooks Desktop setup still starts the sync when the user leaves before it has started, and keeps them where they went', async () => {
        // Given the setup page, with the app's own sync page behind the route that Done opens
        const syncRoute = ROUTES.POLICY_ACCOUNTING_QUICKBOOKS_DESKTOP_TRIGGER_FIRST_SYNC.getRoute(POLICY_ID);
        jest.spyOn(Navigation, 'navigate').mockImplementation((route) =>
            navigationRef.dispatch(route === syncRoute ? StackActions.push('QuickBooksSync', {policyID: POLICY_ID}) : StackActions.push('Home')),
        );
        await openPage(QUICKBOOKS_CASE);

        // When the user presses Done and goes back before the sync has started, which can happen on a busy device
        stopTimers();
        pressButton(QUICKBOOKS_CASE);
        act(() => navigationRef.goBack());
        await restartTimers();

        // Then the sync they asked for has started, and no other page opens over the one they went back to
        expect(await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY_CONNECTION_SYNC_PROGRESS}${POLICY_ID}`)).toMatchObject({connectionName: CONST.POLICY.CONNECTIONS.NAME.QBD});
        expect(navigationRef.getCurrentRoute()?.name).toBe('Workspace');
    });

    it('Role of the selected members keeps Concierge open when the user opens it before the save has started, and closes once they come back', async () => {
        // Given a new role for the selected members, and a Concierge chat for the feedback link to open on top of the page
        jest.spyOn(Navigation, 'isNavigationReady').mockResolvedValue(undefined);
        jest.spyOn(Navigation, 'navigate').mockImplementation(() => navigationRef.dispatch(StackActions.push('Home')));
        const spinnerCase = findCase('Role of the selected members');
        await openPage({...spinnerCase, onyxData: {...spinnerCase.onyxData, [ONYXKEYS.CONCIERGE_REPORT_ID]: '950'}});

        // When the user saves and presses the feedback link before the save has started, which can happen on a busy device
        stopTimers();
        pressButton(spinnerCase);
        fireEvent.press(screen.getByText(translate('workspace.common.roleSelectorFeedbackLink')), {preventDefault: jest.fn()});
        await flushPromises();
        await restartTimers();

        // Then the role is saved and Concierge stays open, although the page underneath has no members selected anymore
        expect(mockAction).toHaveBeenCalledTimes(1);
        expect(goBackSpy).not.toHaveBeenCalled();
        expect(navigationRef.getCurrentRoute()?.name).toBe('Home');

        // When the user goes back from Concierge
        act(() => navigationRef.goBack());
        await waitForBatchedUpdatesWithAct();

        // Then the role page closes too, because the save is done and it has nothing left to act on
        expect(goBackSpy).toHaveBeenCalledTimes(1);
        expect(goBackSpy).toHaveBeenCalledWith(ROUTES.WORKSPACE_MEMBERS.getRoute(POLICY_ID));
        expect(navigationRef.getCurrentRoute()?.name).toBe('Workspace');
    });

    it.each(['Office of the selected members', 'Work arrangement of the selected members'])(
        '%s keeps the screen open that the user opened on top before the save has started',
        async (name) => {
            // Given a change for the selected members
            jest.spyOn(Navigation, 'isNavigationReady').mockResolvedValue(undefined);
            const spinnerCase = findCase(name);
            await openPage(spinnerCase);

            // When the user confirms and another screen opens on top before the save has started
            stopTimers();
            pressButton(spinnerCase);
            act(() => navigationRef.dispatch(StackActions.push('Home')));
            await restartTimers();

            // Then the change is saved, and the screen on top stays open although the save cleared the selection of the page underneath
            expect(mockAction).toHaveBeenCalledTimes(1);
            expect(await getOnyxValue(ONYXKEYS.RAM_ONLY_WORKSPACE_MEMBERS_SELECTED_FOR_BULK_EDIT)).toBeUndefined();
            expect(goBackSpy).not.toHaveBeenCalled();
            expect(navigationRef.getCurrentRoute()?.name).toBe('Home');
        },
    );

    it.each(['Office of the selected members', 'Work arrangement of the selected members'])(
        '%s closes right away without a spinner when the selected member was removed from the workspace',
        async (name) => {
            // Given a change for a selected member whom another admin removes while the page is open
            const spinnerCase = findCase(name);
            await openPage(spinnerCase);
            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, {employeeList: {[MEMBER_EMAIL]: null}});
            });
            await waitForBatchedUpdatesWithAct();

            // When the user confirms, with the timers stopped so that a spinner would stay
            stopTimers();
            pressButton(spinnerCase);

            // Then the page closes at once, because there is nobody left to save the change for
            expect(isSpinning()).toBe(false);
            expect(goBackSpy).toHaveBeenCalledTimes(1);
            await restartTimers();
            expect(mockAction).not.toHaveBeenCalled();
        },
    );

    it.each(['Office of the selected members', 'Work arrangement of the selected members'])(
        '%s clears the selected members when the user leaves before the save has started',
        async (name) => {
            // Given members picked in the table
            const spinnerCase = findCase(name);
            await openPage(spinnerCase);

            // When the user confirms and leaves before the save has started
            stopTimers();
            pressButton(spinnerCase);
            await flushPromises();
            act(() => navigationRef.goBack());
            await restartTimers();

            // Then the table no longer has them selected, the same as after a save that closed the page itself
            expect(await getOnyxValue(ONYXKEYS.RAM_ONLY_WORKSPACE_MEMBERS_SELECTED_FOR_BULK_EDIT)).toBeUndefined();
        },
    );

    it('Role of the selected members tells the table about the save when the user leaves before it has started', async () => {
        // Given a new role for the members picked in the table
        const spinnerCase = findCase('Role of the selected members');
        await openPage(spinnerCase);

        // When the user saves and leaves before the save has started
        stopTimers();
        pressButton(spinnerCase);
        act(() => navigationRef.goBack());
        await restartTimers();

        // Then the selection is empty instead of dropped, which is how the table knows that it can clear its rows
        expect(await getOnyxValue(ONYXKEYS.RAM_ONLY_WORKSPACE_MEMBERS_SELECTED_FOR_ROLE_CHANGE)).toEqual({policyID: POLICY_ID, logins: []});
    });

    describe.each(['Role of a member', 'Role of the selected members'])('%s with Ctrl+Enter', (name) => {
        /** The Ctrl+Enter handlers that are subscribed right now */
        let ctrlEnterHandlers: Array<Parameters<typeof KeyboardShortcut.subscribe>[1]> = [];
        const pressCtrlEnter = () => act(() => ctrlEnterHandlers.at(-1)?.());

        beforeEach(() => {
            ctrlEnterHandlers = [];
            const subscribe = KeyboardShortcut.subscribe;
            jest.spyOn(KeyboardShortcut, 'subscribe').mockImplementation((...args) => {
                const [key, handler, , modifiers] = args;
                const unsubscribe = subscribe(...args);
                if (key !== CONST.KEYBOARD_SHORTCUTS.CTRL_ENTER.shortcutKey || modifiers !== CONST.KEYBOARD_SHORTCUTS.CTRL_ENTER.modifiers) {
                    return unsubscribe;
                }
                ctrlEnterHandlers.push(handler);
                return () => {
                    ctrlEnterHandlers = ctrlEnterHandlers.filter((current) => current !== handler);
                    unsubscribe();
                };
            });
        });

        it.each([
            {order: 'the button and then the shortcut', isButtonFirst: true},
            {order: 'the shortcut and then the button', isButtonFirst: false},
        ])('shows the spinner and saves once for $order', async ({isButtonFirst}) => {
            // Given the page with a new role picked
            const spinnerCase = findCase(name);
            await openPage(spinnerCase);
            const presses = [() => pressButton(spinnerCase), pressCtrlEnter];

            // When the user confirms both ways before the save has started
            stopTimers();
            for (const press of isButtonFirst ? presses : presses.reverse()) {
                press();
            }

            // Then the button spins for the shortcut too, and the role is saved once
            expect(isSpinning()).toBe(true);
            expect(mockAction).not.toHaveBeenCalled();
            await restartTimers();
            expect(mockAction).toHaveBeenCalledTimes(1);
        });

        it('ignores the shortcut for another role while the first one waits to be saved', async () => {
            // Given a member whose agent rules only allow the admin role, and that role picked
            const spinnerCase = {
                ...findCase(name),
                policyData: {ruleBotAccountID: MEMBER_ACCOUNT_ID, rules: {agentRules: {rule1: {ruleID: 'rule1', prompt: 'Flag alcohol', created: '2026-12-31 00:00:00'}}}},
                makeChange: pressText(translate('workspace.common.roleName', CONST.POLICY.ROLE.ADMIN)),
            };
            await openPage(spinnerCase);

            // When the user saves, and confirms a role that the agent can't have before the save has started
            stopTimers();
            pressButton(spinnerCase);
            fireEvent.press(screen.getByText(translate('workspace.common.roleName', CONST.POLICY.ROLE.AUDITOR)));
            pressCtrlEnter();
            expect(mockAction).not.toHaveBeenCalled();
            await restartTimers();

            // Then the first role is saved and no warning opens over the page that is closing
            expect(mockAction).toHaveBeenCalledTimes(1);
            expect(mockShowConfirmModal).not.toHaveBeenCalled();
        });
    });
});

import {act, render} from '@testing-library/react-native';

import ApproverSelectionList from '@components/ApproverSelectionList';
import ComposeProviders from '@components/ComposeProviders';
import {CurrentUserPersonalDetailsProvider} from '@components/CurrentUserPersonalDetailsProvider';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';

import usePersonalDetailSearchSelector from '@hooks/usePersonalDetailSearchSelector';

import {setApprovalWorkflowPendingInviteMembers} from '@libs/actions/Workflow';
import Navigation from '@libs/Navigation/Navigation';
import type {OptionData} from '@libs/PersonalDetailOptionsListUtils/types';
import {buildApprovalWorkflowRules, INITIAL_APPROVAL_WORKFLOW} from '@libs/WorkflowUtils';

import DynamicWorkspaceWorkflowsApprovalsExpensesFromPage from '@pages/workspace/workflows/approvals/DynamicWorkspaceWorkflowsApprovalsExpensesFromPage';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Policy} from '@src/types/onyx';
import type {ApprovalWorkflowOnyx} from '@src/types/onyx/ApprovalWorkflow';
import type {PolicyEmployeeList} from '@src/types/onyx/PolicyEmployee';

import type * as ReactNavigationNative from '@react-navigation/native';
import type {PropsWithChildren} from 'react';
import type {ValueOf} from 'type-fest';

import {useFocusEffect} from '@react-navigation/native';
import React from 'react';
import Onyx from 'react-native-onyx';

import type * as MockUseConfirmModalUtil from '../utils/mockUseConfirmModal';

import createMock from '../utils/createMock';
import getOnyxValue from '../utils/getOnyxValue';
import {getShowConfirmModalOption, MockModalActions, mockShowConfirmModal, resetMockConfirmModal, resolveShowConfirmModal} from '../utils/mockUseConfirmModal';
import {translateLocal} from '../utils/TestHelper';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

const POLICY_ID = 'workflow-expenses-from-test-policy';
const ADMIN_EMAIL = 'admin@example.com';
const ADMIN_ACCOUNT_ID = 1;
const NEW_MEMBER_EMAIL = 'new@example.com';
const STAFF_EMAILS = ['guide@team.expensify.com', 'staff@expensify.com'];
const BOB_EMAIL = 'bob@example.com';
const CAROL_EMAIL = 'carol@example.com';
const INVITEE_EMAIL = 'invitee@example.com';
const INVITEE_ACCOUNT_ID = 4;
const DAVE_EMAIL = 'dave@example.com';
const EVE_EMAIL = 'eve@example.com';
// A phone member is keyed in the workspace by its SMS login, but a workflow can hold the number as it was typed.
const PHONE_NUMBER = '+12025550123';
const PHONE_SMS_LOGIN = `${PHONE_NUMBER}${CONST.SMS.DOMAIN}`;

jest.mock('@react-navigation/native', () => ({
    ...jest.requireActual<typeof ReactNavigationNative>('@react-navigation/native'),
    useFocusEffect: jest.fn(),
}));

jest.mock('@libs/Navigation/Navigation', () => ({
    goBack: jest.fn(),
    navigate: jest.fn(),
    getActiveRoute: jest.fn(() => ''),
    getActiveRouteWithoutParams: jest.fn(() => ''),
    isNavigationReady: jest.fn(() => Promise.resolve()),
}));

jest.mock('@hooks/useConfirmModal', () => {
    const {default: mockUseConfirmModal} = jest.requireActual<typeof MockUseConfirmModalUtil>('../utils/mockUseConfirmModal');
    return mockUseConfirmModal;
});

jest.mock('@components/Modal/Global/ModalContext', () => {
    const {createMockModalContextModule} = jest.requireActual<typeof MockUseConfirmModalUtil>('../utils/mockUseConfirmModal');
    return createMockModalContextModule();
});

// The tests select members through the callback the page hands the list, so the list itself renders nothing.
jest.mock('@components/ApproverSelectionList', () => jest.fn(() => null));
jest.mock('@pages/workspace/AccessOrNotFoundWrapper', () => jest.fn(({children}: PropsWithChildren) => children));
jest.mock('@hooks/usePersonalDetailSearchSelector', () => jest.fn());

function buildSearchSelector(debouncedSearchTerm = '', personalDetails: OptionData[] = [], userToInvite: OptionData | null = null): ReturnType<typeof usePersonalDetailSearchSelector> {
    return {
        setSearchTerm: jest.fn(),
        searchTerm: debouncedSearchTerm,
        debouncedSearchTerm,
        availableOptions: {selectedOptions: [], recentOptions: [], personalDetails, userToInvite, extraOptions: [], currentUserOption: null},
        selectedOptions: [],
        selectedNonExistingOptions: [],
        totalOptionsCount: 0,
        toggleSelection: jest.fn(),
        resetSelection: jest.fn(),
        areOptionsInitialized: true,
    };
}

function buildPolicy(): Policy {
    const employeeList: PolicyEmployeeList = {};
    for (const email of [ADMIN_EMAIL, BOB_EMAIL, CAROL_EMAIL]) {
        employeeList[email] = {email, submitsTo: ADMIN_EMAIL, role: email === ADMIN_EMAIL ? CONST.POLICY.ROLE.ADMIN : CONST.POLICY.ROLE.USER};
    }
    return {
        id: POLICY_ID,
        name: 'Test Workspace',
        type: CONST.POLICY.TYPE.CORPORATE,
        role: CONST.POLICY.ROLE.ADMIN,
        owner: ADMIN_EMAIL,
        approver: ADMIN_EMAIL,
        employeeList,
        areWorkflowsEnabled: true,
        outputCurrency: 'USD',
    } as Policy;
}

async function addPhoneMemberToWorkspace() {
    await act(async () => {
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, {
            employeeList: {[PHONE_SMS_LOGIN]: {email: PHONE_SMS_LOGIN, submitsTo: ADMIN_EMAIL, role: CONST.POLICY.ROLE.USER}},
        });
    });
}

function getPage() {
    return (
        <ComposeProviders components={[OnyxListItemProvider, CurrentUserPersonalDetailsProvider, LocaleContextProvider]}>
            <DynamicWorkspaceWorkflowsApprovalsExpensesFromPage
                // @ts-expect-error - the page only reads route.params
                route={{params: {policyID: POLICY_ID}}}
            />
        </ComposeProviders>
    );
}

async function renderPage(action: ValueOf<typeof CONST.APPROVAL_WORKFLOW.ACTION>, memberEmails: string[], overrides: Partial<ApprovalWorkflowOnyx> = {}) {
    await act(async () => {
        await Onyx.set(ONYXKEYS.APPROVAL_WORKFLOW, {...INITIAL_APPROVAL_WORKFLOW, action, members: memberEmails.map((email) => ({email, displayName: email})), ...overrides});
    });
    const rendered = render(getPage());
    await waitForBatchedUpdatesWithAct();
    return rendered;
}

async function showInviteeOption(page: ReturnType<typeof render>) {
    const searchSelector = buildSearchSelector();
    jest.mocked(usePersonalDetailSearchSelector).mockReturnValue({
        ...searchSelector,
        debouncedSearchTerm: INVITEE_EMAIL,
        availableOptions: {
            ...searchSelector.availableOptions,
            userToInvite: {
                keyForList: INVITEE_EMAIL,
                login: INVITEE_EMAIL,
                text: 'Invited member',
                accountID: INVITEE_ACCOUNT_ID,
                icons: [{source: 'avatar', id: INVITEE_ACCOUNT_ID, type: CONST.ICON_TYPE_AVATAR}],
            },
        },
    });
    page.rerender(getPage());
    await waitForBatchedUpdatesWithAct();
}

/** Selects a member the way ApproverSelectionList does: by handing back the current selection plus that member. */
async function selectMember(email: string) {
    const listProps = jest.mocked(ApproverSelectionList).mock.lastCall?.[0];
    const member = listProps?.allApprovers.find((approver) => approver.login === email);
    if (!listProps || !member) {
        throw new Error(`${email} is not in the member list`);
    }
    const selectedMembers = listProps.allApprovers.filter((approver) => approver.isSelected);
    await act(async () => {
        listProps.onSelectApprover?.([...selectedMembers, {...member, isSelected: true}]);
    });
    await waitForBatchedUpdatesWithAct();
}

/** The rows the page hands the list, in order, with whether each one is selected. */
function getListedMembers() {
    return jest.mocked(ApproverSelectionList).mock.lastCall?.[0].allApprovers.map((approver) => ({login: approver.login, isSelected: approver.isSelected}));
}

async function getWorkflowMemberEmails() {
    const approvalWorkflow = await getOnyxValue(ONYXKEYS.APPROVAL_WORKFLOW);
    return approvalWorkflow?.members.map((member) => member.email);
}

function getSelectedMemberEmails() {
    return jest
        .mocked(ApproverSelectionList)
        .mock.lastCall?.[0].allApprovers.filter((member) => member.isSelected)
        .map((member) => member.login);
}

async function pressSave() {
    const footer = jest.mocked(ApproverSelectionList).mock.lastCall?.[0].footerContent;
    if (!React.isValidElement<{onSubmit: () => void}>(footer)) {
        throw new Error('Missing Save button');
    }
    await act(async () => footer.props.onSubmit());
    await waitForBatchedUpdatesWithAct();
}

describe('DynamicWorkspaceWorkflowsApprovalsExpensesFromPage', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        resetMockConfirmModal();
        jest.mocked(usePersonalDetailSearchSelector).mockReturnValue(buildSearchSelector());
        jest.mocked(Navigation.goBack).mockClear();
        jest.mocked(Navigation.navigate).mockClear();
        jest.mocked(ApproverSelectionList).mockClear();
        await act(async () => {
            await Onyx.clear();
            await Onyx.set(ONYXKEYS.HAS_LOADED_APP, true);
            await Onyx.set(ONYXKEYS.IS_LOADING_REPORT_DATA, false);
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, buildPolicy());
            await Onyx.merge(ONYXKEYS.SESSION, {email: ADMIN_EMAIL, accountID: 1});
            await Onyx.set(ONYXKEYS.PERSONAL_DETAILS_LIST, {[ADMIN_ACCOUNT_ID]: {accountID: ADMIN_ACCOUNT_ID, login: ADMIN_EMAIL}});
        });
        await waitForBatchedUpdatesWithAct();
    });

    it('hides both staff domains from new candidates but preserves selected staff', async () => {
        // Given a customer workspace with staff members, one already selected in the workflow
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, {
                employeeList: Object.fromEntries(STAFF_EMAILS.map((email) => [email, {email}])),
            });
        });

        // When editing the workflow
        await renderPage(CONST.APPROVAL_WORKFLOW.ACTION.EDIT, [STAFF_EMAILS[0]]);

        // Then the existing selection remains, while unselected staff cannot be added
        const options = jest.mocked(ApproverSelectionList).mock.lastCall?.[0].allApprovers ?? [];
        expect(options.find((option) => option.login === STAFF_EMAILS[0])?.isSelected).toBe(true);
        expect(options.some((option) => option.login === STAFF_EMAILS[1])).toBe(false);
        expect(options.some((option) => option.login === BOB_EMAIL)).toBe(true);
    });

    it.each(['owner', 'viewer'])('shows staff when the %s is Expensify staff', async (staffRole) => {
        // Given staff members and a staff owner or viewer, for whom the visibility exception applies
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, {
                ...(staffRole === 'owner' ? {owner: STAFF_EMAILS[0]} : {}),
                employeeList: Object.fromEntries(STAFF_EMAILS.map((email) => [email, {email}])),
            });
            if (staffRole === 'viewer') {
                await Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, {[ADMIN_ACCOUNT_ID]: {login: STAFF_EMAILS[0]}});
            }
        });

        // When opening the member picker
        await renderPage(CONST.APPROVAL_WORKFLOW.ACTION.CREATE, []);

        // Then both staff domains remain available
        const logins = jest.mocked(ApproverSelectionList).mock.lastCall?.[0].allApprovers.map((option) => option.login);
        expect(logins).toEqual(expect.arrayContaining(STAFF_EMAILS));
    });

    it.each(STAFF_EMAILS)('filters staff contacts and typed invitations for %s without blocking ordinary invites', async (email) => {
        // Given search results that include staff and a customer contact, plus a typed staff invitation
        const searchResult = buildSearchSelector();
        jest.mocked(usePersonalDetailSearchSelector).mockReturnValue({
            ...searchResult,
            debouncedSearchTerm: email,
            availableOptions: {
                ...searchResult.availableOptions,
                personalDetails: [email, 'invite@example.com'].map((login, index) => ({login, text: login, keyForList: login, accountID: index + 10})),
                userToInvite: {login: email, text: email, keyForList: email, accountID: 20},
            },
        });

        // When opening the picker with those results
        await renderPage(CONST.APPROVAL_WORKFLOW.ACTION.CREATE, []);

        // Then staff cannot enter through either search path, but the ordinary contact can
        const logins = jest.mocked(ApproverSelectionList).mock.lastCall?.[0].allApprovers.map((option) => option.login);
        expect(logins).not.toContain(email);
        expect(logins).toContain('invite@example.com');
    });

    it('updates live candidates for new members and pending deletions', async () => {
        // Given an open picker
        await renderPage(CONST.APPROVAL_WORKFLOW.ACTION.CREATE, []);

        // When a member is invited and another is removed while the picker is open
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, {
                employeeList: {
                    [NEW_MEMBER_EMAIL]: {email: NEW_MEMBER_EMAIL},
                    [BOB_EMAIL]: {pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE},
                    [STAFF_EMAILS[0]]: {email: STAFF_EMAILS[0]},
                },
            });
        });
        await waitForBatchedUpdatesWithAct();

        // Then the new customer appears immediately, without reviving removed members or hidden staff
        const logins = jest.mocked(ApproverSelectionList).mock.lastCall?.[0].allApprovers.map((option) => option.login);
        expect(logins).toContain(NEW_MEMBER_EMAIL);
        expect(logins).not.toContain(BOB_EMAIL);
        expect(logins).not.toContain(STAFF_EMAILS[0]);
    });

    it('shows the empty state when only hidden staff are eligible', async () => {
        // Given a customer workspace with no visible employees
        await act(async () => {
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, {
                ...buildPolicy(),
                employeeList: Object.fromEntries(STAFF_EMAILS.map((email) => [email, {email}])),
            });
        });

        // When opening a new workflow
        await renderPage(CONST.APPROVAL_WORKFLOW.ACTION.CREATE, []);

        // Then hidden staff do not prevent the empty state
        expect(jest.mocked(ApproverSelectionList).mock.lastCall?.[0].shouldShowListEmptyContent).toBe(true);
        await pressSave();
        expect(Navigation.goBack).toHaveBeenCalledTimes(1);
        expect(Navigation.navigate).not.toHaveBeenCalled();
    });

    it.each(['typed invitation', 'contact'])('stages a selected %s when all workspace employees are hidden staff', async (inviteSource) => {
        // Given no visible employees and an ordinary non-member returned by search
        await act(async () => {
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, {
                ...buildPolicy(),
                employeeList: Object.fromEntries(STAFF_EMAILS.map((email) => [email, {email}])),
            });
        });
        const invitee: OptionData = {
            keyForList: INVITEE_EMAIL,
            login: INVITEE_EMAIL,
            text: INVITEE_EMAIL,
            accountID: INVITEE_ACCOUNT_ID,
            icons: [{source: 'avatar', id: INVITEE_ACCOUNT_ID, type: CONST.ICON_TYPE_AVATAR}],
        };
        jest.mocked(usePersonalDetailSearchSelector).mockReturnValue(
            buildSearchSelector(INVITEE_EMAIL, inviteSource === 'contact' ? [invitee] : [], inviteSource === 'typed invitation' ? invitee : null),
        );
        await renderPage(CONST.APPROVAL_WORKFLOW.ACTION.CREATE, [], {isInitialFlow: true});
        expect(jest.mocked(ApproverSelectionList).mock.lastCall?.[0].shouldShowListEmptyContent).toBe(true);

        // When selecting the only invitee, removing them, and selecting them again
        await selectMember(INVITEE_EMAIL);
        expect(jest.mocked(ApproverSelectionList).mock.lastCall?.[0].shouldShowListEmptyContent).toBe(false);
        await act(async () => {
            jest.mocked(ApproverSelectionList).mock.lastCall?.[0].onSelectApprover?.([]);
        });
        await waitForBatchedUpdatesWithAct();
        expect(jest.mocked(ApproverSelectionList).mock.lastCall?.[0].shouldShowListEmptyContent).toBe(true);
        await selectMember(INVITEE_EMAIL);
        await pressSave();

        // Then submission opens invitations and stages the invitee instead of closing the picker
        expect(Navigation.goBack).not.toHaveBeenCalled();
        expect(Navigation.navigate).toHaveBeenCalledTimes(1);
        const workflow = await getOnyxValue(ONYXKEYS.APPROVAL_WORKFLOW);
        expect(workflow?.pendingInviteMembers?.map((member) => member.email)).toEqual([INVITEE_EMAIL]);
        await expect(getOnyxValue(`${ONYXKEYS.COLLECTION.WORKSPACE_INVITE_MEMBERS_DRAFT}${POLICY_ID}`)).resolves.toEqual({[INVITEE_EMAIL]: INVITEE_ACCOUNT_ID});
    });

    it('warns before moving everyone into a new workflow and adds the last member once confirmed', async () => {
        // Given a new workflow that already has every workspace member except Carol
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, {employeeList: {[STAFF_EMAILS[0]]: {email: STAFF_EMAILS[0]}}});
        });
        await renderPage(CONST.APPROVAL_WORKFLOW.ACTION.CREATE, [ADMIN_EMAIL, BOB_EMAIL]);

        // When the admin selects Carol, the last member left
        await selectMember(CAROL_EMAIL);

        // Then the admin is warned that every other workflow will be deleted, and Carol is not added until they confirm
        expect(mockShowConfirmModal).toHaveBeenCalledTimes(1);
        expect(getShowConfirmModalOption('title')).toBe(translateLocal('workflowsExpensesFromPage.moveEveryoneToThisWorkflowTitle'));
        expect(getShowConfirmModalOption('prompt')).toBe(translateLocal('workflowsExpensesFromPage.moveEveryoneToThisWorkflowPrompt'));
        expect(await getWorkflowMemberEmails()).toEqual([ADMIN_EMAIL, BOB_EMAIL]);

        // When the admin confirms
        resolveShowConfirmModal({action: MockModalActions.CONFIRM});
        await waitForBatchedUpdatesWithAct();

        // Then everyone is selected locally, without changing the parent before Next
        expect(getSelectedMemberEmails()).toEqual([ADMIN_EMAIL, BOB_EMAIL, CAROL_EMAIL]);
        expect(await getWorkflowMemberEmails()).toEqual([ADMIN_EMAIL, BOB_EMAIL]);
    });

    it('leaves the last member out of the new workflow when the admin cancels the warning', async () => {
        // Given a new workflow that already has every workspace member except Carol
        await renderPage(CONST.APPROVAL_WORKFLOW.ACTION.CREATE, [ADMIN_EMAIL, BOB_EMAIL]);

        // When the admin selects Carol and then cancels the warning
        await selectMember(CAROL_EMAIL);
        resolveShowConfirmModal({action: MockModalActions.CLOSE});
        await waitForBatchedUpdatesWithAct();

        // Then Carol stays out of the new workflow, so the existing workflows are kept
        expect(await getWorkflowMemberEmails()).toEqual([ADMIN_EMAIL, BOB_EMAIL]);
    });

    it('does not warn while other members are still unselected', async () => {
        // Given a new workflow with only the admin in it
        await renderPage(CONST.APPROVAL_WORKFLOW.ACTION.CREATE, [ADMIN_EMAIL]);

        // When the admin selects Bob, leaving Carol out
        await selectMember(BOB_EMAIL);

        // Then Bob is selected locally without a warning, while the parent remains unchanged
        expect(mockShowConfirmModal).not.toHaveBeenCalled();
        expect(getSelectedMemberEmails()).toEqual([ADMIN_EMAIL, BOB_EMAIL]);
        expect(await getWorkflowMemberEmails()).toEqual([ADMIN_EMAIL]);
    });

    it('warns before moving everyone into an existing workflow and adds the last member once confirmed', async () => {
        // Given an existing workflow being edited that has every workspace member except Carol
        await renderPage(CONST.APPROVAL_WORKFLOW.ACTION.EDIT, [ADMIN_EMAIL, BOB_EMAIL]);

        // When the admin selects Carol, the last member left
        await selectMember(CAROL_EMAIL);

        // Then the admin gets the same warning as when creating a workflow, and Carol is not added until they confirm
        expect(mockShowConfirmModal).toHaveBeenCalledTimes(1);
        expect(getShowConfirmModalOption('title')).toBe(translateLocal('workflowsExpensesFromPage.moveEveryoneToThisWorkflowTitle'));
        expect(getShowConfirmModalOption('prompt')).toBe(translateLocal('workflowsExpensesFromPage.moveEveryoneToThisWorkflowPrompt'));
        expect(await getWorkflowMemberEmails()).toEqual([ADMIN_EMAIL, BOB_EMAIL]);

        // When the admin confirms
        resolveShowConfirmModal({action: MockModalActions.CONFIRM});
        await waitForBatchedUpdatesWithAct();

        // Then everyone is selected locally, without changing the parent before Save
        expect(getSelectedMemberEmails()).toEqual([ADMIN_EMAIL, BOB_EMAIL, CAROL_EMAIL]);
        expect(await getWorkflowMemberEmails()).toEqual([ADMIN_EMAIL, BOB_EMAIL]);
    });

    it.each(['header Back', 'route removal'])('discards tentative additions and removals on %s', async (exit) => {
        // Given an existing workflow with the admin selected
        const {unmount} = await renderPage(CONST.APPROVAL_WORKFLOW.ACTION.EDIT, [ADMIN_EMAIL]);

        // When the admin replaces their selection with Bob and leaves without Save
        await selectMember(BOB_EMAIL);
        const listProps = jest.mocked(ApproverSelectionList).mock.lastCall?.[0];
        await act(async () => {
            listProps?.onSelectApprover?.(listProps.allApprovers.filter((member) => member.login === BOB_EMAIL));
        });
        expect(getSelectedMemberEmails()).toEqual([BOB_EMAIL]);
        if (exit === 'header Back') {
            await act(async () => jest.mocked(ApproverSelectionList).mock.lastCall?.[0].onBackButtonPress?.());
        }
        unmount();
        await waitForBatchedUpdatesWithAct();

        // Then the canceled selection never changes the parent draft
        expect(await getWorkflowMemberEmails()).toEqual([ADMIN_EMAIL]);
    });

    it('retains an accepted selection when the picker is reopened and canceled', async () => {
        // Given a nested picker where the admin adds Bob
        const firstPage = await renderPage(CONST.APPROVAL_WORKFLOW.ACTION.EDIT, [ADMIN_EMAIL]);
        await selectMember(BOB_EMAIL);

        // When Save accepts the selection, then a reopened picker removes Bob without saving
        await pressSave();
        expect(await getWorkflowMemberEmails()).toEqual([ADMIN_EMAIL, BOB_EMAIL]);
        firstPage.unmount();
        render(getPage());
        await waitForBatchedUpdatesWithAct();
        const listProps = jest.mocked(ApproverSelectionList).mock.lastCall?.[0];
        await act(async () => {
            listProps?.onSelectApprover?.(listProps.allApprovers.filter((member) => member.login === ADMIN_EMAIL));
        });
        await act(async () => jest.mocked(ApproverSelectionList).mock.lastCall?.[0].onBackButtonPress?.());

        // Then the previous Save is retained, not replaced by either the original or the canceled selection
        expect(await getWorkflowMemberEmails()).toEqual([ADMIN_EMAIL, BOB_EMAIL]);
    });

    it('stages invitees separately and keeps tentative selections when invitations are canceled', async () => {
        // Given an existing workflow and a non-member returned by search
        const page = await renderPage(CONST.APPROVAL_WORKFLOW.ACTION.EDIT, [ADMIN_EMAIL]);
        await showInviteeOption(page);

        // When the admin selects the invitee and personal details update
        await selectMember(INVITEE_EMAIL);
        await act(async () => {
            await Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, {[INVITEE_ACCOUNT_ID]: {accountID: INVITEE_ACCOUNT_ID, login: INVITEE_EMAIL, displayName: 'Updated name'}});
        });

        // Then tentative invitees survive without changing either shared draft
        expect(getSelectedMemberEmails()).toEqual([ADMIN_EMAIL, INVITEE_EMAIL]);
        expect(await getWorkflowMemberEmails()).toEqual([ADMIN_EMAIL]);
        await expect(getOnyxValue(`${ONYXKEYS.COLLECTION.WORKSPACE_INVITE_MEMBERS_DRAFT}${POLICY_ID}`)).resolves.toBeUndefined();

        // When Save opens invitations, then the admin leaves the picker for that screen
        await pressSave();
        expect(Navigation.navigate).toHaveBeenCalled();
        expect(await getWorkflowMemberEmails()).toEqual([ADMIN_EMAIL]);
        const stagedWorkflow = await getOnyxValue(ONYXKEYS.APPROVAL_WORKFLOW);
        expect(stagedWorkflow?.pendingInviteMembers?.map((member) => member.email)).toEqual([ADMIN_EMAIL, INVITEE_EMAIL]);
        await expect(getOnyxValue(`${ONYXKEYS.COLLECTION.WORKSPACE_INVITE_MEMBERS_DRAFT}${POLICY_ID}`)).resolves.toEqual({[INVITEE_EMAIL]: INVITEE_ACCOUNT_ID});

        // When leaving invitation confirmation discards its candidate selection
        await act(async () => setApprovalWorkflowPendingInviteMembers(null));
        await waitForBatchedUpdatesWithAct();

        // Then the parent remains unchanged and the picker still has the tentative selection
        expect(await getWorkflowMemberEmails()).toEqual([ADMIN_EMAIL]);
        expect(getSelectedMemberEmails()).toEqual([ADMIN_EMAIL, INVITEE_EMAIL]);
        page.unmount();
        await waitForBatchedUpdatesWithAct();
        expect(await getWorkflowMemberEmails()).toEqual([ADMIN_EMAIL]);
    });

    it.each([false, true])('keeps cleanup with the invitation screen until the picker regains focus (fast edit: %s)', async (isFastEdit) => {
        // Given a standalone picker that has handed off to invitation confirmation
        const action = isFastEdit ? CONST.APPROVAL_WORKFLOW.ACTION.EDIT : CONST.APPROVAL_WORKFLOW.ACTION.CREATE;
        const page = await renderPage(action, [ADMIN_EMAIL], {isFastEdit, isInitialFlow: !isFastEdit});
        await showInviteeOption(page);
        await selectMember(INVITEE_EMAIL);
        await pressSave();

        // When successful submission clears candidates while the picker stays blurred, then the picker unmounts
        await act(async () => setApprovalWorkflowPendingInviteMembers(null));
        await waitForBatchedUpdatesWithAct();
        page.unmount();
        await waitForBatchedUpdatesWithAct();

        // Then picker cleanup cannot erase the draft owned by the next step or a deferred fast-edit save
        expect(await getWorkflowMemberEmails()).toEqual([ADMIN_EMAIL]);
        await expect(getOnyxValue(`${ONYXKEYS.COLLECTION.WORKSPACE_INVITE_MEMBERS_DRAFT}${POLICY_ID}`)).resolves.toEqual({[INVITEE_EMAIL]: INVITEE_ACCOUNT_ID});
    });

    it.each([false, true])('discards a canceled standalone flow after invitation returns focus (fast edit: %s)', async (isFastEdit) => {
        // Given a standalone picker waiting for invitation confirmation
        const action = isFastEdit ? CONST.APPROVAL_WORKFLOW.ACTION.EDIT : CONST.APPROVAL_WORKFLOW.ACTION.CREATE;
        const page = await renderPage(action, [ADMIN_EMAIL], {isFastEdit, isInitialFlow: !isFastEdit});
        await showInviteeOption(page);
        await selectMember(INVITEE_EMAIL);
        await pressSave();

        // When invitation is canceled, the picker regains focus and is then abandoned
        await act(async () => {
            setApprovalWorkflowPendingInviteMembers(null);
        });
        await waitForBatchedUpdatesWithAct();
        await act(async () => {
            jest.mocked(useFocusEffect).mock.lastCall?.[0]();
        });
        page.unmount();
        await waitForBatchedUpdatesWithAct();

        // Then the picker owns cleanup again and removes the abandoned draft
        await expect(getOnyxValue(ONYXKEYS.APPROVAL_WORKFLOW)).resolves.toBeFalsy();
        await expect(getOnyxValue(`${ONYXKEYS.COLLECTION.WORKSPACE_INVITE_MEMBERS_DRAFT}${POLICY_ID}`)).resolves.toEqual({});
    });
    it('lists each selected member once, ahead of the other workspace members in workspace order', async () => {
        // Given a workflow being edited that has Bob in it
        await renderPage(CONST.APPROVAL_WORKFLOW.ACTION.EDIT, [BOB_EMAIL]);

        // Then Bob is listed once as selected, followed by the members who are not in the workflow
        expect(getListedMembers()).toEqual([
            {login: BOB_EMAIL, isSelected: true},
            {login: ADMIN_EMAIL, isSelected: false},
            {login: CAROL_EMAIL, isSelected: false},
        ]);
    });

    it.each([
        ['as it was typed', PHONE_NUMBER],
        ['with the SMS domain', PHONE_SMS_LOGIN],
    ])('lists a selected phone member once when the workflow stores the number %s', async (_description, workflowLogin) => {
        // Given a phone member keyed by its SMS login in the workspace, and a workflow that already has that member
        await addPhoneMemberToWorkspace();
        await renderPage(CONST.APPROVAL_WORKFLOW.ACTION.EDIT, [workflowLogin]);

        // Then the phone member is listed once, as selected, and not again among the members to pick from
        expect(getListedMembers()).toEqual([
            {login: workflowLogin, isSelected: true},
            {login: ADMIN_EMAIL, isSelected: false},
            {login: BOB_EMAIL, isSelected: false},
            {login: CAROL_EMAIL, isSelected: false},
        ]);
    });

    it('leaves the workflow approvers out of the list when self-approval is prevented', async () => {
        // Given a workspace that prevents self-approval and a workflow approved by Carol
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, {preventSelfApproval: true});
        });
        await renderPage(CONST.APPROVAL_WORKFLOW.ACTION.EDIT, [BOB_EMAIL], {approvers: [{email: CAROL_EMAIL, displayName: CAROL_EMAIL}]});

        // Then Carol cannot be picked as a submitter of her own workflow
        expect(getListedMembers()).toEqual([
            {login: BOB_EMAIL, isSelected: true},
            {login: ADMIN_EMAIL, isSelected: false},
        ]);
    });

    it('warns before moving a member out of a workflow that only differs by its name', async () => {
        // Given Bob in the "Meals" workflow, which has the same approver as the edited "Travel" workflow
        const approvers = [{email: CAROL_EMAIL, displayName: CAROL_EMAIL}];
        const mealsRules = buildApprovalWorkflowRules({name: 'Meals', members: [{email: BOB_EMAIL, displayName: BOB_EMAIL}], approvers, isDefault: false});
        await act(async () => {
            await Onyx.set(ONYXKEYS.BETAS, [CONST.BETAS.MULTIPLE_APPROVERS]);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, {employeeList: {[DAVE_EMAIL]: {email: DAVE_EMAIL}}});
            for (const [index, rule] of mealsRules.entries()) {
                await Onyx.set(`${ONYXKEYS.COLLECTION.RULE}meals${index}`, {...rule, scope: CONST.RULES.SCOPE.POLICY, scopeID: POLICY_ID});
            }
        });
        await renderPage(CONST.APPROVAL_WORKFLOW.ACTION.EDIT, [ADMIN_EMAIL], {name: 'Travel', approvers, originalApprovers: approvers});

        // When the admin adds Bob to the "Travel" workflow
        await selectMember(BOB_EMAIL);

        // Then they are warned that Bob is already in another workflow
        expect(getShowConfirmModalOption('title')).toBe(translateLocal('workflowsExpensesFromPage.memberAlreadyInWorkflowTitle'));
    });

    it('adds only the search results that are not listed yet, after the workspace members', async () => {
        // Given a workflow that has the phone member in it, typed without the SMS domain
        await addPhoneMemberToWorkspace();

        // And a search that offers Eve to invite, plus results for a listed member, the phone member, Eve again and Dave
        jest.mocked(usePersonalDetailSearchSelector).mockReturnValue(
            buildSearchSelector(
                'e',
                [
                    createMock<OptionData>({login: BOB_EMAIL, text: BOB_EMAIL}),
                    createMock<OptionData>({login: PHONE_SMS_LOGIN, text: PHONE_SMS_LOGIN}),
                    createMock<OptionData>({login: EVE_EMAIL, text: EVE_EMAIL}),
                    createMock<OptionData>({login: DAVE_EMAIL, text: DAVE_EMAIL}),
                ],
                createMock<OptionData>({login: EVE_EMAIL, text: EVE_EMAIL}),
            ),
        );
        await renderPage(CONST.APPROVAL_WORKFLOW.ACTION.EDIT, [PHONE_NUMBER]);

        // Then Eve is listed once as the user to invite, Dave is added at the end, and listed members are not repeated
        expect(getListedMembers()).toEqual([
            {login: PHONE_NUMBER, isSelected: true},
            {login: ADMIN_EMAIL, isSelected: false},
            {login: BOB_EMAIL, isSelected: false},
            {login: CAROL_EMAIL, isSelected: false},
            {login: EVE_EMAIL, isSelected: false},
            {login: DAVE_EMAIL, isSelected: false},
        ]);
    });
});

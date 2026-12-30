/** Covers the Save step of the category approver, tag approver, member travel access and inline member role pickers. */
import {act, render} from '@testing-library/react-native';

import WorkspaceMemberRolePickerModal from '@components/WorkspaceMemberRolePickerModal';

import {setPolicyTagApprover} from '@libs/actions/Policy/Tag';
import {setPolicyTravelMemberAccess} from '@libs/actions/Policy/Travel';
import Navigation from '@libs/Navigation/Navigation';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import type {SettingsNavigatorParamList} from '@libs/Navigation/types';

import DynamicCategoryApproverPage from '@pages/workspace/categories/DynamicCategoryApproverPage';
import WorkspaceMemberTravelSettingPage from '@pages/workspace/members/WorkspaceMemberTravelSettingPage';
import DynamicTagApproverPage from '@pages/workspace/tags/DynamicTagApproverPage';

import {setPolicyCategoryApprover} from '@userActions/Policy/Category';

import CONST from '@src/CONST';
import SCREENS from '@src/SCREENS';
import type {Policy} from '@src/types/onyx';

import React from 'react';

import createMock from '../../../utils/createMock';

const POLICY_ID = 'policy1';
const CATEGORY = 'Travel';
const TAG = 'Alpha';
const SAVED_APPROVER = 'saved@example.com';
const NEW_APPROVER = 'new@example.com';
const MEMBER_LOGIN = 'member@example.com';
const MEMBER_ACCOUNT_ID = 42;

type Option = {keyForList: string; isSelected: boolean};
type ListProps = {data: Option[]; onSelectRow: (option: Option) => void; confirmButtonOptions?: {onConfirm: () => void; isDisabled: boolean}; addBottomSafeAreaPadding?: boolean};
type MembersListProps = {selectedApprover: string; setApprover: (email: string) => void; shouldRequireConfirmation?: boolean; shouldAllowClearing?: boolean};
type CategoryPageProps = PlatformStackScreenProps<SettingsNavigatorParamList, typeof SCREENS.WORKSPACE.DYNAMIC_CATEGORY_APPROVER>;
type TagPageProps = PlatformStackScreenProps<SettingsNavigatorParamList, typeof SCREENS.WORKSPACE.DYNAMIC_TAG_APPROVER>;
type TravelPageProps = React.ComponentProps<typeof WorkspaceMemberTravelSettingPage>;

const mockSelectionList = jest.fn<null, [ListProps]>(() => null);
const mockMembersList = jest.fn<null, [MembersListProps]>(() => null);
const mockPolicy = {
    id: 'policy1',
    rules: {approvalRules: [{id: 'rule1', approver: 'saved@example.com', applyWhen: [{condition: 'matches', field: 'category', value: 'Travel'}]}]},
};

jest.mock('@components/SelectionList', () => (props: ListProps) => mockSelectionList(props));
jest.mock('@components/SelectionList/ListItem/SingleSelectListItem', () => () => null);
jest.mock('@components/WorkspaceMembersSelectionList', () => (props: MembersListProps) => mockMembersList(props));
jest.mock(
    '@components/ScreenWrapper',
    () =>
        ({children}: {children: React.ReactNode}) =>
            children,
);
jest.mock(
    '@pages/workspace/AccessOrNotFoundWrapper',
    () =>
        ({children}: {children: React.ReactNode}) =>
            children,
);
jest.mock(
    '@components/PopoverWithMeasuredContent',
    () =>
        ({children}: {children: React.ReactNode}) =>
            children,
);
jest.mock('@pages/workspace/withPolicyAndFullscreenLoading', () => (Component: React.ComponentType<Record<string, unknown>>) => (props: Record<string, unknown>) => (
    <Component
        {...props}
        policy={mockPolicy}
    />
));
jest.mock('@components/Header/composed/HeaderWithBackButtonAndTitle', () => () => null);
jest.mock('@components/Header', () => Object.assign(() => null, {BackButton: () => null, Title: () => null}));
jest.mock('@components/WorkspaceMemberRoleList', () => ({
    getAssignableWorkspaceMemberRoleItems: (_translate: unknown, currentRole: string) =>
        ['admin', 'user'].map((role) => ({value: role, text: role, alternateText: '', keyForList: role, isSelected: role === currentRole})),
}));
jest.mock('@hooks/usePolicy', () => () => mockPolicy);
jest.mock('@hooks/useDynamicBackPath', () => () => 'back-path');
jest.mock('@hooks/useLocalize', () => () => ({translate: (key: string) => key}));
jest.mock('@hooks/usePermissions', () => () => ({isBetaEnabled: () => true}));
jest.mock('@hooks/usePersonalDetails', () => ({usePersonalDetail: () => ['member@example.com']}));
jest.mock('@hooks/useCurrentUserPersonalDetails', () => () => ({login: 'admin@example.com'}));
jest.mock('@libs/PolicyUtils', () => ({
    getTagApproverRule: () => ({approver: 'saved@example.com'}),
    canChangeMemberTravelAccess: () => true,
    canMemberUseTravel: () => true,
}));
jest.mock('@libs/WorkArrangementUtils', () => ({getMemberLoginByAccountID: () => 'member@example.com', isAccountIDGeneratedFromLogin: () => false}));
jest.mock('@userActions/Policy/Category', () => ({setPolicyCategoryApprover: jest.fn()}));
jest.mock('@libs/actions/Policy/Tag', () => ({setPolicyTagApprover: jest.fn()}));
jest.mock('@libs/actions/Policy/Travel', () => ({setPolicyTravelMemberAccess: jest.fn()}));
jest.mock('@libs/Navigation/Navigation', () => ({navigate: jest.fn(), goBack: jest.fn(), setNavigationActionToMicrotaskQueue: jest.fn()}));

function getList() {
    const props = mockSelectionList.mock.lastCall?.[0];
    if (!props) {
        throw new Error('List not mounted');
    }
    return props;
}

function pick(key: string) {
    const option = getList().data.find((item) => item.keyForList === key);
    if (!option) {
        throw new Error(`Option ${key} not found`);
    }
    act(() => getList().onSelectRow(option));
}

function getMembersList() {
    const props = mockMembersList.mock.lastCall?.[0];
    if (!props) {
        throw new Error('Members list not mounted');
    }
    return props;
}

function renderCategoryPage() {
    const name = SCREENS.WORKSPACE.DYNAMIC_CATEGORY_APPROVER;
    render(
        <DynamicCategoryApproverPage
            navigation={createMock<CategoryPageProps['navigation']>({})}
            route={{key: name, name, params: {policyID: POLICY_ID, categoryName: CATEGORY}}}
        />,
    );
}

function renderTagPage() {
    const name = SCREENS.WORKSPACE.DYNAMIC_TAG_APPROVER;
    render(
        <DynamicTagApproverPage
            navigation={createMock<TagPageProps['navigation']>({})}
            route={createMock<TagPageProps['route']>({key: name, name, params: {policyID: POLICY_ID, tagName: TAG}})}
        />,
    );
}

function renderTravelPage() {
    const name = SCREENS.WORKSPACE.MEMBER_TRAVEL_ACCESS;
    render(
        <WorkspaceMemberTravelSettingPage
            navigation={createMock<TravelPageProps['navigation']>({})}
            route={createMock<TravelPageProps['route']>({key: name, name, params: {policyID: POLICY_ID, accountID: String(MEMBER_ACCOUNT_ID)}})}
        />,
    );
}

describe('approver and member pickers with a Save step', () => {
    beforeEach(() => {
        jest.clearAllMocks();
    });

    it('saves the picked category approver and sends the saved approver again to clear it', () => {
        // Given the category approver page of a category whose rule already has an approver
        renderCategoryPage();

        // Then the members list is asked to wait for Save and to allow clearing, because a category approver is optional
        expect(getMembersList().shouldRequireConfirmation).toBe(true);
        expect(getMembersList().shouldAllowClearing).toBe(true);
        expect(getMembersList().selectedApprover).toBe(SAVED_APPROVER);

        // When the list saves another member
        getMembersList().setApprover(NEW_APPROVER);

        // Then that member is sent as the approver
        expect(setPolicyCategoryApprover).toHaveBeenLastCalledWith(POLICY_ID, CATEGORY, NEW_APPROVER, mockPolicy.rules.approvalRules);

        // When the list saves an empty approver, which is how it reports that the approver was cleared
        getMembersList().setApprover('');

        // Then the saved approver is sent again, because the action removes the rule when it gets the current approver
        expect(setPolicyCategoryApprover).toHaveBeenLastCalledWith(POLICY_ID, CATEGORY, SAVED_APPROVER, mockPolicy.rules.approvalRules);
        expect(setPolicyCategoryApprover).toHaveBeenCalledTimes(2);
    });

    it('saves the picked tag approver and sends the saved approver again to clear it', () => {
        // Given the tag approver page of a tag whose rule already has an approver
        renderTagPage();

        // Then the members list is asked to wait for Save and to allow clearing, because a tag approver is optional
        expect(getMembersList().shouldRequireConfirmation).toBe(true);
        expect(getMembersList().shouldAllowClearing).toBe(true);
        expect(getMembersList().selectedApprover).toBe(SAVED_APPROVER);

        // When the list saves another member
        getMembersList().setApprover(NEW_APPROVER);

        // Then that member is sent as the approver
        expect(setPolicyTagApprover).toHaveBeenLastCalledWith(mockPolicy, TAG, NEW_APPROVER);

        // When the list saves an empty approver, which is how it reports that the approver was cleared
        getMembersList().setApprover('');

        // Then the saved approver is sent again, because the action removes the rule when it gets the current approver
        expect(setPolicyTagApprover).toHaveBeenLastCalledWith(mockPolicy, TAG, SAVED_APPROVER);
        expect(setPolicyTagApprover).toHaveBeenCalledTimes(2);
    });

    it('changes travel access only after Save and only once', () => {
        // Given the travel access page of a member who can book travel
        renderTravelPage();

        // Then Save is disabled because nothing changed, and it keeps clear of the system navigation bar
        expect(getList().confirmButtonOptions?.isDisabled).toBe(true);
        expect(getList().addBottomSafeAreaPadding).toBe(true);

        // When "No" is picked
        pick('no');

        // Then the pick is only staged, so the user can still go back without changing the member
        expect(getList().data.find((item) => item.isSelected)?.keyForList).toBe('no');
        expect(getList().confirmButtonOptions?.isDisabled).toBe(false);
        expect(setPolicyTravelMemberAccess).not.toHaveBeenCalled();

        // When Save is pressed twice in a row
        act(() => {
            getList().confirmButtonOptions?.onConfirm();
            getList().confirmButtonOptions?.onConfirm();
        });

        // Then travel access is turned off once and the page closes
        expect(setPolicyTravelMemberAccess).toHaveBeenCalledTimes(1);
        expect(setPolicyTravelMemberAccess).toHaveBeenCalledWith(expect.objectContaining({id: POLICY_ID}), [{email: MEMBER_LOGIN, accountID: MEMBER_ACCOUNT_ID}], false);
        expect(Navigation.goBack).toHaveBeenCalledTimes(1);
    });

    it('changes the member role from the inline picker only after Save', () => {
        // Given the inline role picker open on an admin
        const onSelected = jest.fn();
        const onClose = jest.fn();
        render(
            <WorkspaceMemberRolePickerModal
                isVisible
                onClose={onClose}
                anchorPosition={{horizontal: 0, vertical: 0}}
                policy={createMock<Policy>(mockPolicy)}
                selectedRole={CONST.POLICY.ROLE.ADMIN}
                onSelected={onSelected}
            />,
        );

        // Then Save is disabled because the saved role is ticked
        expect(getList().data.find((item) => item.isSelected)?.keyForList).toBe(CONST.POLICY.ROLE.ADMIN);
        expect(getList().confirmButtonOptions?.isDisabled).toBe(true);

        // When another role is picked
        pick(CONST.POLICY.ROLE.USER);

        // Then the picker stays open with the role staged, so closing it discards the pick
        expect(getList().confirmButtonOptions?.isDisabled).toBe(false);
        expect(onSelected).not.toHaveBeenCalled();
        expect(onClose).not.toHaveBeenCalled();

        // When Save is pressed
        act(() => getList().confirmButtonOptions?.onConfirm());

        // Then the role is reported once and the picker closes
        expect(onSelected).toHaveBeenCalledTimes(1);
        expect(onSelected).toHaveBeenCalledWith(CONST.POLICY.ROLE.USER);
        expect(onClose).toHaveBeenCalledTimes(1);
    });

    it('does not mount the inline role list while the picker is closed', () => {
        // Given the inline role picker closed
        render(
            <WorkspaceMemberRolePickerModal
                isVisible={false}
                onClose={jest.fn()}
                anchorPosition={{horizontal: 0, vertical: 0}}
                policy={createMock<Policy>(mockPolicy)}
                selectedRole={CONST.POLICY.ROLE.ADMIN}
            />,
        );

        // Then no list is mounted, so a staged role can't survive until the picker opens again
        expect(mockSelectionList).not.toHaveBeenCalled();
    });
});

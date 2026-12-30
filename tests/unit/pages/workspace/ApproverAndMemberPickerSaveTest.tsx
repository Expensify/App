/** Covers the Save step of the category approver, tag approver, HR final approver, member travel access and inline member role pickers. */
import {act, render} from '@testing-library/react-native';

import WorkspaceMemberRolePickerModal from '@components/WorkspaceMemberRolePickerModal';

import {updateGustoFinalApprover} from '@libs/actions/connections/Gusto';
import {updateMergeFinalApprover} from '@libs/actions/connections/merge';
import {updateZenefitsFinalApprover} from '@libs/actions/connections/Zenefits';
import {setPolicyTagApprover} from '@libs/actions/Policy/Tag';
import {setPolicyTravelMemberAccess} from '@libs/actions/Policy/Travel';
import Navigation from '@libs/Navigation/Navigation';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import type {SettingsNavigatorParamList} from '@libs/Navigation/types';

import DynamicCategoryApproverPage from '@pages/workspace/categories/DynamicCategoryApproverPage';
import GustoFinalApproverPage from '@pages/workspace/hr/gusto/GustoFinalApproverPage';
import MergeHRFinalApproverPage from '@pages/workspace/hr/merge/MergeHRFinalApproverPage';
import ZenefitsFinalApproverPage from '@pages/workspace/hr/zenefits/ZenefitsFinalApproverPage';
import WorkspaceMemberTravelSettingPage from '@pages/workspace/members/WorkspaceMemberTravelSettingPage';
import MergeATSFinalApproverPage from '@pages/workspace/recruiting/approver/MergeATSFinalApproverPage';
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
type MembersListProps = {selectedApprover: string; onSave: (email: string) => void};
type TapMembersListProps = {selectedApprover: string; setApprover: (email: string) => void};
type CategoryPageProps = PlatformStackScreenProps<SettingsNavigatorParamList, typeof SCREENS.WORKSPACE.DYNAMIC_CATEGORY_APPROVER>;
type TagPageProps = PlatformStackScreenProps<SettingsNavigatorParamList, typeof SCREENS.WORKSPACE.DYNAMIC_TAG_APPROVER>;
type TravelPageProps = React.ComponentProps<typeof WorkspaceMemberTravelSettingPage>;

const mockSelectionList = jest.fn<null, [ListProps]>(() => null);
const mockMembersList = jest.fn<null, [MembersListProps]>(() => null);
const mockConfirmedMembersList = jest.fn<null, [MembersListProps]>(() => null);
const mockTapMembersList = jest.fn<null, [TapMembersListProps]>(() => null);
const mockSetDraftFinalApprover = jest.fn();
const mockPolicy = {
    id: 'policy1',
    rules: {approvalRules: [{id: 'rule1', approver: 'saved@example.com', applyWhen: [{condition: 'matches', field: 'category', value: 'Travel'}]}]},
    connections: {
        gusto: {config: {finalApprover: 'saved@example.com'}},
        zenefits: {config: {finalApprover: 'saved@example.com'}},
        // eslint-disable-next-line hosted/naming-convention -- connection name used by the backend
        merge_hris: {config: {finalApprover: 'saved@example.com'}},
    },
};

jest.mock('@components/SelectionList', () => (props: ListProps) => mockSelectionList(props));
jest.mock('@components/SelectionList/ListItem/SingleSelectListItem', () => () => null);
jest.mock('@components/WorkspaceMembersClearableSelectionList', () => (props: MembersListProps) => mockMembersList(props));
jest.mock('@components/WorkspaceMembersConfirmedSelectionList', () => (props: MembersListProps) => mockConfirmedMembersList(props));
jest.mock('@components/WorkspaceMembersSelectionList', () => (props: TapMembersListProps) => mockTapMembersList(props));
jest.mock('@pages/workspace/recruiting/approver/MergeATSApprovalDraftContext', () => ({
    useMergeATSApprovalDraftState: () => ({finalApprover: 'saved@example.com'}),
    useMergeATSApprovalDraftActions: () => ({setDraftFinalApprover: mockSetDraftFinalApprover}),
}));
jest.mock('@libs/actions/connections/Gusto', () => ({updateGustoFinalApprover: jest.fn()}));
jest.mock('@libs/actions/connections/Zenefits', () => ({updateZenefitsFinalApprover: jest.fn()}));
jest.mock('@libs/actions/connections/merge', () => ({updateMergeFinalApprover: jest.fn()}));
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

        // Then the clearable members list is shown, because a category approver is optional
        expect(getMembersList().selectedApprover).toBe(SAVED_APPROVER);

        // When the list saves another member
        getMembersList().onSave(NEW_APPROVER);

        // Then that member is sent as the approver
        expect(setPolicyCategoryApprover).toHaveBeenLastCalledWith(POLICY_ID, CATEGORY, NEW_APPROVER, mockPolicy.rules.approvalRules);

        // When the list saves an empty approver, which is how it reports that the approver was cleared
        getMembersList().onSave('');

        // Then the saved approver is sent again, because the action removes the rule when it gets the current approver
        expect(setPolicyCategoryApprover).toHaveBeenLastCalledWith(POLICY_ID, CATEGORY, SAVED_APPROVER, mockPolicy.rules.approvalRules);
        expect(setPolicyCategoryApprover).toHaveBeenCalledTimes(2);
    });

    it('saves the picked tag approver and sends the saved approver again to clear it', () => {
        // Given the tag approver page of a tag whose rule already has an approver
        renderTagPage();

        // Then the clearable members list is shown, because a tag approver is optional
        expect(getMembersList().selectedApprover).toBe(SAVED_APPROVER);

        // When the list saves another member
        getMembersList().onSave(NEW_APPROVER);

        // Then that member is sent as the approver
        expect(setPolicyTagApprover).toHaveBeenLastCalledWith(mockPolicy, TAG, NEW_APPROVER);

        // When the list saves an empty approver, which is how it reports that the approver was cleared
        getMembersList().onSave('');

        // Then the saved approver is sent again, because the action removes the rule when it gets the current approver
        expect(setPolicyTagApprover).toHaveBeenLastCalledWith(mockPolicy, TAG, SAVED_APPROVER);
        expect(setPolicyTagApprover).toHaveBeenCalledTimes(2);
    });

    it.each([
        {
            provider: 'Gusto',
            Page: GustoFinalApproverPage,
            expectSaved: () => expect(updateGustoFinalApprover).toHaveBeenCalledWith(POLICY_ID, NEW_APPROVER, SAVED_APPROVER),
            action: updateGustoFinalApprover,
        },
        {
            provider: 'Zenefits',
            Page: ZenefitsFinalApproverPage,
            expectSaved: () => expect(updateZenefitsFinalApprover).toHaveBeenCalledWith(POLICY_ID, NEW_APPROVER, SAVED_APPROVER),
            action: updateZenefitsFinalApprover,
        },
        {
            provider: 'Merge HR',
            Page: MergeHRFinalApproverPage,
            expectSaved: () => expect(updateMergeFinalApprover).toHaveBeenCalledWith(POLICY_ID, CONST.POLICY.CONNECTIONS.NAME.MERGE_HR, NEW_APPROVER, SAVED_APPROVER),
            action: updateMergeFinalApprover,
        },
    ])('updates the $provider final approver and goes back only when the Save picker saves', ({Page, expectSaved, action}) => {
        // Given the final approver page of a connected HR provider with a saved approver
        // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- the page only reads the policyID from the route
        const HRPage = Page as React.ComponentType<{route: {params: {policyID: string}}}>;
        render(<HRPage route={{params: {policyID: POLICY_ID}}} />);

        // Then the page shows the Save picker with the saved approver, not the picker that saves on tap, and nothing is saved while it is open
        const savePicker = mockConfirmedMembersList.mock.lastCall?.[0];
        expect(savePicker?.selectedApprover).toBe(SAVED_APPROVER);
        expect(mockTapMembersList).not.toHaveBeenCalled();
        expect(action).not.toHaveBeenCalled();
        expect(Navigation.setNavigationActionToMicrotaskQueue).not.toHaveBeenCalled();

        // When the Save picker saves another member
        savePicker?.onSave(NEW_APPROVER);

        // Then the provider's final approver is updated once and the page goes back
        expect(action).toHaveBeenCalledTimes(1);
        expectSaved();
        expect(Navigation.setNavigationActionToMicrotaskQueue).toHaveBeenCalledTimes(1);
    });

    it('fills the ATS final approver draft on tap, without a Save picker', () => {
        // Given the ATS final approver page, which only fills a draft that is saved later
        // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- the page only reads the policyID from the route
        const ATSPage = MergeATSFinalApproverPage as React.ComponentType<{route: {params: {policyID: string}}}>;
        render(<ATSPage route={{params: {policyID: POLICY_ID}}} />);

        // Then the page shows the picker that reports on tap
        const tapPicker = mockTapMembersList.mock.lastCall?.[0];
        expect(tapPicker?.selectedApprover).toBe(SAVED_APPROVER);
        expect(mockConfirmedMembersList).not.toHaveBeenCalled();

        // When another member is tapped
        tapPicker?.setApprover(NEW_APPROVER);

        // Then the draft gets that member and the page goes back
        expect(mockSetDraftFinalApprover).toHaveBeenCalledWith(NEW_APPROVER);
        expect(Navigation.setNavigationActionToMicrotaskQueue).toHaveBeenCalledTimes(1);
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

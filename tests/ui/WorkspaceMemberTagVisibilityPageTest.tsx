import {act, render} from '@testing-library/react-native';

import FullPageErrorView from '@components/BlockingViews/FullPageErrorView';
import SelectionList from '@components/SelectionList';
import type {ListItem} from '@components/SelectionList/types';

import useConfirmModal from '@hooks/useConfirmModal';
import useLoadPolicyTags from '@hooks/useLoadPolicyTags';
import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';
import usePermissions from '@hooks/usePermissions';

import {setPolicyMemberTagVisibility} from '@libs/actions/Policy/Tag';
import Navigation from '@libs/Navigation/Navigation';

import AccessOrNotFoundWrapper from '@pages/workspace/AccessOrNotFoundWrapper';
import WorkspaceMemberTagVisibilityPage from '@pages/workspace/members/WorkspaceMemberTagVisibilityPage';

import CONST from '@src/CONST';
import ROUTES from '@src/ROUTES';
import SCREENS from '@src/SCREENS';
import type {Policy, PolicyTagLists} from '@src/types/onyx';

import type React from 'react';
import type {PropsWithChildren} from 'react';

import {isValidElement} from 'react';

import createMock from '../utils/createMock';

const POLICY_ID = 'FE51B783319C2F40';
const ALICE_ACCOUNT_ID = 111;
const BOB_ACCOUNT_ID = 222;
const CAROL_ACCOUNT_ID = 333;
const ALICE_LOGIN = 'alice@example.com';
const BOB_LOGIN = 'bob@example.com';
const CAROL_LOGIN = 'carol@example.com';

// Department has Sales (open), Engineering (Alice and Bob) and Marketing (Alice). Project is open to everyone.
const mockPolicyTags: PolicyTagLists = {
    Department: {
        name: 'Department',
        orderWeight: 0,
        required: false,
        tags: {
            Sales: {name: 'Sales', enabled: true, visibleTo: null},
            Engineering: {name: 'Engineering', enabled: true, visibleTo: {[ALICE_ACCOUNT_ID]: true, [BOB_ACCOUNT_ID]: true}},
            Marketing: {name: 'Marketing', enabled: true, visibleTo: {[ALICE_ACCOUNT_ID]: true}},
        },
    },
    Project: {
        name: 'Project',
        orderWeight: 1,
        required: false,
        tags: {Apollo: {name: 'Apollo', enabled: true, visibleTo: null}, Gemini: {name: 'Gemini', enabled: true}},
    },
};

jest.mock('@components/ActivityIndicator', () => jest.fn(() => null));
jest.mock('@components/BlockingViews/BlockingView', () => jest.fn(() => null));
jest.mock('@components/BlockingViews/FullPageErrorView', () => jest.fn(({children, shouldShow}: PropsWithChildren<{shouldShow?: boolean}>) => (shouldShow ? null : children)));
jest.mock('@components/FormAlertWithSubmitButton', () => jest.fn(() => null));
jest.mock('@components/Header/composed/HeaderWithBackButtonAndTitle', () => jest.fn(() => null));
jest.mock('@components/ScreenWrapper', () => jest.fn(({children}: PropsWithChildren) => children));
jest.mock('@components/ScrollView', () => jest.fn(() => null));
jest.mock('@components/SelectionList', () => jest.fn(() => null));
jest.mock('@components/SelectionList/ListItem/MultiSelectListItem', () => jest.fn(() => null));
jest.mock('@hooks/useConfirmModal', () => jest.fn(() => ({showConfirmModal: jest.fn()})));
jest.mock('@hooks/useInitialSelection', () => jest.fn((initialSelection: string[]) => initialSelection));
jest.mock('@hooks/useLazyAsset', () => ({useMemoizedLazyIllustrations: jest.fn(() => ({}))}));
jest.mock('@hooks/useLoadPolicyTags', () => jest.fn());
jest.mock('@hooks/useNetwork', () => jest.fn(() => ({isOffline: false})));
jest.mock('@hooks/useLocalize', () => jest.fn(() => ({translate: (key: string) => key, localeCompare: (a: string, b: string) => a.localeCompare(b)})));
jest.mock('@hooks/useOnyx', () => jest.fn());
jest.mock('@hooks/usePermissions', () => jest.fn(() => ({isBetaEnabled: () => true})));
jest.mock('@hooks/usePersonalDetailByLogin', () => ({
    usePersonalDetailsByLogins: jest.fn(() => ({
        [ALICE_LOGIN]: {accountID: ALICE_ACCOUNT_ID, login: ALICE_LOGIN},
        [BOB_LOGIN]: {accountID: BOB_ACCOUNT_ID, login: BOB_LOGIN},
        [CAROL_LOGIN]: {accountID: CAROL_ACCOUNT_ID, login: CAROL_LOGIN},
    })),
}));
jest.mock('@hooks/usePolicyFeatureWriteAccess', () => jest.fn(() => ({canWrite: true})));
jest.mock('@hooks/useThemeStyles', () => jest.fn(() => new Proxy({}, {get: () => ({})})));
jest.mock('@libs/actions/Policy/Tag', () => ({setPolicyMemberTagVisibility: jest.fn()}));
jest.mock('@libs/Navigation/Navigation', () => ({goBack: jest.fn(), isNavigationReady: jest.fn(() => Promise.resolve())}));
jest.mock('@pages/workspace/AccessOrNotFoundWrapper', () => ({
    __esModule: true,
    default: jest.fn(({children, shouldBeBlocked}: PropsWithChildren<{shouldBeBlocked?: boolean}>) => (shouldBeBlocked ? null : children)),
}));
jest.mock('@pages/workspace/withPolicyAndFullscreenLoading', () => (Component: React.ComponentType) => Component);

type PageProps = React.ComponentProps<typeof WorkspaceMemberTagVisibilityPage> & {policy: Policy};

describe('WorkspaceMemberTagVisibilityPage', () => {
    const policy = createMock<Policy>({
        id: POLICY_ID,
        type: CONST.POLICY.TYPE.CORPORATE,
        role: CONST.POLICY.ROLE.ADMIN,
        areTagsEnabled: true,
        hasMultipleTagLists: true,
        employeeList: {
            [ALICE_LOGIN]: {email: ALICE_LOGIN},
            [BOB_LOGIN]: {email: BOB_LOGIN},
            [CAROL_LOGIN]: {email: CAROL_LOGIN},
        },
    });
    const getListProps = () => {
        const listProps = jest.mocked(SelectionList).mock.lastCall?.[0];
        if (!listProps) {
            throw new Error('The tag list was not rendered');
        }
        return listProps;
    };
    const toggle = (tagName: string) => act(() => getListProps().onSelectRow(createMock<ListItem & {value: string}>({keyForList: tagName, value: tagName})));
    const save = () => {
        const footer = getListProps().footerContent;
        if (!isValidElement<{onSubmit: () => void}>(footer)) {
            throw new Error('The save button was not rendered');
        }
        act(() => footer.props.onSubmit());
    };

    const renderPage = (accountID: number, orderWeight: number) => {
        // The HOC mock exposes the wrapped screen directly, which accepts the policy prop that the production HOC normally injects.
        // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- the test HOC mock returns the unwrapped component with its injected policy prop restored
        const UnwrappedPage = WorkspaceMemberTagVisibilityPage as React.ComponentType<PageProps>;
        const route = createMock<PageProps['route']>({
            name: SCREENS.WORKSPACE.MEMBER_DETAILS_TAG_VISIBILITY,
            params: {policyID: POLICY_ID, accountID: String(accountID), orderWeight: String(orderWeight)},
        });
        render(<UnwrappedPage {...createMock<PageProps>({policy, route})} />);
    };

    beforeEach(() => {
        jest.clearAllMocks();
        jest.mocked(useOnyx).mockReturnValue([mockPolicyTags, {status: 'loaded'}]);
        jest.mocked(useLoadPolicyTags).mockReturnValue(
            createMock<ReturnType<typeof useLoadPolicyTags>>({hasLoadedPolicyTags: true, hasFailedToLoadPolicyTags: false, retryLoadPolicyTags: jest.fn()}),
        );
    });

    it("lists the list's enabled tags and checks the ones the member can use", () => {
        // Given Carol, who can only use Sales in Department
        // When the admin opens her Department visibility
        renderPage(CAROL_ACCOUNT_ID, 0);

        // Then every Department tag is listed and only Sales is checked
        expect(getListProps().data.map((item) => item.text)).toEqual(['Engineering', 'Marketing', 'Sales']);
        expect(getListProps().selectedItems).toEqual(['Sales']);
    });

    it('checks every tag for a member who can use the whole list', () => {
        // Given Bob, who isn't restricted in Project
        // When the admin opens his Project visibility, which is separate from Department
        renderPage(BOB_ACCOUNT_ID, 1);

        // Then every Project tag is checked
        expect(getListProps().selectedItems).toEqual(['Apollo', 'Gemini']);
    });

    it('saves the checked tags for the list and goes back to member details', () => {
        // Given Carol's Department visibility
        renderPage(CAROL_ACCOUNT_ID, 0);

        // When the admin checks Marketing as well and saves
        toggle('Marketing');
        save();

        // Then the list is saved by its orderWeight with the checked tags, and the page goes back
        expect(setPolicyMemberTagVisibility).toHaveBeenCalledWith(
            POLICY_ID,
            [CAROL_ACCOUNT_ID],
            0,
            ['Sales', 'Marketing'],
            mockPolicyTags,
            [ALICE_ACCOUNT_ID, BOB_ACCOUNT_ID, CAROL_ACCOUNT_ID],
            [CAROL_LOGIN],
        );
        expect(Navigation.goBack).toHaveBeenCalledWith(ROUTES.WORKSPACE_MEMBER_DETAILS.getRoute(POLICY_ID, CAROL_ACCOUNT_ID), {shouldSkipFocusRestore: true});
    });

    it('just goes back when nothing changed', () => {
        // Given Bob's Department visibility
        renderPage(BOB_ACCOUNT_ID, 0);

        // When the admin saves without changing anything
        save();

        // Then nothing is sent, since his tags are already these
        expect(setPolicyMemberTagVisibility).not.toHaveBeenCalled();
        expect(Navigation.goBack).toHaveBeenCalled();
    });

    it('blocks saving with nothing checked', () => {
        // Given Carol's Department visibility
        const showConfirmModal = jest.fn();
        jest.mocked(useConfirmModal).mockReturnValue(createMock<ReturnType<typeof useConfirmModal>>({showConfirmModal}));
        renderPage(CAROL_ACCOUNT_ID, 0);

        // When the admin unchecks her only tag and saves
        toggle('Sales');
        save();

        // Then the "at least one tag" modal shows and nothing is saved
        expect(showConfirmModal).toHaveBeenCalledWith(expect.objectContaining({title: 'workspace.people.tagVisibilityRequiredModal.title'}));
        expect(setPolicyMemberTagVisibility).not.toHaveBeenCalled();
    });

    it('shows a retry view instead of a partial list when the tags fail to load', () => {
        // Given the read of the complete tag list failed, so Onyx may only hold the tags already on expenses
        const retryLoadPolicyTags = jest.fn();
        jest.mocked(useLoadPolicyTags).mockReturnValue(createMock<ReturnType<typeof useLoadPolicyTags>>({hasLoadedPolicyTags: false, hasFailedToLoadPolicyTags: true, retryLoadPolicyTags}));

        // When the admin opens Carol's Department visibility
        renderPage(CAROL_ACCOUNT_ID, 0);

        // Then the error view offers a retry and the list isn't shown, since saving a partial list would take the other tags away from her
        expect(jest.mocked(FullPageErrorView).mock.lastCall?.[0]).toEqual(expect.objectContaining({shouldShow: true, onButtonPress: retryLoadPolicyTags}));
        expect(SelectionList).not.toHaveBeenCalled();
    });

    it('uses the cached tags offline', () => {
        // Given an admin who is offline, so the complete tag list can't be read
        jest.mocked(useNetwork).mockReturnValue(createMock<ReturnType<typeof useNetwork>>({isOffline: true}));
        jest.mocked(useLoadPolicyTags).mockReturnValue(
            createMock<ReturnType<typeof useLoadPolicyTags>>({hasLoadedPolicyTags: false, hasFailedToLoadPolicyTags: false, retryLoadPolicyTags: jest.fn()}),
        );

        // When they open Carol's Department visibility
        renderPage(CAROL_ACCOUNT_ID, 0);

        // Then the cached tags are listed, like any other offline edit
        expect(getListProps().selectedItems).toEqual(['Sales']);
    });

    it('is blocked when the beta is off', () => {
        // Given an admin without the tag visibility beta
        jest.mocked(usePermissions).mockReturnValue(createMock<ReturnType<typeof usePermissions>>({isBetaEnabled: () => false}));

        // When they open a member's tag visibility
        renderPage(CAROL_ACCOUNT_ID, 0);

        // Then the page is blocked
        expect(jest.mocked(AccessOrNotFoundWrapper).mock.lastCall?.[0].shouldBeBlocked).toBe(true);
    });

    it('is blocked for dependent tags', () => {
        // Given a workspace whose City tags depend on State
        const dependentTags: PolicyTagLists = {
            State: {name: 'State', orderWeight: 0, required: false, tags: {California: {name: 'California', enabled: true}}},
            City: {name: 'City', orderWeight: 1, required: false, tags: {Oakland: {name: 'Oakland', enabled: true, rules: {parentTagsFilter: '^California$'}}}},
        };
        jest.mocked(useOnyx).mockReturnValue([dependentTags, {status: 'loaded'}]);

        // When the admin opens a member's State visibility
        renderPage(CAROL_ACCOUNT_ID, 0);

        // Then the page is blocked, since visibility isn't supported for dependent tags
        expect(jest.mocked(AccessOrNotFoundWrapper).mock.lastCall?.[0].shouldBeBlocked).toBe(true);
    });
});

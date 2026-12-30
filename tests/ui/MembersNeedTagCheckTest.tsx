import {act, fireEvent, render, screen, waitFor} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import {ModalProvider} from '@components/Modal/Global/ModalContext';
import OnyxListItemProvider from '@components/OnyxListItemProvider';

import {CurrentReportIDContextProvider} from '@hooks/useCurrentReportID';
import * as useMembersNeedTagModalModule from '@hooks/useMembersNeedTagModal';
import * as useResponsiveLayoutModule from '@hooks/useResponsiveLayout';
import type ResponsiveLayoutResult from '@hooks/useResponsiveLayout/types';

import * as TagActions from '@libs/actions/Policy/Tag';
import createPlatformStackNavigator from '@libs/Navigation/PlatformStackNavigation/createPlatformStackNavigator';

import type {SettingsNavigatorParamList, WorkspaceSplitNavigatorParamList} from '@navigation/types';

import DynamicTagSettingsPage from '@pages/workspace/tags/DynamicTagSettingsPage';
import DynamicWorkspaceViewTagsPage from '@pages/workspace/tags/DynamicWorkspaceViewTagsPage';
import WorkspaceTagsPage from '@pages/workspace/tags/WorkspaceTagsPage';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import SCREENS from '@src/SCREENS';
import type {PolicyTagLists} from '@src/types/onyx';

import type {ReactElement} from 'react';
import type {View} from 'react-native';

import {PortalProvider} from '@gorhom/portal';
import {NavigationContainer} from '@react-navigation/native';
import React from 'react';
import Onyx from 'react-native-onyx';

import type * as MockReanimatedModalModule from '../utils/mockReanimatedModal';

import createMock from '../utils/createMock';
import * as LHNTestUtils from '../utils/LHNTestUtils';
import * as TestHelper from '../utils/TestHelper';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

TestHelper.setupGlobalFetchMock();

// The multi-level tags subtitle is rendered with RenderHTML, which can't build its tree under Jest.
jest.mock('@native-html/render', () => {
    const {View: MockView} = jest.requireActual<{View: typeof View}>('react-native');
    return {
        RenderHTMLConfigProvider: ({children}: {children: React.ReactNode}) => children,
        RenderHTMLSource: () => <MockView />,
    };
});

// A tag list's bulk menu runs the chosen action once its popover has closed, which the real modal never reports under Jest.
jest.mock('@components/Modal/ReanimatedModal', () => {
    const {default: MockReanimatedModal} = jest.requireActual<typeof MockReanimatedModalModule>('../utils/mockReanimatedModal');
    return MockReanimatedModal;
});

const WorkspaceStack = createPlatformStackNavigator<WorkspaceSplitNavigatorParamList>();
const SettingsStack = createPlatformStackNavigator<SettingsNavigatorParamList>();

const MEMBER_ACCOUNT_ID = 1;
const MEMBER_LOGIN = 'member@example.com';
const TAG_LIST_NAME = 'Department';

function renderWithProviders(navigator: ReactElement) {
    return render(
        <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider, CurrentReportIDContextProvider]}>
            <PortalProvider>
                <ModalProvider>
                    <NavigationContainer>{navigator}</NavigationContainer>
                </ModalProvider>
            </PortalProvider>
        </ComposeProviders>,
    );
}

function renderTagsPage(policyID: string) {
    return renderWithProviders(
        <WorkspaceStack.Navigator initialRouteName={SCREENS.WORKSPACE.TAGS}>
            <WorkspaceStack.Screen
                name={SCREENS.WORKSPACE.TAGS}
                component={WorkspaceTagsPage}
                initialParams={{policyID}}
            />
        </WorkspaceStack.Navigator>,
    );
}

function renderTagListPage(policyID: string) {
    return renderWithProviders(
        <SettingsStack.Navigator initialRouteName={SCREENS.WORKSPACE.DYNAMIC_TAG_LIST_VIEW}>
            <SettingsStack.Screen
                name={SCREENS.WORKSPACE.DYNAMIC_TAG_LIST_VIEW}
                component={DynamicWorkspaceViewTagsPage}
                initialParams={{policyID, orderWeight: 0}}
            />
        </SettingsStack.Navigator>,
    );
}

function renderTagSettingsPage(policyID: string, tagName: string) {
    return renderWithProviders(
        <SettingsStack.Navigator initialRouteName={SCREENS.WORKSPACE.DYNAMIC_TAG_SETTINGS}>
            <SettingsStack.Screen
                name={SCREENS.WORKSPACE.DYNAMIC_TAG_SETTINGS}
                component={DynamicTagSettingsPage}
                initialParams={{policyID, orderWeight: 0, tagName}}
            />
        </SettingsStack.Navigator>,
    );
}

/** Presses a menu item the way a user does, which the dropdown and the floating bar both expect */
function pressMenuItem(text: string) {
    const menuItem = screen.getByText(text);
    fireEvent.press(menuItem, {nativeEvent: {}, type: 'press', target: menuItem, currentTarget: menuItem});
}

const entryPoints = [
    {entryPoint: 'the Tags page row toggle', isMultiLevel: false, isBulk: false},
    {entryPoint: 'the Tags page bulk Disable', isMultiLevel: false, isBulk: true},
    {entryPoint: "a tag list's row toggle", isMultiLevel: true, isBulk: false},
    {entryPoint: "a tag list's bulk Disable", isMultiLevel: true, isBulk: true},
    {entryPoint: 'the tag settings page toggle', isMultiLevel: false, isBulk: false, isSettings: true},
];

describe('Disabling tags members can only use', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        await act(async () => {
            await Onyx.set(ONYXKEYS.NVP_PREFERRED_LOCALE, CONST.LOCALES.EN);
        });
        // The wide layout shows each row's Enabled switch and the selection checkboxes
        jest.spyOn(useResponsiveLayoutModule, 'default').mockReturnValue(createMock<ResponsiveLayoutResult>({isSmallScreenWidth: false, shouldUseNarrowLayout: false}));
    });

    afterEach(async () => {
        await act(async () => {
            await Onyx.clear();
        });
        jest.restoreAllMocks();
    });

    describe.each(entryPoints)('through $entryPoint', ({isMultiLevel, isBulk, isSettings}) => {
        // Collect has no tag visibility, so it always lets the tags be disabled, even with a leftover restriction.
        it.each([
            {description: 'blocks the disable on Control when a member would be left with no tag in the list', type: CONST.POLICY.TYPE.CORPORATE, isRestricted: true, shouldBlock: true},
            {description: 'lets Collect disable the tags', type: CONST.POLICY.TYPE.TEAM, isRestricted: true, shouldBlock: false},
            {
                description: 'blocks Control from disabling the last tags of an optional list even when nobody is restricted',
                type: CONST.POLICY.TYPE.CORPORATE,
                isRestricted: false,
                shouldBlock: true,
            },
        ])('$description', async ({type, isRestricted, shouldBlock}) => {
            // Given optional Department tags that, when restricted, only the member can use, and a Project list they
            // can use freely, which doesn't help them pick a Department tag
            await TestHelper.signInWithTestUser();
            const policy = {...LHNTestUtils.getFakePolicy(), type, role: CONST.POLICY.ROLE.ADMIN, areTagsEnabled: true, hasMultipleTagLists: isMultiLevel};
            // The bulk menu disables the selected tags in the table's alphabetical order
            const tagNames = isBulk ? ['Engineering', 'Sales'] : ['Sales'];
            const policyTags: PolicyTagLists = {
                [TAG_LIST_NAME]: {
                    name: TAG_LIST_NAME,
                    orderWeight: 0,
                    required: false,
                    tags: Object.fromEntries(tagNames.map((name) => [name, {name, enabled: true, visibleTo: isRestricted ? {[MEMBER_ACCOUNT_ID]: true} : null}])),
                },
                ...(isMultiLevel ? {Project: {name: 'Project', orderWeight: 1, required: false, tags: {Apollo: {name: 'Apollo', enabled: true}}}} : {}),
            };
            const showMembersNeedTagModal = jest.fn();
            jest.spyOn(useMembersNeedTagModalModule, 'default').mockReturnValue({
                policyMemberAccountIDs: [MEMBER_ACCOUNT_ID],
                policyMemberAccountIDsByLogin: {[MEMBER_LOGIN]: MEMBER_ACCOUNT_ID},
                showMembersNeedTagModal,
            });
            const setWorkspaceTagEnabled = jest.spyOn(TagActions, 'setWorkspaceTagEnabled').mockImplementation(() => {});
            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);
                await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${policy.id}`, policyTags);
            });

            let renderResult;
            if (isSettings) {
                renderResult = renderTagSettingsPage(policy.id, 'Sales');
            } else {
                renderResult = isMultiLevel ? renderTagListPage(policy.id) : renderTagsPage(policy.id);
            }
            await waitForBatchedUpdatesWithAct();
            // The settings page shows the tag's name in its header and in its Name row
            await waitFor(() => {
                expect(screen.getAllByText('Sales').length).toBeGreaterThan(0);
            });

            // When the admin disables every Department tag the member can use
            if (isBulk) {
                const selectAll = screen.getAllByLabelText(TestHelper.translateLocal('workspace.common.selectAll')).at(0);
                if (!selectAll) {
                    throw new Error('Select all button not found');
                }
                fireEvent.press(selectAll);
                await waitForBatchedUpdatesWithAct();
                if (isMultiLevel) {
                    pressMenuItem(TestHelper.translateLocal('workspace.common.selected', {count: tagNames.length}));
                    await waitForBatchedUpdatesWithAct();
                } else {
                    const moreButton = screen.queryByLabelText(TestHelper.translateLocal('common.more'));
                    if (moreButton) {
                        fireEvent.press(moreButton);
                    }
                    await waitForBatchedUpdatesWithAct();
                }
                pressMenuItem(TestHelper.translateLocal('workspace.tags.disableTags'));
            } else {
                fireEvent.press(screen.getByRole('switch'));
            }
            await waitForBatchedUpdatesWithAct();

            // Then Control names the member and the list and keeps the tags enabled without calling the API, restricted
            // or not, since the backend rejects leaving a member with no tag in the list. Collect disables them.
            if (shouldBlock) {
                expect(showMembersNeedTagModal).toHaveBeenCalledWith([MEMBER_ACCOUNT_ID], tagNames, TAG_LIST_NAME);
                expect(setWorkspaceTagEnabled).not.toHaveBeenCalled();
            } else {
                expect(showMembersNeedTagModal).not.toHaveBeenCalled();
                expect(setWorkspaceTagEnabled).toHaveBeenCalledWith(
                    expect.anything(),
                    Object.fromEntries(tagNames.map((name) => [name, {name, enabled: false}])),
                    0,
                    expect.anything(),
                    expect.anything(),
                );
            }

            renderResult.unmount();
            await waitForBatchedUpdatesWithAct();
        });
    });

    it("doesn't check anything when a tag is enabled", async () => {
        // Given a disabled Sales tag on Control, which the member could use once it's back
        await TestHelper.signInWithTestUser();
        const policy = {...LHNTestUtils.getFakePolicy(), type: CONST.POLICY.TYPE.CORPORATE, role: CONST.POLICY.ROLE.ADMIN, areTagsEnabled: true};
        const showMembersNeedTagModal = jest.fn();
        jest.spyOn(useMembersNeedTagModalModule, 'default').mockReturnValue({policyMemberAccountIDs: [MEMBER_ACCOUNT_ID], policyMemberAccountIDsByLogin: {}, showMembersNeedTagModal});
        const setWorkspaceTagEnabled = jest.spyOn(TagActions, 'setWorkspaceTagEnabled').mockImplementation(() => {});
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${policy.id}`, {
                [TAG_LIST_NAME]: {name: TAG_LIST_NAME, orderWeight: 0, required: false, tags: {Sales: {name: 'Sales', enabled: false, visibleTo: {[MEMBER_ACCOUNT_ID]: true}}}},
            });
        });
        const {unmount} = renderTagsPage(policy.id);
        await waitForBatchedUpdatesWithAct();
        await waitFor(() => {
            expect(screen.getByText('Sales')).toBeOnTheScreen();
        });

        // When the admin turns it back on
        fireEvent.press(screen.getByRole('switch'));
        await waitForBatchedUpdatesWithAct();

        // Then it's enabled without a modal, since enabling a tag never leaves anyone without one
        expect(showMembersNeedTagModal).not.toHaveBeenCalled();
        expect(setWorkspaceTagEnabled).toHaveBeenCalledWith(expect.anything(), {Sales: {name: 'Sales', enabled: true}}, 0, expect.anything(), expect.anything());

        unmount();
        await waitForBatchedUpdatesWithAct();
    });
});

import {act, fireEvent, render, screen} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {CurrentUserPersonalDetailsProvider} from '@components/CurrentUserPersonalDetailsProvider';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import {ModalActions} from '@components/Modal/Global/ModalContext';
import OnyxListItemProvider from '@components/OnyxListItemProvider';

import useConfirmModal from '@hooks/useConfirmModal';
import useResponsiveLayout from '@hooks/useResponsiveLayout';

import type * as ModalActionsLib from '@libs/actions/Modal';
import {archivePolicy} from '@libs/actions/Policy/Policy';
import type * as PolicyActions from '@libs/actions/Policy/Policy';
import createPlatformStackNavigator from '@libs/Navigation/PlatformStackNavigation/createPlatformStackNavigator';
import type {WorkspaceNavigatorParamList} from '@libs/Navigation/types';

import WorkspacesListPage from '@pages/workspace/WorkspacesListPage';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import SCREENS from '@src/SCREENS';

import type {InitialState} from '@react-navigation/native';

import {PortalProvider} from '@gorhom/portal';
import {createNavigationContainerRef, NavigationContainer} from '@react-navigation/native';
import Onyx from 'react-native-onyx';

import {getOnyxData} from '../utils/TestHelper';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

jest.mock('@hooks/useResponsiveLayout', () => {
    const actual = jest.requireActual<{default: typeof useResponsiveLayout}>('@hooks/useResponsiveLayout');
    return {__esModule: true, default: jest.fn(actual.default)};
});

jest.mock('@hooks/useConfirmModal', () => {
    const actual = jest.requireActual<{default: typeof useConfirmModal}>('@hooks/useConfirmModal');
    return {__esModule: true, default: jest.fn(actual.default)};
});

// The dropdown runs the picked action once its menu has closed, which the test renderer never animates.
jest.mock('@libs/actions/Modal', () => ({
    ...jest.requireActual<typeof ModalActionsLib>('@libs/actions/Modal'),
    close: jest.fn((onModalClose?: () => void) => onModalClose?.()),
}));

jest.mock('@libs/actions/Policy/Policy', () => ({
    ...jest.requireActual<typeof PolicyActions>('@libs/actions/Policy/Policy'),
    archivePolicy: jest.fn(),
}));

const Stack = createPlatformStackNavigator<WorkspaceNavigatorParamList>();
const navigationRef = createNavigationContainerRef<WorkspaceNavigatorParamList>();

const renderPage = (initialRouteName: typeof SCREENS.WORKSPACES_LIST = SCREENS.WORKSPACES_LIST, initialState?: InitialState) => {
    return render(
        <ComposeProviders components={[OnyxListItemProvider, CurrentUserPersonalDetailsProvider, LocaleContextProvider]}>
            <PortalProvider>
                <NavigationContainer
                    ref={navigationRef}
                    initialState={initialState}
                >
                    <Stack.Navigator initialRouteName={initialRouteName}>
                        <Stack.Screen
                            name={SCREENS.WORKSPACES_LIST}
                            component={WorkspacesListPage}
                        />
                        <Stack.Screen
                            name={SCREENS.DOMAINS_LIST}
                            component={() => null}
                        />
                    </Stack.Navigator>
                </NavigationContainer>
            </PortalProvider>
        </ComposeProviders>,
    );
};

describe('WorkspaceListPage', () => {
    beforeAll(() => {
        Onyx.init({
            keys: ONYXKEYS,
        });
    });

    afterEach(async () => {
        await act(async () => {
            await Onyx.clear();
        });
        jest.clearAllMocks();
        jest.mocked(useResponsiveLayout).mockImplementation(jest.requireActual<{default: typeof useResponsiveLayout}>('@hooks/useResponsiveLayout').default);
        jest.mocked(useConfirmModal).mockImplementation(jest.requireActual<{default: typeof useConfirmModal}>('@hooks/useConfirmModal').default);
    });

    it('should not show new workspace button when the restrict creation policy in the group domain is enabled and the restricting group is under the sharedNVP key', async () => {
        const TEST_DOMAIN = 'domain.com';
        const TEST_SECURITY_GROUP_ID = '123456';
        const TEST_OWNER_ACCOUNT_ID = 42;
        const TEST_POLICY_ID = 'A1B2C3D4E5F6A7B8';
        const TEST_EMAIL = 'test@domain.com';
        const TEST_ACCOUNT_ID = 1;

        // Given an object membership, which carries the owner account ID
        await Onyx.set(ONYXKEYS.MY_DOMAIN_SECURITY_GROUPS, {
            [TEST_DOMAIN]: {securityGroupID: TEST_SECURITY_GROUP_ID, ownerAccountID: TEST_OWNER_ACCOUNT_ID},
        });

        // Given the group forbids workspace creation, stored under the sharedNVP key
        await Onyx.set(`${ONYXKEYS.COLLECTION.SHARED_NVP_SECURITY_GROUP}${TEST_SECURITY_GROUP_ID}_${TEST_OWNER_ACCOUNT_ID}`, {
            enableRestrictedPolicyCreation: true,
        });

        await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${TEST_POLICY_ID}`, {
            id: TEST_POLICY_ID,
            name: 'Test Policy',
            role: 'admin',
        });

        await Onyx.set(`${ONYXKEYS.SESSION}`, {
            email: TEST_EMAIL,
            accountID: TEST_ACCOUNT_ID,
        });

        await Onyx.set(ONYXKEYS.PERSONAL_DETAILS_LIST, {
            [TEST_ACCOUNT_ID]: {
                login: TEST_EMAIL,
                accountID: TEST_ACCOUNT_ID,
                displayName: TEST_EMAIL,
            },
        });

        // When the workspaces list is opened
        renderPage();

        await waitForBatchedUpdatesWithAct();

        // Then the new workspace button is not rendered
        const newWorkspaceButton = screen.queryByLabelText('New');
        expect(newWorkspaceButton).not.toBeOnTheScreen();
    });

    it('should show new workspace button when the restrict creation policy in the group domain is disabled', async () => {
        const TEST_DOMAIN = 'domain.com';
        const TEST_SECURITY_GROUP_ID = '123456';
        const TEST_OWNER_ACCOUNT_ID = 42;
        const TEST_POLICY_ID = 'test-policy-id';
        const TEST_EMAIL = 'test@domain.com';
        const TEST_ACCOUNT_ID = 1;

        await Onyx.set(ONYXKEYS.MY_DOMAIN_SECURITY_GROUPS, {
            [TEST_DOMAIN]: {securityGroupID: TEST_SECURITY_GROUP_ID, ownerAccountID: TEST_OWNER_ACCOUNT_ID},
        });

        await Onyx.set(`${ONYXKEYS.COLLECTION.SHARED_NVP_SECURITY_GROUP}${TEST_SECURITY_GROUP_ID}_${TEST_OWNER_ACCOUNT_ID}`, {
            enableRestrictedPolicyCreation: false,
        });

        await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${TEST_POLICY_ID}`, {
            id: TEST_POLICY_ID,
            name: 'Test Policy',
            role: 'admin',
        });

        await Onyx.set(`${ONYXKEYS.SESSION}`, {
            email: TEST_EMAIL,
            accountID: TEST_ACCOUNT_ID,
        });

        await Onyx.set(ONYXKEYS.PERSONAL_DETAILS_LIST, {
            [TEST_ACCOUNT_ID]: {
                login: TEST_EMAIL,
                accountID: TEST_ACCOUNT_ID,
                displayName: TEST_EMAIL,
            },
        });

        renderPage();

        await waitForBatchedUpdatesWithAct();

        const newWorkspaceButton = screen.queryByLabelText('New');
        expect(newWorkspaceButton).toBeOnTheScreen();
    });

    it('shows the owner email for a pending workspace until the display name is available', async () => {
        const TEST_POLICY_ID = 'pending-policy-id';
        const OWNER_EMAIL = 'owner@example.com';
        const OWNER_ACCOUNT_ID = 42;
        const OWNER_DISPLAY_NAME = 'Workspace Owner';

        // Given a pending workspace whose owner is missing from the personal details list.
        await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${TEST_POLICY_ID}`, {
            id: TEST_POLICY_ID,
            isJoinRequestPending: true,
            policyDetailsForNonMembers: {
                [TEST_POLICY_ID]: {
                    name: 'Pending Workspace',
                    type: CONST.POLICY.TYPE.TEAM,
                    ownerAccountID: OWNER_ACCOUNT_ID,
                    ownerEmail: OWNER_EMAIL,
                },
            },
        });

        renderPage();

        await waitForBatchedUpdatesWithAct();

        expect(screen.getByText('Pending Workspace')).toBeOnTheScreen();
        expect(screen.getByText(new RegExp(OWNER_EMAIL))).toBeOnTheScreen();
        // The workspace default icon is derived from nonMemberDetails.name ("Pending Workspace"), so the
        // rendered SVG test ID is keyed by its first alphanumeric character. The icon is decorative and
        // hidden from accessibility, so the query must include hidden elements.
        expect(screen.getByTestId('SvgDefaultAvatar_p Icon', {includeHiddenElements: true})).toBeOnTheScreen();

        // When the owner's personal details arrive without a policy update.
        await act(async () => {
            await Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, {
                [OWNER_ACCOUNT_ID]: {accountID: OWNER_ACCOUNT_ID, login: OWNER_EMAIL, displayName: OWNER_DISPLAY_NAME},
            });
        });

        // Then the row replaces the fallback email with the owner's display name.
        expect(screen.getByText(new RegExp(OWNER_DISPLAY_NAME))).toBeOnTheScreen();
        expect(screen.queryByText(new RegExp(OWNER_EMAIL))).not.toBeOnTheScreen();
    });

    it('should show a "New workspace" button when there are workspaces but no domains', async () => {
        const TEST_POLICY_ID = 'test-policy-id';

        await Onyx.clear();
        await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${TEST_POLICY_ID}`, {
            id: TEST_POLICY_ID,
            name: 'Test Policy',
            role: 'admin',
        });

        renderPage();

        await waitForBatchedUpdatesWithAct();

        const newDropdownButton = screen.queryByTestId('dropdown-button-new');
        expect(newDropdownButton).not.toBeOnTheScreen();

        const newWorkspaceButton = screen.queryByLabelText('New');
        expect(newWorkspaceButton).toBeOnTheScreen();
    });

    it('should offer the actions of the selected workspaces in the bulk action bar', async () => {
        const TEST_ACCOUNT_ID = 1;
        const OTHER_OWNER_ACCOUNT_ID = 2;

        // Given the wide layout, where every row has a checkbox and the actions float in a bar over the table
        jest.mocked(useResponsiveLayout).mockReturnValue({
            shouldUseNarrowLayout: false,
            isSmallScreenWidth: false,
            isInNarrowPaneModal: false,
            isExtraSmallScreenHeight: false,
            isMediumScreenWidth: false,
            isLargeScreenWidth: true,
            isExtraLargeScreenWidth: false,
            isExtraSmallScreenWidth: false,
            isSmallScreen: false,
            onboardingIsMediumOrLargerScreenWidth: true,
            isInLandscapeMode: false,
        });

        // Given one workspace the user owns and one they administer for someone else
        await Onyx.set(ONYXKEYS.SESSION, {email: 'test@domain.com', accountID: TEST_ACCOUNT_ID});
        await Onyx.set(ONYXKEYS.PERSONAL_DETAILS_LIST, {
            [TEST_ACCOUNT_ID]: {login: 'test@domain.com', accountID: TEST_ACCOUNT_ID, displayName: 'test@domain.com'},
        });
        await Onyx.set(ONYXKEYS.NVP_ACTIVE_POLICY_ID, 'other-policy');

        // Given a saved card, which mobile requires before an ownership transfer is offered
        await Onyx.set(ONYXKEYS.FUND_LIST, {card: {methodID: 1, accountType: CONST.PAYMENT_METHODS.DEBIT_CARD}});
        await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}owned-policy`, {
            id: 'owned-policy',
            name: 'Owned Workspace',
            role: CONST.POLICY.ROLE.ADMIN,
            type: CONST.POLICY.TYPE.TEAM,
            owner: 'test@domain.com',
            ownerAccountID: TEST_ACCOUNT_ID,
        });
        await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}other-policy`, {
            id: 'other-policy',
            name: 'Other Workspace',
            role: CONST.POLICY.ROLE.ADMIN,
            type: CONST.POLICY.TYPE.TEAM,
            owner: 'owner@domain.com',
            ownerAccountID: OTHER_OWNER_ACCOUNT_ID,
        });

        renderPage();
        await waitForBatchedUpdatesWithAct();

        const pressRowCheckbox = (index: number) => {
            const checkbox = screen.getAllByLabelText(/^Select, /).at(index);
            if (!checkbox) {
                throw new Error(`No selectable row at index ${index}`);
            }
            fireEvent.press(checkbox);
        };

        // When only the owned workspace is selected, which sorts after the other one by name
        pressRowCheckbox(1);
        await waitForBatchedUpdatesWithAct();

        // Then the actions that need exactly one workspace are offered, and Transfer owner and Leave are not because the user owns it
        expect(screen.getByText('1 selected')).toBeOnTheScreen();
        expect(screen.getByText('Set as default')).toBeOnTheScreen();
        expect(screen.getByText('Export members')).toBeOnTheScreen();
        expect(screen.queryByText('Transfer owner')).not.toBeOnTheScreen();
        expect(screen.queryByText('Leave')).not.toBeOnTheScreen();

        // When the other workspace is selected too
        pressRowCheckbox(0);
        await waitForBatchedUpdatesWithAct();

        // Then the single workspace actions, Transfer owner among them, are dropped and the actions that apply to either workspace are offered
        expect(screen.getByText('2 selected')).toBeOnTheScreen();
        expect(screen.queryByText('Set as default')).not.toBeOnTheScreen();
        expect(screen.getByText('Export members')).toBeOnTheScreen();
        expect(screen.queryByText('Transfer owner')).not.toBeOnTheScreen();
        expect(screen.getByText('Leave')).toBeOnTheScreen();
    });

    it('should show the workspace status filter when the only workspace is an archived Submit workspace where the user is an Editor', async () => {
        const TEST_POLICY_ID = 'submit-policy-id';

        // Given the archive beta is enabled and the user's only workspace is an archived Submit workspace,
        // where every member (the owner included) is locked to the Editor role
        await Onyx.set(ONYXKEYS.BETAS, [CONST.BETAS.ARCHIVE_POLICIES]);
        await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${TEST_POLICY_ID}`, {
            id: TEST_POLICY_ID,
            name: 'Submit Workspace',
            type: CONST.POLICY.TYPE.SUBMIT,
            role: CONST.POLICY.ROLE.EDITOR,
            archivedDate: '2026-10-28 00:00:00.000',
        });

        // When the workspaces list renders
        renderPage();

        await waitForBatchedUpdatesWithAct();

        // Then the filter is offered, because a Submit Editor can manage the workspace like an Admin and so can browse it once archived
        expect(screen.getByLabelText('Filters')).toBeOnTheScreen();
    });

    it('should not show the workspace status filter when the only archived workspace is one where the user is a regular member', async () => {
        const TEST_POLICY_ID = 'collect-policy-id';

        // Given the archive beta is enabled and the user's only workspace is an archived Collect workspace where they are a regular member
        await Onyx.set(ONYXKEYS.BETAS, [CONST.BETAS.ARCHIVE_POLICIES]);
        await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${TEST_POLICY_ID}`, {
            id: TEST_POLICY_ID,
            name: 'Collect Workspace',
            type: CONST.POLICY.TYPE.TEAM,
            role: CONST.POLICY.ROLE.USER,
            archivedDate: '2026-10-28 00:00:00.000',
        });

        // When the workspaces list renders
        renderPage();

        await waitForBatchedUpdatesWithAct();

        // Then the filter is hidden, because only Admins, Auditors and Submit Editors can access archived workspaces
        expect(screen.queryByLabelText('Filters')).not.toBeOnTheScreen();
    });

    describe('narrow layout selection mode', () => {
        const TEST_ACCOUNT_ID = 1;

        const mockNarrowLayout = () => {
            jest.mocked(useResponsiveLayout).mockReturnValue({
                shouldUseNarrowLayout: true,
                isSmallScreenWidth: true,
                isInNarrowPaneModal: false,
                isExtraSmallScreenHeight: false,
                isMediumScreenWidth: false,
                isLargeScreenWidth: false,
                isExtraLargeScreenWidth: false,
                isExtraSmallScreenWidth: false,
                isSmallScreen: true,
                onboardingIsMediumOrLargerScreenWidth: false,
                isInLandscapeMode: false,
            });
        };

        const setOwnedWorkspace = (policyID: string, name: string) =>
            Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, {
                id: policyID,
                name,
                role: CONST.POLICY.ROLE.ADMIN,
                type: CONST.POLICY.TYPE.TEAM,
                owner: 'test@domain.com',
                ownerAccountID: TEST_ACCOUNT_ID,
            });

        const getIsSelectionModeEnabled = async () => {
            let isEnabled: boolean | undefined;
            await getOnyxData({
                key: ONYXKEYS.RAM_ONLY_MOBILE_SELECTION_MODE,
                callback: (value) => {
                    isEnabled = value;
                },
            });
            return !!isEnabled;
        };

        // The page turns off a selection mode it finds already on when it mounts, so it is turned on after the first render.
        const selectFirstRow = async () => {
            await act(async () => {
                await Onyx.set(ONYXKEYS.RAM_ONLY_MOBILE_SELECTION_MODE, true);
            });
            const checkbox = screen.getAllByLabelText('Select').at(0);
            if (!checkbox) {
                throw new Error('No selectable row');
            }
            fireEvent.press(checkbox);
            await waitForBatchedUpdatesWithAct();
        };

        const archiveSelectedWorkspace = async () => {
            fireEvent.press(screen.getByText('1 selected'));
            await waitForBatchedUpdatesWithAct();
            fireEvent.press(screen.getByText('Archive'), {nativeEvent: {}});
            await waitForBatchedUpdatesWithAct();
        };

        const mockConfirmedModal = () => {
            const actualUseConfirmModal = jest.requireActual<{default: typeof useConfirmModal}>('@hooks/useConfirmModal').default;
            jest.mocked(useConfirmModal).mockImplementation(() => ({...actualUseConfirmModal(), showConfirmModal: jest.fn().mockResolvedValue({action: ModalActions.CONFIRM})}));
        };

        // Archiving hides the workspace right away while it stays in the table data, as the real action does optimistically
        const mockOptimisticArchive = () => {
            jest.mocked(archivePolicy).mockImplementation(({policyID}) => {
                Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, {archivedDate: '2026-12-21 00:00:00.000'});
            });
        };

        beforeEach(async () => {
            mockNarrowLayout();
            await Onyx.set(ONYXKEYS.SESSION, {email: 'test@domain.com', accountID: TEST_ACCOUNT_ID});
            await Onyx.set(ONYXKEYS.PERSONAL_DETAILS_LIST, {
                [TEST_ACCOUNT_ID]: {login: 'test@domain.com', accountID: TEST_ACCOUNT_ID, displayName: 'test@domain.com'},
            });
        });

        it('should turn selection mode off when leaving the workspaces list', async () => {
            // Given a workspace selected in selection mode
            await setOwnedWorkspace('policy-a', 'Workspace A');
            renderPage();
            await waitForBatchedUpdatesWithAct();
            await selectFirstRow();

            // When the user leaves the list, for example to another tab
            act(() => navigationRef.navigate(SCREENS.DOMAINS_LIST));
            await waitForBatchedUpdatesWithAct();

            // Then selection mode is off, because it is app wide and would otherwise show on the next screen
            expect(await getIsSelectionModeEnabled()).toBe(false);
        });

        it('should turn selection mode off when returning to the list with nothing selected', async () => {
            // Given the user left the workspaces list
            await setOwnedWorkspace('policy-a', 'Workspace A');
            renderPage();
            await waitForBatchedUpdatesWithAct();
            act(() => navigationRef.navigate(SCREENS.DOMAINS_LIST));
            await waitForBatchedUpdatesWithAct();

            // Given another screen turned selection mode on and didn't turn it off, like an iOS swipe back from Categories
            await act(async () => {
                await Onyx.set(ONYXKEYS.RAM_ONLY_MOBILE_SELECTION_MODE, true);
            });

            // Then the workspaces list in the background leaves it alone, because it may belong to the focused screen
            expect(await getIsSelectionModeEnabled()).toBe(true);

            // When the user returns to the workspaces list
            act(() => navigationRef.goBack());
            await waitForBatchedUpdatesWithAct();

            // Then selection mode is off, because no workspace is selected
            expect(await getIsSelectionModeEnabled()).toBe(false);
            expect(screen.queryByText('Select multiple')).not.toBeOnTheScreen();
        });

        it('should leave another screen in selection mode when the workspaces list mounts in the background', async () => {
            // Given another screen, like Spend, is in selection mode
            await setOwnedWorkspace('policy-a', 'Workspace A');
            await Onyx.set(ONYXKEYS.RAM_ONLY_MOBILE_SELECTION_MODE, true);

            // When the workspaces list mounts below the focused screen
            renderPage(undefined, {index: 1, routes: [{name: SCREENS.WORKSPACES_LIST}, {name: SCREENS.DOMAINS_LIST}]});
            await waitForBatchedUpdatesWithAct();

            // Then selection mode stays on, because turning it off would clear that screen's selection
            expect(await getIsSelectionModeEnabled()).toBe(true);
        });

        it('should turn selection mode off after archiving the last active workspace', async () => {
            // Given the archive beta and a single active workspace selected in selection mode
            await Onyx.set(ONYXKEYS.BETAS, [CONST.BETAS.ARCHIVE_POLICIES]);
            await setOwnedWorkspace('policy-a', 'Workspace A');
            mockConfirmedModal();
            mockOptimisticArchive();
            renderPage();
            await waitForBatchedUpdatesWithAct();
            await selectFirstRow();

            // When the user archives it
            await archiveSelectedWorkspace();

            // Then selection mode is off, because there is no workspace left to select
            expect(archivePolicy).toHaveBeenCalledTimes(1);
            expect(await getIsSelectionModeEnabled()).toBe(false);
        });

        it('should keep selection mode on after archiving a workspace while others are still active', async () => {
            // Given the archive beta and two active workspaces, one selected in selection mode
            await Onyx.set(ONYXKEYS.BETAS, [CONST.BETAS.ARCHIVE_POLICIES]);
            await setOwnedWorkspace('policy-a', 'Workspace A');
            await setOwnedWorkspace('policy-b', 'Workspace B');
            mockConfirmedModal();
            mockOptimisticArchive();
            renderPage();
            await waitForBatchedUpdatesWithAct();
            await selectFirstRow();

            // When the user archives the selected workspace
            await archiveSelectedWorkspace();

            // Then selection mode stays on, because the other workspace can still be selected
            expect(archivePolicy).toHaveBeenCalledTimes(1);
            expect(await getIsSelectionModeEnabled()).toBe(true);
        });

        it('should keep selection mode on after archiving the last workspace that matches the search', async () => {
            // Given the archive beta and two active workspaces, with a search that only matches one of them
            await Onyx.set(ONYXKEYS.BETAS, [CONST.BETAS.ARCHIVE_POLICIES]);
            await setOwnedWorkspace('policy-a', 'Workspace A');
            await setOwnedWorkspace('policy-b', 'Workspace B');
            mockConfirmedModal();
            mockOptimisticArchive();
            renderPage();
            await waitForBatchedUpdatesWithAct();
            fireEvent.changeText(screen.getByLabelText('Find workspace'), 'Workspace A');
            await waitForBatchedUpdatesWithAct();
            expect(screen.queryByText('Workspace B')).not.toBeOnTheScreen();
            await selectFirstRow();

            // When the user archives the only matching workspace
            await archiveSelectedWorkspace();

            // Then selection mode stays on, because the other workspace can still be selected once the search is cleared
            expect(archivePolicy).toHaveBeenCalledTimes(1);
            expect(await getIsSelectionModeEnabled()).toBe(true);
        });

        it('should turn selection mode off when the other active workspace is archived while the confirmation is open', async () => {
            // Given the archive beta and two active workspaces, one selected in selection mode
            await Onyx.set(ONYXKEYS.BETAS, [CONST.BETAS.ARCHIVE_POLICIES]);
            await setOwnedWorkspace('policy-a', 'Workspace A');
            await setOwnedWorkspace('policy-b', 'Workspace B');
            let confirmArchive: (() => void) | undefined;
            const actualUseConfirmModal = jest.requireActual<{default: typeof useConfirmModal}>('@hooks/useConfirmModal').default;
            jest.mocked(useConfirmModal).mockImplementation(() => ({
                ...actualUseConfirmModal(),
                showConfirmModal: jest.fn(
                    () =>
                        new Promise((resolve) => {
                            confirmArchive = () => resolve({action: ModalActions.CONFIRM});
                        }),
                ),
            }));
            mockOptimisticArchive();
            renderPage();
            await waitForBatchedUpdatesWithAct();
            await selectFirstRow();
            await archiveSelectedWorkspace();

            // Given another admin archives the other workspace while the confirmation is open
            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}policy-b`, {archivedDate: '2026-12-21 00:00:00.000'});
            });
            await waitForBatchedUpdatesWithAct();

            // When the user confirms the archive
            await act(async () => {
                confirmArchive?.();
            });
            await waitForBatchedUpdatesWithAct();

            // Then selection mode is off, because the list as it is now has no workspace left to select
            expect(archivePolicy).toHaveBeenCalledTimes(1);
            expect(await getIsSelectionModeEnabled()).toBe(false);
        });

        it('should turn selection mode off when the other active workspace is archived after the user confirms', async () => {
            // Given the archive beta and two active workspaces, one selected in selection mode
            await Onyx.set(ONYXKEYS.BETAS, [CONST.BETAS.ARCHIVE_POLICIES]);
            await setOwnedWorkspace('policy-a', 'Workspace A');
            await setOwnedWorkspace('policy-b', 'Workspace B');
            mockConfirmedModal();
            mockOptimisticArchive();
            renderPage();
            await waitForBatchedUpdatesWithAct();
            await selectFirstRow();
            await archiveSelectedWorkspace();
            expect(await getIsSelectionModeEnabled()).toBe(true);

            // When another admin's archive of the other workspace arrives after the user confirmed
            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}policy-b`, {archivedDate: '2026-12-21 00:00:00.000'});
            });
            await waitForBatchedUpdatesWithAct();

            // Then selection mode is off, because the focused list has no active workspace left
            expect(await getIsSelectionModeEnabled()).toBe(false);
        });

        it('should turn selection mode off when the selected last active workspace is archived from another device', async () => {
            // Given the archive beta and the only active workspace selected in selection mode
            await Onyx.set(ONYXKEYS.BETAS, [CONST.BETAS.ARCHIVE_POLICIES]);
            await setOwnedWorkspace('policy-a', 'Workspace A');
            renderPage();
            await waitForBatchedUpdatesWithAct();
            await selectFirstRow();

            // When the workspace is archived from another device
            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}policy-a`, {archivedDate: '2026-12-21 00:00:00.000'});
            });
            await waitForBatchedUpdatesWithAct();

            // Then selection mode stays off, because a selection left behind would make the table turn it back on
            expect(await getIsSelectionModeEnabled()).toBe(false);
            expect(screen.queryByText('1 selected')).not.toBeOnTheScreen();
        });

        it('should keep the selection in the Archived view when the last active workspace is archived elsewhere', async () => {
            // Given the archive beta, an active workspace and an archived one
            await Onyx.set(ONYXKEYS.BETAS, [CONST.BETAS.ARCHIVE_POLICIES]);
            await setOwnedWorkspace('policy-a', 'Workspace A');
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}policy-c`, {
                id: 'policy-c',
                name: 'Workspace C',
                role: CONST.POLICY.ROLE.ADMIN,
                type: CONST.POLICY.TYPE.TEAM,
                owner: 'test@domain.com',
                ownerAccountID: TEST_ACCOUNT_ID,
                archivedDate: '2026-12-20 00:00:00.000',
            });
            renderPage();
            await waitForBatchedUpdatesWithAct();

            // Given the user shows only archived workspaces and selects one
            fireEvent.press(screen.getByLabelText('Filters'));
            await waitForBatchedUpdatesWithAct();
            fireEvent.press(screen.getByText('Archived'));
            await waitForBatchedUpdatesWithAct();
            expect(screen.queryByText('Workspace A')).not.toBeOnTheScreen();
            await selectFirstRow();

            // When the active workspace is archived elsewhere
            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}policy-a`, {archivedDate: '2026-12-21 00:00:00.000'});
            });
            await waitForBatchedUpdatesWithAct();

            // Then the selection stays, because archived workspaces can still be selected to unarchive them
            expect(await getIsSelectionModeEnabled()).toBe(true);
            expect(screen.getByText('1 selected')).toBeOnTheScreen();
        });

        it('should turn selection mode off when the Archived filter is cleared after the last active workspace is archived', async () => {
            // Given the archive beta, an active workspace and an archived one
            await Onyx.set(ONYXKEYS.BETAS, [CONST.BETAS.ARCHIVE_POLICIES]);
            await setOwnedWorkspace('policy-a', 'Workspace A');
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}policy-c`, {
                id: 'policy-c',
                name: 'Workspace C',
                role: CONST.POLICY.ROLE.ADMIN,
                type: CONST.POLICY.TYPE.TEAM,
                owner: 'test@domain.com',
                ownerAccountID: TEST_ACCOUNT_ID,
                archivedDate: '2026-12-20 00:00:00.000',
            });
            renderPage();
            await waitForBatchedUpdatesWithAct();

            // Given the user selects an archived workspace in the Archived view, and the active one is archived elsewhere
            fireEvent.press(screen.getByLabelText('Filters'));
            await waitForBatchedUpdatesWithAct();
            fireEvent.press(screen.getByText('Archived'));
            await waitForBatchedUpdatesWithAct();
            await selectFirstRow();
            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}policy-a`, {archivedDate: '2026-12-21 00:00:00.000'});
            });
            await waitForBatchedUpdatesWithAct();
            expect(await getIsSelectionModeEnabled()).toBe(true);

            // When the user clears the Archived filter, so the default view has no workspace left to select
            fireEvent.press(screen.getByText('Archived'));
            await waitForBatchedUpdatesWithAct();

            // Then selection mode turns off instead of staying on over the empty list
            expect(await getIsSelectionModeEnabled()).toBe(false);
            expect(screen.queryByText('1 selected')).not.toBeOnTheScreen();
        });
    });
});

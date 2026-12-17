import {act, fireEvent, render, screen} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {CurrentUserPersonalDetailsProvider} from '@components/CurrentUserPersonalDetailsProvider';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';

import createDynamicRoute from '@libs/Navigation/helpers/dynamicRoutesUtils/createDynamicRoute';
import navigateToInviteMembers from '@libs/Navigation/helpers/navigateToInviteMembers';
import Navigation from '@libs/Navigation/Navigation';

import FABPopoverMenu from '@pages/inbox/sidebar/FABPopoverContent/FABPopoverMenu';
import InviteMembersMenuItem from '@pages/inbox/sidebar/FABPopoverContent/menuItems/InviteMembersMenuItem';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import {DYNAMIC_ROUTES} from '@src/ROUTES';
import type {Policy} from '@src/types/onyx';

import type {ValueOf} from 'type-fest';

import React from 'react';
import Onyx from 'react-native-onyx';

import createRandomPolicy from '../utils/collections/policies';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

// The popover and the focus trap only wrap the menu, so they render their children directly.
jest.mock(
    '@components/PopoverWithMeasuredContent',
    () =>
        ({children}: {children: React.ReactNode}) =>
            children,
);
jest.mock(
    '@components/FocusTrap/FocusTrapForModal',
    () =>
        ({children}: {children: React.ReactNode}) =>
            children,
);

// A narrow layout, where the menu runs an item only after it has hidden
jest.mock('@hooks/useResponsiveLayout', () => () => ({shouldUseNarrowLayout: true}));

// The test finishes the hide itself by running the menu's close callback, since the animation can't run here
const mockClose = jest.fn<void, [(() => void | Promise<void>)?]>();
jest.mock('@libs/actions/Modal', () => ({close: (onModalCloseCallback?: () => void | Promise<void>) => mockClose(onModalCloseCallback)}));

let mockEnabledBetas: string[] = [];
jest.mock('@hooks/usePermissions', () => () => ({isBetaEnabled: (beta: string) => mockEnabledBetas.includes(beta)}));

jest.mock('@libs/Navigation/Navigation', () => ({navigate: jest.fn()}));
jest.mock('@libs/Navigation/helpers/navigateToInviteMembers', () => jest.fn());

const EMAIL = 'admin@test.com';
const FIRST_POLICY_ID = '1001';
const SECOND_POLICY_ID = '1002';

const seedPolicies = async (roles: Record<string, ValueOf<typeof CONST.POLICY.ROLE>>) => {
    await act(async () => {
        await Onyx.set(ONYXKEYS.SESSION, {accountID: 1, email: EMAIL});
        for (const [policyID, role] of Object.entries(roles)) {
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, {
                ...createRandomPolicy(Number(policyID), CONST.POLICY.TYPE.TEAM),
                role,
                pendingAction: null,
            } satisfies Policy);
        }
    });
};

const renderInMenu = async () => {
    render(
        <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider, CurrentUserPersonalDetailsProvider]}>
            <FABPopoverMenu
                isVisible
                onClose={jest.fn()}
                anchorRef={{current: null}}
            >
                <InviteMembersMenuItem />
            </FABPopoverMenu>
        </ComposeProviders>,
    );
    await waitForBatchedUpdatesWithAct();
};

const pressAndFinishHidingMenu = async () => {
    fireEvent.press(screen.getByTestId(CONST.SENTRY_LABEL.FAB_MENU.INVITE_MEMBERS), {nativeEvent: {}});
    await waitForBatchedUpdatesWithAct();
    await act(async () => {
        await mockClose.mock.lastCall?.[0]?.();
        await waitForBatchedUpdates();
    });
};

describe('InviteMembersMenuItem', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(() => {
        mockEnabledBetas = [CONST.BETAS.FLAT_NAV];
    });

    afterEach(async () => {
        jest.clearAllMocks();
        await act(async () => {
            await Onyx.clear();
        });
    });

    it('is hidden without the flat nav beta', async () => {
        // Given an admin of a workspace who doesn't have the flat nav beta
        mockEnabledBetas = [];
        await seedPolicies({[FIRST_POLICY_ID]: CONST.POLICY.ROLE.ADMIN});

        // When the Create menu renders
        await renderInMenu();

        // Then the row is missing, because it ships with the flat navigation
        expect(screen.queryByTestId(CONST.SENTRY_LABEL.FAB_MENU.INVITE_MEMBERS)).toBeNull();
    });

    it('is hidden for someone who cannot invite to any workspace', async () => {
        // Given a member who is only an employee of their workspace
        await seedPolicies({[FIRST_POLICY_ID]: CONST.POLICY.ROLE.USER});

        // When the Create menu renders
        await renderInMenu();

        // Then the row is missing, since the Members page wouldn't let them invite either
        expect(screen.queryByTestId(CONST.SENTRY_LABEL.FAB_MENU.INVITE_MEMBERS)).toBeNull();
    });

    it('opens the invite flow of the only workspace the person can invite to', async () => {
        // Given an admin of one workspace who is an employee of another
        await seedPolicies({[FIRST_POLICY_ID]: CONST.POLICY.ROLE.ADMIN, [SECOND_POLICY_ID]: CONST.POLICY.ROLE.USER});
        await renderInMenu();

        // When they press Invite members and the menu hides
        await pressAndFinishHidingMenu();

        // Then the workspace step is skipped and the member picker of that workspace opens
        expect(navigateToInviteMembers).toHaveBeenCalledWith(FIRST_POLICY_ID);
        expect(Navigation.navigate).not.toHaveBeenCalled();
    });

    it('asks for a workspace when the person can invite to more than one', async () => {
        // Given an admin of two workspaces
        await seedPolicies({[FIRST_POLICY_ID]: CONST.POLICY.ROLE.ADMIN, [SECOND_POLICY_ID]: CONST.POLICY.ROLE.ADMIN});
        await renderInMenu();

        // When they press Invite members and the menu hides
        await pressAndFinishHidingMenu();

        // Then the workspace step opens first
        expect(Navigation.navigate).toHaveBeenCalledWith(createDynamicRoute(DYNAMIC_ROUTES.INVITE_MEMBERS_WORKSPACE_SELECTION.path));
        expect(navigateToInviteMembers).not.toHaveBeenCalled();
    });
});

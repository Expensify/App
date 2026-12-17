import {act, fireEvent, render, screen} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {CurrentUserPersonalDetailsProvider} from '@components/CurrentUserPersonalDetailsProvider';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';

import Growl from '@libs/Growl';
import Navigation from '@libs/Navigation/Navigation';

import DynamicWorkspaceInviteMessagePage from '@pages/workspace/DynamicWorkspaceInviteMessagePage';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type {Policy} from '@src/types/onyx';

import {PortalProvider} from '@gorhom/portal';
import {NavigationContainer} from '@react-navigation/native';
import React from 'react';
import Onyx from 'react-native-onyx';

import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

const POLICY_ID = 'create-menu-invite-test-policy';
const POLICY_NAME = 'Test Workspace Alpha';
const ADMIN_EMAIL = 'admin@example.com';
const BOB_EMAIL = 'bob@example.com';
const CAROL_EMAIL = 'carol@example.com';

jest.mock('@react-navigation/native', () => {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment -- jest.requireActual returns an untyped module
    const actualNav = jest.requireActual('@react-navigation/native');
    // eslint-disable-next-line @typescript-eslint/no-unsafe-return -- the mock spreads the untyped module jest.requireActual returns
    return {
        ...actualNav,
        useIsFocused: () => true,
        usePreventRemove: jest.fn(),
    };
});

jest.mock('@libs/Navigation/Navigation', () => ({
    goBack: jest.fn(),
    navigate: jest.fn(),
    getActiveRoute: jest.fn(() => ''),
    getActiveRouteWithoutParams: jest.fn(() => ''),
    isNavigationReady: jest.fn(() => Promise.resolve()),
    dismissModal: jest.fn(),
}));

jest.mock('@libs/actions/Policy/Member', () => {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment -- jest.requireActual returns an untyped module
    const actual = jest.requireActual('@libs/actions/Policy/Member');
    // eslint-disable-next-line @typescript-eslint/no-unsafe-return -- the mock spreads the untyped module jest.requireActual returns
    return {
        ...actual,
        addMembersToWorkspace: jest.fn(),
    };
});

jest.mock('@libs/Growl', () => ({
    __esModule: true,
    default: {success: jest.fn()},
}));

const policy = {
    id: POLICY_ID,
    name: POLICY_NAME,
    type: CONST.POLICY.TYPE.CORPORATE,
    role: CONST.POLICY.ROLE.ADMIN,
    owner: ADMIN_EMAIL,
    employeeList: {[ADMIN_EMAIL]: {email: ADMIN_EMAIL, role: CONST.POLICY.ROLE.ADMIN}},
    outputCurrency: 'USD',
    pendingAction: null,
    errors: {},
} as Policy;

async function renderAndPressInvite(isFromCreateMenu: boolean) {
    render(
        <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider, CurrentUserPersonalDetailsProvider]}>
            <PortalProvider>
                <NavigationContainer>
                    <DynamicWorkspaceInviteMessagePage
                        // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- only route.params is read in this page
                        route={{params: {policyID: POLICY_ID, isFromCreateMenu: isFromCreateMenu ? 'true' : undefined}} as never}
                        // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- navigation object is unused in this test
                        navigation={{} as never}
                    />
                </NavigationContainer>
            </PortalProvider>
        </ComposeProviders>,
    );
    await waitForBatchedUpdatesWithAct();
    fireEvent.press(screen.getByText('Invite'));
    await waitForBatchedUpdatesWithAct();
}

describe('WorkspaceInviteMessageComponent opened from the Create menu', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        jest.clearAllMocks();
        await act(async () => {
            await Onyx.clear();
            await Onyx.set(ONYXKEYS.HAS_LOADED_APP, true);
            await Onyx.set(ONYXKEYS.IS_LOADING_REPORT_DATA, false);
            await Onyx.set(ONYXKEYS.BETAS, []);
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, policy);
            await Onyx.merge(ONYXKEYS.SESSION, {email: ADMIN_EMAIL, accountID: 1});
            await Onyx.set(`${ONYXKEYS.COLLECTION.WORKSPACE_INVITE_MEMBERS_DRAFT}${POLICY_ID}`, {[BOB_EMAIL]: 2, [CAROL_EMAIL]: 3});
        });
        await waitForBatchedUpdatesWithAct();
    });

    it('closes the panel in place and confirms the invite with a growl that opens the Members page', async () => {
        // Given the confirm step of an invite that started from the Create menu, with two people picked
        // When the admin presses Invite
        await renderAndPressInvite(true);

        // Then the panel closes without opening the workspace, and a growl names the count and the workspace
        expect(Navigation.dismissModal).toHaveBeenCalledWith();
        expect(Navigation.navigate).not.toHaveBeenCalled();
        expect(Growl.success).toHaveBeenCalledWith(expect.objectContaining({bodyText: `2 members invited to ${POLICY_NAME}`}));

        // When the admin presses View on the growl
        const action = jest.mocked(Growl.success).mock.lastCall?.[0].action;
        action?.onPress();

        // Then the workspace's Members page opens, where the invited members show up
        expect(action?.label).toBe('View');
        expect(Navigation.navigate).toHaveBeenCalledWith(ROUTES.WORKSPACE_MEMBERS.getRoute(POLICY_ID));
    });

    it('keeps the Members page flow without a growl', async () => {
        // Given the confirm step of an invite that started on the Members page
        // When the admin presses Invite
        await renderAndPressInvite(false);

        // Then the flow ends on the Members page as before, with no growl
        expect(Navigation.dismissModal).toHaveBeenCalled();
        expect(Growl.success).not.toHaveBeenCalled();
    });
});

import {act, render, screen, waitFor} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import HTMLEngineProvider from '@components/HTMLEngineProvider';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import {ModalProvider} from '@components/Modal/Global/ModalContext';
import OnyxListItemProvider from '@components/OnyxListItemProvider';
import PersonalDetailsByLoginProvider from '@components/PersonalDetailsByLoginProvider';

import {CurrentReportIDContextProvider} from '@hooks/useCurrentReportID';
import * as useResponsiveLayoutModule from '@hooks/useResponsiveLayout';
import type ResponsiveLayoutResult from '@hooks/useResponsiveLayout/types';

import createPlatformStackNavigator from '@libs/Navigation/PlatformStackNavigation/createPlatformStackNavigator';

import type {SettingsNavigatorParamList} from '@navigation/types';

import DynamicWorkspaceInviteMessageRolePage from '@pages/workspace/DynamicWorkspaceInviteMessageRolePage';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import {DYNAMIC_ROUTES} from '@src/ROUTES';
import SCREENS from '@src/SCREENS';

import type {ValueOf} from 'type-fest';

import {PortalProvider} from '@gorhom/portal';
import {NavigationContainer} from '@react-navigation/native';
import React from 'react';
import Onyx from 'react-native-onyx';

import createMock from '../utils/createMock';
import * as LHNTestUtils from '../utils/LHNTestUtils';
import {setPersonalDetailsList} from '../utils/PersonalDetailsTestUtils';
import * as TestHelper from '../utils/TestHelper';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

jest.mock('@src/components/ConfirmedRoute.tsx');

TestHelper.setupGlobalFetchMock();

const Stack = createPlatformStackNavigator<SettingsNavigatorParamList>();

const renderRolePage = (params: SettingsNavigatorParamList[typeof SCREENS.WORKSPACE.DYNAMIC_WORKSPACE_INVITE_MESSAGE_ROLE]) => {
    return render(
        <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider, HTMLEngineProvider, CurrentReportIDContextProvider, ModalProvider, PersonalDetailsByLoginProvider]}>
            <PortalProvider>
                <NavigationContainer>
                    <Stack.Navigator initialRouteName={SCREENS.WORKSPACE.DYNAMIC_WORKSPACE_INVITE_MESSAGE_ROLE}>
                        <Stack.Screen
                            name={SCREENS.WORKSPACE.DYNAMIC_WORKSPACE_INVITE_MESSAGE_ROLE}
                            component={DynamicWorkspaceInviteMessageRolePage}
                            initialParams={params}
                        />
                    </Stack.Navigator>
                </NavigationContainer>
            </PortalProvider>
        </ComposeProviders>,
    );
};

describe('DynamicWorkspaceInviteMessageRolePage', () => {
    const adminAccountID = 1206;
    const adminEmail = 'admin@example.com';

    const policy = {
        ...LHNTestUtils.getFakePolicy(),
        role: CONST.POLICY.ROLE.ADMIN,
        owner: adminEmail,
        ownerAccountID: adminAccountID,
        type: CONST.POLICY.TYPE.CORPORATE,
        employeeList: {
            [adminEmail]: {email: adminEmail, role: CONST.POLICY.ROLE.ADMIN},
        },
    };

    const roleName = (role: ValueOf<typeof CONST.POLICY.ROLE>) => TestHelper.translateLocal('workspace.common.roleName', role);

    beforeAll(() => {
        Onyx.init({
            keys: ONYXKEYS,
        });
    });

    beforeEach(async () => {
        await TestHelper.signInWithTestUser(adminAccountID, adminEmail, undefined, 'Admin');
        await act(async () => {
            await Onyx.set(ONYXKEYS.NVP_PREFERRED_LOCALE, CONST.LOCALES.EN);
            await setPersonalDetailsList({
                [adminAccountID]: TestHelper.buildPersonalDetails(adminEmail, adminAccountID, 'Admin'),
            });
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);
        });
        jest.spyOn(useResponsiveLayoutModule, 'default').mockReturnValue(
            createMock<ResponsiveLayoutResult>({
                isSmallScreenWidth: false,
                shouldUseNarrowLayout: false,
            }),
        );
    });

    afterEach(async () => {
        await act(async () => {
            await Onyx.clear();
        });
        jest.restoreAllMocks();
        jest.clearAllMocks();
    });

    it('hides Approve-only when shouldOnlyShowExpenseCreatorRoles is true', async () => {
        // Given a Control workspace admin opening the invite role picker with the expense-creator restriction
        const {unmount} = renderRolePage({
            policyID: policy.id,
            shouldOnlyShowExpenseCreatorRoles: 'true',
        });

        // When the role list finishes rendering
        await waitForBatchedUpdatesWithAct();

        // Then expense-creating roles are shown and Approve-only is hidden because cardholders must create expenses
        await waitFor(() => {
            expect(screen.getByText(TestHelper.translateLocal('common.member'))).toBeOnTheScreen();
        });
        expect(screen.getByText(roleName(CONST.POLICY.ROLE.ADMIN))).toBeOnTheScreen();
        expect(screen.queryByText(roleName(CONST.POLICY.ROLE.APPROVE_ONLY))).not.toBeOnTheScreen();

        unmount();
        await waitForBatchedUpdatesWithAct();
    });

    it('shows Approve-only when shouldOnlyShowExpenseCreatorRoles is omitted', async () => {
        // Given a Control workspace admin opening the invite role picker from a regular member invite
        const {unmount} = renderRolePage({
            policyID: policy.id,
        });

        // When the role list finishes rendering
        await waitForBatchedUpdatesWithAct();

        // Then Approve-only remains available for normal workspace invitations
        await waitFor(() => {
            expect(screen.getByText(roleName(CONST.POLICY.ROLE.APPROVE_ONLY))).toBeOnTheScreen();
        });

        unmount();
        await waitForBatchedUpdatesWithAct();
    });

    it('includes shouldOnlyShowExpenseCreatorRoles query param only when enabled', () => {
        // Given the dynamic invite role route builder
        // When built for a card invite vs a regular invite
        const restrictedRoute = DYNAMIC_ROUTES.WORKSPACE_INVITE_MESSAGE_ROLE.getRoute(true);
        const defaultRoute = DYNAMIC_ROUTES.WORKSPACE_INVITE_MESSAGE_ROLE.getRoute(false);

        // Then the query param is appended only for the restricted flow
        expect(restrictedRoute).toBe('role?shouldOnlyShowExpenseCreatorRoles=true');
        expect(defaultRoute).toBe('role');
    });
});

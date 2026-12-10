import {act, fireEvent, render, screen} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {CurrentUserPersonalDetailsProvider} from '@components/CurrentUserPersonalDetailsProvider';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';

import Navigation, {navigationRef} from '@navigation/Navigation';
import createPlatformStackNavigator from '@navigation/PlatformStackNavigation/createPlatformStackNavigator';
import type {DomainSplitNavigatorParamList} from '@navigation/types';

import DomainGroupsPage from '@pages/domain/Groups/DomainGroupsPage';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import SCREENS from '@src/SCREENS';

import {PortalProvider} from '@gorhom/portal';
import {NavigationContainer} from '@react-navigation/native';
import React from 'react';
import Onyx from 'react-native-onyx';

import * as TestHelper from '../utils/TestHelper';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

TestHelper.setupGlobalFetchMock();

const Stack = createPlatformStackNavigator<DomainSplitNavigatorParamList>();
const domainAccountID = 424242;
const adminAccountID = 1;
const adminAccessKey = `${CONST.DOMAIN.EXPENSIFY_ADMIN_ACCESS_PREFIX}${adminAccountID}` as const;

describe('DomainGroupsPage', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    afterEach(async () => {
        await act(async () => {
            await Onyx.clear();
        });
        jest.restoreAllMocks();
    });

    it.each([false, true])('opens the group form when domain verification is %s', async (validated) => {
        // Given a domain admin, whether or not the domain is verified
        await TestHelper.signInWithTestUser(adminAccountID);
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.DOMAIN}${domainAccountID}`, {email: '+@example.com', validated, [adminAccessKey]: adminAccountID});
        });
        const navigate = jest.spyOn(Navigation, 'navigate').mockImplementation(() => {});
        jest.spyOn(Navigation, 'dismissModal').mockImplementation(() => {});
        const {unmount} = render(
            <ComposeProviders components={[OnyxListItemProvider, CurrentUserPersonalDetailsProvider, LocaleContextProvider]}>
                <PortalProvider>
                    <NavigationContainer ref={navigationRef}>
                        <Stack.Navigator>
                            <Stack.Screen
                                name={SCREENS.DOMAIN.GROUPS}
                                component={DomainGroupsPage}
                                initialParams={{domainAccountID}}
                            />
                        </Stack.Navigator>
                    </NavigationContainer>
                </PortalProvider>
            </ComposeProviders>,
        );
        await waitForBatchedUpdatesWithAct();

        // When the admin presses New group
        fireEvent.press(await screen.findByRole(CONST.ROLE.BUTTON, {name: TestHelper.translateLocal('domain.groups.createNewGroupButton')}));

        // Then the admin reaches the group form, because only a preferred workspace needs a verified domain
        expect(navigate).toHaveBeenCalledWith(ROUTES.DOMAIN_GROUP_CREATE.getRoute(domainAccountID));

        unmount();
        await waitForBatchedUpdatesWithAct();
    });
});

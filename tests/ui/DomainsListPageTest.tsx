import {act, render, screen} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {CurrentUserPersonalDetailsProvider} from '@components/CurrentUserPersonalDetailsProvider';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';

import {navigationRef} from '@libs/Navigation/Navigation';
import createPlatformStackNavigator from '@libs/Navigation/PlatformStackNavigation/createPlatformStackNavigator';
import type {WorkspaceNavigatorParamList} from '@libs/Navigation/types';

import DomainsListPage from '@pages/domain/DomainsListPage';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import SCREENS from '@src/SCREENS';
import type {Beta, Domain} from '@src/types/onyx';

import {PortalProvider} from '@gorhom/portal';
import {NavigationContainer} from '@react-navigation/native';
import React from 'react';
import Onyx from 'react-native-onyx';

import * as TestHelper from '../utils/TestHelper';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

const MERGE_DOMAIN_ACCOUNT_ID = 7777;

const WorkspaceStack = createPlatformStackNavigator<WorkspaceNavigatorParamList>();

function renderDomainsListPage() {
    return render(
        <ComposeProviders components={[OnyxListItemProvider, CurrentUserPersonalDetailsProvider, LocaleContextProvider]}>
            <PortalProvider>
                <NavigationContainer ref={navigationRef}>
                    <WorkspaceStack.Navigator initialRouteName={SCREENS.DOMAINS_LIST}>
                        <WorkspaceStack.Screen
                            name={SCREENS.DOMAINS_LIST}
                            component={DomainsListPage}
                        />
                    </WorkspaceStack.Navigator>
                </NavigationContainer>
            </PortalProvider>
        </ComposeProviders>,
    );
}

function getBetas() {
    return new Promise<string[] | undefined>((resolve) => {
        const connection = Onyx.connect({
            key: ONYXKEYS.BETAS,
            callback: (value) => {
                connection.unsubscribe();
                resolve(value);
            },
        });
    });
}

// Seeds a verified domain the test user administers plus one reviewable merge request on it.
async function seedAdminDomainWithMergeRequest() {
    const domain: Domain = {
        accountID: MERGE_DOMAIN_ACCOUNT_ID,
        email: 'admin@merge.com',
        validated: true,
        // eslint-disable-next-line @typescript-eslint/naming-convention
        domain_defaultSecurityGroupID: '0',
    };
    Reflect.set(domain, `${CONST.DOMAIN.EXPENSIFY_ADMIN_ACCESS_PREFIX}0`, 1);
    await act(async () => {
        await Onyx.merge(`${ONYXKEYS.COLLECTION.DOMAIN}${MERGE_DOMAIN_ACCOUNT_ID}`, domain);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.DOMAIN_ACCOUNT_MERGE_REQUESTS_TO_REVIEW}${MERGE_DOMAIN_ACCOUNT_ID}`, {
            request1: {
                requestID: 'request1',
                requesterAccountID: 2,
                sourceAccountID: 3,
                targetAccountID: 4,
                sourceDomainAccountID: 99,
                targetDomainAccountID: MERGE_DOMAIN_ACCOUNT_ID,
                createdAt: '2026-11-20T00:00:00Z',
            },
        });
    });
}

// signInWithTestUser applies a deferred BETAS=['all'] write through the mocked Authenticate response, and 'all' enables every
// beta when no beta configuration is seeded. Wait for it to land, then set the exact betas the test wants as the final value.
async function settleBetas(betas: Beta[]) {
    for (let attempt = 0; attempt < 20 && !(await getBetas())?.includes(CONST.BETAS.ALL); attempt++) {
        await waitForBatchedUpdatesWithAct();
    }
    await act(async () => {
        await Onyx.set(ONYXKEYS.BETAS, betas);
    });
    await waitForBatchedUpdatesWithAct();
}

describe('DomainsListPage', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        jest.clearAllMocks();
        await act(async () => {
            await Onyx.set(ONYXKEYS.NVP_PREFERRED_LOCALE, CONST.LOCALES.EN);
        });
        await TestHelper.signInWithTestUser();
        await act(async () => {
            await Onyx.merge(ONYXKEYS.SESSION, {accountID: 1, email: 'test@user.com'});
        });
        await waitForBatchedUpdatesWithAct();
    });

    afterEach(async () => {
        await act(async () => {
            await Onyx.clear();
        });
        await waitForBatchedUpdatesWithAct();
    });

    it('shows the green indicator on a domain row with a reviewable account merge request', async () => {
        // Given an administered, verified domain that has a reviewable merge request and no errors or admin requests
        await seedAdminDomainWithMergeRequest();

        // When the domains list renders with the merge beta on
        renderDomainsListPage();
        await waitForBatchedUpdatesWithAct();
        await settleBetas([CONST.BETAS.MERGE_DOMAIN_ACCOUNTS]);

        // Then the row is shown with a single brick-road dot, the green indicator the merge-request branch drives.
        // The dot Icon has no accessibility label, so include hidden elements to reach it.
        expect(screen.getByText('merge.com')).toBeOnTheScreen();
        expect(screen.queryAllByTestId(CONST.DOT_INDICATOR_TEST_ID, {includeHiddenElements: true})).toHaveLength(1);
    });

    it('shows no indicator on a domain row when the merge beta is off even with a reviewable request', async () => {
        // Given the same administered domain and reviewable merge request but the merge beta turned off
        await seedAdminDomainWithMergeRequest();

        // When the domains list renders with the beta off
        renderDomainsListPage();
        await waitForBatchedUpdatesWithAct();
        await settleBetas([]);

        // Then the row shows but carries no dot, so the beta gates the indicator
        expect(screen.getByText('merge.com')).toBeOnTheScreen();
        expect(screen.queryAllByTestId(CONST.DOT_INDICATOR_TEST_ID, {includeHiddenElements: true})).toHaveLength(0);
    });
});

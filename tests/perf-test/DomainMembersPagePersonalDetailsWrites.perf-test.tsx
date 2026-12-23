import {act, screen} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {CurrentUserPersonalDetailsProvider} from '@components/CurrentUserPersonalDetailsProvider';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import {ModalProvider} from '@components/Modal/Global/ModalContext';
import OnyxListItemProvider from '@components/OnyxListItemProvider';

import {CurrentReportIDContextProvider} from '@hooks/useCurrentReportID';
import * as useResponsiveLayoutModule from '@hooks/useResponsiveLayout';
import type ResponsiveLayoutResult from '@hooks/useResponsiveLayout/types';

import createPlatformStackNavigator from '@libs/Navigation/PlatformStackNavigation/createPlatformStackNavigator';

import type {DomainSplitNavigatorParamList} from '@navigation/types';

import DomainMembersPage from '@pages/domain/Members/DomainMembersPage';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import SCREENS from '@src/SCREENS';
import type {PersonalDetailsList} from '@src/types/onyx/PersonalDetails';

import type ReactNative from 'react-native';

import {PortalProvider} from '@gorhom/portal';
import {NavigationContainer} from '@react-navigation/native';
import React, {Profiler} from 'react';
import Onyx from 'react-native-onyx';
import {measureRenders} from 'reassure';

import {mergePersonalDetailsList} from '../utils/PersonalDetailsTestUtils';
import * as TestHelper from '../utils/TestHelper';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

jest.mock('@src/components/ConfirmedRoute.tsx');
jest.mock('@src/libs/Log');

jest.mock('@native-html/render', () => {
    const {View: MockView} = jest.requireActual<typeof ReactNative>('react-native');
    return {
        RenderHTMLConfigProvider: ({children}: {children: React.ReactNode}) => children,
        RenderHTMLSource: () => <MockView />,
    };
});

TestHelper.setupGlobalFetchMock();

const DOMAIN_ACCOUNT_ID = 123;
const DOMAIN_NAME = 'example.com';
const ADMIN_EMAIL = `admin@${DOMAIN_NAME}`;
const ADMIN_ACCOUNT_ID = 1;
const ADMIN_ACCESS_KEY = `${CONST.DOMAIN.EXPENSIFY_ADMIN_ACCESS_PREFIX}${ADMIN_ACCOUNT_ID}` as const;
const SECURITY_GROUP_KEY = `${CONST.DOMAIN.DOMAIN_SECURITY_GROUP_PREFIX}1` as const;
const WRITES_PER_SCENARIO = 10;
const UNRELATED_ACCOUNT_ID = 999999;
const MEMBER_COUNT = 200;
const FIRST_MEMBER_ACCOUNT_ID = 1001;

const Stack = createPlatformStackNavigator<DomainSplitNavigatorParamList>();

function buildDomainData(): {sharedMembers: Record<string, 'read'>; personalDetails: PersonalDetailsList} {
    const sharedMembers: Record<string, 'read'> = {};
    const personalDetails: PersonalDetailsList = {
        [ADMIN_ACCOUNT_ID]: TestHelper.buildPersonalDetails(ADMIN_EMAIL, ADMIN_ACCOUNT_ID, 'Admin'),
        [UNRELATED_ACCOUNT_ID]: TestHelper.buildPersonalDetails('unrelated@other.com', UNRELATED_ACCOUNT_ID, 'Unrelated'),
    };

    for (let index = 0; index < MEMBER_COUNT; index++) {
        const memberAccountID = FIRST_MEMBER_ACCOUNT_ID + index;
        sharedMembers[memberAccountID] = 'read';
        personalDetails[memberAccountID] = TestHelper.buildPersonalDetails(`member${index + 1}@${DOMAIN_NAME}`, memberAccountID, `Member ${index + 1}`);
    }

    return {sharedMembers, personalDetails};
}

let pageCommitCount = 0;

function ProfiledDomainMembersPage(props: React.ComponentProps<typeof DomainMembersPage>) {
    return (
        <Profiler
            id="DomainMembersPage"
            onRender={() => {
                pageCommitCount++;
            }}
        >
            <DomainMembersPage
                route={props.route}
                navigation={props.navigation}
            />
        </Profiler>
    );
}

const renderPage = () => (
    <ComposeProviders components={[OnyxListItemProvider, CurrentUserPersonalDetailsProvider, LocaleContextProvider, CurrentReportIDContextProvider]}>
        <PortalProvider>
            <ModalProvider>
                <NavigationContainer>
                    <Stack.Navigator initialRouteName={SCREENS.DOMAIN.MEMBERS}>
                        <Stack.Screen
                            name={SCREENS.DOMAIN.MEMBERS}
                            component={ProfiledDomainMembersPage}
                            initialParams={{domainAccountID: DOMAIN_ACCOUNT_ID}}
                        />
                    </Stack.Navigator>
                </NavigationContainer>
            </ModalProvider>
        </PortalProvider>
    </ComposeProviders>
);

const wideLayout: ResponsiveLayoutResult = {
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
};

// Reassure runs the scenario several times against one seeded Onyx, so every run writes names that don't exist yet
let run = 0;
const renameUnrelatedUser = async () => {
    for (let index = 0; index < WRITES_PER_SCENARIO; index++) {
        const displayName = `Unrelated ${run}-${index}`;
        // eslint-disable-next-line no-await-in-loop -- each rename must flush before the next so Reassure records one render per write
        await act(async () => {
            await mergePersonalDetailsList({[UNRELATED_ACCOUNT_ID]: {displayName}});
        });
    }
    run++;
};

beforeAll(() => {
    Onyx.init({keys: ONYXKEYS});
});

beforeEach(async () => {
    jest.spyOn(useResponsiveLayoutModule, 'default').mockReturnValue(wideLayout);
    const {sharedMembers, personalDetails} = buildDomainData();
    await TestHelper.signInWithTestUser(ADMIN_ACCOUNT_ID, ADMIN_EMAIL);
    await act(async () => {
        await Onyx.set(ONYXKEYS.NVP_PREFERRED_LOCALE, CONST.LOCALES.EN);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.DOMAIN}${DOMAIN_ACCOUNT_ID}`, {
            accountID: DOMAIN_ACCOUNT_ID,
            email: `+@${DOMAIN_NAME}`,
            validated: true,
            [ADMIN_ACCESS_KEY]: ADMIN_ACCOUNT_ID,
            [SECURITY_GROUP_KEY]: {name: 'Everyone', shared: sharedMembers},
        });
        await mergePersonalDetailsList(personalDetails);
    });
});

afterEach(async () => {
    await act(async () => {
        await Onyx.clear();
    });
    jest.clearAllMocks();
});

test('[DomainMembersPage] should not re-render the members page when a user outside the domain is renamed', async () => {
    const scenario = async () => {
        // Given the members page of a verified domain with 200 members has rendered
        await waitForBatchedUpdatesWithAct();
        await screen.findAllByText('Member 1 User');

        // And the list has finished its follow-up commits, so they don't count as caused by the writes
        await waitForBatchedUpdatesWithAct();

        // When a user who is not a domain member is renamed 10 times
        const pageCommitCountBeforeWrites = pageCommitCount;
        await renameUnrelatedUser();

        // Then the page doesn't commit, because none of the members it lists changed
        expect(pageCommitCount).toBe(pageCommitCountBeforeWrites);
    };

    await measureRenders(renderPage(), {scenario});
});

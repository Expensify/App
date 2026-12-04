import {act, screen} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import {ModalProvider} from '@components/Modal/Global/ModalContext';
import OnyxListItemProvider from '@components/OnyxListItemProvider';
import PersonalDetailsByLoginProvider from '@components/PersonalDetailsByLoginProvider';

import {CurrentReportIDContextProvider} from '@hooks/useCurrentReportID';
import * as useResponsiveLayoutModule from '@hooks/useResponsiveLayout';
import type ResponsiveLayoutResult from '@hooks/useResponsiveLayout/types';

import createPlatformStackNavigator from '@libs/Navigation/PlatformStackNavigation/createPlatformStackNavigator';

import type {WorkspaceSplitNavigatorParamList} from '@navigation/types';

import WorkspaceMembersPage from '@pages/workspace/WorkspaceMembersPage';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import SCREENS from '@src/SCREENS';
import type {PersonalDetailsList} from '@src/types/onyx/PersonalDetails';
import type {PolicyEmployeeList} from '@src/types/onyx/PolicyEmployee';

import type ReactNative from 'react-native';

import {PortalProvider} from '@gorhom/portal';
import {NavigationContainer} from '@react-navigation/native';
import React, {Profiler} from 'react';
import Onyx from 'react-native-onyx';
import {measureRenders} from 'reassure';

import * as LHNTestUtils from '../utils/LHNTestUtils';
import * as TestHelper from '../utils/TestHelper';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

jest.mock('@src/components/ConfirmedRoute.tsx');
jest.mock('@src/libs/Log');

jest.mock('react-native-render-html', () => {
    const {View: MockView} = jest.requireActual<typeof ReactNative>('react-native');
    return {
        RenderHTMLConfigProvider: ({children}: {children: React.ReactNode}) => children,
        RenderHTMLSource: () => <MockView />,
    };
});

TestHelper.setupGlobalFetchMock();

const POLICY_ID = 'workspace-members-pd-writes-perf-test';
const OWNER_EMAIL = 'test@user.com';
const OWNER_ACCOUNT_ID = 1;
const WRITES_PER_SCENARIO = 10;
const UNRELATED_ACCOUNT_ID = 999999;
// Longer than any run, but below setTimeout's 32-bit limit, past which Node fires the timer after 1ms instead
const TIMER_DELAY_OUTSIDE_RUN = 60 * 60 * 1000;

const Stack = createPlatformStackNavigator<WorkspaceSplitNavigatorParamList>();

const MEMBER_COUNT = 200;

// Every member submits to one of a few approvers, so useApprovalWorkflows builds real workflows with names
function buildWorkspaceData(): {employeeList: PolicyEmployeeList; personalDetails: PersonalDetailsList} {
    const employeeList: PolicyEmployeeList = {
        [OWNER_EMAIL]: {email: OWNER_EMAIL, role: CONST.POLICY.ROLE.ADMIN, submitsTo: OWNER_EMAIL},
    };
    const personalDetails: PersonalDetailsList = {
        [OWNER_ACCOUNT_ID]: TestHelper.buildPersonalDetails(OWNER_EMAIL, OWNER_ACCOUNT_ID, 'Owner'),
        [UNRELATED_ACCOUNT_ID]: TestHelper.buildPersonalDetails('unrelated@example.com', UNRELATED_ACCOUNT_ID, 'Unrelated'),
    };

    for (let index = 1; index <= MEMBER_COUNT; index++) {
        const memberEmail = `member${index}@example.com`;
        const memberAccountID = 1000 + index;
        const approverEmail = `member${(index % 5) + 1}@example.com`;
        employeeList[memberEmail] = {email: memberEmail, role: CONST.POLICY.ROLE.USER, submitsTo: approverEmail};
        personalDetails[memberAccountID] = TestHelper.buildPersonalDetails(memberEmail, memberAccountID, `Member ${index}`);
    }

    return {employeeList, personalDetails};
}

let pageCommitCount = 0;

function ProfiledWorkspaceMembersPage(props: React.ComponentProps<typeof WorkspaceMembersPage>) {
    return (
        <Profiler
            id="WorkspaceMembersPage"
            onRender={() => {
                pageCommitCount++;
            }}
        >
            <WorkspaceMembersPage
                route={props.route}
                navigation={props.navigation}
            />
        </Profiler>
    );
}

const renderPage = () => (
    <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider, CurrentReportIDContextProvider, PersonalDetailsByLoginProvider]}>
        <PortalProvider>
            <ModalProvider>
                <NavigationContainer>
                    <Stack.Navigator initialRouteName={SCREENS.WORKSPACE.MEMBERS}>
                        <Stack.Screen
                            name={SCREENS.WORKSPACE.MEMBERS}
                            component={ProfiledWorkspaceMembersPage}
                            initialParams={{policyID: POLICY_ID}}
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
            await Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, {[UNRELATED_ACCOUNT_ID]: {displayName}});
        });
    }
    run++;
};

beforeAll(() => {
    Onyx.init({keys: ONYXKEYS});
});

beforeEach(async () => {
    jest.spyOn(useResponsiveLayoutModule, 'default').mockReturnValue(wideLayout);
    // Two timers commit the page about 1s after it mounts: ScreenWrapper's transition fallback (no transitionEnd event fires
    // under Jest) and the table's debounced search announcement. On a slow runner they land in the middle of the writes, so
    // push both past the end of every run.
    // CONST is typed `as const`, so the delays are widened to number to accept a different value
    jest.replaceProperty<{SCREEN_TRANSITION_END_TIMEOUT: number}, 'SCREEN_TRANSITION_END_TIMEOUT'>(CONST, 'SCREEN_TRANSITION_END_TIMEOUT', TIMER_DELAY_OUTSIDE_RUN);
    jest.replaceProperty<{ACCESSIBILITY_ANNOUNCEMENT_DEBOUNCE_TIME: number}, 'ACCESSIBILITY_ANNOUNCEMENT_DEBOUNCE_TIME'>(
        CONST.TIMING,
        'ACCESSIBILITY_ANNOUNCEMENT_DEBOUNCE_TIME',
        TIMER_DELAY_OUTSIDE_RUN,
    );
    const {employeeList, personalDetails} = buildWorkspaceData();
    await TestHelper.signInWithTestUser(OWNER_ACCOUNT_ID, OWNER_EMAIL);
    await act(async () => {
        await Onyx.set(ONYXKEYS.NVP_PREFERRED_LOCALE, CONST.LOCALES.EN);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, {
            ...LHNTestUtils.getFakePolicy(POLICY_ID),
            type: CONST.POLICY.TYPE.CORPORATE,
            role: CONST.POLICY.ROLE.ADMIN,
            owner: OWNER_EMAIL,
            ownerAccountID: OWNER_ACCOUNT_ID,
            approver: OWNER_EMAIL,
            outputCurrency: 'USD',
            areWorkflowsEnabled: true,
            approvalMode: CONST.POLICY.APPROVAL_MODE.ADVANCED,
            employeeList,
        });
        await Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, personalDetails);
    });
});

afterEach(async () => {
    await act(async () => {
        await Onyx.clear();
    });
    jest.clearAllMocks();
});

test('[WorkspaceMembersPage] should not re-render the members page when a user outside the workspace is renamed', async () => {
    const scenario = async () => {
        // Given the members page of a workspace with 200 members and advanced approvals has rendered
        await waitForBatchedUpdatesWithAct();
        await screen.findAllByText('Member 1 User');

        // And the list has finished its follow-up commits, so they don't count as caused by the writes
        await waitForBatchedUpdatesWithAct();

        // When a user who is not in the workspace is renamed 10 times
        const pageCommitCountBeforeWrites = pageCommitCount;
        await renameUnrelatedUser();

        // Then the page doesn't commit, because none of the names it shows changed
        expect(pageCommitCount).toBe(pageCommitCountBeforeWrites);
    };

    await measureRenders(renderPage(), {scenario});
});

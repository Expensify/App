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

import WorkspaceWorkflowsPageRevamp from '@pages/workspace/workflows/WorkspaceWorkflowsPageRevamp';

import CONST from '@src/CONST';
import IntlStore from '@src/languages/IntlStore';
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

const POLICY_ID = 'workflows-approvals-pd-writes-perf-test';
const OWNER_EMAIL = 'test@user.com';
const OWNER_ACCOUNT_ID = 1;
const WRITES_PER_SCENARIO = 10;
const UNRELATED_ACCOUNT_ID = 999999;

const Stack = createPlatformStackNavigator<WorkspaceSplitNavigatorParamList>();

const WORKFLOW_COUNT = 50;
const MEMBERS_PER_WORKFLOW = 5;

function buildWorkspaceData(): {employeeList: PolicyEmployeeList; personalDetails: PersonalDetailsList} {
    const employeeList: PolicyEmployeeList = {
        [OWNER_EMAIL]: {email: OWNER_EMAIL, submitsTo: OWNER_EMAIL},
    };
    const personalDetails: PersonalDetailsList = {
        [OWNER_ACCOUNT_ID]: TestHelper.buildPersonalDetails(OWNER_EMAIL, OWNER_ACCOUNT_ID, 'Owner'),
        [UNRELATED_ACCOUNT_ID]: TestHelper.buildPersonalDetails('unrelated@example.com', UNRELATED_ACCOUNT_ID, 'Unrelated'),
    };

    for (let i = 1; i <= WORKFLOW_COUNT; i++) {
        const approverEmail = `approver${i}@example.com`;
        const approverAccountID = 1000 + i;
        employeeList[approverEmail] = {email: approverEmail};
        personalDetails[approverAccountID] = TestHelper.buildPersonalDetails(approverEmail, approverAccountID, `Approver ${i}`);

        for (let j = 1; j <= MEMBERS_PER_WORKFLOW; j++) {
            const memberEmail = `member${i}-${j}@example.com`;
            const memberAccountID = 100000 + i * 100 + j;
            employeeList[memberEmail] = {email: memberEmail, submitsTo: approverEmail};
            personalDetails[memberAccountID] = TestHelper.buildPersonalDetails(memberEmail, memberAccountID, `Member ${i}-${j}`);
        }
    }

    return {employeeList, personalDetails};
}

let pageCommitCount = 0;

function ProfiledWorkspaceWorkflowsPageRevamp(props: React.ComponentProps<typeof WorkspaceWorkflowsPageRevamp>) {
    return (
        <Profiler
            id="WorkspaceWorkflowsPage"
            onRender={() => {
                pageCommitCount++;
            }}
        >
            <WorkspaceWorkflowsPageRevamp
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
                    <Stack.Navigator initialRouteName={SCREENS.WORKSPACE.WORKFLOWS}>
                        <Stack.Screen
                            name={SCREENS.WORKSPACE.WORKFLOWS}
                            component={ProfiledWorkspaceWorkflowsPageRevamp}
                            initialParams={{policyID: POLICY_ID, tab: CONST.TAB.WORKFLOWS.APPROVALS}}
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

// Load the translations before the first render. Otherwise the first run loads them, and the page can commit after
// the scenario finds the label. The commit count then includes a commit that the writes did not cause.
beforeAll(() => {
    Onyx.init({keys: ONYXKEYS});
    return IntlStore.load(CONST.LOCALES.EN);
});

beforeEach(async () => {
    jest.spyOn(useResponsiveLayoutModule, 'default').mockReturnValue(wideLayout);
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
            reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_NO,
            employeeList,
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

test('[Workflows] should not re-render the approvals tab when a user outside the workspace is renamed', async () => {
    const scenario = async () => {
        // Given the approvals tab of a workspace with 50 approval workflows has rendered
        await waitForBatchedUpdatesWithAct();
        await screen.findByLabelText(TestHelper.translateLocal('workflowsPage.findWorkflow'));

        // And the list has finished its follow-up commits, so they don't count as caused by the writes
        await waitForBatchedUpdatesWithAct();

        // When a user who is not in the workspace is renamed 10 times
        const pageCommitCountBeforeWrites = pageCommitCount;
        await renameUnrelatedUser();

        // Then the tab doesn't commit, because none of the names it shows changed
        expect(pageCommitCount).toBe(pageCommitCountBeforeWrites);
    };

    await measureRenders(renderPage(), {scenario});
});

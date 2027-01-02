import {act, fireEvent, render, screen} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import {ModalProvider} from '@components/Modal/Global/ModalContext';
import OnyxListItemProvider from '@components/OnyxListItemProvider';

import {CurrentReportIDContextProvider} from '@hooks/useCurrentReportID';
import * as useResponsiveLayoutModule from '@hooks/useResponsiveLayout';
import type ResponsiveLayoutResult from '@hooks/useResponsiveLayout/types';

import Navigation from '@libs/Navigation/Navigation';
import createPlatformStackNavigator from '@libs/Navigation/PlatformStackNavigation/createPlatformStackNavigator';

import type {WorkspaceSplitNavigatorParamList} from '@navigation/types';

import WorkspaceWorkflowsPageRevamp from '@pages/workspace/workflows/WorkspaceWorkflowsPageRevamp';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES, {DYNAMIC_ROUTES} from '@src/ROUTES';
import SCREENS from '@src/SCREENS';
import type {Beta, Policy} from '@src/types/onyx';

import {PortalProvider} from '@gorhom/portal';
import {NavigationContainer} from '@react-navigation/native';
import React from 'react';
import Onyx from 'react-native-onyx';

import getOnyxValue from '../utils/getOnyxValue';
import * as LHNTestUtils from '../utils/LHNTestUtils';
import * as TestHelper from '../utils/TestHelper';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

jest.mock('@src/components/ConfirmedRoute.tsx');

TestHelper.setupGlobalFetchMock();

const POLICY_ID = 'workflows-add-approval-workflow-test';
const OWNER_EMAIL = 'test@user.com';
const OWNER_ACCOUNT_ID = 1;
const Stack = createPlatformStackNavigator<WorkspaceSplitNavigatorParamList>();

const buildPolicy = (policyOverrides: Partial<Policy>): Policy => ({
    ...LHNTestUtils.getFakePolicy(POLICY_ID),
    type: CONST.POLICY.TYPE.CORPORATE,
    role: CONST.POLICY.ROLE.ADMIN,
    owner: OWNER_EMAIL,
    approver: OWNER_EMAIL,
    outputCurrency: 'USD',
    areWorkflowsEnabled: true,
    reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_NO,
    employeeList: {[OWNER_EMAIL]: {email: OWNER_EMAIL, submitsTo: OWNER_EMAIL, forwardsTo: undefined}},
    ...policyOverrides,
});

const setupPolicy = async (policyOverrides: Partial<Policy>) => {
    await act(async () => {
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, buildPolicy(policyOverrides));
        await Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, {[OWNER_ACCOUNT_ID]: TestHelper.buildPersonalDetails(OWNER_EMAIL, OWNER_ACCOUNT_ID, 'Owner')});
    });
};

const renderPage = () =>
    render(
        <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider, CurrentReportIDContextProvider]}>
            <PortalProvider>
                <ModalProvider>
                    <NavigationContainer>
                        <Stack.Navigator initialRouteName={SCREENS.WORKSPACE.WORKFLOWS}>
                            <Stack.Screen
                                name={SCREENS.WORKSPACE.WORKFLOWS}
                                component={WorkspaceWorkflowsPageRevamp}
                                initialParams={{policyID: POLICY_ID, tab: CONST.TAB.WORKFLOWS.APPROVALS}}
                            />
                        </Stack.Navigator>
                    </NavigationContainer>
                </ModalProvider>
            </PortalProvider>
        </ComposeProviders>,
    );

describe('WorkflowsApprovalsTab - Add approval workflow', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        await act(async () => {
            await Onyx.set(ONYXKEYS.NVP_PREFERRED_LOCALE, CONST.LOCALES.EN);
        });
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
        jest.spyOn(useResponsiveLayoutModule, 'default').mockReturnValue(wideLayout);
        await TestHelper.signInWithTestUser(OWNER_ACCOUNT_ID, OWNER_EMAIL);
    });

    afterEach(async () => {
        await act(async () => {
            await Onyx.clear();
        });
        jest.clearAllMocks();
    });

    async function pressAddApprovalWorkflow(betas: Beta[]) {
        await act(async () => {
            await Onyx.set(ONYXKEYS.BETAS, betas);
        });
        await setupPolicy({approvalMode: CONST.POLICY.APPROVAL_MODE.ADVANCED});
        renderPage();
        await waitForBatchedUpdatesWithAct();
        const navigate = jest.spyOn(Navigation, 'navigate').mockImplementation(() => {});

        // The row ignores a press that carries no event
        fireEvent.press(screen.getByText(TestHelper.translateLocal('workflowsPage.addApprovalButton')), {nativeEvent: {}});
        await waitForBatchedUpdatesWithAct();

        return {navigate, draft: await getOnyxValue(ONYXKEYS.APPROVAL_WORKFLOW)};
    }

    it('opens the builder with a draft for this workspace on the builder beta', async () => {
        // Given a Control workspace and an admin on the builder beta
        // When the admin presses Add approval workflow
        const {navigate, draft} = await pressAddApprovalWorkflow([CONST.BETAS.APPROVAL_WORKFLOW_BUILDER]);

        // Then the builder opens on a draft that knows its workspace and doesn't start the step-by-step flow
        expect(navigate).toHaveBeenCalledWith(ROUTES.WORKSPACE_WORKFLOWS_APPROVALS_NEW.getRoute(POLICY_ID));
        expect(draft?.policyID).toBe(POLICY_ID);
        expect(draft?.isInitialFlow).toBe(false);
    });

    it('starts the step-by-step flow off the builder beta', async () => {
        // Given a Control workspace and an admin who isn't on the builder beta
        // When the admin presses Add approval workflow
        const {navigate, draft} = await pressAddApprovalWorkflow([]);

        // Then the flow starts by asking who the workflow is for
        expect(navigate).toHaveBeenCalledWith(expect.stringContaining(DYNAMIC_ROUTES.WORKSPACE_WORKFLOWS_APPROVALS_EXPENSES_FROM.path));
        expect(draft?.isInitialFlow).toBe(true);
    });
});

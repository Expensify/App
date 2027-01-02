import {act, render} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import {ModalProvider} from '@components/Modal/Global/ModalContext';
import OnyxListItemProvider from '@components/OnyxListItemProvider';
import PersonalDetailsByLoginProvider from '@components/PersonalDetailsByLoginProvider';

import {CurrentReportIDContextProvider} from '@hooks/useCurrentReportID';
import * as useResponsiveLayoutModule from '@hooks/useResponsiveLayout';
import type ResponsiveLayoutResult from '@hooks/useResponsiveLayout/types';

import {turnOffMobileSelectionMode, turnOnMobileSelectionMode} from '@libs/actions/MobileSelectionMode';
import createPlatformStackNavigator from '@libs/Navigation/PlatformStackNavigation/createPlatformStackNavigator';
import type {WorkspaceSplitNavigatorParamList} from '@libs/Navigation/types';

import WorkspaceTagsPage from '@pages/workspace/tags/WorkspaceTagsPage';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import SCREENS from '@src/SCREENS';

import {PortalProvider} from '@gorhom/portal';
import {NavigationContainer} from '@react-navigation/native';
import React from 'react';
import Onyx from 'react-native-onyx';

import * as LHNTestUtils from '../utils/LHNTestUtils';
import * as TestHelper from '../utils/TestHelper';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

type MockTableProps = {
    tags?: unknown[];
    shouldShowApproverColumn?: boolean;
    shouldShowGLCodeColumn?: boolean;
    selectedKeys: string[];
    onRowSelectionChange: (selectedKeys: string[]) => void;
};

let mockTableProps: MockTableProps | undefined;

// The table is replaced, so the test reads the rows the page hands to it
function mockTable(props: MockTableProps) {
    mockTableProps = props;
    return null;
}

jest.mock('@components/Tables/WorkspaceTagsTable', () => ({
    __esModule: true,
    default: (props: MockTableProps) => mockTable(props),
}));
jest.mock('@src/components/ConfirmedRoute.tsx');
jest.mock('@native-html/render', () => ({
    RenderHTMLConfigProvider: ({children}: {children: React.ReactNode}) => children,
    RenderHTMLSource: () => null,
}));

TestHelper.setupGlobalFetchMock();

const POLICY_ID = 'policy1';
const OWNER_EMAIL = 'owner@test.com';
const OWNER_ACCOUNT_ID = 1;

const WorkspaceSplitStack = createPlatformStackNavigator<WorkspaceSplitNavigatorParamList>();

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

function renderNavigator(navigator: React.ReactElement) {
    return render(
        <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider, CurrentReportIDContextProvider, PersonalDetailsByLoginProvider]}>
            <PortalProvider>
                <ModalProvider>
                    <NavigationContainer>{navigator}</NavigationContainer>
                </ModalProvider>
            </PortalProvider>
        </ComposeProviders>,
    );
}

async function selectRows(selectedKeys: string[]) {
    await act(async () => mockTableProps?.onRowSelectionChange(selectedKeys));
}

/** Selects a row, clears the selection and toggles the selection mode, checking that the table keeps receiving the very same rows. */
async function expectRowsToSurviveSelection(key: string) {
    await waitForBatchedUpdatesWithAct();
    const rows = mockTableProps?.tags;
    expect(rows?.length).toBeGreaterThan(0);

    await selectRows([key]);
    expect(mockTableProps?.selectedKeys).toEqual([key]);
    expect(mockTableProps?.tags).toBe(rows);

    await selectRows([]);
    expect(mockTableProps?.selectedKeys).toEqual([]);
    expect(mockTableProps?.tags).toBe(rows);

    // The selection mode can be on with nothing selected, so it must not be a part of the rows either
    await act(async () => turnOnMobileSelectionMode());
    await waitForBatchedUpdatesWithAct();
    expect(mockTableProps?.tags).toBe(rows);

    await act(async () => turnOffMobileSelectionMode());
    await waitForBatchedUpdatesWithAct();
    expect(mockTableProps?.tags).toBe(rows);
}

describe('Workspace tags rows during selection', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        mockTableProps = undefined;
        jest.spyOn(useResponsiveLayoutModule, 'default').mockReturnValue(wideLayout);
        await TestHelper.signInWithTestUser(OWNER_ACCOUNT_ID, OWNER_EMAIL);
        await act(async () => {
            await Onyx.set(ONYXKEYS.NVP_PREFERRED_LOCALE, CONST.LOCALES.EN);
            await Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, {
                [OWNER_ACCOUNT_ID]: TestHelper.buildPersonalDetails(OWNER_EMAIL, OWNER_ACCOUNT_ID, 'Owner'),
            });
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, {
                ...LHNTestUtils.getFakePolicy(POLICY_ID),
                type: CONST.POLICY.TYPE.CORPORATE,
                role: CONST.POLICY.ROLE.ADMIN,
                owner: OWNER_EMAIL,
                ownerAccountID: OWNER_ACCOUNT_ID,
                areTagsEnabled: true,
                pendingAction: undefined,
                // The approver column needs rules and workflows, so its values are a part of the rows too
                areRulesEnabled: true,
                areWorkflowsEnabled: true,
                approvalMode: CONST.POLICY.APPROVAL_MODE.ADVANCED,
                approver: OWNER_EMAIL,
                rules: {
                    approvalRules: [{approver: OWNER_EMAIL, applyWhen: [{condition: CONST.POLICY.RULE_CONDITIONS.MATCHES, field: CONST.POLICY.FIELDS.TAG, value: 'Travel'}]}],
                },
                employeeList: {[OWNER_EMAIL]: {email: OWNER_EMAIL, role: CONST.POLICY.ROLE.ADMIN, submitsTo: OWNER_EMAIL}},
            });
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${POLICY_ID}`, {
                List: {
                    name: 'List',
                    required: false,
                    orderWeight: 0,
                    // The server sends the GL code under this key
                    // eslint-disable-next-line hosted/naming-convention
                    tags: {Travel: {name: 'Travel', enabled: true, 'GL Code': '100'}},
                },
            });
            await Onyx.set(ONYXKEYS.IS_LOADING_APP, false);
        });
    });

    afterEach(async () => {
        await act(async () => {
            await Onyx.clear();
        });
    });

    it('keeps the same rows', async () => {
        // Given the tags table of a workspace, which can hold thousands of rows
        renderNavigator(
            <WorkspaceSplitStack.Navigator>
                <WorkspaceSplitStack.Screen
                    name={SCREENS.WORKSPACE.TAGS}
                    component={WorkspaceTagsPage}
                    initialParams={{policyID: POLICY_ID}}
                />
            </WorkspaceSplitStack.Navigator>,
        );

        // Then the approver and GL code columns are on, so their values are covered by the check below
        await waitForBatchedUpdatesWithAct();
        expect(mockTableProps).toMatchObject({shouldShowApproverColumn: true, shouldShowGLCodeColumn: true});
        expect(mockTableProps?.tags).toContainEqual(expect.objectContaining({value: 'Travel', approverAccountID: OWNER_ACCOUNT_ID, glCode: '100'}));

        // When a tag is selected and unselected
        // Then the rows are reused, so the table doesn't sort and measure them again
        await expectRowsToSurviveSelection('Travel');
    });
});

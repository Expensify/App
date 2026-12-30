import {act, fireEvent, render, screen} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import HTMLEngineProvider from '@components/HTMLEngineProvider';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import {ModalProvider} from '@components/Modal/Global/ModalContext';
import OnyxListItemProvider from '@components/OnyxListItemProvider';
import PersonalDetailsByLoginProvider from '@components/PersonalDetailsByLoginProvider';

import {CurrentReportIDContextProvider} from '@hooks/useCurrentReportID';
import * as useResponsiveLayoutModule from '@hooks/useResponsiveLayout';
import type ResponsiveLayoutResult from '@hooks/useResponsiveLayout/types';

import Navigation from '@libs/Navigation/Navigation';
import createPlatformStackNavigator from '@libs/Navigation/PlatformStackNavigation/createPlatformStackNavigator';

import type {SettingsNavigatorParamList} from '@navigation/types';

import DynamicTagSettingsPage from '@pages/workspace/tags/DynamicTagSettingsPage';

import * as TagActions from '@userActions/Policy/Tag';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import SCREENS from '@src/SCREENS';
import type {Policy, PolicyTagLists} from '@src/types/onyx';

import {PortalProvider} from '@gorhom/portal';
import {NavigationContainer} from '@react-navigation/native';
import React from 'react';
import Onyx from 'react-native-onyx';

import type * as MockReanimatedModalModule from '../utils/mockReanimatedModal';

import createMock from '../utils/createMock';
import * as LHNTestUtils from '../utils/LHNTestUtils';
import * as TestHelper from '../utils/TestHelper';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

jest.mock('@src/components/ConfirmedRoute.tsx');
jest.mock('@components/Modal/ReanimatedModal', () => {
    const {default: MockReanimatedModal} = jest.requireActual<typeof MockReanimatedModalModule>('../utils/mockReanimatedModal');
    return MockReanimatedModal;
});

TestHelper.setupGlobalFetchMock();

const SettingsStack = createPlatformStackNavigator<SettingsNavigatorParamList>();

const TAG_LIST = 'Project';
const TAG_LIST_ORDER_WEIGHT = 0;
const ALPHA = 'Project Alpha';
const BETA = 'Project Beta';
const GL_CODE = 'GL Code';

const adminAccountID = 1;
const adminEmail = 'admin@example.com';
const bobAccountID = 2;
const bobEmail = 'bob@example.com';

const renderTagSettings = (policyID: string, tagName: string) =>
    render(
        <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider, CurrentReportIDContextProvider, PersonalDetailsByLoginProvider, HTMLEngineProvider]}>
            <PortalProvider>
                <ModalProvider>
                    <NavigationContainer>
                        <SettingsStack.Navigator initialRouteName={SCREENS.WORKSPACE.DYNAMIC_TAG_SETTINGS}>
                            <SettingsStack.Screen
                                name={SCREENS.WORKSPACE.DYNAMIC_TAG_SETTINGS}
                                component={DynamicTagSettingsPage}
                                initialParams={{policyID, orderWeight: TAG_LIST_ORDER_WEIGHT, tagName}}
                            />
                        </SettingsStack.Navigator>
                    </NavigationContainer>
                </ModalProvider>
            </PortalProvider>
        </ComposeProviders>,
    );

type OpenTagSettingsParams = {
    isControl?: boolean;
    areWorkflowsEnabled?: boolean;
    hasAccountingConnection?: boolean;
    isNarrowLayout?: boolean;
};

describe('DynamicTagSettingsPage inline fields', () => {
    // Translated once the page has rendered, by when the locale has loaded.
    let nameLabel = '';
    let glCodeLabel = '';
    let approverLabel = '';

    /** Seeds a workspace with two tags and two members, and opens the settings of the first tag */
    const openTagSettings = async ({isControl = true, areWorkflowsEnabled = true, hasAccountingConnection = false, isNarrowLayout = false}: OpenTagSettingsParams = {}) => {
        await TestHelper.signInWithTestUser(adminAccountID, adminEmail, undefined, 'Admin');
        const policy = createMock<Policy>({
            ...LHNTestUtils.getFakePolicy(),
            type: isControl ? CONST.POLICY.TYPE.CORPORATE : CONST.POLICY.TYPE.TEAM,
            role: CONST.POLICY.ROLE.ADMIN,
            areTagsEnabled: true,
            areRulesEnabled: true,
            areWorkflowsEnabled,
            approvalMode: CONST.POLICY.APPROVAL_MODE.BASIC,
            employeeList: {
                [adminEmail]: {email: adminEmail, role: CONST.POLICY.ROLE.ADMIN},
                [bobEmail]: {email: bobEmail, role: CONST.POLICY.ROLE.USER},
            },
            connections: hasAccountingConnection ? {[CONST.POLICY.CONNECTIONS.NAME.QBO]: {}} : undefined,
        });
        const tags: PolicyTagLists = {
            [TAG_LIST]: {
                name: TAG_LIST,
                orderWeight: TAG_LIST_ORDER_WEIGHT,
                required: false,
                tags: {
                    [ALPHA]: {name: ALPHA, enabled: true, [GL_CODE]: '4100'},
                    [BETA]: {name: BETA, enabled: true},
                },
            },
        };
        await act(async () => {
            await Onyx.set(ONYXKEYS.PERSONAL_DETAILS_LIST, {
                [adminAccountID]: TestHelper.buildPersonalDetails(adminEmail, adminAccountID, 'Admin'),
                [bobAccountID]: TestHelper.buildPersonalDetails(bobEmail, bobAccountID, 'Bob'),
            });
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${policy.id}`, tags);
        });
        if (isNarrowLayout) {
            // A narrow layout opens the list as a sheet, which needs no measurement of the field the test renderer cannot give.
            jest.mocked(useResponsiveLayoutModule.default).mockReturnValue(createMock<ResponsiveLayoutResult>({isSmallScreenWidth: true, shouldUseNarrowLayout: true}));
        }
        renderTagSettings(policy.id, ALPHA);
        await waitForBatchedUpdatesWithAct();
        nameLabel = TestHelper.translateLocal('common.name');
        glCodeLabel = TestHelper.translateLocal('workspace.tags.glCode');
        approverLabel = TestHelper.translateLocal('workspace.tags.approverDescription');
        return {policy, tags};
    };

    const typeAndLeave = async (label: string, text: string) => {
        const input = screen.getByLabelText(label);
        fireEvent(input, 'focus');
        fireEvent.changeText(input, text);
        fireEvent(input, 'blur');
        await waitForBatchedUpdatesWithAct();
    };

    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS, evictableKeys: [ONYXKEYS.COLLECTION.REPORT_ACTIONS]});
    });

    beforeEach(async () => {
        await act(async () => {
            await Onyx.set(ONYXKEYS.NVP_PREFERRED_LOCALE, CONST.LOCALES.EN);
        });
        jest.spyOn(useResponsiveLayoutModule, 'default').mockReturnValue(createMock<ResponsiveLayoutResult>({isSmallScreenWidth: false, shouldUseNarrowLayout: false}));
    });

    afterEach(async () => {
        await act(async () => {
            await Onyx.clear();
        });
        jest.restoreAllMocks();
    });

    it('shows the name and the GL code of a tag as inputs holding their saved values', async () => {
        // Given a tag with a GL code on a Control workspace
        // When its settings open
        await openTagSettings();

        // Then each is an input the admin can type in on the settings themselves, instead of a row that opens a page
        expect(screen.getByLabelText(nameLabel).props.value).toBe(ALPHA);
        expect(screen.getByLabelText(glCodeLabel).props.value).toBe('4100');
    });

    it('renames the tag when the name input is left with a new name', async () => {
        // Given the settings of a tag
        const renamePolicyTag = jest.spyOn(TagActions, 'renamePolicyTag').mockImplementation(jest.fn());
        await openTagSettings();

        // When a new name is typed, with spaces around it, and the input is left
        await typeAndLeave(nameLabel, '  Project Gamma ');

        // Then the tag is renamed to the cleaned-up name, the way the name page saved it
        expect(renamePolicyTag).toHaveBeenCalledTimes(1);
        expect(renamePolicyTag).toHaveBeenCalledWith(expect.anything(), {oldName: ALPHA, newName: 'Project Gamma'}, TAG_LIST_ORDER_WEIGHT, expect.anything(), expect.anything());
    });

    it('shows an error instead of renaming the tag to a name another tag has', async () => {
        // Given a tag list that already has a Project Beta tag
        const renamePolicyTag = jest.spyOn(TagActions, 'renamePolicyTag').mockImplementation(jest.fn());
        await openTagSettings();

        // When the Project Alpha tag is renamed to Project Beta
        await typeAndLeave(nameLabel, BETA);

        // Then nothing is saved and the field says why, keeping what was typed so it can be fixed
        expect(renamePolicyTag).not.toHaveBeenCalled();
        expect(screen.getByText(TestHelper.translateLocal('workspace.tags.existingTagError'))).toBeOnTheScreen();
        expect(screen.getByLabelText(nameLabel).props.value).toBe(BETA);
    });

    it('does not save a field that is focused and left without a change', async () => {
        // Given the settings of a tag
        const renamePolicyTag = jest.spyOn(TagActions, 'renamePolicyTag').mockImplementation(jest.fn());
        const setPolicyTagGLCode = jest.spyOn(TagActions, 'setPolicyTagGLCode').mockImplementation(jest.fn());
        await openTagSettings();

        // When the name and the GL code are each focused and left as they were
        for (const label of [nameLabel, glCodeLabel]) {
            const input = screen.getByLabelText(label);
            fireEvent(input, 'focus');
            fireEvent(input, 'blur');
        }
        await waitForBatchedUpdatesWithAct();

        // Then no request is sent, since tabbing through the fields is not an edit
        expect(renamePolicyTag).not.toHaveBeenCalled();
        expect(setPolicyTagGLCode).not.toHaveBeenCalled();
    });

    it('saves the GL code when its input is left', async () => {
        // Given the settings of a tag on a Control workspace
        const setPolicyTagGLCode = jest.spyOn(TagActions, 'setPolicyTagGLCode').mockImplementation(jest.fn());
        const {policy} = await openTagSettings();

        // When a new GL code is typed, with spaces around it, and the input is left
        await typeAndLeave(glCodeLabel, ' 4200 ');

        // Then it is saved trimmed, through the write the GL code page used
        expect(setPolicyTagGLCode).toHaveBeenCalledTimes(1);
        expect(setPolicyTagGLCode).toHaveBeenCalledWith(expect.objectContaining({policyID: policy.id, tagName: ALPHA, tagListIndex: TAG_LIST_ORDER_WEIGHT, glCode: '4200'}));
    });

    it('shows an error instead of saving a GL code over the length limit', async () => {
        // Given the settings of a tag on a Control workspace
        const setPolicyTagGLCode = jest.spyOn(TagActions, 'setPolicyTagGLCode').mockImplementation(jest.fn());
        await openTagSettings();

        // When a GL code longer than the limit is typed and the input is left
        const tooLongCode = 'a'.repeat(CONST.MAX_LENGTH_256 + 1);
        await typeAndLeave(glCodeLabel, tooLongCode);

        // Then it is not saved and the field reports the limit
        expect(setPolicyTagGLCode).not.toHaveBeenCalled();
        expect(screen.getByText(TestHelper.translateLocal('common.error.characterLimitExceedCounter', tooLongCode.length, CONST.MAX_LENGTH_256))).toBeOnTheScreen();
    });

    it('locks the GL code while an accounting connection owns it', async () => {
        // Given a workspace connected to an accounting integration, which is where its GL codes come from
        await openTagSettings({hasAccountingConnection: true});

        // When the tag's settings show
        // Then the GL code is there to read but cannot be typed in, or the next sync would overwrite the edit
        const glCodeInput = screen.getByLabelText(glCodeLabel);
        expect(glCodeInput.props.value).toBe('4100');
        expect(glCodeInput.props.readOnly).toBe(true);
    });

    it('keeps the GL code as a row on a Collect workspace, and comes back to the settings after the upgrade', async () => {
        // Given a tag on a Collect workspace, which cannot edit GL codes without upgrading, opened at a known route
        const tagSettingsRoute = 'workspaces/1/tags/0/tag/Project%20Alpha';
        jest.spyOn(Navigation, 'getActiveRoute').mockReturnValue(tagSettingsRoute);
        const navigate = jest.spyOn(Navigation, 'navigate').mockImplementation(jest.fn());
        const {policy} = await openTagSettings({isControl: false});

        // When the GL code row is pressed
        expect(screen.getByLabelText(nameLabel).props.value).toBe(ALPHA);
        fireEvent.press(screen.getByRole('button', {name: new RegExp(`^${glCodeLabel}`)}), {nativeEvent: {}});

        // Then it opens the upgrade page with the settings as the page to return to, because after the upgrade the GL
        // code is an input on the settings and no longer has a page of its own to land on
        expect(navigate).toHaveBeenCalledTimes(1);
        expect(navigate).toHaveBeenCalledWith(ROUTES.WORKSPACE_UPGRADE.getRoute(policy.id, CONST.UPGRADE_FEATURE_INTRO_MAPPING.glCodes.alias, tagSettingsRoute));
    });

    it('comes back to the settings after upgrading from the Approver row on a Collect workspace', async () => {
        // Given a tag on a Collect workspace with rules on, which cannot pick an approver without upgrading, opened at a
        // known route
        const tagSettingsRoute = 'workspaces/1/tags/0/tag/Project%20Alpha';
        jest.spyOn(Navigation, 'getActiveRoute').mockReturnValue(tagSettingsRoute);
        const navigate = jest.spyOn(Navigation, 'navigate').mockImplementation(jest.fn());
        const {policy} = await openTagSettings({isControl: false});

        // When the Approver row is pressed
        fireEvent.press(screen.getByRole('button', {name: new RegExp(`^${approverLabel}`)}), {nativeEvent: {}});

        // Then it opens the upgrade page with the settings as the page to return to, because after the upgrade the
        // approver is picked on the settings and not on a page of its own
        expect(navigate).toHaveBeenCalledTimes(1);
        expect(navigate).toHaveBeenCalledWith(ROUTES.WORKSPACE_UPGRADE.getRoute(policy.id, CONST.UPGRADE_FEATURE_INTRO_MAPPING.rules.alias, tagSettingsRoute), {forceReplace: false});
    });

    it('deletes the renamed tag when Delete is confirmed while the name was still being edited', async () => {
        // Given the settings of a tag whose name is being edited, with the input still focused
        const deletePolicyTags = jest.spyOn(TagActions, 'deletePolicyTags').mockImplementation(jest.fn());
        jest.spyOn(Navigation, 'goBack').mockImplementation(jest.fn());
        await openTagSettings();
        const nameInput = screen.getByLabelText(nameLabel);
        fireEvent(nameInput, 'focus');
        fireEvent.changeText(nameInput, 'Project Gamma');

        // When Delete is pressed, the confirmation takes focus from the input, which saves the new name, and the user
        // then confirms
        fireEvent.press(screen.getByText(TestHelper.translateLocal('common.delete')), {nativeEvent: {}});
        await waitForBatchedUpdatesWithAct();
        fireEvent(nameInput, 'blur');
        await waitForBatchedUpdatesWithAct();
        const deleteLabels = screen.getAllByText(TestHelper.translateLocal('common.delete'));
        fireEvent.press(deleteLabels.at(-1) ?? nameInput);
        await waitForBatchedUpdatesWithAct();

        // Then the tag is deleted under its new name, because the old name no longer exists once the rename has run,
        // and deleting it would leave the renamed tag behind
        expect(deletePolicyTags).toHaveBeenCalledTimes(1);
        expect(deletePolicyTags).toHaveBeenCalledWith(expect.anything(), ['Project Gamma'], expect.anything(), expect.anything());
    });

    it('saves the approver picked in the Approver list without leaving the settings', async () => {
        // Given the settings of a tag on a workspace with approvals on
        const setPolicyTagApprover = jest.spyOn(TagActions, 'setPolicyTagApprover').mockImplementation(jest.fn());
        const {policy} = await openTagSettings({isNarrowLayout: true});

        // When the admin opens the Approver field and picks Bob
        fireEvent.press(screen.getByRole('button', {name: new RegExp(`^${approverLabel}`)}), {nativeEvent: {}});
        await waitForBatchedUpdatesWithAct();
        fireEvent.press(await screen.findByText('Bob User'));
        await waitForBatchedUpdatesWithAct();

        // Then Bob is saved as the tag's approver, through the write the approver page uses
        expect(setPolicyTagApprover).toHaveBeenCalledTimes(1);
        expect(setPolicyTagApprover).toHaveBeenCalledWith(expect.objectContaining({id: policy.id}), ALPHA, bobEmail);
    });

    it('locks the Approver field while workflows are off', async () => {
        // Given a workspace with workflows off, so a tag cannot have an approver
        await openTagSettings({areWorkflowsEnabled: false});

        // When the tag's settings show
        // Then the Approver field is there to read but not to press
        expect(screen.getByText(approverLabel)).toBeOnTheScreen();
        expect(screen.queryByRole('button', {name: new RegExp(`^${approverLabel}`)})).not.toBeOnTheScreen();
    });
});

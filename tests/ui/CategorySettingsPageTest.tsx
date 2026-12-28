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

import CategorySettingsPage from '@pages/workspace/categories/CategorySettingsPage';

import * as CategoryActions from '@userActions/Policy/Category';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import SCREENS from '@src/SCREENS';
import type {PolicyCategories} from '@src/types/onyx';

import {PortalProvider} from '@gorhom/portal';
import {NavigationContainer} from '@react-navigation/native';
import React from 'react';
import Onyx from 'react-native-onyx';

import type * as MockReanimatedModalModule from '../utils/mockReanimatedModal';

import createMock from '../utils/createMock';
import * as LHNTestUtils from '../utils/LHNTestUtils';
import {setPersonalDetailsList} from '../utils/PersonalDetailsTestUtils';
import * as TestHelper from '../utils/TestHelper';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

jest.mock('@src/components/ConfirmedRoute.tsx');
jest.mock('@components/Modal/ReanimatedModal', () => {
    const {default: MockReanimatedModal} = jest.requireActual<typeof MockReanimatedModalModule>('../utils/mockReanimatedModal');
    return MockReanimatedModal;
});

TestHelper.setupGlobalFetchMock();

const SettingsStack = createPlatformStackNavigator<SettingsNavigatorParamList>();

const MEALS = 'Meals';
const TRAVEL = 'Travel';
const GL_CODE = 'GL Code';

const renderCategorySettings = (policyID: string, categoryName: string) =>
    render(
        <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider, CurrentReportIDContextProvider, PersonalDetailsByLoginProvider, HTMLEngineProvider]}>
            <PortalProvider>
                <ModalProvider>
                    <NavigationContainer>
                        <SettingsStack.Navigator initialRouteName={SCREENS.WORKSPACE.DYNAMIC_CATEGORY_SETTINGS}>
                            <SettingsStack.Screen
                                name={SCREENS.WORKSPACE.DYNAMIC_CATEGORY_SETTINGS}
                                component={CategorySettingsPage}
                                initialParams={{policyID, categoryName}}
                            />
                        </SettingsStack.Navigator>
                    </NavigationContainer>
                </ModalProvider>
            </PortalProvider>
        </ComposeProviders>,
    );

describe('CategorySettingsPage inline fields', () => {
    // Translated once the page has rendered, by when the locale has loaded.
    let nameLabel = '';
    let glCodeLabel = '';
    let payrollCodeLabel = '';
    let visibleToLabel = '';

    /** Seeds a workspace with two categories and opens the settings of the first */
    const openCategorySettings = async ({isControl = true, isCategoryEnabled = true}: {isControl?: boolean; isCategoryEnabled?: boolean} = {}) => {
        await TestHelper.signInWithTestUser();
        const policy = {
            ...LHNTestUtils.getFakePolicy(),
            type: isControl ? CONST.POLICY.TYPE.CORPORATE : CONST.POLICY.TYPE.TEAM,
            role: CONST.POLICY.ROLE.ADMIN,
            areCategoriesEnabled: true,
        };
        const categories: PolicyCategories = {
            [MEALS]: {name: MEALS, enabled: isCategoryEnabled, [GL_CODE]: '6400'},
            [TRAVEL]: {name: TRAVEL, enabled: true},
        };
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${policy.id}`, categories);
        });
        renderCategorySettings(policy.id, MEALS);
        await waitForBatchedUpdatesWithAct();
        nameLabel = TestHelper.translateLocal('common.name');
        glCodeLabel = TestHelper.translateLocal('workspace.categories.glCode');
        payrollCodeLabel = TestHelper.translateLocal('workspace.categories.payrollCode');
        visibleToLabel = TestHelper.translateLocal('workspace.categories.visibleTo');
        return {policy, categories};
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

    it('shows the name and the codes of a category as inputs holding their saved values', async () => {
        // Given a category with a GL code and no payroll code on a Control workspace
        // When its settings open
        await openCategorySettings();

        // Then each is an input the admin can type in on the settings themselves, instead of a row that opens a page
        expect(screen.getByLabelText(nameLabel).props.value).toBe(MEALS);
        expect(screen.getByLabelText(glCodeLabel).props.value).toBe('6400');
        expect(screen.getByLabelText(payrollCodeLabel).props.value).toBe('');
    });

    it('renames the category when the name input is left with a new name', async () => {
        // Given the settings of a category
        const renamePolicyCategory = jest.spyOn(CategoryActions, 'renamePolicyCategory').mockImplementation(jest.fn());
        await openCategorySettings();

        // When a new name is typed, with spaces around it, and the input is left
        await typeAndLeave(nameLabel, '  Meals and Entertainment ');

        // Then the category is renamed to the cleaned-up name, the way the name page saved it
        expect(renamePolicyCategory).toHaveBeenCalledTimes(1);
        expect(renamePolicyCategory).toHaveBeenCalledWith(expect.anything(), {oldName: MEALS, newName: 'Meals and Entertainment'}, expect.anything(), expect.anything());
    });

    it('shows an error instead of renaming the category to a name another category has', async () => {
        // Given a workspace that already has a Travel category
        const renamePolicyCategory = jest.spyOn(CategoryActions, 'renamePolicyCategory').mockImplementation(jest.fn());
        await openCategorySettings();

        // When the Meals category is renamed to Travel
        await typeAndLeave(nameLabel, TRAVEL);

        // Then nothing is saved and the field says why, keeping what was typed so it can be fixed
        expect(renamePolicyCategory).not.toHaveBeenCalled();
        expect(screen.getByText(TestHelper.translateLocal('workspace.categories.existingCategoryError'))).toBeOnTheScreen();
        expect(screen.getByLabelText(nameLabel).props.value).toBe(TRAVEL);
    });

    it('does not save a field that is focused and left without a change', async () => {
        // Given the settings of a category
        const renamePolicyCategory = jest.spyOn(CategoryActions, 'renamePolicyCategory').mockImplementation(jest.fn());
        const setPolicyCategoryGLCode = jest.spyOn(CategoryActions, 'setPolicyCategoryGLCode').mockImplementation(jest.fn());
        await openCategorySettings();

        // When the name and the GL code are each focused and left as they were
        for (const label of [nameLabel, glCodeLabel]) {
            const input = screen.getByLabelText(label);
            fireEvent(input, 'focus');
            fireEvent(input, 'blur');
        }
        await waitForBatchedUpdatesWithAct();

        // Then no request is sent, since tabbing through the fields is not an edit
        expect(renamePolicyCategory).not.toHaveBeenCalled();
        expect(setPolicyCategoryGLCode).not.toHaveBeenCalled();
    });

    it('saves the GL code and the payroll code when their inputs are left', async () => {
        // Given the settings of a category on a Control workspace
        const setPolicyCategoryGLCode = jest.spyOn(CategoryActions, 'setPolicyCategoryGLCode').mockImplementation(jest.fn());
        const setPolicyCategoryPayrollCode = jest.spyOn(CategoryActions, 'setPolicyCategoryPayrollCode').mockImplementation(jest.fn());
        const {policy} = await openCategorySettings();

        // When a new GL code and a payroll code are typed and their inputs are left
        await typeAndLeave(glCodeLabel, ' 6500 ');
        await typeAndLeave(payrollCodeLabel, 'PAY-1');

        // Then each is saved trimmed, through the write its page used
        expect(setPolicyCategoryGLCode).toHaveBeenCalledWith(policy.id, MEALS, '6500', expect.anything());
        expect(setPolicyCategoryPayrollCode).toHaveBeenCalledWith(policy.id, MEALS, 'PAY-1', expect.anything());
    });

    it('shows an error instead of saving a GL code over the length limit', async () => {
        // Given the settings of a category on a Control workspace
        const setPolicyCategoryGLCode = jest.spyOn(CategoryActions, 'setPolicyCategoryGLCode').mockImplementation(jest.fn());
        await openCategorySettings();

        // When a GL code longer than the limit is typed and the input is left
        const tooLongCode = 'a'.repeat(CONST.MAX_LENGTH_256 + 1);
        await typeAndLeave(glCodeLabel, tooLongCode);

        // Then it is not saved and the field reports the limit
        expect(setPolicyCategoryGLCode).not.toHaveBeenCalled();
        expect(screen.getByText(TestHelper.translateLocal('common.error.characterLimitExceedCounter', tooLongCode.length, CONST.MAX_LENGTH_256))).toBeOnTheScreen();
    });

    it('shows an error instead of saving a GL code that holds an HTML tag', async () => {
        // Given the settings of a category on a Control workspace
        const setPolicyCategoryGLCode = jest.spyOn(CategoryActions, 'setPolicyCategoryGLCode').mockImplementation(jest.fn());
        await openCategorySettings();

        // When a GL code wrapped in an HTML tag is typed and the input is left
        await typeAndLeave(glCodeLabel, '<b>7288</b>');

        // Then it is not saved and the field reports the invalid character, the way the GL code page's form did
        expect(setPolicyCategoryGLCode).not.toHaveBeenCalled();
        expect(screen.getByText(TestHelper.translateLocal('common.error.invalidCharacter'))).toBeOnTheScreen();
    });

    it('does not rename the category to a name that only differs from another one by an invisible character', async () => {
        // Given a workspace that already has a Travel category
        const renamePolicyCategory = jest.spyOn(CategoryActions, 'renamePolicyCategory').mockImplementation(jest.fn());
        await openCategorySettings();

        // When the Meals category is renamed to Travel followed by a zero-width space, as a pasted name can be
        await typeAndLeave(nameLabel, `${TRAVEL}\u200B`);

        // Then the invisible character is dropped before the check, so the name is caught as a duplicate instead of
        // saving a second category that looks the same
        expect(renamePolicyCategory).not.toHaveBeenCalled();
        expect(screen.getByText(TestHelper.translateLocal('workspace.categories.existingCategoryError'))).toBeOnTheScreen();
    });

    it('shows Visible to as a dropdown field, locked while the category is disabled', async () => {
        // Given an enabled category on a Control workspace
        const {policy} = await openCategorySettings();

        // When its settings show
        // Then Visible to reports a closed list, which is how a field that opens its list in place reads
        expect(screen.getByRole('button', {name: new RegExp(`^${visibleToLabel}`)}).props.accessibilityState).toMatchObject({expanded: false});

        // When the category is disabled, whose visibility the server refuses to change
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${policy.id}`, {[MEALS]: {enabled: false}});
        });
        await waitForBatchedUpdatesWithAct();

        // Then the field stays, but no longer as something to press
        expect(screen.queryByRole('button', {name: new RegExp(`^${visibleToLabel}`)})).not.toBeOnTheScreen();
        expect(screen.getByText(visibleToLabel)).toBeOnTheScreen();
    });

    it('keeps the GL code and payroll code as rows on a Collect workspace, where they open the upgrade page', async () => {
        // Given a category on a Collect workspace, which cannot edit GL or payroll codes without upgrading
        await openCategorySettings({isControl: false});

        // When its settings show
        // Then the name is still an input, while the codes are rows to press and Visible to is not offered at all
        expect(screen.getByLabelText(nameLabel).props.value).toBe(MEALS);
        expect(screen.getByRole('button', {name: new RegExp(`^${glCodeLabel}`)})).toBeOnTheScreen();
        expect(screen.getByRole('button', {name: new RegExp(`^${payrollCodeLabel}`)})).toBeOnTheScreen();
        expect(screen.queryByText(visibleToLabel)).not.toBeOnTheScreen();
    });

    it('comes back to the category settings after upgrading from the GL code or payroll code row', async () => {
        // Given a category on a Collect workspace, opened at a known route
        const categorySettingsRoute = 'workspaces/1/categories/Meals';
        jest.spyOn(Navigation, 'getActiveRoute').mockReturnValue(categorySettingsRoute);
        const navigate = jest.spyOn(Navigation, 'navigate').mockImplementation(jest.fn());
        const {policy} = await openCategorySettings({isControl: false});

        // When the GL code row and then the payroll code row are pressed
        fireEvent.press(screen.getByRole('button', {name: new RegExp(`^${glCodeLabel}`)}), {nativeEvent: {}});
        fireEvent.press(screen.getByRole('button', {name: new RegExp(`^${payrollCodeLabel}`)}), {nativeEvent: {}});

        // Then each opens the upgrade page with the settings as the page to return to, because after the upgrade the
        // codes are inputs on the settings and no longer have a page of their own to land on
        const upgradeRoute = ROUTES.WORKSPACE_UPGRADE.getRoute(policy.id, CONST.UPGRADE_FEATURE_INTRO_MAPPING.glAndPayrollCodes.alias, categorySettingsRoute);
        expect(navigate).toHaveBeenCalledTimes(2);
        expect(navigate).toHaveBeenNthCalledWith(1, upgradeRoute);
        expect(navigate).toHaveBeenNthCalledWith(2, upgradeRoute);
    });

    describe('dropdown fields', () => {
        const adminAccountID = 1;
        const adminEmail = 'admin@example.com';
        const bobAccountID = 2;
        const bobEmail = 'bob@example.com';
        const carolAccountID = 3;
        const carolEmail = 'carol@example.com';

        /** Seeds a Control workspace with three members and category rules, and opens the settings of Meals */
        const openCategorySettingsWithMembers = async ({areWorkflowsEnabled = true}: {areWorkflowsEnabled?: boolean} = {}) => {
            await TestHelper.signInWithTestUser(adminAccountID, adminEmail, undefined, 'Admin');
            const policy = {
                ...LHNTestUtils.getFakePolicy(),
                type: CONST.POLICY.TYPE.CORPORATE,
                role: CONST.POLICY.ROLE.ADMIN,
                areCategoriesEnabled: true,
                areRulesEnabled: true,
                areWorkflowsEnabled,
                approvalMode: CONST.POLICY.APPROVAL_MODE.BASIC,
                employeeList: {
                    [adminEmail]: {email: adminEmail, role: CONST.POLICY.ROLE.ADMIN},
                    [bobEmail]: {email: bobEmail, role: CONST.POLICY.ROLE.USER},
                    [carolEmail]: {email: carolEmail, role: CONST.POLICY.ROLE.USER},
                },
            };
            // Every member can use both categories, so hiding Meals from one of them leaves that member with Travel.
            const categories: PolicyCategories = {
                [MEALS]: {name: MEALS, enabled: true, commentHint: 'List who attended'},
                [TRAVEL]: {name: TRAVEL, enabled: true},
            };
            await act(async () => {
                await setPersonalDetailsList({
                    [adminAccountID]: TestHelper.buildPersonalDetails(adminEmail, adminAccountID, 'Admin'),
                    [bobAccountID]: TestHelper.buildPersonalDetails(bobEmail, bobAccountID, 'Bob'),
                    [carolAccountID]: TestHelper.buildPersonalDetails(carolEmail, carolAccountID, 'Carol'),
                });
                await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);
                await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${policy.id}`, categories);
            });
            // A narrow layout opens the list as a sheet, which needs no measurement of the field the test renderer cannot give.
            jest.mocked(useResponsiveLayoutModule.default).mockReturnValue(createMock<ResponsiveLayoutResult>({isSmallScreenWidth: true, shouldUseNarrowLayout: true}));
            renderCategorySettings(policy.id, MEALS);
            await waitForBatchedUpdatesWithAct();
            visibleToLabel = TestHelper.translateLocal('workspace.categories.visibleTo');
            return {policy};
        };

        it('saves the members picked in the Visible to list without leaving the settings', async () => {
            // Given the settings of a category every member can use
            const setPolicyCategoryMemberVisibility = jest.spyOn(CategoryActions, 'setPolicyCategoryMemberVisibility').mockImplementation(jest.fn());
            const {policy} = await openCategorySettingsWithMembers();

            // When the admin opens the Visible to field, unchecks Carol and saves
            fireEvent.press(screen.getByRole('button', {name: new RegExp(`^${visibleToLabel}`)}), {nativeEvent: {}});
            await waitForBatchedUpdatesWithAct();
            fireEvent.press(await screen.findByText('Carol User'));
            fireEvent.press(screen.getByText(TestHelper.translateLocal('common.save')));
            await waitForBatchedUpdatesWithAct();

            // Then the category is saved as visible to the other two, through the write the Visible to page uses
            expect(setPolicyCategoryMemberVisibility).toHaveBeenCalledTimes(1);
            expect(setPolicyCategoryMemberVisibility).toHaveBeenCalledWith(policy.id, [MEALS], [adminAccountID, bobAccountID], [carolAccountID], expect.anything(), expect.anything());
        });

        it('saves the approver picked in the Approver list without leaving the settings', async () => {
            // Given the settings of a category on a workspace with approvals on
            const setPolicyCategoryApprover = jest.spyOn(CategoryActions, 'setPolicyCategoryApprover').mockImplementation(jest.fn());
            const {policy} = await openCategorySettingsWithMembers();
            const approverLabel = TestHelper.translateLocal('workspace.rules.categoryRules.approver');

            // When the admin opens the Approver field and picks Bob
            fireEvent.press(screen.getByRole('button', {name: new RegExp(`^${approverLabel}`)}), {nativeEvent: {}});
            await waitForBatchedUpdatesWithAct();
            fireEvent.press(await screen.findByText('Bob User'));
            await waitForBatchedUpdatesWithAct();

            // Then Bob is saved as the category's approver, through the write the approver page uses
            expect(setPolicyCategoryApprover).toHaveBeenCalledWith(policy.id, MEALS, bobEmail, []);
        });

        it('locks the Approver field while workflows are off', async () => {
            // Given a workspace with workflows off, so a category cannot have an approver
            await openCategorySettingsWithMembers({areWorkflowsEnabled: false});
            const approverLabel = TestHelper.translateLocal('workspace.rules.categoryRules.approver');

            // When the category's settings show
            // Then the Approver field is there to read but not to press
            expect(screen.getByText(approverLabel)).toBeOnTheScreen();
            expect(screen.queryByRole('button', {name: new RegExp(`^${approverLabel}`)})).not.toBeOnTheScreen();
        });

        it('saves the description hint when its input is left', async () => {
            // Given the settings of a category with a description hint
            const setWorkspaceCategoryDescriptionHint = jest.spyOn(CategoryActions, 'setWorkspaceCategoryDescriptionHint').mockImplementation(jest.fn());
            const {policy} = await openCategorySettingsWithMembers();
            const descriptionHintLabel = TestHelper.translateLocal('workspace.rules.categoryRules.descriptionHint');
            expect(screen.getByLabelText(descriptionHintLabel).props.value).toBe('List who attended');

            // When a new hint is typed and the input is left
            const input = screen.getByLabelText(descriptionHintLabel);
            fireEvent(input, 'focus');
            fireEvent.changeText(input, 'Who was there');
            fireEvent(input, 'blur');
            await waitForBatchedUpdatesWithAct();

            // Then the hint is saved, through the write the description hint page uses
            expect(setWorkspaceCategoryDescriptionHint).toHaveBeenCalledWith(policy.id, MEALS, 'Who was there', expect.anything(), expect.anything());
        });
    });
});

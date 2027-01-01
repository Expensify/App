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

import ComposerFocusManager from '@libs/ComposerFocusManager';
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

import type {ValueOf} from 'type-fest';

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
// The test renders the page in a navigator of its own, which the app's route helpers cannot read the active route from.
jest.mock('@libs/Navigation/helpers/dynamicRoutesUtils/createDynamicRoute', () => ({
    __esModule: true,
    default: (dynamicRouteSuffix: string) => dynamicRouteSuffix,
}));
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
    const openCategorySettings = async ({
        isControl = true,
        role = CONST.POLICY.ROLE.ADMIN,
        isInlineEditEnabled = true,
    }: {isControl?: boolean; role?: ValueOf<typeof CONST.POLICY.ROLE>; isInlineEditEnabled?: boolean} = {}) => {
        await TestHelper.signInWithTestUser();
        const policy = {
            ...LHNTestUtils.getFakePolicy(),
            type: isControl ? CONST.POLICY.TYPE.CORPORATE : CONST.POLICY.TYPE.TEAM,
            role,
            areCategoriesEnabled: true,
        };
        const categories: PolicyCategories = {
            [MEALS]: {name: MEALS, enabled: true, [GL_CODE]: '6400'},
            [TRAVEL]: {name: TRAVEL, enabled: true},
        };
        await act(async () => {
            await Onyx.set(ONYXKEYS.BETAS, isInlineEditEnabled ? [CONST.BETAS.INLINE_SETTINGS_FIELDS] : []);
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

    it('keeps the name and the codes as rows that open their pages while the beta is off', async () => {
        // Given a category on a Control workspace of an account without the inline fields beta
        const navigate = jest.spyOn(Navigation, 'navigate').mockImplementation(jest.fn());
        await openCategorySettings({isInlineEditEnabled: false});

        // When its settings show and the GL code row is pressed
        // Then no field is an input, and the row opens the GL code page as it did before the beta
        expect(screen.queryByDisplayValue(MEALS)).not.toBeOnTheScreen();
        expect(screen.queryByDisplayValue('6400')).not.toBeOnTheScreen();
        fireEvent.press(screen.getByRole('link', {name: new RegExp(`^${glCodeLabel}`)}), {nativeEvent: {}, preventDefault: jest.fn()});
        expect(navigate).toHaveBeenCalledTimes(1);
        expect(navigate.mock.calls.at(0)?.at(0)).toContain('gl-code');
    });

    it('opens Visible to only once a rename saved by the same press has reached the route', async () => {
        // Given the settings of a category whose name input holds a new name and still has focus, on a rename that
        // takes a moment to land
        const renamePolicyCategory = jest.spyOn(CategoryActions, 'renamePolicyCategory').mockImplementation(jest.fn());
        const navigate = jest.spyOn(Navigation, 'navigate').mockImplementation(jest.fn());
        const {policy} = await openCategorySettings();
        const nameInput = screen.getByLabelText(nameLabel);
        jest.spyOn(ComposerFocusManager, 'blurActiveInput').mockImplementation(() => fireEvent(nameInput, 'blur'));
        fireEvent(nameInput, 'focus');
        fireEvent.changeText(nameInput, 'Dining');

        // When the Visible to row is pressed, which saves the name
        fireEvent.press(screen.getByRole('link', {name: new RegExp(`^${visibleToLabel}`)}), {nativeEvent: {}, preventDefault: jest.fn()});
        await waitForBatchedUpdatesWithAct();

        // Then the page does not open yet, because its route would still name the category that is being renamed away
        expect(renamePolicyCategory).toHaveBeenCalledTimes(1);
        expect(navigate).not.toHaveBeenCalled();

        // When the rename lands
        await act(async () => {
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${policy.id}`, {Dining: {name: 'Dining', enabled: true, previousCategoryName: MEALS}});
        });
        await waitForBatchedUpdatesWithAct();

        // Then the page opens, from a route built after the settings took the new name
        expect(navigate).toHaveBeenCalledTimes(1);
    });

    it('opens Visible to right after saving a code typed before the press', async () => {
        // Given the settings of a category whose GL code input holds a new code and still has focus
        const setPolicyCategoryGLCode = jest.spyOn(CategoryActions, 'setPolicyCategoryGLCode').mockImplementation(jest.fn());
        const navigate = jest.spyOn(Navigation, 'navigate').mockImplementation(jest.fn());
        await openCategorySettings();
        const glCodeInput = screen.getByLabelText(glCodeLabel);
        jest.spyOn(ComposerFocusManager, 'blurActiveInput').mockImplementation(() => fireEvent(glCodeInput, 'blur'));
        fireEvent(glCodeInput, 'focus');
        fireEvent.changeText(glCodeInput, '6500');

        // When the Visible to row is pressed
        fireEvent.press(screen.getByRole('link', {name: new RegExp(`^${visibleToLabel}`)}), {nativeEvent: {}, preventDefault: jest.fn()});
        await waitForBatchedUpdatesWithAct();

        // Then the code is saved and the page opens, as no rename is on its way to the route
        expect(setPolicyCategoryGLCode).toHaveBeenCalledTimes(1);
        expect(navigate).toHaveBeenCalledTimes(1);
    });

    it('keeps every field a read-only row for a member who cannot edit categories', async () => {
        // Given a category with a GL code on a Control workspace the user only audits
        await openCategorySettings({role: CONST.POLICY.ROLE.AUDITOR});

        // When its settings show
        // Then no field is an input, so the name and the codes read the same as the rows around them instead of as
        // greyed-out inputs next to normal rows
        expect(screen.queryByDisplayValue(MEALS)).not.toBeOnTheScreen();
        expect(screen.queryByDisplayValue('6400')).not.toBeOnTheScreen();
        // The name shows in the header and in its row.
        expect(screen.getAllByText(MEALS)).toHaveLength(2);
        expect(screen.getByText('6400')).toBeOnTheScreen();
    });

    it('saves the input being typed in before asking to delete, and deletes the category under its new name', async () => {
        // Given the settings of a category whose name input holds a new name and still has focus, as it does in the
        // native apps when a row is pressed while typing
        const deleteWorkspaceCategories = jest.spyOn(CategoryActions, 'deleteWorkspaceCategories').mockImplementation(jest.fn());
        await openCategorySettings();
        const nameInput = screen.getByLabelText(nameLabel);
        jest.spyOn(ComposerFocusManager, 'blurActiveInput').mockImplementation(() => fireEvent(nameInput, 'blur'));
        fireEvent(nameInput, 'focus');
        fireEvent.changeText(nameInput, 'Meals and Entertainment');

        // When Delete category is pressed and the deletion is confirmed
        fireEvent.press(screen.getByText(TestHelper.translateLocal('workspace.categories.deleteCategory')), {nativeEvent: {}});
        await waitForBatchedUpdatesWithAct();
        fireEvent.press(screen.getByText(TestHelper.translateLocal('common.delete')));
        await waitForBatchedUpdatesWithAct();

        // Then the press saved the name first, so no unsaved edit is left to ask "Discard changes?" about when the page
        // closes, and the category is deleted under the name it has by then
        expect(deleteWorkspaceCategories).toHaveBeenCalledTimes(1);
        expect(deleteWorkspaceCategories.mock.calls.at(0)?.at(1)).toEqual(['Meals and Entertainment']);
    });
});

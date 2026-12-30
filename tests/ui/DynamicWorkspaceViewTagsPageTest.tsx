/* eslint-disable @typescript-eslint/naming-convention */
import {act, fireEvent, render, screen, waitFor} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import {ModalProvider} from '@components/Modal/Global/ModalContext';
import OnyxListItemProvider from '@components/OnyxListItemProvider';

import {CurrentReportIDContextProvider} from '@hooks/useCurrentReportID';
import * as useResponsiveLayoutModule from '@hooks/useResponsiveLayout';
import type ResponsiveLayoutResult from '@hooks/useResponsiveLayout/types';

import createPlatformStackNavigator from '@libs/Navigation/PlatformStackNavigation/createPlatformStackNavigator';

import type {SettingsNavigatorParamList} from '@navigation/types';

import DynamicWorkspaceViewTagsPage from '@pages/workspace/tags/DynamicWorkspaceViewTagsPage';

import * as TagActions from '@userActions/Policy/Tag';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import SCREENS from '@src/SCREENS';

import {PortalProvider} from '@gorhom/portal';
import {NavigationContainer} from '@react-navigation/native';
import React from 'react';
import Onyx from 'react-native-onyx';

import createMock from '../utils/createMock';
import * as LHNTestUtils from '../utils/LHNTestUtils';
import * as TestHelper from '../utils/TestHelper';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

TestHelper.setupGlobalFetchMock();

const Stack = createPlatformStackNavigator<SettingsNavigatorParamList>();

const renderPage = (initialParams: SettingsNavigatorParamList[typeof SCREENS.WORKSPACE.DYNAMIC_TAG_LIST_VIEW]) => {
    return render(
        <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider, CurrentReportIDContextProvider]}>
            <PortalProvider>
                <ModalProvider>
                    <NavigationContainer>
                        <Stack.Navigator initialRouteName={SCREENS.WORKSPACE.DYNAMIC_TAG_LIST_VIEW}>
                            <Stack.Screen
                                name={SCREENS.WORKSPACE.DYNAMIC_TAG_LIST_VIEW}
                                component={DynamicWorkspaceViewTagsPage}
                                initialParams={initialParams}
                            />
                        </Stack.Navigator>
                    </NavigationContainer>
                </ModalProvider>
            </PortalProvider>
        </ComposeProviders>,
    );
};

// A no-header import of independent tags with GL codes in adjacent columns can return tag lists that share a name.
// Their Onyx keys and orderWeights stay unique.
const tagListsWithDuplicateNames = {
    Clients: {
        name: 'Clients',
        required: false,
        orderWeight: 0,
        tags: {
            Engineering: {name: 'Engineering', enabled: true, 'GL Code': '100'},
        },
    },
    'Sub-projects': {
        name: 'Sub-projects',
        required: false,
        orderWeight: 1,
        tags: {
            'North America': {name: 'North America', enabled: true, 'GL Code': '200'},
        },
    },
    'Sub-projects_2': {
        name: 'Sub-projects',
        required: false,
        orderWeight: 2,
        tags: {
            'Project Apollo': {name: 'Project Apollo', enabled: true, 'GL Code': '300'},
        },
    },
};

describe('DynamicWorkspaceViewTagsPage', () => {
    beforeAll(() => {
        Onyx.init({
            keys: ONYXKEYS,
        });
    });

    beforeEach(async () => {
        await act(async () => {
            await Onyx.set(ONYXKEYS.NVP_PREFERRED_LOCALE, CONST.LOCALES.EN);
        });
        jest.spyOn(useResponsiveLayoutModule, 'default').mockReturnValue(
            createMock<ResponsiveLayoutResult>({
                isSmallScreenWidth: false,
                shouldUseNarrowLayout: false,
            }),
        );
    });

    afterEach(async () => {
        await act(async () => {
            await Onyx.clear();
        });
        jest.restoreAllMocks();
    });

    it('shows the tags of the list at the given orderWeight when another list has the same name', async () => {
        // Given a workspace whose tag lists at orderWeight 1 and 2 are both named "Sub-projects"
        await TestHelper.signInWithTestUser();
        const policy = {
            ...LHNTestUtils.getFakePolicy(),
            role: CONST.POLICY.ROLE.ADMIN,
            areTagsEnabled: true,
            hasMultipleTagLists: true,
        };
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${policy.id}`, tagListsWithDuplicateNames);
        });

        // When the list at orderWeight 2 is opened
        const {unmount} = renderPage({policyID: policy.id, orderWeight: 2});
        await waitForBatchedUpdatesWithAct();

        // Then it shows the tags stored under "Sub-projects_2", not the tags of the first "Sub-projects" list
        await waitFor(() => {
            expect(screen.getByText('Project Apollo')).toBeOnTheScreen();
        });
        expect(screen.queryByText('North America')).not.toBeOnTheScreen();

        unmount();
        await waitForBatchedUpdatesWithAct();
    });

    describe('custom tag name', () => {
        /** Opens the tag list at orderWeight 0 ("Clients") of a workspace with three tag lists */
        const openClientsTagList = async () => {
            await TestHelper.signInWithTestUser();
            const policy = {
                ...LHNTestUtils.getFakePolicy(),
                role: CONST.POLICY.ROLE.ADMIN,
                areTagsEnabled: true,
                hasMultipleTagLists: true,
            };
            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);
                await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${policy.id}`, tagListsWithDuplicateNames);
            });
            renderPage({policyID: policy.id, orderWeight: 0});
            await waitForBatchedUpdatesWithAct();
            return {policy, nameLabel: TestHelper.translateLocal('workspace.tags.customTagName')};
        };

        const typeAndLeave = async (label: string, text: string) => {
            const input = screen.getByLabelText(label);
            fireEvent(input, 'focus');
            fireEvent.changeText(input, text);
            fireEvent(input, 'blur');
            await waitForBatchedUpdatesWithAct();
        };

        it('shows the name of the tag list as an input and renames the list when the input is left', async () => {
            // Given a tag list, whose name is an input on the list's own page instead of a row that opens a page
            const renamePolicyTagList = jest.spyOn(TagActions, 'renamePolicyTagList').mockImplementation(jest.fn());
            const {policy, nameLabel} = await openClientsTagList();
            expect(screen.getByLabelText(nameLabel).props.value).toBe('Clients');

            // When a new name is typed, with spaces around it, and the input is left
            await typeAndLeave(nameLabel, '  Customers ');

            // Then the list is renamed to the trimmed name, through the write the name page used
            expect(renamePolicyTagList).toHaveBeenCalledTimes(1);
            expect(renamePolicyTagList).toHaveBeenCalledWith(policy.id, {oldName: 'Clients', newName: 'Customers'}, expect.anything(), 0, expect.anything());
        });

        it('shows an error instead of renaming the list to a name or key another list has', async () => {
            // Given a workspace with a "Sub-projects" list stored under the key "Sub-projects_2"
            const renamePolicyTagList = jest.spyOn(TagActions, 'renamePolicyTagList').mockImplementation(jest.fn());
            const {nameLabel} = await openClientsTagList();

            // When the Clients list is renamed to that key
            await typeAndLeave(nameLabel, 'Sub-projects_2');

            // Then nothing is saved and the field says why, because the rename would write the list over the other one
            expect(renamePolicyTagList).not.toHaveBeenCalled();
            expect(screen.getByText(TestHelper.translateLocal('workspace.tags.existingTagError'))).toBeOnTheScreen();
            expect(screen.getByLabelText(nameLabel).props.value).toBe('Sub-projects_2');
        });

        it('shows an error instead of saving an empty list name', async () => {
            // Given the page of a tag list
            const renamePolicyTagList = jest.spyOn(TagActions, 'renamePolicyTagList').mockImplementation(jest.fn());
            const {nameLabel} = await openClientsTagList();

            // When the name is cleared and the input is left
            await typeAndLeave(nameLabel, '   ');

            // Then nothing is saved and the field asks for a name, since a tag list cannot go without one
            expect(renamePolicyTagList).not.toHaveBeenCalled();
            expect(screen.getByText(TestHelper.translateLocal('common.error.fieldRequired'))).toBeOnTheScreen();
        });
    });
});

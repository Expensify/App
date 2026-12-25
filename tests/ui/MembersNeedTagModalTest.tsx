import {act, render, screen} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import MembersNeedCategoryModal from '@components/MembersNeedCategoryModal';
import MembersNeedTagModal from '@components/MembersNeedTagModal';
import {ModalProvider} from '@components/Modal/Global/ModalContext';
import OnyxListItemProvider from '@components/OnyxListItemProvider';
import PersonalDetailsByLoginProvider from '@components/PersonalDetailsByLoginProvider';

import {setMembersNeedCategoryModal} from '@libs/actions/Policy/Category';
import {setMembersNeedTagModal} from '@libs/actions/Policy/Tag';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Policy, PolicyTagLists} from '@src/types/onyx';

import type * as NativeNavigation from '@react-navigation/native';

import {PortalProvider} from '@gorhom/portal';
import {NavigationContainer} from '@react-navigation/native';
import React from 'react';
import Onyx from 'react-native-onyx';

import type * as MockReanimatedModalModule from '../utils/mockReanimatedModal';

import * as LHNTestUtils from '../utils/LHNTestUtils';
import {buildPersonalDetails, translateLocal} from '../utils/TestHelper';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

jest.mock('@react-navigation/native', () => ({
    ...jest.requireActual<typeof NativeNavigation>('@react-navigation/native'),
    useIsFocused: () => true,
}));

jest.mock('@libs/Navigation/Navigation', () => ({
    navigate: jest.fn(),
    getActiveRoute: jest.fn(() => ''),
    isNavigationReady: jest.fn(() => Promise.resolve()),
    isTopmostRouteModalScreen: jest.fn(() => false),
}));

jest.mock('@components/Modal/ReanimatedModal', () => {
    const {default: MockReanimatedModal} = jest.requireActual<typeof MockReanimatedModalModule>('../utils/mockReanimatedModal');
    return MockReanimatedModal;
});

// Four members, so the modal lists three and summarizes the rest
const MEMBERS = [
    {accountID: 1, login: 'alice@example.com'},
    {accountID: 2, login: 'bob@example.com'},
    {accountID: 3, login: 'carol@example.com'},
    {accountID: 4, login: 'dave@example.com'},
];

const policy: Policy = {
    ...LHNTestUtils.getFakePolicy(),
    type: CONST.POLICY.TYPE.CORPORATE,
    role: CONST.POLICY.ROLE.ADMIN,
    employeeList: Object.fromEntries(MEMBERS.map(({login}) => [login, {email: login, role: CONST.POLICY.ROLE.USER}])),
};

const policyTags: PolicyTagLists = {
    Department: {name: 'Department', orderWeight: 0, required: false, tags: {Sales: {name: 'Sales', enabled: true}}},
    Project: {name: 'Project', orderWeight: 1, required: false, tags: {Apollo: {name: 'Apollo', enabled: true}}},
};

function renderModals() {
    return render(
        <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider, PersonalDetailsByLoginProvider]}>
            <PortalProvider>
                <ModalProvider>
                    <NavigationContainer>
                        <MembersNeedCategoryModal />
                        <MembersNeedTagModal />
                    </NavigationContainer>
                </ModalProvider>
            </PortalProvider>
        </ComposeProviders>,
    );
}

describe('MembersNeedTagModal', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        await act(async () => {
            await Onyx.set(ONYXKEYS.NVP_PREFERRED_LOCALE, CONST.LOCALES.EN);
            await Onyx.set(ONYXKEYS.PERSONAL_DETAILS_LIST, Object.fromEntries(MEMBERS.map(({accountID, login}) => [accountID, buildPersonalDetails(login, accountID)])));
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${policy.id}`, policyTags);
        });
    });

    afterEach(async () => {
        await act(async () => {
            await Onyx.clear();
        });
    });

    it('names the tag and its list, and lists three members before summarizing the rest, when the backend rejects a disable', async () => {
        // Given the modal is mounted, as it is once for the whole app
        const {unmount} = renderModals();
        await waitForBatchedUpdatesWithAct();

        // When the backend rejects disabling Sales because four members can't do without it
        await act(async () => {
            setMembersNeedTagModal(
                policy.id,
                MEMBERS.map(({accountID}) => accountID),
                ['Sales'],
                0,
            );
        });
        await waitForBatchedUpdatesWithAct();

        // Then the modal names Sales and the Department list, lists three members by email and counts the fourth,
        // and the signal is cleared so the modal doesn't show again
        expect(await screen.findByText(translateLocal('workspace.tags.cannotDisableTagForMembers.title', {tagName: 'Sales'}))).toBeOnTheScreen();
        expect(screen.getByText(translateLocal('workspace.tags.cannotDisableTagForMembers.description', {count: 4, tagListName: 'Department'}))).toBeOnTheScreen();
        for (const {login} of MEMBERS.slice(0, 3)) {
            expect(screen.getByText(login)).toBeOnTheScreen();
        }
        expect(screen.queryByText('dave@example.com')).not.toBeOnTheScreen();
        expect(screen.getByText(translateLocal('workspace.common.andMore', {count: 1}))).toBeOnTheScreen();
        expect(await Onyx.get(ONYXKEYS.RAM_ONLY_MEMBERS_NEED_TAG_MODAL)).toBeFalsy();

        unmount();
        await waitForBatchedUpdatesWithAct();
    });

    it('lists the members the same way in the category modal, which shares the prompt', async () => {
        // Given the modal is mounted
        const {unmount} = renderModals();
        await waitForBatchedUpdatesWithAct();

        // When the backend rejects disabling two categories because of four members
        await act(async () => {
            setMembersNeedCategoryModal(
                policy.id,
                MEMBERS.map(({accountID}) => accountID),
                ['Fuel', 'Meals'],
            );
        });
        await waitForBatchedUpdatesWithAct();

        // Then the category modal keeps its own copy, with the same member list as the tag modal
        expect(await screen.findByText(translateLocal('workspace.categories.cannotDisableCategoryForMembers.bulkTitle'))).toBeOnTheScreen();
        expect(screen.getByText(translateLocal('workspace.categories.cannotDisableCategoryForMembers.description', {count: 4}))).toBeOnTheScreen();
        expect(screen.getByText('alice@example.com')).toBeOnTheScreen();
        expect(screen.getByText(translateLocal('workspace.common.andMore', {count: 1}))).toBeOnTheScreen();

        unmount();
        await waitForBatchedUpdatesWithAct();
    });
});

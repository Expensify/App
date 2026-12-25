import {act, fireEvent, render, screen} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import MenuItem from '@components/MenuItem';
import OnyxListItemProvider from '@components/OnyxListItemProvider';

import useLoadPolicyTags from '@hooks/useLoadPolicyTags';

import Navigation from '@libs/Navigation/Navigation';

import MemberTagVisibilityFields from '@pages/workspace/members/memberDetails/MemberTagVisibilityFields';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type {Policy, PolicyTagLists} from '@src/types/onyx';

import React from 'react';
import Onyx from 'react-native-onyx';

import createRandomPolicy from '../utils/collections/policies';
import createMock from '../utils/createMock';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

const POLICY_ID = 'FE51B783319C2F40';
const ALICE_ACCOUNT_ID = 111;
const CAROL_ACCOUNT_ID = 333;
const CAROL_LOGIN = 'carol@example.com';

// Department has Sales (open), Engineering and Marketing (Alice only). Project is open to everyone.
const policyTags: PolicyTagLists = {
    Department: {
        name: 'Department',
        orderWeight: 0,
        required: false,
        tags: {
            Sales: {name: 'Sales', enabled: true, visibleTo: null},
            Engineering: {name: 'Engineering', enabled: true, visibleTo: {[ALICE_ACCOUNT_ID]: true}},
            Marketing: {name: 'Marketing', enabled: true, visibleTo: {[ALICE_ACCOUNT_ID]: true}},
        },
    },
    Project: {
        name: 'Project',
        orderWeight: 1,
        required: false,
        tags: {Apollo: {name: 'Apollo', enabled: true, visibleTo: null}, Gemini: {name: 'Gemini', enabled: true}},
    },
};

jest.mock('@hooks/useLoadPolicyTags', () => jest.fn());
jest.mock('@libs/Navigation/Navigation', () => ({navigate: jest.fn(), isNavigationReady: jest.fn(() => Promise.resolve())}));

describe('MemberTagVisibilityFields', () => {
    const policy: Policy = {...createRandomPolicy(1), id: POLICY_ID, hasMultipleTagLists: true};

    const renderRows = async (canEdit = true) => {
        render(
            <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider]}>
                <MemberTagVisibilityFields
                    policyID={POLICY_ID}
                    policy={policy}
                    memberLogin={CAROL_LOGIN}
                    accountID={CAROL_ACCOUNT_ID}
                    member={undefined}
                    canEdit={canEdit}
                />
            </ComposeProviders>,
        );
        await waitForBatchedUpdatesWithAct();
    };
    const getRowRoot = (orderWeight: number) => screen.UNSAFE_getAllByType(MenuItem.Root).find((root) => root.props.testID === `member-tag-visibility-menu-item-${orderWeight}`);

    beforeAll(() => Onyx.init({keys: ONYXKEYS}));

    beforeEach(async () => {
        jest.mocked(useLoadPolicyTags).mockReturnValue(createMock<ReturnType<typeof useLoadPolicyTags>>({isLoadingCompletePolicyTags: false}));
        await act(async () => {
            await Onyx.set(ONYXKEYS.NVP_PREFERRED_LOCALE, CONST.LOCALES.EN);
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${POLICY_ID}`, policyTags);
        });
    });

    afterEach(async () => {
        await act(async () => {
            await Onyx.clear();
        });
        jest.clearAllMocks();
    });

    it('shows how many tags of each list the member can use', async () => {
        // Given Carol, who can only use Sales in Department and every tag in Project
        // When her rows render
        await renderRows();

        // Then each list gets its own row in orderWeight order, counting her Department tags and showing All tags for Project
        expect(screen.getByText('Department visibility')).toBeOnTheScreen();
        expect(screen.getByText('1 tag')).toBeOnTheScreen();
        expect(screen.getByText('Project visibility')).toBeOnTheScreen();
        expect(screen.getByText('All tags')).toBeOnTheScreen();
    });

    it('leaves the count empty while the complete tag list loads', async () => {
        // Given the workspace's complete tag list is still loading, so Onyx may only hold some of the tags
        jest.mocked(useLoadPolicyTags).mockReturnValue(createMock<ReturnType<typeof useLoadPolicyTags>>({isLoadingCompletePolicyTags: true}));

        // When Carol's rows render
        await renderRows();

        // Then the rows show without a count, since a count of a partial list would be wrong
        expect(screen.getByText('Department visibility')).toBeOnTheScreen();
        expect(screen.queryByText('1 tag')).not.toBeOnTheScreen();
        expect(screen.queryByText('All tags')).not.toBeOnTheScreen();
    });

    it("opens the list's tag picker from its row", async () => {
        // Given an admin who can change Carol's tags
        await renderRows();

        // When they press the Project row
        fireEvent.press(screen.getByText('Project visibility'), {nativeEvent: {}, preventDefault: jest.fn()});

        // Then the Project picker opens, found by its orderWeight
        expect(Navigation.navigate).toHaveBeenCalledWith(ROUTES.WORKSPACE_MEMBER_DETAILS_TAG_VISIBILITY.getRoute(POLICY_ID, CAROL_ACCOUNT_ID, 1));
    });

    it('shows read-only rows to someone who cannot change the tags', async () => {
        // Given a user who can't change which tags Carol can use
        // When her rows render
        await renderRows(false);

        // Then the rows still show the count but can't be pressed
        expect(screen.getByText('1 tag')).toBeOnTheScreen();
        expect(getRowRoot(0)?.props.onPress).toBeUndefined();
        expect(getRowRoot(0)?.findAll((node) => node.type === MenuItem.Chevron)).toHaveLength(0);
    });

    it('shows no rows for dependent tags', async () => {
        // Given a workspace whose City tags depend on State
        await act(async () => {
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${POLICY_ID}`, {
                State: {name: 'State', orderWeight: 0, required: false, tags: {California: {name: 'California', enabled: true}}},
                City: {name: 'City', orderWeight: 1, required: false, tags: {Oakland: {name: 'Oakland', enabled: true, rules: {parentTagsFilter: '^California$'}}}},
            });
        });

        // When Carol's rows render
        await renderRows();

        // Then there are no rows, since visibility isn't supported for dependent tags
        expect(screen.queryByText('State visibility')).not.toBeOnTheScreen();
        expect(screen.queryByText('City visibility')).not.toBeOnTheScreen();
    });
});

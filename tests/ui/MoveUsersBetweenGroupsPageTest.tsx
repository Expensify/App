import {act, render} from '@testing-library/react-native';

import Button from '@components/Button';
import SelectionList from '@components/SelectionList';

import {changeDomainSecurityGroup, clearDomainMembersSelectedForMove} from '@libs/actions/Domain';

import Navigation from '@navigation/Navigation';
import type {PlatformStackScreenProps} from '@navigation/PlatformStackNavigation/types';
import type {SettingsNavigatorParamList} from '@navigation/types';

import MoveUserBetweenGroupsPage from '@pages/domain/Members/MoveUserBetweenGroupsPage';
import MoveUsersBetweenGroupsPage from '@pages/domain/Members/MoveUsersBetweenGroupsPage';
import type {SecurityGroupItem} from '@pages/domain/Members/useDomainGroupOptions';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import SCREENS from '@src/SCREENS';
import type Domain from '@src/types/onyx/Domain';

import type * as ReactNavigation from '@react-navigation/native';
import type {PropsWithChildren} from 'react';
import type {GestureResponderEvent} from 'react-native';

import React from 'react';

import createMock from '../utils/createMock';

// cspell:ignore Équipe

let mockDomain: Domain;
const mockMemberAccountID = 2;
const mockSelectedMembersKey = ONYXKEYS.RAM_ONLY_DOMAIN_MEMBERS_SELECTED_FOR_MOVE;

jest.mock('@react-navigation/native', () => {
    const actualNavigation: typeof ReactNavigation = jest.requireActual('@react-navigation/native');
    return {...actualNavigation, useFocusEffect: jest.fn(), useIsFocused: () => true};
});

jest.mock('@components/SelectionList', () => jest.fn(() => null));
jest.mock('@components/SelectionList/ListItem/SingleSelectListItem', () => jest.fn(() => null));
jest.mock('@components/HeaderWithBackButton', () => jest.fn(() => null));
jest.mock('@components/Text', () => jest.fn(() => null));
jest.mock('@components/ScreenWrapper', () => jest.fn(({children}: PropsWithChildren) => children));
jest.mock('@components/FixedFooter', () => jest.fn(({children}: PropsWithChildren) => children));
jest.mock('@components/Button', () =>
    Object.assign(
        jest.fn(() => null),
        {Text: () => null, KeyboardShortcut: () => null},
    ),
);
jest.mock('@pages/domain/DomainNotFoundPageWrapper', () => jest.fn(({children}: PropsWithChildren) => children));
jest.mock('@pages/domain/Members/useDomainGroupMoveValidation', () => jest.fn(() => ({isBlocked: false, showBlockedModal: jest.fn()})));
jest.mock('@hooks/useThemeStyles', () => jest.fn(() => new Proxy({}, {get: () => ({})})));
jest.mock('@hooks/useLocalize', () =>
    jest.fn(() => ({
        translate: (key: string) => key,
        localeCompare: (a: string, b: string) => a.localeCompare(b, 'en'),
    })),
);
jest.mock('@hooks/useOnyx', () => jest.fn((key: string, options?: {selector?: (value: Domain) => unknown}) => [key === mockSelectedMembersKey ? ['2'] : options?.selector?.(mockDomain)]));
jest.mock('@hooks/usePersonalDetails', () => ({
    usePersonalDetail: jest.fn(() => ['member@example.com']),
    usePersonalDetailsByIDs: jest.fn(() => [{[mockMemberAccountID]: {accountID: mockMemberAccountID, login: 'member@example.com'}}]),
}));
jest.mock('@libs/actions/Domain', () => ({changeDomainSecurityGroup: jest.fn(), clearDomainMembersSelectedForMove: jest.fn()}));
jest.mock('@navigation/Navigation', () => ({navigate: jest.fn(), goBack: jest.fn()}));

type SinglePageProps = PlatformStackScreenProps<SettingsNavigatorParamList, typeof SCREENS.DOMAIN.MEMBER_MOVE_TO_GROUP>;
type BulkPageProps = PlatformStackScreenProps<SettingsNavigatorParamList, typeof SCREENS.DOMAIN.MEMBERS_MOVE_TO_GROUP>;

function buildDomain(names: string[]) {
    const domain = createMock<Domain>({email: 'admin@example.com'});
    for (const [index, name] of names.entries()) {
        domain[`${CONST.DOMAIN.DOMAIN_SECURITY_GROUP_PREFIX}${index + 1}`] = createMock<Domain[`${typeof CONST.DOMAIN.DOMAIN_SECURITY_GROUP_PREFIX}${string}`]>({
            name,
            shared: index === 0 ? {[mockMemberAccountID]: 'read'} : {},
        });
    }
    return domain;
}

function getListProps() {
    const props = jest.mocked(SelectionList<SecurityGroupItem>).mock.lastCall?.[0];
    if (!props) {
        throw new Error('Expected the destination group list to render');
    }
    return props;
}

function searchGroups(query: string) {
    act(() => {
        getListProps().textInputOptions?.onChangeText?.(query);
    });
    act(() => {
        jest.advanceTimersByTime(CONST.TIMING.SEARCH_OPTION_LIST_DEBOUNCE_TIME);
    });
}

describe.each(['single', 'bulk'] as const)('%s member destination group picker', (mode) => {
    function renderPage() {
        if (mode === 'single') {
            return render(
                <MoveUserBetweenGroupsPage
                    {...createMock<SinglePageProps>({route: {key: 'single', name: SCREENS.DOMAIN.MEMBER_MOVE_TO_GROUP, params: {domainAccountID: 1, accountID: 2}}})}
                />,
            );
        }
        return render(
            <MoveUsersBetweenGroupsPage
                {...createMock<BulkPageProps>({route: {key: 'bulk', name: SCREENS.DOMAIN.MEMBERS_MOVE_TO_GROUP, params: {domainAccountID: 1}}, navigation: {isFocused: () => true}})}
            />,
        );
    }

    beforeEach(() => {
        jest.useFakeTimers();
        jest.clearAllMocks();
        mockDomain = buildDomain(Array.from({length: CONST.STANDARD_LIST_ITEM_LIMIT}, (_, index) => (index === 1 ? 'North Finance Team' : `Group ${index + 1}`)));
    });

    afterEach(() => {
        jest.useRealTimers();
    });

    it('sorts short lists by localized name with an ID tie-breaker without pinning', () => {
        // Given unsorted groups including accented and duplicate names, with the member in Zulu
        mockDomain = buildDomain(['Zulu', 'Équipe', 'alpha', 'Bravo', 'alpha']);

        // When either destination picker opens
        renderPage();

        // Then alphabetical order is preserved even when the current group belongs at the end
        expect(getListProps().data.map((item) => item.value)).toEqual(['3', '5', '4', '2', '1']);
        expect(
            getListProps()
                .data.filter((item) => item.isSelected)
                .map((item) => item.value),
        ).toEqual(mode === 'single' ? ['1'] : []);
    });

    it.each([CONST.STANDARD_LIST_ITEM_LIMIT - 1, CONST.STANDARD_LIST_ITEM_LIMIT])('gates search using the full group count (%s)', (count) => {
        // Given a domain near the threshold with the current group alphabetically last
        mockDomain = buildDomain(Array.from({length: count}, (_, index) => (index === 0 ? 'Zulu' : `Group ${index}`)));

        // When the picker opens
        renderPage();

        // Then only the searchable single-member picker pins the original group
        const shouldPinCurrentGroup = mode === 'single' && count >= CONST.STANDARD_LIST_ITEM_LIMIT;
        expect(getListProps().data.at(0)?.value).toBe(shouldPinCurrentGroup ? '1' : '2');
        expect(getListProps().data.findIndex((item) => item.value === '1')).toBe(shouldPinCurrentGroup ? 0 : count - 1);
        expect(getListProps().textInputOptions?.label).toBe(count >= CONST.STANDARD_LIST_ITEM_LIMIT ? 'common.search' : undefined);
    });

    it('keeps the original group order stable through searching and staged selection', () => {
        // Given a searchable list whose current group sorts after another matching group
        mockDomain = buildDomain(['Zulu Team', 'Alpha Team', ...Array.from({length: CONST.STANDARD_LIST_ITEM_LIMIT - 1}, (_, index) => `Group ${index + 1}`)]);
        renderPage();
        const initialOrder = getListProps().data.map((item) => item.value);
        expect(initialOrder.at(0)).toBe(mode === 'single' ? '1' : '2');
        if (mode === 'single') {
            expect(getListProps().initiallyFocusedItemKey).toBe('1');
            expect(getListProps().shouldScrollToFocusedIndexOnMount).toBe(false);
        }

        // When a query narrows the results below the threshold but still matches the original group
        searchGroups('team');

        // Then the original stays pinned only in the single-member picker
        expect(getListProps().data.map((item) => item.value)).toEqual(mode === 'single' ? ['1', '2'] : ['2', '1']);

        // When another destination is staged and the query is cleared
        const destination = getListProps().data.find((item) => item.value === '2');
        if (!destination) {
            throw new Error('Expected another destination to match');
        }
        act(() => getListProps().onSelectRow(destination));
        searchGroups('');

        // Then the checkmark changes without moving either group
        expect(getListProps().data.map((item) => item.value)).toEqual(initialOrder);
        expect(
            getListProps()
                .data.filter((item) => item.isSelected)
                .map((item) => item.value),
        ).toEqual(['2']);

        // When the original group does not match the search
        searchGroups('Group 1');

        // Then it is excluded rather than kept as an unrelated pinned result
        expect(getListProps().data.some((item) => item.value === '1')).toBe(false);
        searchGroups('');
        expect(getListProps().data.map((item) => item.value)).toEqual(initialOrder);
    });

    it('matches name tokens without anchoring the scroll position when search is cleared', () => {
        // Given enough groups to offer search
        renderPage();
        expect(getListProps().disableMaintainingScrollPosition).toBe(true);

        // When a case-insensitive query matches name tokens in a different order
        searchGroups(' FIN north ');

        // Then only the matching group remains, without hiding the input
        expect(getListProps().data.map((item) => item.value)).toEqual(['2']);
        expect(getListProps().textInputOptions?.label).toBe('common.search');
        expect(getListProps().textInputOptions?.headerMessage).toBe('');

        // When matching results are cleared
        searchGroups('');

        // Then the full list returns without preserving the first result as a scroll anchor
        expect(getListProps().data).toHaveLength(CONST.STANDARD_LIST_ITEM_LIMIT);
        expect(getListProps().disableMaintainingScrollPosition).toBe(true);

        // When no group matches
        searchGroups('no matching group');

        // Then the search stays usable and explains the empty result
        expect(getListProps().data).toEqual([]);
        expect(getListProps().textInputOptions?.label).toBe('common.search');
        expect(getListProps().textInputOptions?.headerMessage).toBe('common.noResultsFound');

        // When the query is cleared
        searchGroups('');

        // Then the full list and normal header return
        expect(getListProps().data).toHaveLength(CONST.STANDARD_LIST_ITEM_LIMIT);
        expect(getListProps().textInputOptions?.headerMessage).toBe('');
        expect(getListProps().disableMaintainingScrollPosition).toBe(true);
    });

    it('keeps a staged selection when search hides it and saves the selected destination', () => {
        // Given the picker has no staged move
        renderPage();
        expect(jest.mocked(Button).mock.lastCall?.[0].isDisabled).toBe(true);
        searchGroups('finance');
        const destination = getListProps().data.at(0);
        if (!destination) {
            throw new Error('Expected the finance group to match');
        }

        // When a destination is selected and then hidden by another search
        act(() => getListProps().onSelectRow(destination));
        expect(getListProps().data.at(0)?.isSelected).toBe(true);
        expect(changeDomainSecurityGroup).not.toHaveBeenCalled();
        searchGroups('no matching group');

        // Then the staged destination can still be saved using the original membership data
        expect(jest.mocked(Button).mock.lastCall?.[0].isDisabled).toBe(false);
        act(() => jest.mocked(Button).mock.lastCall?.[0].onPress?.(createMock<GestureResponderEvent>({})));
        expect(changeDomainSecurityGroup).toHaveBeenCalledTimes(1);
        expect(changeDomainSecurityGroup).toHaveBeenCalledWith(
            1,
            'example.com',
            'member@example.com',
            2,
            `${CONST.DOMAIN.DOMAIN_SECURITY_GROUP_PREFIX}1`,
            mockDomain[`${CONST.DOMAIN.DOMAIN_SECURITY_GROUP_PREFIX}1`],
            `${CONST.DOMAIN.DOMAIN_SECURITY_GROUP_PREFIX}2`,
        );
        expect(Navigation.goBack).toHaveBeenCalledWith(mode === 'single' ? ROUTES.DOMAIN_MEMBER_DETAILS.getRoute(1, 2) : ROUTES.DOMAIN_MEMBERS.getRoute(1));
        expect(clearDomainMembersSelectedForMove).toHaveBeenCalledTimes(mode === 'bulk' ? 1 : 0);
    });
});

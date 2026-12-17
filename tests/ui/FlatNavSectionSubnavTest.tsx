import {fireEvent, render, screen} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import FlatNavSectionSubnav from '@components/Navigation/FlatNavigationBar/FlatNavSectionSubnav';
import OfflineWithFeedback from '@components/OfflineWithFeedback';
import OnyxListItemProvider from '@components/OnyxListItemProvider';
import type {PopoverMenuItem} from '@components/PopoverMenu';

import FLAT_NAV from '@libs/Navigation/FlatNav/FLAT_NAV';
import type {FlatNavCannedSearchItem, FlatNavItem, FlatNavSavedSearchItem} from '@libs/Navigation/FlatNav/types';
import type {SearchKey} from '@libs/SearchKeyUtils';
import {savedSearchIDToSearchKey} from '@libs/SearchKeyUtils';

import variables from '@styles/variables';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';

import React from 'react';
import {StyleSheet} from 'react-native';
import Onyx from 'react-native-onyx';

import {translateLocal} from '../utils/TestHelper';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

const {SEARCH_KEYS} = CONST.SEARCH;

let mockIsOffline = false;
const mockHandleShare = jest.fn();
const mockShowDeleteModal = jest.fn();

jest.mock('@hooks/useNetwork', () => () => ({isOffline: mockIsOffline}));
jest.mock('@hooks/useDeleteSavedSearch', () => () => ({
    showDeleteModal: mockShowDeleteModal,
}));
jest.mock('@hooks/useShareSavedSearch', () => () => ({
    copiedID: null,
    handleShare: mockHandleShare,
}));
// The marker's slide is Reanimated's work. What the subnav owns is the position it hands the marker.
const mockSubnavMarker = jest.fn<null, [{top: number | undefined}]>(() => null);
jest.mock('@components/Navigation/FlatNavigationBar/FlatNavSubnavMarker', () => (props: {top: number | undefined}) => mockSubnavMarker(props));
jest.mock('@pages/Search/SavedSearchItemThreeDotMenu', () => {
    // The factory is hoisted above the imports, so it loads what it renders itself.
    // eslint-disable-next-line @typescript-eslint/no-require-imports, @typescript-eslint/no-unsafe-assignment
    const {Text: MockText} = require('react-native');
    return ({menuItems}: {menuItems: PopoverMenuItem[]}) => menuItems.map((menuItem) => <MockText key={menuItem.text}>{`menu:${menuItem.text}`}</MockText>);
});

function createCannedItem(key: FlatNavCannedSearchItem['key'], sectionID: FlatNavCannedSearchItem['sectionID'], overrides: Partial<FlatNavCannedSearchItem> = {}): FlatNavCannedSearchItem {
    return {
        type: FLAT_NAV.ITEM_TYPE.CANNED_SEARCH,
        key,
        sectionID,
        translationPath: 'search.tabs.expenses',
        iconName: 'Receipt',
        searchQuery: `type:expense ${key}`,
        ...overrides,
    };
}

function createSavedItem(savedSearchID: string, overrides: Partial<FlatNavSavedSearchItem> = {}): FlatNavSavedSearchItem {
    return {
        type: FLAT_NAV.ITEM_TYPE.SAVED_SEARCH,
        key: savedSearchIDToSearchKey(savedSearchID),
        sectionID: FLAT_NAV.SECTION.SAVED,
        savedSearchID,
        name: `Saved ${savedSearchID}`,
        title: `Saved ${savedSearchID}`,
        query: 'type:expense',
        iconName: 'Bookmark',
        isDisabled: false,
        ...overrides,
    };
}

const REPORTS_ITEM = createCannedItem(SEARCH_KEYS.REPORTS, FLAT_NAV.SECTION.REPORTS, {translationPath: 'search.tabs.reports'});
const APPROVE_ITEM = createCannedItem(SEARCH_KEYS.APPROVE, FLAT_NAV.SECTION.REPORTS, {translationPath: 'common.approve', badgeText: '2'});
const EXPENSES_ITEM = createCannedItem(SEARCH_KEYS.EXPENSES, FLAT_NAV.SECTION.EXPENSES);

const ITEMS: FlatNavItem[] = [EXPENSES_ITEM, REPORTS_ITEM, APPROVE_ITEM];

type RenderSubnavParams = {
    items?: FlatNavItem[];
    activeItemKey?: SearchKey;
    isVisible?: boolean;
    onItemPress?: (item: FlatNavItem) => void;
};

function SubnavUnderTest({items = ITEMS, activeItemKey, isVisible = true, onItemPress = jest.fn()}: RenderSubnavParams) {
    return (
        <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider]}>
            <FlatNavSectionSubnav
                items={items}
                activeItemKey={activeItemKey}
                isVisible={isVisible}
                onItemPress={onItemPress}
            />
        </ComposeProviders>
    );
}

function getRow(name: string) {
    return screen.getByRole(CONST.ROLE.TAB, {name});
}

describe('FlatNavSectionSubnav', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        jest.clearAllMocks();
        mockIsOffline = false;
        await Onyx.set(ONYXKEYS.NVP_PREFERRED_LOCALE, CONST.LOCALES.EN);
        await Onyx.set(ONYXKEYS.SESSION, null);
        await Onyx.set(ONYXKEYS.SEARCH_FILTERS, null);
        await waitForBatchedUpdatesWithAct();
    });

    it('should list every search of the section', async () => {
        // Given the searches of a section
        // When the subnav renders
        render(<SubnavUnderTest />);
        await waitForBatchedUpdatesWithAct();

        // Then every search has a row
        expect(getRow(translateLocal('search.tabs.expenses'))).toBeOnTheScreen();
        expect(getRow(translateLocal('search.tabs.reports'))).toBeOnTheScreen();
        expect(getRow(translateLocal('common.approve'))).toBeOnTheScreen();
    });

    it('should show the count of a search on its row', async () => {
        // Given a search with a count
        // When the subnav renders
        render(<SubnavUnderTest />);
        await waitForBatchedUpdatesWithAct();

        // Then the count is on the row, because nothing hides the rows
        expect(screen.getByText('2')).toBeOnTheScreen();
    });

    it('should select the row of the active item and follow it as the active item changes', async () => {
        // Given the subnav rendered with the reports search active
        const {rerender} = render(<SubnavUnderTest activeItemKey={SEARCH_KEYS.REPORTS} />);
        await waitForBatchedUpdatesWithAct();
        expect(getRow(translateLocal('search.tabs.reports')).props.accessibilityState).toMatchObject({selected: true});
        expect(getRow(translateLocal('common.approve')).props.accessibilityState).toMatchObject({selected: false});

        // When the active search changes to approve
        rerender(<SubnavUnderTest activeItemKey={SEARCH_KEYS.APPROVE} />);

        // Then the selection moves with it, since the bar has no state of its own for it
        expect(getRow(translateLocal('search.tabs.reports')).props.accessibilityState).toMatchObject({selected: false});
        expect(getRow(translateLocal('common.approve')).props.accessibilityState).toMatchObject({selected: true});
    });

    it('should select no row when the section does not hold the current search', async () => {
        // Given a current search that belongs to no row of the section, such as a deleted saved search
        // When the subnav renders without an active item
        render(<SubnavUnderTest activeItemKey={undefined} />);
        await waitForBatchedUpdatesWithAct();

        // Then no row is selected
        expect(getRow(translateLocal('search.tabs.reports')).props.accessibilityState).toMatchObject({selected: false});
        expect(getRow(translateLocal('common.approve')).props.accessibilityState).toMatchObject({selected: false});
    });

    it('should point the marker at the active row', async () => {
        // Given Reports is active, the second row
        // When the subnav renders
        render(<SubnavUnderTest activeItemKey={SEARCH_KEYS.REPORTS} />);
        await waitForBatchedUpdatesWithAct();

        // Then the marker sits below the Expenses row, centred on the Reports row
        const {flatNavigationBarSubnavItemHeight: itemHeight, flatNavigationBarSubnavMarkerHeight: markerHeight} = variables;
        expect(mockSubnavMarker).toHaveBeenLastCalledWith({top: itemHeight + (itemHeight - markerHeight) / 2});
    });

    it('should give the marker no position when no row is active', async () => {
        // Given a current search that has no row in the section
        // When the subnav renders without an active item
        render(<SubnavUnderTest activeItemKey={undefined} />);
        await waitForBatchedUpdatesWithAct();

        // Then the marker has nowhere to point, which fades it out
        expect(mockSubnavMarker).toHaveBeenLastCalledWith({top: undefined});
    });

    it('should hand the pressed canned search to the caller', async () => {
        // Given a subnav with a handler
        const onItemPress = jest.fn();
        render(<SubnavUnderTest onItemPress={onItemPress} />);
        await waitForBatchedUpdatesWithAct();

        // When the user presses a row
        fireEvent.press(getRow(translateLocal('common.approve')));

        // Then the caller gets the item, so it can navigate on the last query the user left that search with
        expect(onItemPress).toHaveBeenCalledTimes(1);
        expect(onItemPress).toHaveBeenCalledWith(APPROVE_ITEM);
    });

    it('should render a saved search with a menu to rename, share and delete it', async () => {
        // Given a saved search
        const savedItem = createSavedItem('1');

        // When the subnav renders
        render(<SubnavUnderTest items={[savedItem]} />);
        await waitForBatchedUpdatesWithAct();

        // Then the row shows its title and its menu offers every action
        expect(getRow(savedItem.title)).toBeOnTheScreen();
        expect(screen.getByText(`menu:${translateLocal('common.rename')}`)).toBeOnTheScreen();
        expect(screen.getByText(`menu:${translateLocal('common.share')}`)).toBeOnTheScreen();
        expect(screen.getByText(`menu:${translateLocal('common.delete')}`)).toBeOnTheScreen();
    });

    it('should hand the pressed saved search to the caller', async () => {
        // Given a subnav rendered with a saved search and a handler
        const savedItem = createSavedItem('1');
        const onItemPress = jest.fn();
        render(
            <SubnavUnderTest
                items={[savedItem]}
                onItemPress={onItemPress}
            />,
        );
        await waitForBatchedUpdatesWithAct();

        // When the user presses the saved search row
        fireEvent.press(getRow(savedItem.title));

        // Then the caller gets the saved search item so it can open the corresponding search query
        expect(onItemPress).toHaveBeenCalledWith(savedItem);
    });

    it('should constrain the pressable wrapper so a long label truncates within the row under the three-dot menu', async () => {
        // Given a saved search with a title too long for its row
        const savedItem = createSavedItem('1', {title: 'Very long saved search title that needs to be truncated within its row'});

        // When the subnav renders
        render(<SubnavUnderTest items={[savedItem]} />);
        await waitForBatchedUpdatesWithAct();

        // Then the pressable wrapper is constrained to flex1 so the long title truncates within the row, and the three-dot menu drawn over the row's end is still rendered
        const row = getRow(savedItem.title);
        expect(StyleSheet.flatten(row.parent?.props.style)).toMatchObject({flex: 1});
        expect(screen.getByText(`menu:${translateLocal('common.rename')}`)).toBeOnTheScreen();
    });

    it('should drop a saved search that is pending delete while online and not count it for the marker', async () => {
        // Given an online user with a saved search pending delete above the active one
        const pendingDeleteItem = createSavedItem('1', {isDisabled: true, pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE});

        // When the subnav renders
        render(
            <SubnavUnderTest
                items={[pendingDeleteItem, createSavedItem('2')]}
                activeItemKey={savedSearchIDToSearchKey('2')}
            />,
        );
        await waitForBatchedUpdatesWithAct();

        // Then its row is gone, as in the Spend column, and the marker sits on the first row on screen
        const {flatNavigationBarSubnavItemHeight: itemHeight, flatNavigationBarSubnavMarkerHeight: markerHeight} = variables;
        expect(screen.queryByRole(CONST.ROLE.TAB, {name: pendingDeleteItem.title})).toBeNull();
        expect(mockSubnavMarker).toHaveBeenLastCalledWith({top: (itemHeight - markerHeight) / 2});
    });

    it('should show a saved search that is pending delete as disabled while offline', async () => {
        // Given an offline user, whose deletion cannot reach the server yet
        mockIsOffline = true;
        const savedItem = createSavedItem('1', {isDisabled: true, pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE});
        const onItemPress = jest.fn();
        render(
            <SubnavUnderTest
                items={[savedItem]}
                onItemPress={onItemPress}
            />,
        );
        await waitForBatchedUpdatesWithAct();

        // When the user presses the row
        fireEvent.press(getRow(savedItem.title));

        // Then it is still listed, but nothing opens, because the search is about to disappear
        expect(getRow(savedItem.title).props.accessibilityState).toMatchObject({
            disabled: true,
        });
        expect(onItemPress).not.toHaveBeenCalled();
    });

    it('should grey out a saved search added or renamed while offline', async () => {
        // Given an offline user who saved or renamed a search, so the change has not reached the server yet
        mockIsOffline = true;
        const savedItem = createSavedItem('1', {pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD});

        // When the subnav renders
        render(<SubnavUnderTest items={[savedItem]} />);
        await waitForBatchedUpdatesWithAct();

        // Then the row gets the pending add feedback, as in the Spend column, while it can still be opened
        expect(screen.UNSAFE_getByType(OfflineWithFeedback).props.pendingAction).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD);
        expect(getRow(savedItem.title).props.accessibilityState).toMatchObject({disabled: false});
    });

    it('should hide its rows from assistive technology while it is closed', async () => {
        // Given a subnav that is not visible, as when the bar is a rail
        // When the subnav renders
        render(<SubnavUnderTest isVisible={false} />);
        await waitForBatchedUpdatesWithAct();

        // Then its content is out of the accessibility tree and cannot be pressed. aria-hidden is what hides it on web, where the bar lives.
        const subnav = screen.getByTestId('FlatNavSubnav', {includeHiddenElements: true});
        expect(subnav.props['aria-hidden']).toBe(true);
        expect(subnav.props.accessibilityElementsHidden).toBe(true);
        expect(subnav.props.pointerEvents).toBe('none');
    });

    it('should link each row to the search it opens, so it can be opened in a new browser tab', async () => {
        // Given a signed in user with no last queries, and a section holding a canned and a saved search
        const savedItem = createSavedItem('1');

        // When the subnav renders
        render(<SubnavUnderTest items={[APPROVE_ITEM, savedItem]} />);
        await waitForBatchedUpdatesWithAct();

        // Then each row links to the search its press opens, as the rows of the Spend column do
        expect(getRow(translateLocal('common.approve')).props.href).toBe(`/${ROUTES.SEARCH_ROOT.getRoute({query: APPROVE_ITEM.searchQuery, searchKey: APPROVE_ITEM.key})}`);
        expect(getRow(savedItem.title).props.href).toBe(`/${ROUTES.SEARCH_ROOT.getRoute({query: savedItem.query, name: savedItem.name, searchKey: savedItem.key})}`);
    });

    it('should not link the rows for an anonymous user', async () => {
        // Given an anonymous user, whose press asks them to sign in, which a new browser tab would skip
        await Onyx.set(ONYXKEYS.SESSION, {authTokenType: CONST.AUTH_TOKEN_TYPES.ANONYMOUS});
        const savedItem = createSavedItem('1');

        // When the subnav renders
        render(<SubnavUnderTest items={[APPROVE_ITEM, savedItem]} />);
        await waitForBatchedUpdatesWithAct();

        // Then no row is a link
        expect(getRow(translateLocal('common.approve')).props.href).toBeUndefined();
        expect(getRow(savedItem.title).props.href).toBeUndefined();
    });

    it('should not link a saved search that cannot be opened', async () => {
        // Given a saved search pending delete while offline, shown disabled
        mockIsOffline = true;
        const savedItem = createSavedItem('1', {isDisabled: true, pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE});

        // When the subnav renders
        render(<SubnavUnderTest items={[savedItem]} />);
        await waitForBatchedUpdatesWithAct();

        // Then the row is no link, so a Cmd click cannot open what a plain press refuses to
        expect(getRow(savedItem.title).props.href).toBeUndefined();
    });
});

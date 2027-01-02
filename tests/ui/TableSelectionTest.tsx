import {act, fireEvent, render, screen} from '@testing-library/react-native';

import Table from '@components/Table';
import type {TableColumn, TableData} from '@components/Table';
import Text from '@components/Text';

import type useAccessibilityAnnouncement from '@hooks/useAccessibilityAnnouncement';
import type ResponsiveLayoutResult from '@hooks/useResponsiveLayout/types';

import type Navigation from '@libs/Navigation/Navigation';

import CONST from '@src/CONST';

import type {ListRenderItemInfo} from '@shopify/flash-list';

import {useIsFocused} from '@react-navigation/native';
import React, {useState} from 'react';
import {AccessibilityInfo, View} from 'react-native';

// Mock navigation
jest.mock('@react-navigation/native', () => {
    const actualNav = jest.requireActual<typeof Navigation>('@react-navigation/native');
    return {
        ...actualNav,
        useIsFocused: jest.fn(),
        useFocusEffect: jest.fn(),
    };
});

// Controllable responsive layout mock so each test can simulate a specific screen / RHP context.
const mockResponsiveLayout = jest.fn<ResponsiveLayoutResult, []>();
jest.mock('@hooks/useResponsiveLayout', () => ({
    __esModule: true,
    default: () => mockResponsiveLayout(),
}));

// Selection mode (mobile long-press mode) is off by default in these tests.
jest.mock('@hooks/useMobileSelectionMode', () => ({
    __esModule: true,
    default: jest.fn(() => false),
}));

// Mock useLocalize hook so translate returns the key verbatim, followed by the count when there is one.
jest.mock('@hooks/useLocalize', () =>
    jest.fn(() => ({
        translate: jest.fn((key: string, params?: {count?: number}) => (params?.count === undefined ? key : `${key} ${params.count}`)),
        numberFormat: jest.fn((num: number) => num.toString()),
        localeCompare: jest.fn((a: string, b: string) => a.localeCompare(b)),
    })),
);

// Mock useThemeStyles hook
jest.mock('@hooks/useThemeStyles', () => jest.fn(() => new Proxy({}, {get: () => ({})})));

// Mock useStyleUtils hook
jest.mock('@hooks/useStyleUtils', () => jest.fn(() => new Proxy({}, {get: () => () => ({})})));

// Mock useTheme hook
jest.mock('@hooks/useTheme', () => jest.fn(() => new Proxy({}, {get: () => '#000000'})));

// Mock useLazyAsset hook
jest.mock('@hooks/useLazyAsset', () => ({
    useMemoizedLazyExpensifyIcons: jest.fn(() => new Proxy({}, {get: () => 'MockIcon'})),
}));

// Mock Icon component
jest.mock('@components/Icon', () => {
    function MockIcon(): null {
        return null;
    }
    return MockIcon;
});

// Table.Row uses the row highlight animation, which depends on the ScreenWrapper transition context we don't render here.
jest.mock('@hooks/useAnimatedHighlightStyle', () => ({
    __esModule: true,
    default: jest.fn(() => ({})),
}));

// OfflineWithFeedback pulls in network/Onyx context; render its children directly for this isolated unit test.
jest.mock('@components/OfflineWithFeedback', () => {
    // eslint-disable-next-line @typescript-eslint/consistent-type-imports
    const {View: RNView} = jest.requireActual<typeof import('react-native')>('react-native');
    function MockOfflineWithFeedback({children}: {children: React.ReactNode}) {
        return <RNView>{children}</RNView>;
    }
    return MockOfflineWithFeedback;
});

type AnnouncementModule = {default: typeof useAccessibilityAnnouncement};
type AnnouncementParams = Parameters<typeof useAccessibilityAnnouncement>;

// Runs the web version, which writes to a live region the tests can read, and the iOS version, which speaks unless it is told not to.
jest.mock('@hooks/useAccessibilityAnnouncement', () => {
    const {default: useWebAnnouncement} = jest.requireActual<AnnouncementModule>('@hooks/useAccessibilityAnnouncement/index.web');
    const {default: useIOSAnnouncement} = jest.requireActual<AnnouncementModule>('@hooks/useAccessibilityAnnouncement/index.ios');
    function useWebAndIOSAnnouncement(...params: AnnouncementParams) {
        useWebAnnouncement(...params);
        useIOSAnnouncement(...params);
    }
    return {__esModule: true, default: useWebAndIOSAnnouncement};
});

// The bar announces its own count, which its own tests cover, so here only what the table adds is left.
jest.mock('@components/BulkActionBar', () => {
    function MockBulkActionBar(): null {
        return null;
    }
    return MockBulkActionBar;
});

type TestItem = TableData & {
    id: string;
    name: string;
};

type TestColumnKey = 'name';

const mockData: TestItem[] = [
    {keyForList: '1', id: '1', name: 'Apple'},
    {keyForList: '2', id: '2', name: 'Banana'},
    {keyForList: '3', id: '3', name: 'Carrot'},
];

const mockColumns: Array<TableColumn<TestColumnKey>> = [{key: 'name', label: 'Name', sortable: false}];

const renderItem = ({item, index}: ListRenderItemInfo<TestItem>) => (
    <Table.Row
        interactive
        rowIndex={index}
        accessibilityLabel={item.name}
        sentryLabel={CONST.SENTRY_LABEL.TEST.LABEL}
    >
        <View testID={`row-${item.id}`}>
            <Text>{item.name}</Text>
        </View>
    </Table.Row>
);

function renderSelectableTable(shouldEnableSelectionInNarrowPaneModal: boolean) {
    return render(
        <Table<TestItem, TestColumnKey>
            data={mockData}
            columns={mockColumns}
            renderItem={renderItem}
            keyExtractor={(item) => item.keyForList}
            selectionEnabled
            selectedKeys={[]}
            onRowSelectionChange={jest.fn()}
            shouldEnableSelectionInNarrowPaneModal={shouldEnableSelectionInNarrowPaneModal}
        >
            <Table.Header />
            <Table.Body />
        </Table>,
    );
}

const RHP_WIDE_SCREEN: ResponsiveLayoutResult = {
    // Inside the RHP shouldUseNarrowLayout is always true even on a wide desktop window.
    shouldUseNarrowLayout: true,
    isInNarrowPaneModal: true,
    isSmallScreenWidth: false,
    isMediumScreenWidth: false,
    isLargeScreenWidth: true,
    isExtraLargeScreenWidth: true,
    isSmallScreen: false,
    isExtraSmallScreenHeight: false,
    isExtraSmallScreenWidth: false,
    onboardingIsMediumOrLargerScreenWidth: true,
    isInLandscapeMode: false,
};

describe('Table selection inside a narrow pane modal (RHP)', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        mockResponsiveLayout.mockReturnValue(RHP_WIDE_SCREEN);
    });

    // Inside the RHP shouldUseNarrowLayout is always true regardless of screen width, so a Table there keys its
    // selection UX off the real screen size only when it opts into shouldEnableSelectionInNarrowPaneModal. With the
    // opt-in set, a wide-desktop RHP renders selection checkboxes. See https://github.com/Expensify/App/pull/95224.
    it('renders selection checkboxes on a wide-desktop RHP when shouldEnableSelectionInNarrowPaneModal is set', () => {
        renderSelectableTable(true);

        expect(screen.getAllByLabelText(/^common\.select, /)).toHaveLength(mockData.length);
    });

    // The opt-in must be scoped: without the prop, an RHP table keeps the original behavior (no checkboxes on a
    // wide-desktop RHP), so other RHP consumers (Categories, Tags, Expense Rules) are unaffected.
    it('does not render selection checkboxes on a wide-desktop RHP when the opt-in prop is not set', () => {
        renderSelectableTable(false);

        expect(screen.queryAllByLabelText(/^common\.select, /)).toHaveLength(0);
    });
});

const WIDE_PAGE: ResponsiveLayoutResult = {...RHP_WIDE_SCREEN, shouldUseNarrowLayout: false, isInNarrowPaneModal: false};

/** A table that keeps its own selection, the way a page does. */
function SelectableTable({hasBulkActionBar = false}: {hasBulkActionBar?: boolean}) {
    const [rows, setRows] = useState(mockData);
    const [selectedKeys, setSelectedKeys] = useState<string[]>([]);

    const deleteSelectedRows = () => {
        setRows(rows.filter((row) => !selectedKeys.includes(row.keyForList)));
        setSelectedKeys([]);
    };

    return (
        <>
            <View
                testID="delete-selected"
                onTouchEnd={deleteSelectedRows}
            />
            <Table<TestItem, TestColumnKey>
                data={rows}
                columns={mockColumns}
                renderItem={renderItem}
                keyExtractor={(item) => item.keyForList}
                selectionEnabled
                selectedKeys={selectedKeys}
                onRowSelectionChange={setSelectedKeys}
                shouldEnableSelectionInNarrowPaneModal={!hasBulkActionBar}
            >
                <Table.Header />
                <Table.Body />
                {hasBulkActionBar && <Table.BulkActionBar options={[]} />}
            </Table>
        </>
    );
}

function pressRowCheckbox(index: number) {
    const checkbox = screen.getAllByLabelText(/^common\.select, /).at(index);
    if (!checkbox) {
        throw new Error(`Row ${index} has no checkbox`);
    }
    fireEvent.press(checkbox);
}

/** What a screen reader has been given to say since the last call. */
function takeAnnouncement() {
    act(() => {
        jest.runOnlyPendingTimers();
    });
    const liveRegion = document.querySelector('[aria-live="polite"]');
    const announcement = liveRegion?.textContent ?? '';
    liveRegion?.replaceChildren();
    return announcement;
}

describe('Announcing the selection to screen readers', () => {
    const mockUseIsFocused = jest.mocked(useIsFocused);

    beforeEach(() => {
        jest.useFakeTimers();
        mockUseIsFocused.mockReturnValue(true);
        mockResponsiveLayout.mockReturnValue(RHP_WIDE_SCREEN);
        takeAnnouncement();
    });

    afterEach(() => {
        jest.useRealTimers();
    });

    it('says how many rows are selected in a table without a bulk action bar', () => {
        // Given a table in the right-hand pane, where no bulk action bar speaks up for the selection
        render(<SelectableTable />);

        // When nothing has been selected yet
        // Then it stays quiet, because opening a table isn't a change to its selection
        expect(takeAnnouncement()).toBe('');

        // When rows are selected
        // Then each change is spoken, because the focus stays on the row and a blind user can't see the checkbox change
        pressRowCheckbox(0);
        expect(takeAnnouncement()).toBe('workspace.common.selected 1');
        pressRowCheckbox(1);
        expect(takeAnnouncement()).toBe('workspace.common.selected 2');

        // When the rows are deselected again
        // Then that is spoken too, down to zero, or the last thing they heard would still be that a row is selected
        pressRowCheckbox(1);
        expect(takeAnnouncement()).toBe('workspace.common.selected 1');
        pressRowCheckbox(0);
        expect(takeAnnouncement()).toBe('workspace.common.selected 0');
    });

    it('leaves the count to the bulk action bar while that is on screen', () => {
        // Given a table on a wide page, with a bulk action bar that announces the count itself
        mockResponsiveLayout.mockReturnValue(WIDE_PAGE);
        const {rerender} = render(<SelectableTable hasBulkActionBar />);

        // When a row is selected and the bar shows
        pressRowCheckbox(0);

        // Then the table says nothing, or the same count would be read twice
        expect(takeAnnouncement()).toBe('');

        // When the row is deselected and the bar goes away
        pressRowCheckbox(0);

        // Then the table says so, because the bar is gone and can't
        expect(takeAnnouncement()).toBe('workspace.common.selected 0');

        // When a row is selected again and the window is narrowed, which hides the bar
        pressRowCheckbox(0);
        takeAnnouncement();
        mockResponsiveLayout.mockReturnValue({...WIDE_PAGE, shouldUseNarrowLayout: true});
        rerender(<SelectableTable hasBulkActionBar />);

        // Then the table says nothing, because the bar already said it and the selection is the same
        expect(takeAnnouncement()).toBe('');
    });

    it('says nothing in the native apps', () => {
        // Given a table in a native app, where rows are selected by touch and the keyboard support doesn't exist
        const announceForAccessibility = jest.spyOn(AccessibilityInfo, 'announceForAccessibility');
        render(<SelectableTable />);

        // When a row is selected
        pressRowCheckbox(0);
        takeAnnouncement();

        // Then the native announcer isn't used, so that VoiceOver on iOS reads the same as before
        expect(announceForAccessibility).not.toHaveBeenCalled();
    });

    it('says nothing about a selection that is cleared because the user went to another screen', () => {
        // Given a table with a selected row
        const {rerender} = render(<SelectableTable />);
        pressRowCheckbox(0);
        takeAnnouncement();

        // When the user moves on to another screen and the selection is cleared behind it
        mockUseIsFocused.mockReturnValue(false);
        rerender(<SelectableTable />);
        pressRowCheckbox(0);

        // Then nothing is spoken, because it would talk over the screen they are on now
        expect(takeAnnouncement()).toBe('');

        // When they come back
        mockUseIsFocused.mockReturnValue(true);
        rerender(<SelectableTable />);

        // Then it still says nothing, because nothing changed since they returned
        expect(takeAnnouncement()).toBe('');
    });

    it('does not repeat the count of a selection that was kept while the user was away', () => {
        // Given a table with a selected row, which pages keep while a row is open in the right-hand pane
        const {rerender} = render(<SelectableTable />);
        pressRowCheckbox(0);
        takeAnnouncement();

        // When the user goes to another screen and comes back
        mockUseIsFocused.mockReturnValue(false);
        rerender(<SelectableTable />);
        mockUseIsFocused.mockReturnValue(true);
        rerender(<SelectableTable />);

        // Then nothing is spoken, because the selection is still the one they left
        expect(takeAnnouncement()).toBe('');

        // When they select another row
        pressRowCheckbox(1);

        // Then the new count is spoken, because staying quiet was only for the selection they already knew about
        expect(takeAnnouncement()).toBe('workspace.common.selected 2');
    });

    it('says the selection is empty after every row was deleted', () => {
        // Given a table where every row is selected
        render(<SelectableTable />);
        for (const index of mockData.keys()) {
            pressRowCheckbox(index);
        }
        takeAnnouncement();

        // When the selected rows are deleted, which leaves the table without a body
        fireEvent(screen.getByTestId('delete-selected'), 'touchEnd');

        // Then it is still spoken, because the last thing the user heard was that three rows are selected
        expect(takeAnnouncement()).toBe('workspace.common.selected 0');
    });
});

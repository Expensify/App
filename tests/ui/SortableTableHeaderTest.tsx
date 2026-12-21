import {render, screen} from '@testing-library/react-native';

import Profile from '@assets/images/profile.svg';

import {LocaleContextProvider} from '@components/LocaleContextProvider';
import {PINNED_END_GROUP_DATA_SET, PINNED_GROUP_DATA_SET} from '@components/Search/pinnedCellStyles/pinnedScrollVariables';
import {PinnedColumnsContext, PinnedHeaderLeadingContext} from '@components/Search/PinnedColumnsContext';
import {ListScrollAxesContext} from '@components/Search/primitives/ListScrollAxesContext';
import {useSortableColumn} from '@components/Search/SortableColumnContext';
import SortableTableHeader from '@components/Search/SortableTableHeader';
import type {ColumnResizeHandleProps} from '@components/Table/columnResize/types';
import Text from '@components/Text';

import variables from '@styles/variables';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import React from 'react';
import {View} from 'react-native';
import Onyx from 'react-native-onyx';

import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

// Jest resolves the native pass-through, so the header gets the web group that holds the pins.
jest.mock('@components/Search/PinnedGroup', () => jest.requireActual<Record<string, unknown>>('@components/Search/PinnedGroup/index.tsx'));

// Records each resize handle's props, since Jest resolves the native handle, which renders nothing.
const mockColumnResizeHandle = jest.fn<null, [ColumnResizeHandleProps]>(() => null);
jest.mock('@components/Table/columnResize/ColumnResizeHandle', () => ({
    __esModule: true,
    default: (props: ColumnResizeHandleProps) => mockColumnResizeHandle(props),
}));

function ColumnHeading() {
    const {columnName, label} = useSortableColumn();
    return <Text testID={`heading-${columnName}`}>{label}</Text>;
}

function renderHeader({hasColumnMenu = true, wrapper: Wrapper = React.Fragment}: {hasColumnMenu?: boolean; wrapper?: React.ComponentType<React.PropsWithChildren>} = {}) {
    return render(
        <LocaleContextProvider>
            <Wrapper>
                <SortableTableHeader
                    columns={[
                        {columnName: CONST.SEARCH.TABLE_COLUMNS.AVATAR, translationKey: undefined, icon: Profile, isColumnSortable: false},
                        {columnName: CONST.SEARCH.TABLE_COLUMNS.TITLE, translationKey: 'common.title', isColumnSortable: true},
                        {columnName: CONST.SEARCH.TABLE_COLUMNS.COMMENTS, translationKey: undefined, isColumnSortable: false},
                    ]}
                    shouldShowSorting
                    shouldShowColumn={() => true}
                    onSortPress={() => {}}
                    dateColumnSize={CONST.SEARCH.TABLE_COLUMN_SIZES.NORMAL}
                    amountColumnSize={CONST.SEARCH.TABLE_COLUMN_SIZES.NORMAL}
                    taxAmountColumnSize={CONST.SEARCH.TABLE_COLUMN_SIZES.NORMAL}
                >
                    {hasColumnMenu ? <ColumnHeading /> : undefined}
                </SortableTableHeader>
            </Wrapper>
        </LocaleContextProvider>,
    );
}

/** The nearest group around an element that carries the given marker, or `null` when it sits in none. */
function findGroupAround(element: ReturnType<typeof screen.getByTestId>, dataSet: Record<string, boolean>) {
    let ancestor = element.parent;
    while (ancestor && ancestor.props.dataSet !== dataSet) {
        ancestor = ancestor.parent;
    }
    return ancestor;
}

describe('SortableTableHeader', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    it('gives every column a menu heading, naming icon-only ones like the Columns page does', async () => {
        // Given a Spend table header whose Avatar column shows only an icon, next to a labelled column
        // When the header renders with a child that turns each heading into its column menu
        renderHeader();
        await waitForBatchedUpdatesWithAct();

        // Then the icon-only Avatar heading is replaced by the child too, so it opens the column menu like any labelled column,
        // and it is named the same as on the Columns page so screen readers can announce its menu
        expect(screen.getByTestId(`heading-${CONST.SEARCH.TABLE_COLUMNS.AVATAR}`)).toHaveTextContent('Avatar');
        expect(screen.getByTestId(`heading-${CONST.SEARCH.TABLE_COLUMNS.TITLE}`)).toHaveTextContent('Title');
    });

    it('keeps a heading with neither a label nor an icon without a menu', async () => {
        // Given a header whose Comments column shows neither a label nor an icon, like the report table's
        // When the header renders with a child that turns each heading into its column menu
        renderHeader();
        await waitForBatchedUpdatesWithAct();

        // Then the Comments heading isn't replaced, because a blank heading gives users nothing to open its menu from
        expect(screen.queryByTestId(`heading-${CONST.SEARCH.TABLE_COLUMNS.COMMENTS}`)).toBeNull();
    });

    it('names an icon-only heading for screen readers when the table has no column menu', async () => {
        // Given a header whose Avatar column shows only an icon
        // When it renders without a column menu, so each heading is the plain label
        renderHeader({hasColumnMenu: false});
        await waitForBatchedUpdatesWithAct();

        // Then the icon carries the column's name, so screen readers announce it as they would the word "Avatar"
        expect(screen.getByLabelText('Avatar')).toBeOnTheScreen();
    });

    it('puts the select-all checkbox it is given into its pinned group while pins hold', async () => {
        // Given a pinned Avatar column in a list that scrolls both ways, and the select-all checkbox handed to the header
        const wrapper = ({children}: React.PropsWithChildren) => (
            <ListScrollAxesContext.Provider value>
                <PinnedColumnsContext.Provider value={{left: [CONST.SEARCH.TABLE_COLUMNS.AVATAR], right: []}}>
                    <PinnedHeaderLeadingContext.Provider value={<View testID="select-all" />}>{children}</PinnedHeaderLeadingContext.Provider>
                </PinnedColumnsContext.Provider>
            </ListScrollAxesContext.Provider>
        );

        // When the header renders
        renderHeader({wrapper});
        await waitForBatchedUpdatesWithAct();

        // Then the checkbox sits in the pinned group, so it stays put with the pinned headings instead of being dropped
        expect(findGroupAround(screen.getByTestId('select-all'), PINNED_GROUP_DATA_SET)).not.toBeNull();
    });

    it('puts the right-pinned headings that end the header into the right group, with no left group', async () => {
        // Given Title and Comments, the header's last two columns, pinned right in a list that scrolls both ways, with nothing pinned left
        const wrapper = ({children}: React.PropsWithChildren) => (
            <ListScrollAxesContext.Provider value>
                <PinnedColumnsContext.Provider value={{left: [], right: [CONST.SEARCH.TABLE_COLUMNS.TITLE, CONST.SEARCH.TABLE_COLUMNS.COMMENTS]}}>{children}</PinnedColumnsContext.Provider>
            </ListScrollAxesContext.Provider>
        );

        // When the header renders
        renderHeader({wrapper});
        await waitForBatchedUpdatesWithAct();

        // Then Title sits in the right group, so it stays at the table's right edge, and the unpinned Avatar scrolls as before
        const titleHeading = screen.getByTestId(`heading-${CONST.SEARCH.TABLE_COLUMNS.TITLE}`);
        const avatarHeading = screen.getByTestId(`heading-${CONST.SEARCH.TABLE_COLUMNS.AVATAR}`);
        expect(findGroupAround(titleHeading, PINNED_END_GROUP_DATA_SET)).not.toBeNull();
        expect(findGroupAround(avatarHeading, PINNED_END_GROUP_DATA_SET)).toBeNull();
        expect(screen.UNSAFE_queryAllByProps({dataSet: PINNED_GROUP_DATA_SET})).toHaveLength(0);
    });

    it("puts only the last pinned column's resize line onto the pinned group's border", async () => {
        // Given pinned Avatar and Title columns in a list that scrolls both ways, so the group's border sits a gap past Title's edge
        const wrapper = ({children}: React.PropsWithChildren) => (
            <ListScrollAxesContext.Provider value>
                <PinnedColumnsContext.Provider value={{left: [CONST.SEARCH.TABLE_COLUMNS.AVATAR, CONST.SEARCH.TABLE_COLUMNS.TITLE], right: []}}>{children}</PinnedColumnsContext.Provider>
            </ListScrollAxesContext.Provider>
        );
        mockColumnResizeHandle.mockClear();

        // When the header renders
        renderHeader({wrapper});
        await waitForBatchedUpdatesWithAct();

        // Then Title's resize line moves a gap onto that border, so dragging its edge shows one line instead of two,
        // while the other columns' lines stay on their own edges
        const edgeOffsets = Object.fromEntries(mockColumnResizeHandle.mock.calls.map(([props]) => [props.columnKey, props.edgeOffset]));
        expect(edgeOffsets).toEqual({
            [CONST.SEARCH.TABLE_COLUMNS.AVATAR]: undefined,
            [CONST.SEARCH.TABLE_COLUMNS.TITLE]: variables.searchTableColumnGap,
            [CONST.SEARCH.TABLE_COLUMNS.COMMENTS]: undefined,
        });
    });

    it("puts the resize line of the last column before the right group beside the group's border", async () => {
        // Given Comments, the header's last column, pinned right in a list that scrolls both ways, so the right group's border sits a gap past Title's edge
        const wrapper = ({children}: React.PropsWithChildren) => (
            <ListScrollAxesContext.Provider value>
                <PinnedColumnsContext.Provider value={{left: [], right: [CONST.SEARCH.TABLE_COLUMNS.COMMENTS]}}>{children}</PinnedColumnsContext.Provider>
            </ListScrollAxesContext.Provider>
        );
        mockColumnResizeHandle.mockClear();

        // When the header renders
        renderHeader({wrapper});
        await waitForBatchedUpdatesWithAct();

        // Then Title's resize line moves a gap over to that border, so dragging its edge shows one line instead of two,
        // while the other columns' lines stay on their own edges
        const edgeOffsets = Object.fromEntries(mockColumnResizeHandle.mock.calls.map(([props]) => [props.columnKey, props.edgeOffset]));
        expect(edgeOffsets).toEqual({
            [CONST.SEARCH.TABLE_COLUMNS.AVATAR]: undefined,
            [CONST.SEARCH.TABLE_COLUMNS.TITLE]: variables.searchTableColumnGap,
            [CONST.SEARCH.TABLE_COLUMNS.COMMENTS]: undefined,
        });
    });
});

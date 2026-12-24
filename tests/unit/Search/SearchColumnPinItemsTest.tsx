import {fireEvent, render, screen} from '@testing-library/react-native';

import {PINNED_GROUP_TRAILING_INSET} from '@components/Search/pinnedCellStyles';
import {PinnedColumnsContext} from '@components/Search/PinnedColumnsContext';
import {ListScrollAxesContext} from '@components/Search/primitives/ListScrollAxesContext';
import SearchColumnPinItems from '@components/Search/SearchColumnPinItems';
import {SortableColumnProvider} from '@components/Search/SortableColumnContext';
import type {SearchColumnType} from '@components/Search/types';
import ColumnResizeContext from '@components/Table/columnResize/ColumnResizeContext';
import type {ColumnResizeController} from '@components/Table/columnResize/useColumnResize/types';

import CONST from '@src/CONST';

import React from 'react';

// The menu's rows only work inside an open popover, so each one is rendered as a plain pressable label.
jest.mock('@components/Table/ColumnHeaderMenu', () => {
    const {Text} = jest.requireActual<{Text: React.ComponentType<{onPress?: () => void; children?: React.ReactNode}>}>('react-native');
    return {
        __esModule: true,
        default: {
            Item: ({text, onSelect}: {text: string; onSelect: () => void}) => <Text onPress={onSelect}>{text}</Text>,
            Separator: () => null,
        },
    };
});

jest.mock('@hooks/useLocalize', () => () => ({translate: (key: string) => key}));
jest.mock('@hooks/useLazyAsset', () => ({useMemoizedLazyExpensifyIcons: () => ({Pin: () => null})}));

const {CATEGORY, MERCHANT} = CONST.SEARCH.TABLE_COLUMNS;
const {LEFT, RIGHT} = CONST.SEARCH.PINNED_COLUMN_SIDE;

describe('SearchColumnPinItems', () => {
    // Every call lands in one list, so the tests can tell whether the widths were saved before the pins changed.
    const calls: string[] = [];
    const controller: ColumnResizeController = {
        setScopeElement: jest.fn(),
        getHandleParts: () => undefined,
        hasHandle: () => false,
        resetColumnWidths: undefined,
        saveShownColumnWidths: (roomChange) => {
            calls.push(`save ${roomChange}`);
        },
    };

    /** Renders the pin items of Category's menu and presses one of them. */
    function pressPinItem(item: 'pinLeft' | 'pinRight' | 'unpin', leftPinnedColumns: SearchColumnType[], doPinsStick = true) {
        render(
            <ColumnResizeContext.Provider value={controller}>
                <ListScrollAxesContext.Provider value={doPinsStick}>
                    <PinnedColumnsContext.Provider value={leftPinnedColumns}>
                        <SortableColumnProvider
                            columnName={CATEGORY}
                            label="Category"
                            alignment={CONST.SEARCH.TABLE_COLUMN_ALIGNMENT.START}
                            hasResizeHandle
                            sorting={undefined}
                            labelProps={{text: 'Category', isActive: false, sortOrder: CONST.SEARCH.SORT_ORDER.ASC}}
                        >
                            <SearchColumnPinItems
                                pinnedColumns={{left: leftPinnedColumns, right: []}}
                                pinColumn={(column, side) => {
                                    calls.push(`pin ${column} ${side}`);
                                }}
                            />
                        </SortableColumnProvider>
                    </PinnedColumnsContext.Provider>
                </ListScrollAxesContext.Provider>
            </ColumnResizeContext.Provider>,
        );
        fireEvent.press(screen.getByText(`search.columnMenu.${item}`));
    }

    beforeEach(() => {
        calls.length = 0;
    });

    it('saves the widths on screen before it pins a column to the left', () => {
        // Given Category next to one left pin, in a list where pins stick
        // When it is pinned to the left, where it stops taking up room the table gained or lost since the last save
        pressPinItem('pinLeft', [MERCHANT]);

        // Then the shown widths are saved first, so the column doesn't move to the width it had at that save
        expect(calls).toEqual(['save 0', `pin ${CATEGORY} ${LEFT}`]);
    });

    it('saves the widths on screen before it unpins one of two left pins', () => {
        // Given Merchant and Category pinned to the left, in a list where pins stick
        // When Category is unpinned, after which it takes up room again
        pressPinItem('unpin', [MERCHANT, CATEGORY]);

        // Then the shown widths are saved first with no room added, because Merchant keeps the pinned group's inset in the row
        expect(calls).toEqual(['save 0', `pin ${CATEGORY} undefined`]);
    });

    it("saves the widths with the pinned group's inset given back before it unpins the last left pin", () => {
        // Given Category as the only left pin, in a list where pins stick
        // When it is unpinned, which takes the pinned group and its inset out of the row
        pressPinItem('unpin', [CATEGORY]);

        // Then the save is told about that room, so the other columns take it up and pinning then unpinning leaves every width as it was
        expect(calls).toEqual([`save ${PINNED_GROUP_TRAILING_INSET}`, `pin ${CATEGORY} undefined`]);
    });

    it("saves the widths with the pinned group's inset given back before it moves the last left pin to the right", () => {
        // Given Category as the only left pin, in a list where pins stick
        // When it is pinned to the right, which takes it out of the left group the same way an unpin does
        pressPinItem('pinRight', [CATEGORY]);

        // Then the shown widths are saved first with the inset, like for an unpin
        expect(calls).toEqual([`save ${PINNED_GROUP_TRAILING_INSET}`, `pin ${CATEGORY} ${RIGHT}`]);
    });

    it('saves nothing when a column outside the left pins is pinned to the right', () => {
        // Given Category next to one left pin, in a list where pins stick
        // When it is pinned to the right, which leaves the left pins as they were
        pressPinItem('pinRight', [MERCHANT]);

        // Then only the pin changes, because every column keeps taking up room the way it did
        expect(calls).toEqual([`pin ${CATEGORY} ${RIGHT}`]);
    });

    it("saves nothing where pins don't stick", () => {
        // Given Category in a list that doesn't scroll both ways, where a pin only reorders the columns
        // When it is pinned to the left
        pressPinItem('pinLeft', [], false);

        // Then only the pin changes, because no column stops taking up room
        expect(calls).toEqual([`pin ${CATEGORY} ${LEFT}`]);
    });
});

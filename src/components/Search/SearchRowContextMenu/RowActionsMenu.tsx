// The menu a right click on a row opens. It lists what the selection bar would offer if that row were the only one selected,
// so every action runs through the same code as a bulk action on one row, while nothing is selected until an action is picked.
import PopoverMenu from '@components/PopoverMenu';
import BulkDuplicateHandler from '@components/Search/BulkDuplicateHandler';
import BulkDuplicateReportHandler from '@components/Search/BulkDuplicateReportHandler';
import {SearchSelectionContext, useSearchSelectionActions, useSearchSelectionContext} from '@components/Search/SearchContext';
import type {SearchListItem} from '@components/Search/SearchList/ListItem/types';
import {deriveSelectedReports} from '@components/Search/selectionBuilders';
import type {SearchData, SearchQueryJSON, SelectedTransactions} from '@components/Search/types';

import useSearchBulkActions from '@hooks/useSearchBulkActions';

import CONST from '@src/CONST';
import type {AnchorPosition} from '@src/styles';

import type {ComponentRef, RefObject} from 'react';
import type {View} from 'react-native';

import React from 'react';

type RowActionsMenuProps = {
    queryJSON: SearchQueryJSON;

    /** The row the menu was opened on */
    item: SearchListItem;

    /** The selection with only that row in it */
    rowSelection: SelectedTransactions;

    /** Whether the menu is open. It stays mounted when closed, so an action that is still running keeps its handlers. */
    isVisible: boolean;

    anchorRef: RefObject<ComponentRef<typeof View> | null>;

    anchorPosition: AnchorPosition;

    onClose: () => void;
};

type RowActionsPopoverProps = Omit<RowActionsMenuProps, 'item' | 'rowSelection'> & {
    /** Makes the row the real selection, for an action that goes on to a page reading it */
    selectRow: () => void;
};

function RowActionsPopover({queryJSON, isVisible, anchorRef, anchorPosition, onClose, selectRow}: RowActionsPopoverProps) {
    const {selectedTransactions, selectedReports} = useSearchSelectionContext();
    const {headerButtonsOptions, isDuplicateOptionVisible, setDuplicateHandler, isDuplicateReportOptionVisible, setDuplicateReportHandler, allTransactions, allReports, searchData} =
        useSearchBulkActions({queryJSON});

    // Paying opens a payment method submenu that needs the KYC flow of the selection bar, and the row already has its own Pay button.
    const menuItems = headerButtonsOptions.filter((option) => !option.subMenuItems?.length);

    return (
        <>
            {isDuplicateOptionVisible && (
                <BulkDuplicateHandler
                    selectedTransactionsKeys={Object.keys(selectedTransactions)}
                    allTransactions={allTransactions}
                    allReports={allReports}
                    searchData={searchData}
                    onHandlerReady={setDuplicateHandler}
                />
            )}
            {isDuplicateReportOptionVisible && (
                <BulkDuplicateReportHandler
                    selectedReports={selectedReports}
                    allReports={allReports}
                    allTransactions={allTransactions}
                    searchData={searchData}
                    onHandlerReady={setDuplicateReportHandler}
                />
            )}
            <PopoverMenu
                isVisible={isVisible && menuItems.length > 0}
                menuItems={menuItems}
                anchorRef={anchorRef}
                anchorPosition={anchorPosition}
                anchorAlignment={{horizontal: CONST.MODAL.ANCHOR_ORIGIN_HORIZONTAL.LEFT, vertical: CONST.MODAL.ANCHOR_ORIGIN_VERTICAL.TOP}}
                onItemSelected={selectRow}
                onClose={onClose}
            />
        </>
    );
}

function RowActionsMenu({item, rowSelection, ...popoverProps}: RowActionsMenuProps) {
    const selection = useSearchSelectionContext();
    const {setSelectedTransactions} = useSearchSelectionActions();

    // A row is a list of one for the helpers that read a selection against the list it came from.
    // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion
    const rowData = [item] as SearchData;

    // The actions hook reads the selection from this context, so the row stands in for the selection inside the menu only.
    const rowSelectionValue = {
        ...selection,
        selectedTransactions: rowSelection,
        excludedTransactions: {},
        selectedTransactionIDs: [],
        selectedReports: deriveSelectedReports(rowSelection, rowData),
        hasSelectedTransactions: true,
        areAllMatchingItemsSelected: false,
    };

    return (
        <SearchSelectionContext value={rowSelectionValue}>
            <RowActionsPopover
                // eslint-disable-next-line react/jsx-props-no-spreading
                {...popoverProps}
                selectRow={() => setSelectedTransactions(rowSelection, rowData)}
            />
        </SearchSelectionContext>
    );
}

export default RowActionsMenu;

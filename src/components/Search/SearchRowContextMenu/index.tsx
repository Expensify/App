// Opens a menu with a Spend row's actions on a right click, without selecting the row.
import {useSearchQueryContext, useSearchRowSelectionActions} from '@components/Search/SearchContext';
import type {SelectedTransactions} from '@components/Search/types';

import useResponsiveLayout from '@hooks/useResponsiveLayout';

import type {AnchorPosition} from '@src/styles';

import type {ComponentRef, MouseEvent} from 'react';
import type {ViewProps} from 'react-native';

import React, {useRef, useState} from 'react';
import {View} from 'react-native';

import type SearchRowContextMenuProps from './types';

import RowActionsMenu from './RowActionsMenu';

// React Native's View types leave out the context menu event that the web View passes on to its element.
type ViewWithContextMenuProps = ViewProps & {onContextMenu: (event: MouseEvent) => void};

function SearchRowContextMenu({item, itemTransactions, children}: SearchRowContextMenuProps) {
    const {shouldUseNarrowLayout} = useResponsiveLayout();
    const {currentSearchQueryJSON} = useSearchQueryContext();
    const {getRowSelection} = useSearchRowSelectionActions();
    const rowRef = useRef<ComponentRef<typeof View>>(null);
    const [isMenuOpen, setIsMenuOpen] = useState(false);
    const [rowSelection, setRowSelection] = useState<SelectedTransactions>();
    const [anchorPosition, setAnchorPosition] = useState<AnchorPosition>({horizontal: 0, vertical: 0});

    if (shouldUseNarrowLayout) {
        return children;
    }

    const openMenu = (event: MouseEvent) => {
        event.preventDefault();
        setRowSelection(getRowSelection(item, itemTransactions));
        setAnchorPosition({horizontal: event.clientX, vertical: event.clientY});
        setIsMenuOpen(true);
    };

    const contextMenuProps: ViewWithContextMenuProps = {onContextMenu: openMenu};

    return (
        <View
            ref={rowRef}
            // eslint-disable-next-line react/jsx-props-no-spreading
            {...contextMenuProps}
        >
            {children}
            {!!rowSelection && !!currentSearchQueryJSON && (
                <RowActionsMenu
                    queryJSON={currentSearchQueryJSON}
                    item={item}
                    rowSelection={rowSelection}
                    isVisible={isMenuOpen}
                    anchorRef={rowRef}
                    anchorPosition={anchorPosition}
                    onClose={() => setIsMenuOpen(false)}
                />
            )}
        </View>
    );
}

export default SearchRowContextMenu;

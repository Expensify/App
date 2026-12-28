import FilterSearchInput from '@components/SearchBar/FilterSearchInput';
import {useTableContext} from '@components/Table/TableContext';
import isTextInputFocused from '@components/TextInput/BaseTextInput/isTextInputFocused';
import type {BaseTextInputRef} from '@components/TextInput/BaseTextInput/types';

import usePrevious from '@hooks/usePrevious';
import useResponsiveLayout from '@hooks/useResponsiveLayout';

import type {ForwardedFSClassProps} from '@libs/Fullstory/types';
import {getShouldSuppressBackgroundInputFocus, subscribeToShouldSuppressBackgroundInputFocus} from '@libs/ModalFocusManager';

import CONST from '@src/CONST';

import React, {useEffect, useLayoutEffect, useRef, useSyncExternalStore} from 'react';

/**
 * Renders a search input that filters table data.
 */
type TableSearchBarProps = ForwardedFSClassProps & {
    /** Label and accessibility label for the search input. */
    label: string;
};

function TableSearchBar({label, forwardedFSClass}: TableSearchBarProps) {
    const inputRef = useRef<BaseTextInputRef>(null);
    const shouldSuppressPopoverFocus = useSyncExternalStore(subscribeToShouldSuppressBackgroundInputFocus, getShouldSuppressBackgroundInputFocus, getShouldSuppressBackgroundInputFocus);
    const wasSuppressingPopoverFocus = usePrevious(shouldSuppressPopoverFocus);
    const {shouldUseNarrowLayout} = useResponsiveLayout();

    const {
        activeSearchString,
        isEmptyResult,
        listRef,
        scrollInputIntoView,
        onSearchStringChange,
        tableMethods: {updateSearchString},
    } = useTableContext();

    const hasActiveSearchString = activeSearchString.length > 0;

    useLayoutEffect(() => {
        if (!hasActiveSearchString || shouldSuppressPopoverFocus || wasSuppressingPopoverFocus || isTextInputFocused(inputRef)) {
            return;
        }

        inputRef.current?.focus?.();
    }, [hasActiveSearchString, shouldSuppressPopoverFocus, wasSuppressingPopoverFocus]);

    useLayoutEffect(() => {
        if (!wasSuppressingPopoverFocus || shouldSuppressPopoverFocus) {
            return;
        }

        inputRef.current?.blur?.();
    }, [shouldSuppressPopoverFocus, wasSuppressingPopoverFocus]);

    useEffect(() => {
        return () => updateSearchString('');
        // We only want the cleanup to run on unmount to reset the search state
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    useEffect(() => {
        if (!isEmptyResult || !isTextInputFocused(inputRef)) {
            return;
        }

        // Filters can remove the last row without changing the query. Reset the
        // old row offset so the focused input stays in the viewport while the keyboard remains open.
        listRef.current?.scrollToOffset({offset: 0, animated: false});
    }, [isEmptyResult, listRef]);

    // Keep shared search edits and clearing visible, including on web where scrolling retains focus.
    // Wait until native scroll refs are reattached after layout effects so FlashList can apply the reset.
    useEffect(() => {
        if (!isTextInputFocused(inputRef)) {
            return;
        }

        listRef.current?.scrollToOffset({offset: 0, animated: false});
    }, [activeSearchString, listRef]);

    const handleSearchStringChange = (text: string) => {
        updateSearchString(text);
        onSearchStringChange?.(text);
    };

    return (
        <FilterSearchInput
            ref={inputRef}
            label={label}
            value={activeSearchString}
            onChangeText={handleSearchStringChange}
            shouldUseNarrowSize={shouldUseNarrowLayout}
            editable={!shouldSuppressPopoverFocus}
            forwardedFSClass={forwardedFSClass}
            sentryLabel={CONST.SENTRY_LABEL.TABLE.SEARCH_INPUT}
            // Keep the input visible above the keyboard when it is focused inside the scrolling table list.
            onFocus={() => scrollInputIntoView(inputRef.current)}
        />
    );
}

export default TableSearchBar;

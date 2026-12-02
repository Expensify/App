import {act} from '@testing-library/react-native';

/**
 * Test-only wrapper around `BaseSearchList` that still renders the real list, but captures its `onSelectRow`, `data`,
 * focus stops and `onActivateNestedStop`. The list calls those two callbacks when Enter is pressed on what has focus,
 * so this lets a test activate any row or focus stop the same way, without going through the keyboard handler.
 *
 * Wire it up with `jest.mock('@components/Search/SearchList/BaseSearchList', ...)` returning this module's default export,
 * which is the mocked module, through `jest.requireActual`, and call `resetMockBaseSearchList` in `beforeEach`.
 */
import type {SearchListFocusStop} from '@components/Search/SearchList/BaseSearchList/types';
import type {SearchListItem} from '@components/Search/SearchList/ListItem/types';

import type React from 'react';

import {createElement} from 'react';

type CapturedListProps = {
    onSelectRow: (item: SearchListItem) => void;
    data: SearchListItem[];
    focusStops?: readonly SearchListFocusStop[];
    onActivateNestedStop?: (stop: SearchListFocusStop) => void;
};

const capturedListProps: Partial<CapturedListProps> = {};

// BaseSearchList is mocked with this module, so a plain import would return this mock instead of the real list.
const ActualBaseSearchList = jest.requireActual<{default: React.ComponentType<CapturedListProps>}>('@components/Search/SearchList/BaseSearchList').default;

function MockBaseSearchList(props: CapturedListProps) {
    capturedListProps.onSelectRow = props.onSelectRow;
    capturedListProps.data = props.data;
    capturedListProps.focusStops = props.focusStops;
    capturedListProps.onActivateNestedStop = props.onActivateNestedStop;
    return createElement(ActualBaseSearchList, props);
}

/** Calls the list's `onSelectRow` with the first row it renders that matches, the way Enter on the focused row does. */
function activateListRow(isRow: (item: SearchListItem) => boolean, rowDescription: string) {
    const row = capturedListProps.data?.find(isRow);
    if (!row) {
        throw new Error(`No row for ${rowDescription}`);
    }
    act(() => capturedListProps.onSelectRow?.(row));
}

/** The keys of the stops the arrow keys move through, in order. */
function getFocusStopKeys(): string[] {
    return capturedListProps.focusStops?.map((stop) => stop.keyForList) ?? [];
}

/**
 * Calls the list's `onActivateNestedStop` with the stop with this key, the way Enter on that stop does.
 * The stop's own action isn't run.
 */
function callOnActivateNestedStop(keyForList: string) {
    const stop = capturedListProps.focusStops?.find((candidate) => candidate.keyForList === keyForList);
    if (!stop) {
        throw new Error(`No focus stop for ${keyForList}`);
    }
    act(() => capturedListProps.onActivateNestedStop?.(stop));
}

function resetMockBaseSearchList() {
    capturedListProps.onSelectRow = undefined;
    capturedListProps.data = undefined;
    capturedListProps.focusStops = undefined;
    capturedListProps.onActivateNestedStop = undefined;
}

export default {__esModule: true, default: MockBaseSearchList};
export {callOnActivateNestedStop, activateListRow, getFocusStopKeys, resetMockBaseSearchList};

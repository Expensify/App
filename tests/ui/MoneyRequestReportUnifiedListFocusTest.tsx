import {act, render} from '@testing-library/react-native';

import FlashList from '@components/FlashList';
import MoneyRequestReportUnifiedList from '@components/MoneyRequestReportView/MoneyRequestReportUnifiedList';

import * as DeviceCapabilities from '@libs/DeviceCapabilities';
import ReportActionComposeFocusManager from '@libs/ReportActionComposeFocusManager';

import CONST from '@src/CONST';

import type {LayoutChangeEvent, NativeScrollEvent, NativeSyntheticEvent} from 'react-native';

import React from 'react';
import {Keyboard, StyleSheet, View} from 'react-native';

import createMock from '../utils/createMock';
import {buildSystemAction} from '../utils/ReportTestUtils';

jest.mock('@components/FlashList', () => jest.fn(() => null));
// Coverage builds expose non-configurable re-exports, so mock the capability instead of spying on its export.
jest.mock('@libs/DeviceCapabilities', () => ({
    ...jest.requireActual<typeof DeviceCapabilities>('@libs/DeviceCapabilities'),
    canUseCssPositionSticky: jest.fn(() => false),
}));
// Native Jest resolves the shared web pointer-events style to an empty object; provide its web shape for this wiring test.
jest.mock('@hooks/useThemeStyles', () => {
    const {StyleSheet: nativeStyleSheet} = jest.requireActual<{StyleSheet: typeof StyleSheet}>('react-native');
    const styles = nativeStyleSheet.create({zIndex1: {zIndex: 1}, pointerEventsBoxNone: {pointerEvents: 'box-none'}});
    return () => styles;
});
jest.mock('@hooks/useWindowDimensions', () => jest.fn(() => ({windowHeight: 800})));
jest.mock('@pages/inbox/report/useScrollToEditingReportAction', () => jest.fn());
jest.mock('@components/MoneyRequestReportView/MoneyRequestViewReportFields', () => jest.fn(() => null));
jest.mock('@components/MoneyRequestReportView/ReportActionsListLoadingSkeleton', () => jest.fn(() => null));
jest.mock('@components/MoneyRequestReportView/ExternalScrollFlashListTable', () => ({
    __esModule: true,
    default: jest.fn(() => null),
    createScrollOffsetStore: () => ({getOffset: () => 0, setOffset: jest.fn()}),
}));

type Props = React.ComponentProps<typeof MoneyRequestReportUnifiedList>;

describe('MoneyRequestReportUnifiedList sticky header', () => {
    it.each([
        {name: 'inline web table', horizontal: false, supportsSticky: true, expectedSticky: true},
        {name: 'horizontal web table', horizontal: true, supportsSticky: true, expectedSticky: false},
        {name: 'platform without CSS sticky', horizontal: false, supportsSticky: false, expectedSticky: false},
    ])('enables sticky positioning and pointer pass-through together only after measurement for $name', ({horizontal, supportsSticky, expectedSticky}) => {
        // Given a column header whose preceding content has not yet been measured.
        jest.mocked(DeviceCapabilities.canUseCssPositionSticky).mockReturnValue(supportsSticky);
        const props = createMock<Props>({
            controller: {
                shouldScrollHorizontally: horizontal,
                isEmptyTransactions: false,
                transactionListItems: [],
                tableColumnHeader: <View />,
            },
            report: {reportID: 'expense-report'},
            visibleReportActions: [],
        });
        const getHeaderChildren = () => {
            const header = jest.mocked(FlashList).mock.lastCall?.[0].ListHeaderComponent;
            if (!React.isValidElement<{children: React.ReactNode}>(header)) {
                throw new Error('Expected report list header');
            }
            return React.Children.toArray(header.props.children);
        };
        const isHeaderSticky = () => {
            const columnHeader = getHeaderChildren()[1];
            return React.isValidElement<{isListHeaderSticky: boolean}>(columnHeader) && !!columnHeader.props.isListHeaderSticky;
        };
        const getHeaderStyle = () => StyleSheet.flatten(jest.mocked(FlashList).mock.lastCall?.[0].ListHeaderComponentStyle);
        try {
            render(<MoneyRequestReportUnifiedList {...props} />);

            // Then the header keeps JS pinning and does not create a sticky pointer-intercepting box yet.
            expect(isHeaderSticky()).toBe(false);
            expect(getHeaderStyle()?.position).not.toBe('sticky');
            expect(getHeaderStyle()?.pointerEvents).toBeUndefined();

            // When the fields and controls report their height.
            const fields = getHeaderChildren()[0];
            if (!React.isValidElement<{onLayout: (event: LayoutChangeEvent) => void}>(fields)) {
                throw new Error('Expected report fields container');
            }
            act(() => fields.props.onLayout(createMock<LayoutChangeEvent>({nativeEvent: {layout: {height: 200}}})));

            // Then CSS positioning, push-off-only mode and the shared box-none style activate together only where supported.
            expect(isHeaderSticky()).toBe(expectedSticky);
            expect(getHeaderStyle()?.position).toBe(expectedSticky ? 'sticky' : undefined);
            expect(getHeaderStyle()?.pointerEvents).toBe(expectedSticky ? 'box-none' : undefined);
        } finally {
            jest.mocked(DeviceCapabilities.canUseCssPositionSticky).mockReturnValue(false);
        }
    });
});

describe('MoneyRequestReportUnifiedList dragging', () => {
    it.each([
        {name: 'closes the keyboard while the composer is focused', isComposerFocused: true, isEditFocused: false, expectedDismissals: 1},
        {name: 'closes the keyboard while a message is being edited', isComposerFocused: false, isEditFocused: true, expectedDismissals: 1},
        {name: 'keeps the keyboard open while a report field is focused', isComposerFocused: false, isEditFocused: false, expectedDismissals: 0},
    ])('$name', ({isComposerFocused, isEditFocused, expectedDismissals}) => {
        jest.spyOn(ReportActionComposeFocusManager, 'isFocused').mockReturnValue(isComposerFocused);
        jest.spyOn(ReportActionComposeFocusManager, 'isEditFocused').mockReturnValue(isEditFocused);
        const dismissKeyboard = jest.spyOn(Keyboard, 'dismiss').mockClear();
        const onScrollBeginDrag = jest.fn();
        const props = createMock<Props>({
            controller: {isEmptyTransactions: true, transactionListItems: []},
            report: {reportID: 'expense-report'},
            visibleReportActions: [],
            onScrollBeginDrag,
        });
        render(<MoneyRequestReportUnifiedList {...props} />);

        jest.mocked(FlashList).mock.lastCall?.[0].onScrollBeginDrag?.(createMock<NativeSyntheticEvent<NativeScrollEvent>>({}));

        expect(dismissKeyboard).toHaveBeenCalledTimes(expectedDismissals);
        expect(onScrollBeginDrag).toHaveBeenCalledTimes(1);
    });
});

// These modes have different virtualized row positions even though their audit input is identical.
describe('MoneyRequestReportUnifiedList expansion focus', () => {
    it.each([
        {name: 'inline transactions and footer', horizontal: false, empty: false, expectedIndex: 4},
        {name: 'horizontal transaction table', horizontal: true, empty: false, expectedIndex: 1},
        {name: 'empty transactions', horizontal: false, empty: true, expectedIndex: 1},
    ])('mounts an off-screen revealed update with $name', ({horizontal, empty, expectedIndex}) => {
        const scrollToIndex = jest.fn();
        const listRef = createMock<Props['listRef']>({current: {scrollToIndex}});
        const frames = new Map<number, FrameRequestCallback>();
        let frameID = 0;
        const frameSpy = jest.spyOn(global, 'requestAnimationFrame').mockImplementation((callback) => {
            frames.set(++frameID, callback);
            return frameID;
        });
        const cancelSpy = jest.spyOn(global, 'cancelAnimationFrame').mockImplementation((id) => {
            if (typeof id !== 'number') {
                return;
            }
            frames.delete(id);
        });
        const actions = [
            buildSystemAction('earlier', {actionName: CONST.REPORT.ACTIONS.TYPE.MODIFIED_EXPENSE, created: '2026-01-01 10:00:00.000'}),
            buildSystemAction('revealed-oldest', {actionName: CONST.REPORT.ACTIONS.TYPE.MODIFIED_EXPENSE, created: '2026-01-01 11:00:00.000'}),
        ];
        const props = createMock<Props>({
            controller: {
                shouldScrollHorizontally: horizontal,
                isEmptyTransactions: empty,
                transactionListItems: [
                    {type: 'transaction', transaction: {transactionID: 'expense-one'}},
                    {type: 'transaction', transaction: {transactionID: 'expense-two'}},
                ],
            },
            report: {reportID: 'expense-report'},
            visibleReportActions: actions,
            renderReportAction: () => <View />,
            listRef,
            onScroll: jest.fn(),
            onLayout: jest.fn(),
        });
        try {
            const {rerender, unmount} = render(<MoneyRequestReportUnifiedList {...props} />);
            expect(scrollToIndex).not.toHaveBeenCalled();
            rerender(
                <MoneyRequestReportUnifiedList
                    {...props}
                    focusRequestedReportActionID="revealed-oldest"
                />,
            );
            act(() => {
                for (const callback of frames.values()) {
                    callback(0);
                }
            });
            expect(scrollToIndex).toHaveBeenCalledTimes(1);
            expect(scrollToIndex).toHaveBeenCalledWith({index: expectedIndex, animated: false, viewPosition: 0.5});
            unmount();
        } finally {
            frameSpy.mockRestore();
            cancelSpy.mockRestore();
        }
    });
});

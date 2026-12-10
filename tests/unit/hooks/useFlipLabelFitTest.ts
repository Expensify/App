import {act, renderHook} from '@testing-library/react-native';

import useFlipLabelFit from '@components/ReportActionItem/MoneyRequestViewFields/useFlipLabelFit';

import type {LayoutChangeEvent} from 'react-native';

import createMock from '../../utils/createMock';

const FIELD_WIDTH = 328;
const BUTTONS_WIDTH_WITH_FLIP_TEXT = 150;
const BUTTONS_WIDTH_ICON_ONLY = 100;
const SHORT_LABEL_WIDTH = 120;
const LONG_LABEL_WIDTH = 220;

const buildLayoutEvent = (width: number) => createMock<LayoutChangeEvent>({nativeEvent: {layout: {x: 0, y: 0, width, height: 0}}});

describe('useFlipLabelFit', () => {
    it('is unknown until the field, the label and the buttons have all been measured', () => {
        // Given an amount field that has not been laid out yet
        const {result} = renderHook(() => useFlipLabelFit());

        // When only the field and the label have reported their width
        act(() => result.current.measureField(buildLayoutEvent(FIELD_WIDTH)));
        act(() => result.current.measureLabel(buildLayoutEvent(SHORT_LABEL_WIDTH)));

        // Then there is no answer yet, since the buttons could still be any width
        expect(result.current.doesFlipLabelFit).toBeUndefined();
    });

    it('fits a short label beside the buttons and their flip text', () => {
        // Given a label as short as the English one
        const {result} = renderHook(() => useFlipLabelFit());

        // When everything is measured
        act(() => result.current.measureField(buildLayoutEvent(FIELD_WIDTH)));
        act(() => result.current.measureLabel(buildLayoutEvent(SHORT_LABEL_WIDTH)));
        act(() => result.current.measureButtons(buildLayoutEvent(BUTTONS_WIDTH_WITH_FLIP_TEXT)));

        // Then the flip text can stay
        expect(result.current.doesFlipLabelFit).toBe(true);
    });

    it('stays hidden for a long label once the buttons shrink to the icon', () => {
        // Given a label as long as the Spanish one, which runs under the buttons
        const {result} = renderHook(() => useFlipLabelFit());
        act(() => result.current.measureField(buildLayoutEvent(FIELD_WIDTH)));
        act(() => result.current.measureLabel(buildLayoutEvent(LONG_LABEL_WIDTH)));
        act(() => result.current.measureButtons(buildLayoutEvent(BUTTONS_WIDTH_WITH_FLIP_TEXT)));
        expect(result.current.doesFlipLabelFit).toBe(false);

        // When the buttons are laid out again without the flip text, narrow enough to fit
        act(() => result.current.measureButtons(buildLayoutEvent(BUTTONS_WIDTH_ICON_ONLY)));

        // Then the text does not come back, or it would overlap and be hidden again on every layout
        expect(result.current.doesFlipLabelFit).toBe(false);
    });

    it('brings the flip text back when the field gets wide enough for it', () => {
        // Given a long label that pushed the flip text out
        const {result} = renderHook(() => useFlipLabelFit());
        act(() => result.current.measureField(buildLayoutEvent(FIELD_WIDTH)));
        act(() => result.current.measureLabel(buildLayoutEvent(LONG_LABEL_WIDTH)));
        act(() => result.current.measureButtons(buildLayoutEvent(BUTTONS_WIDTH_WITH_FLIP_TEXT)));
        expect(result.current.doesFlipLabelFit).toBe(false);

        // When the field widens, as it does when the phone is turned on its side
        act(() => result.current.measureField(buildLayoutEvent(FIELD_WIDTH * 2)));

        // Then there is room for the text again
        expect(result.current.doesFlipLabelFit).toBe(true);
    });
});

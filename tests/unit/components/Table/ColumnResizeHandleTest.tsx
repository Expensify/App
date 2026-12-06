import {render} from '@testing-library/react-native';

import type {LocaleContextProps} from '@components/LocaleContextProvider';
import ColumnResizeContext from '@components/Table/columnResize/ColumnResizeContext';
import type ColumnResizeHandleComponent from '@components/Table/columnResize/ColumnResizeHandle';
import type {ColumnResizeController} from '@components/Table/columnResize/useColumnResize/types';

import {translate} from '@libs/Localize';

import CONST from '@src/CONST';
import IntlStore from '@src/languages/IntlStore';

import React from 'react';

// Jest resolves the native no-op, so the web implementation is loaded by its file name.
const {default: ColumnResizeHandle} = jest.requireActual<{default: typeof ColumnResizeHandleComponent}>('@components/Table/columnResize/ColumnResizeHandle/index.tsx');

// Without a LocaleContextProvider every translation is empty, so the label is read in English instead.
const mockTranslate: LocaleContextProps['translate'] = (path, ...parameters) => translate(CONST.LOCALES.EN, path, ...parameters);
jest.mock('@hooks/useLocalize', () => () => ({translate: mockTranslate}));

const COLUMN_KEY = 'merchant';

/** A controller whose handle and input props are plain markers, so the test sees where the handle puts each of them. */
function createController(overrides?: Partial<ColumnResizeController>): ColumnResizeController {
    const handleProps = {onPointerDown: jest.fn()};
    const inputProps = {type: 'range', value: 200, tabIndex: 0, onKeyDown: jest.fn(), onChange: jest.fn()};

    return {
        setScopeElement: jest.fn(),
        getHandleProps: () => handleProps,
        getHandleInputProps: () => inputProps,
        hasHandle: () => true,
        resetColumnWidths: undefined,
        ...overrides,
    };
}

function renderHandle(controller: ColumnResizeController) {
    return render(
        <ColumnResizeContext.Provider value={controller}>
            <ColumnResizeHandle
                columnKey={COLUMN_KEY}
                columnLabel="Merchant"
            />
        </ColumnResizeContext.Provider>,
    );
}

describe('ColumnResizeHandle', () => {
    beforeAll(() => IntlStore.load(CONST.LOCALES.EN));

    it('puts the pointer handling on the handle and the keyboard handling on a range input inside it, named after the column', () => {
        // Given a table whose Merchant column has a resizable edge
        const controller = createController();
        const handleProps = controller.getHandleProps(COLUMN_KEY);
        const inputProps = controller.getHandleInputProps(COLUMN_KEY);

        // When the column's heading renders the edge
        const screen = renderHandle(controller);

        // Then the handle takes the pointer, since dragging relies on its pointer capture, and holds no focus of its own
        const handle = screen.UNSAFE_root.findAll((node) => node.type === 'div').at(0);
        expect(handle?.props.onPointerDown).toBe(handleProps?.onPointerDown);
        expect(handle?.props.tabIndex).toBeUndefined();

        // And the range input inside it takes the keyboard and is named after the column, so a screen reader user knows which
        // edge the arrow keys move
        const input = handle?.findAll((node) => node.type === 'input').at(0);
        expect(input).toBeDefined();
        expect(input?.props.onKeyDown).toBe(inputProps?.onKeyDown);
        expect(input?.props.onChange).toBe(inputProps?.onChange);
        expect(input?.props.tabIndex).toBe(0);
        expect(input?.props['aria-label']).toBe('Resize Merchant column');
    });

    it('renders nothing for a column whose edge has no handle', () => {
        // Given a column the table doesn't let resize, so the controller has no props for its edge
        const controller = createController({getHandleProps: () => undefined, getHandleInputProps: () => undefined});

        // When its heading renders
        const screen = renderHandle(controller);

        // Then no handle shows, so neither the pointer nor the Tab key stops at an edge that can't move
        expect(screen.toJSON()).toBeNull();
    });
});

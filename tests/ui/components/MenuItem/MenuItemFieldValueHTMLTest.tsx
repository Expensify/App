import {act, render, screen} from '@testing-library/react-native';

import {LocaleContextProvider} from '@components/LocaleContextProvider';
import MenuItem from '@components/MenuItem';
import RenderHTML from '@components/RenderHTML';

import getPlatform from '@libs/getPlatform';

import CONST from '@src/CONST';
import IntlStore from '@src/languages/IntlStore';

import type {ViewProps} from 'react-native';

import React from 'react';
import {StyleSheet, View} from 'react-native';

jest.mock('@libs/getPlatform', () => jest.fn());
jest.mock('@components/RenderHTML', () => () => null);

function getValueContainer() {
    return screen.UNSAFE_getAllByType(View).find((view) => (view.props as ViewProps).dataSet?.[CONST.COPYABLE_TEXT_ELEMENT]);
}

beforeAll(async () => {
    await act(async () => {
        await IntlStore.load(CONST.LOCALES.EN);
    });
});

beforeEach(() => {
    jest.mocked(getPlatform).mockReturnValue(CONST.PLATFORM.WEB);
});

describe('MenuItem.FieldValueHTML selection', () => {
    it.each(['<strong>Lunch &amp; dinner</strong>', 'Lunch &amp; dinner', 'Lunch dinner'])('marks the rendered value as copyable without changing its decoded label: %s', async (value) => {
        // Given rich and markup-free values both need browser selection and decoded accessibility text.
        // When selection is enabled on the row and its HTML value.
        render(
            <LocaleContextProvider>
                <MenuItem.Root shouldAllowTextSelection>
                    <MenuItem.FieldValueHTML isSelectable>{value}</MenuItem.FieldValueHTML>
                </MenuItem.Root>
            </LocaleContextProvider>,
        );

        // Then selection metadata belongs to the value wrapper and the row announces text, not markup.
        expect(StyleSheet.flatten((getValueContainer()?.props as ViewProps | undefined)?.style)).toEqual(expect.objectContaining({userSelect: 'text'}));
        expect(await screen.findByLabelText(value === 'Lunch dinner' ? value : 'Lunch & dinner')).toBeOnTheScreen();
        if (value !== 'Lunch dinner') {
            expect(screen.UNSAFE_getByType(RenderHTML).props.isSelectable).toBe(true);
        } else {
            expect(screen.getByText(value, {exact: false})).toBeOnTheScreen();
        }
    });

    it.each([undefined, false])('does not opt another HTML value into selection when isSelectable=%s', (isSelectable) => {
        // Given a row allows selection for other content, but this leaf has not opted in.
        // When an HTML value uses its default or explicitly disabled selection behavior.
        render(
            <LocaleContextProvider>
                <MenuItem.Root shouldAllowTextSelection>
                    <MenuItem.FieldValueHTML isSelectable={isSelectable}>{'<strong>Lunch</strong>'}</MenuItem.FieldValueHTML>
                </MenuItem.Root>
            </LocaleContextProvider>,
        );

        // Then the shared leaf preserves its existing renderer defaults and does not mark the value as copyable.
        expect(getValueContainer()).toBeUndefined();
        expect(screen.UNSAFE_getByType(RenderHTML).props.isSelectable).toBeUndefined();
    });

    it.each([CONST.PLATFORM.IOS, CONST.PLATFORM.ANDROID])('does not apply browser selection on %s', (platform) => {
        // Given browser selection metadata must not affect native rendering.
        jest.mocked(getPlatform).mockReturnValue(platform);

        // When a native row and leaf request selection.
        render(
            <LocaleContextProvider>
                <MenuItem.Root shouldAllowTextSelection>
                    <MenuItem.FieldValueHTML isSelectable>{'<strong>Lunch</strong>'}</MenuItem.FieldValueHTML>
                </MenuItem.Root>
            </LocaleContextProvider>,
        );

        // Then no browser copy marker or RenderHTML selection override is added.
        expect(getValueContainer()).toBeUndefined();
        expect(screen.UNSAFE_getByType(RenderHTML).props.isSelectable).toBeUndefined();
    });

    it('keeps disabled interactive HTML values excluded from copied selections', () => {
        // Given disabled interactive rows must not contribute their values to selection scraping.
        // When a disabled row and its HTML leaf request selection.
        render(
            <LocaleContextProvider>
                <MenuItem.Root
                    onPress={() => {}}
                    isDisabled
                    shouldAllowTextSelection
                    sentryLabel={CONST.SENTRY_LABEL.TEST.LABEL}
                >
                    <MenuItem.FieldValueHTML isSelectable>{'<strong>Lunch</strong>'}</MenuItem.FieldValueHTML>
                </MenuItem.Root>
            </LocaleContextProvider>,
        );

        // Then disabled-state exclusion wins over the leaf's selection opt-in.
        expect(getValueContainer()).toBeUndefined();
        const hiddenContainer = screen.UNSAFE_getAllByType(View).find((view) => (view.props as ViewProps).dataSet?.[CONST.SELECTION_SCRAPER_HIDDEN_ELEMENT]);
        expect(StyleSheet.flatten((hiddenContainer?.props as ViewProps | undefined)?.style)).toEqual(expect.objectContaining({userSelect: 'none'}));
        expect(screen.UNSAFE_getByType(RenderHTML).props.isSelectable).toBeUndefined();
    });
});

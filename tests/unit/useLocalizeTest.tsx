import {renderHook} from '@testing-library/react-native';

import {LocaleContextProvider} from '@components/LocaleContextProvider';

import useLocalize from '@hooks/useLocalize';

import CONST from '@src/CONST';
import IntlStore from '@src/languages/IntlStore';
import ONYXKEYS from '@src/ONYXKEYS';

import React from 'react';
import Onyx from 'react-native-onyx';

import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

describe('useLocalize', () => {
    beforeAll(async () => {
        Onyx.init({keys: ONYXKEYS});
        await Onyx.set(ONYXKEYS.NVP_PREFERRED_LOCALE, CONST.LOCALES.DEFAULT);
        return waitForBatchedUpdatesWithAct();
    });

    function TestWrapper({children}: {children: React.ReactNode}) {
        return <LocaleContextProvider>{children}</LocaleContextProvider>;
    }

    describe('localeCompare', () => {
        it('should return -1 for descending comparison', async () => {
            const {result} = renderHook(() => useLocalize(), {
                wrapper: TestWrapper,
            });
            await waitForBatchedUpdatesWithAct();
            const ans = result.current.localeCompare('Da Vinci', 'Tesla');

            expect(ans).toBe(-1);
        });

        it('should return -1 for ascending comparison', async () => {
            const {result} = renderHook(() => useLocalize(), {
                wrapper: TestWrapper,
            });
            await waitForBatchedUpdatesWithAct();
            const ans = result.current.localeCompare('Zidane', 'Messi');

            expect(ans).toBe(1);
        });

        it('should return 0 for equal strings', async () => {
            const {result} = renderHook(() => useLocalize(), {
                wrapper: TestWrapper,
            });
            await waitForBatchedUpdatesWithAct();
            const ans = result.current.localeCompare('Cat', 'Cat');

            expect(ans).toBe(0);
        });

        it('should put uppercase letters first', async () => {
            const {result} = renderHook(() => useLocalize(), {
                wrapper: TestWrapper,
            });
            await waitForBatchedUpdatesWithAct();
            const ans = result.current.localeCompare('apple', 'Apple');

            expect(ans).toBe(1);
        });

        it('distinguishes spanish diacritic characters', async () => {
            await Onyx.set(ONYXKEYS.NVP_PREFERRED_LOCALE, CONST.LOCALES.ES);
            await waitForBatchedUpdatesWithAct();

            const {result} = renderHook(() => useLocalize(), {
                wrapper: TestWrapper,
            });
            await waitForBatchedUpdatesWithAct();

            const input = ['zorro', 'árbol', 'jalapeño', 'jalapeno', 'nino', 'niño'];

            input.sort(result.current.localeCompare);

            expect(input).toEqual(['árbol', 'jalapeno', 'jalapeño', 'nino', 'niño', 'zorro']);
        });
    });

    describe('toLocaleOrdinalWithWords', () => {
        beforeEach(async () => {
            await Onyx.set(ONYXKEYS.NVP_PREFERRED_LOCALE, CONST.LOCALES.EN);
            await IntlStore.load(CONST.LOCALES.EN);
            await waitForBatchedUpdatesWithAct();
        });

        it('returns word ordinals for integers from 1 to 10', async () => {
            // Given an English locale context
            const {result} = renderHook(() => useLocalize(), {
                wrapper: TestWrapper,
            });
            await waitForBatchedUpdatesWithAct();

            // When formatting integers within the 1 to 10 word range
            // Then localized ordinal words are returned
            expect(result.current.toLocaleOrdinalWithWords(1)).toBe('First');
            expect(result.current.toLocaleOrdinalWithWords(10)).toBe('Tenth');
        });

        it('falls back to digit ordinals for fractional numbers', async () => {
            // Given an English locale context
            const {result} = renderHook(() => useLocalize(), {
                wrapper: TestWrapper,
            });
            await waitForBatchedUpdatesWithAct();

            // When formatting a fractional number between 1 and 10
            // Then it falls back to the localized digit ordinal
            expect(result.current.toLocaleOrdinalWithWords(1.5)).toBe('1.5th');
        });

        it('falls back to digit ordinals for integers outside 1 to 10', async () => {
            // Given an English locale context
            const {result} = renderHook(() => useLocalize(), {
                wrapper: TestWrapper,
            });
            await waitForBatchedUpdatesWithAct();

            // When formatting integers outside the 1 to 10 word range
            // Then it falls back to the localized digit ordinal
            expect(result.current.toLocaleOrdinalWithWords(0)).toBe('0th');
            expect(result.current.toLocaleOrdinalWithWords(11)).toBe('11th');
        });
    });
});

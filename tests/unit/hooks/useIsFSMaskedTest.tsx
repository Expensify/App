import {renderHook} from '@testing-library/react-native';

import FSClassView from '@components/FSClassView';

import useIsFSMasked from '@hooks/useIsFSMasked';
import useRecordableAccessibilityLabel from '@hooks/useRecordableAccessibilityLabel';

import type {FSClass} from '@libs/Fullstory/types';

import CONST from '@src/CONST';

import type {ReactNode} from 'react';

import React from 'react';
import {View} from 'react-native';

const {MASK, UNMASK} = CONST.FULLSTORY.CLASS;

function inFSClassView(fsClass: FSClass) {
    return ({children}: {children: ReactNode}) => <FSClassView forwardedFSClass={fsClass}>{children}</FSClassView>;
}

describe('useIsFSMasked', () => {
    it('is not masked without a class or a provider', () => {
        // Given no class passed and no FSClassView above
        // When the hook runs
        const {result} = renderHook(() => useIsFSMasked());

        // Then the element is treated as unmasked, like the app's default
        expect(result.current).toBe(false);
    });

    it('follows the closest FSClassView', () => {
        // Given a masked FSClassView above the element
        // When the hook runs without a class of its own
        const {result} = renderHook(() => useIsFSMasked(), {wrapper: inFSClassView(MASK)});

        // Then the element is masked through the context
        expect(result.current).toBe(true);
    });

    it('lets a nested unmasked FSClassView override a masked one', () => {
        // Given an unmasked FSClassView inside a masked one, like an unmasked area within a masked screen
        const wrapper = ({children}: {children: ReactNode}) => (
            <FSClassView forwardedFSClass={MASK}>
                <FSClassView forwardedFSClass={UNMASK}>{children}</FSClassView>
            </FSClassView>
        );

        // When the hook runs
        const {result} = renderHook(() => useIsFSMasked(), {wrapper});

        // Then the closest class wins, as it does in FullStory
        expect(result.current).toBe(false);
    });

    it('lets a passed class win over the context', () => {
        // Given an element that passes its own class inside an FSClassView with the opposite one
        // When the hook runs
        const {result: masked} = renderHook(() => useIsFSMasked(MASK), {wrapper: inFSClassView(UNMASK)});
        const {result: unmasked} = renderHook(() => useIsFSMasked(UNMASK), {wrapper: inFSClassView(MASK)});

        // Then the element's own class decides
        expect(masked.current).toBe(true);
        expect(unmasked.current).toBe(false);
    });

    it("doesn't see a mask set by a plain View", () => {
        // Given a plain View with fsClass, which masks what it renders but sets no context
        const wrapper = ({children}: {children: ReactNode}) => <View fsClass={MASK}>{children}</View>;

        // When the hook runs inside it without a class of its own
        const {result} = renderHook(() => useIsFSMasked(), {wrapper});

        // Then it reports unmasked, which is why masked content with labels must use FSClassView or pass the class
        expect(result.current).toBe(false);
    });
});

describe('useRecordableAccessibilityLabel', () => {
    const LABEL = 'Account number, 12345678';

    it('keeps the label of an unmasked element', () => {
        // Given an element outside any masked container
        // When its label is built
        const {result} = renderHook(() => useRecordableAccessibilityLabel(LABEL));

        // Then screen readers get the full label
        expect(result.current).toBe(LABEL);
    });

    it('empties the label of a masked element', () => {
        // Given an element inside a masked FSClassView, whose label holds the value it shows
        // When its label is built
        const {result} = renderHook(() => useRecordableAccessibilityLabel(LABEL), {wrapper: inFSClassView(MASK)});

        // Then the label is empty, so FullStory doesn't record the value and screen readers read the content instead
        expect(result.current).toBe('');
    });
});

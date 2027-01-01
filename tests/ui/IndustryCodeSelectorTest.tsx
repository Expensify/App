import {act, render, screen} from '@testing-library/react-native';

import {LocaleContextProvider} from '@components/LocaleContextProvider';
import type useSelectionListTextInput from '@components/SelectionList/hooks/useSelectionListTextInput';

import TransitionTracker from '@libs/Navigation/TransitionTracker';

import IndustryCodeSelector from '@pages/ReimbursementAccount/USD/BusinessInfo/subSteps/IndustryCode/IndustryCodeSelector';

import CONST from '@src/CONST';

import {NavigationContainer} from '@react-navigation/native';
import React from 'react';

const mockFocusTextInput = jest.fn();

jest.mock('@components/SelectionList/hooks/useSelectionListTextInput', () => {
    const useTextInput = jest.requireActual<{default: typeof useSelectionListTextInput}>('@components/SelectionList/hooks/useSelectionListTextInput').default;
    return (setHasKeyBeenPressed: () => void) => ({...useTextInput(setHasKeyBeenPressed), focusTextInput: mockFocusTextInput});
});

describe('IndustryCodeSelector', () => {
    beforeEach(() => {
        jest.useFakeTimers();
        mockFocusTextInput.mockClear();
    });

    afterEach(() => {
        jest.useRealTimers();
    });

    it('shows codes and focuses search once when navigation finishes early', () => {
        // Given a selector opening during navigation, keep the list out of the animation
        const transition = TransitionTracker.startTransition('navigation');
        render(
            <NavigationContainer>
                <LocaleContextProvider>
                    <IndustryCodeSelector />
                </LocaleContextProvider>
            </NavigationContainer>,
        );
        expect(screen.queryByText(/Agriculture, Forestry/)).toBeNull();
        expect(mockFocusTextInput).not.toHaveBeenCalled();

        // When the animation ends before the fallback deadline
        act(() => TransitionTracker.endTransition(transition));

        // Then the codes are available immediately and the timer cannot steal focus later
        expect(screen.getByText(/Agriculture, Forestry/)).toBeTruthy();
        expect(mockFocusTextInput).toHaveBeenCalledTimes(1);
        act(() => {
            jest.advanceTimersByTime(CONST.ANIMATED_TRANSITION);
        });
        expect(mockFocusTextInput).toHaveBeenCalledTimes(1);
    });
});

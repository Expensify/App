import {renderHook} from '@testing-library/react-native';

import HorizontalSafeAreaContext, {HORIZONTAL_SAFE_AREA_PLACEMENT} from '@components/HorizontalSafeArea/HorizontalSafeAreaContext';
import type {HorizontalSafeAreaPlacement} from '@components/HorizontalSafeArea/HorizontalSafeAreaContext';
import useHorizontalSafeAreaInsets from '@components/HorizontalSafeArea/useHorizontalSafeAreaInsets';

import type {ReactNode} from 'react';

import React from 'react';

jest.mock('@hooks/useSafeAreaInsets', () => () => ({top: 0, bottom: 21, left: 84, right: 0}));

function renderInPlacement(placement?: HorizontalSafeAreaPlacement) {
    if (!placement) {
        return renderHook(() => useHorizontalSafeAreaInsets());
    }
    const providedPlacement = placement;
    function Wrapper({children}: {children: ReactNode}) {
        return <HorizontalSafeAreaContext.Provider value={providedPlacement}>{children}</HorizontalSafeAreaContext.Provider>;
    }
    return renderHook(() => useHorizontalSafeAreaInsets(), {wrapper: Wrapper});
}

describe('useHorizontalSafeAreaInsets on native', () => {
    it('returns the side insets outside any view that keeps out of them', () => {
        // Given a view that no HorizontalSafeArea wraps, like a header over a navigator whose screens inset themselves
        // When it reads the insets
        const {result} = renderInPlacement();

        // Then it gets the side insets, so it can keep its content out of the vertical bar on its own
        expect(result.current).toEqual({left: 84, right: 0});
    });

    it('returns no insets inside a box that is clear of the screen edges', () => {
        // Given a view in a box within the screen, like a centered modal
        // When it reads the insets
        const {result} = renderInPlacement(HORIZONTAL_SAFE_AREA_PLACEMENT.BOX);

        // Then it gets none, as the box is already away from the safe area
        expect(result.current).toEqual({left: 0, right: 0});
    });

    it('returns no insets inside a screen that already keeps out of them', () => {
        // Given a view inside a screen's HorizontalSafeArea
        // When it reads the insets
        const {result} = renderInPlacement(HORIZONTAL_SAFE_AREA_PLACEMENT.SCREEN);

        // Then it gets none, so it isn't inset twice
        expect(result.current).toEqual({left: 0, right: 0});
    });
});

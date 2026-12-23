import {act, renderHook} from '@testing-library/react-native';

import useHoveredRowSeparators from '@hooks/useHoveredRowSeparators';

describe('useHoveredRowSeparators', () => {
    it('hides only the separators touching the hovered row', () => {
        // Given a list where no row is hovered
        const {result} = renderHook(() => useHoveredRowSeparators());
        expect(result.current.isSeparatorAfterRowHidden(0)).toBe(false);
        expect(result.current.isSeparatorAfterRowHidden(1)).toBe(false);

        // When the pointer enters the second row
        act(() => result.current.getRowHoverHandlers(1).onHoverIn());

        // Then the separators above and below it are hidden, so the rounded hover background doesn't sit between two lines, and the others stay
        expect(result.current.isSeparatorAfterRowHidden(0)).toBe(true);
        expect(result.current.isSeparatorAfterRowHidden(1)).toBe(true);
        expect(result.current.isSeparatorAfterRowHidden(2)).toBe(false);
    });

    it('keeps the new row hovered when the previous row reports its hover out late', () => {
        // Given the pointer moved from the first row to the second, and the second row reported its hover first
        const {result} = renderHook(() => useHoveredRowSeparators());
        act(() => result.current.getRowHoverHandlers(0).onHoverIn());
        act(() => result.current.getRowHoverHandlers(1).onHoverIn());

        // When the first row reports that the pointer left it
        act(() => result.current.getRowHoverHandlers(0).onHoverOut());

        // Then the second row stays hovered, so its separators stay hidden
        expect(result.current.isSeparatorAfterRowHidden(1)).toBe(true);
        expect(result.current.isSeparatorAfterRowHidden(2)).toBe(false);

        // When the pointer leaves the second row too
        act(() => result.current.getRowHoverHandlers(1).onHoverOut());

        // Then every separator is back
        expect(result.current.isSeparatorAfterRowHidden(0)).toBe(false);
        expect(result.current.isSeparatorAfterRowHidden(1)).toBe(false);
    });
});

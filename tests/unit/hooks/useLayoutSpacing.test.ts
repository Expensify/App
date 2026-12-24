import {renderHook} from '@testing-library/react-native';

import useLayoutSpacing from '@hooks/useLayoutSpacing';

import layoutSpacing from '@styles/layoutSpacing';

let mockShouldUseNarrowLayout = false;
jest.mock('@hooks/useResponsiveLayout', () => () => ({shouldUseNarrowLayout: mockShouldUseNarrowLayout}));

describe('useLayoutSpacing', () => {
    it('resolves narrow values on a narrow layout', () => {
        // Given a narrow viewport
        mockShouldUseNarrowLayout = true;

        // When a component reads the layout spacing
        const {result} = renderHook(() => useLayoutSpacing());

        // Then the layout flag and spacing tokens both describe the narrow layout
        expect(result.current.shouldUseNarrowLayout).toBe(true);
        expect(result.current.values).toEqual({cardPadding: layoutSpacing.cardPadding.narrow, pageGutter: layoutSpacing.pageGutter.narrow, cardGap: layoutSpacing.cardGap.narrow});
        expect(result.current.cardPadding).toEqual({padding: layoutSpacing.cardPadding.narrow});
        expect(result.current.cardPaddingHorizontal).toEqual({paddingHorizontal: layoutSpacing.cardPadding.narrow});
        expect(result.current.cardEdgeToEdge).toEqual({marginHorizontal: -layoutSpacing.cardPadding.narrow});
        expect(result.current.cardMenuItemInset).toEqual({paddingHorizontal: layoutSpacing.cardPadding.narrow - 20});
        expect(result.current.cardMenuItemBleed).toEqual({marginHorizontal: -12});
        expect(result.current.cardMenuItemPadding).toEqual({paddingHorizontal: 12});
        expect(result.current.cardMenuItemHoverInset).toEqual({marginHorizontal: -12, paddingHorizontal: 12, width: 'auto'});
        expect(result.current.cardRowHoverInset).toEqual({marginHorizontal: layoutSpacing.cardPadding.narrow - 12, paddingHorizontal: 12, width: 'auto'});
        expect(result.current.cardPaddingBottom).toEqual({paddingBottom: layoutSpacing.cardPadding.narrow});
        expect(result.current.cardPaddingLeft).toEqual({paddingLeft: layoutSpacing.cardPadding.narrow});
        expect(result.current.cardGapBottom).toEqual({marginBottom: layoutSpacing.cardGap.narrow});
        expect(result.current.pageGutter).toEqual({paddingHorizontal: layoutSpacing.pageGutter.narrow});
        expect(result.current.pageGutterMargin).toEqual({marginHorizontal: layoutSpacing.pageGutter.narrow});
        expect(result.current.pageGutterMarginLeft).toEqual({marginLeft: layoutSpacing.pageGutter.narrow});
        expect(result.current.pageGutterEdgeToEdgeLeft).toEqual({marginLeft: -layoutSpacing.pageGutter.narrow});
        expect(result.current.pageGutterRight).toEqual({paddingRight: layoutSpacing.pageGutter.narrow});
    });

    it('resolves wide values on a wide layout', () => {
        // Given a wide viewport
        mockShouldUseNarrowLayout = false;

        // When a component reads the layout spacing
        const {result} = renderHook(() => useLayoutSpacing());

        // Then the layout flag and spacing tokens both describe the wide layout
        expect(result.current.shouldUseNarrowLayout).toBe(false);
        expect(result.current.values).toEqual({cardPadding: layoutSpacing.cardPadding.wide, pageGutter: layoutSpacing.pageGutter.wide, cardGap: layoutSpacing.cardGap.wide});
        expect(result.current.cardPadding).toEqual({padding: layoutSpacing.cardPadding.wide});
        expect(result.current.cardEdgeToEdge).toEqual({marginHorizontal: -layoutSpacing.cardPadding.wide});
        expect(result.current.cardMenuItemBleed).toEqual({marginHorizontal: -12});
        expect(result.current.cardMenuItemPadding).toEqual({paddingHorizontal: 12});
        expect(result.current.cardMenuItemHoverInset).toEqual({marginHorizontal: -12, paddingHorizontal: 12, width: 'auto'});
        expect(result.current.cardRowHoverInset).toEqual({marginHorizontal: layoutSpacing.cardPadding.wide - 12, paddingHorizontal: 12, width: 'auto'});
    });
});

import {act, renderHook} from '@testing-library/react-native';

import type * as VisualViewportModule from '@libs/VisualViewport';

type HookModule = {default: () => number};

// Jest resolves the native files, which have no visual viewport, so the web ones are loaded directly
jest.mock('@libs/VisualViewport', () => jest.requireActual<typeof VisualViewportModule>('@libs/VisualViewport/index.web.ts'));

class FakeVisualViewport extends EventTarget {
    offsetTop = 0;
}

const visualViewport = new FakeVisualViewport();
Object.defineProperty(window, 'visualViewport', {configurable: true, value: visualViewport});

const useViewportOffsetTop = jest.requireActual<HookModule>('@hooks/useViewportOffsetTop/index.web.ts').default;

function moveViewport(type: 'resize' | 'scroll', offsetTop: number) {
    act(() => {
        visualViewport.offsetTop = offsetTop;
        visualViewport.dispatchEvent(new Event(type));
    });
}

describe('useViewportOffsetTop', () => {
    beforeEach(() => {
        visualViewport.offsetTop = 0;
    });

    it('follows the offset Safari reports with a scroll after the resize, when the keyboard opens', () => {
        // Given the hook rendered while the visual viewport is at the top
        const {result} = renderHook(() => useViewportOffsetTop());

        // When the keyboard opens and Safari fires a resize before it pans the page, then a scroll once it has
        moveViewport('resize', 0);
        moveViewport('scroll', 330);

        // Then the offset is the one from the scroll, so a sheet using it moves down with the visual viewport
        expect(result.current).toBe(330);
    });

    it('follows the offset Safari reports with a resize', () => {
        // Given the hook rendered while the visual viewport is at the top
        const {result} = renderHook(() => useViewportOffsetTop());

        // When a resize arrives with the page already panned
        moveViewport('resize', 86);

        // Then the offset is the one from the resize
        expect(result.current).toBe(86);
    });

    it('goes back to 0 when the keyboard closes and Safari pans the page back', () => {
        // Given the hook rendered with the page panned under an open keyboard
        const {result} = renderHook(() => useViewportOffsetTop());
        moveViewport('scroll', 330);

        // When the keyboard closes
        moveViewport('resize', 0);

        // Then the offset is 0 again, so the sheet doesn't keep a margin from the old pan
        expect(result.current).toBe(0);
    });

    it('stops listening to the visual viewport after unmount', () => {
        // Given the hook rendered and then unmounted
        const removeListenerSpy = jest.spyOn(visualViewport, 'removeEventListener');
        const {unmount} = renderHook(() => useViewportOffsetTop());

        // When it unmounts
        unmount();

        // Then both listeners are removed, so a closed sheet doesn't keep re-rendering on scroll
        expect(removeListenerSpy).toHaveBeenCalledWith('resize', expect.any(Function));
        expect(removeListenerSpy).toHaveBeenCalledWith('scroll', expect.any(Function));
        removeListenerSpy.mockRestore();
    });
});

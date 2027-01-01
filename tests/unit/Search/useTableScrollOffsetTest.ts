import {renderHook} from '@testing-library/react-native';

import type UseTableScrollOffset from '@components/Search/hooks/useTableScrollOffset/index.web';
import type HorizontalScrollOffsetStore from '@components/Search/hooks/useTableScrollOffset/types';
import {PINNED_TABLE_SCROLLER_DATA_SET, PINNED_TABLE_SCROLLER_SELECTOR} from '@components/Search/pinnedCellStyles/pinnedScrollVariables';

import type {ComponentRef, ComponentType, RefObject} from 'react';
import type {Root} from 'react-dom/client';
import type {ScrollViewProps, View} from 'react-native';

import {act, createElement} from 'react';
import {createRoot} from 'react-dom/client';

// Jest resolves the native no-op, so the web hook is loaded by its file name.
const {default: useTableScrollOffset} = jest.requireActual<{default: typeof UseTableScrollOffset}>('@components/Search/hooks/useTableScrollOffset/index.web.ts');

// Jest maps `react-native` to the native build, so the ScrollView the web app renders is loaded from react-native-web itself.
const ReactNativeWebScrollView = jest.requireActual<{default: ComponentType<ScrollViewProps>}>('react-native-web/dist/exports/ScrollView').default;

type ScrollToOptions = {x?: number; y?: number; animated?: boolean};

/** react-native-web puts its ScrollView's methods, including the one returning the ScrollView, on the scrolling element. */
type ReactNativeWebScrollNode = HTMLElement & {
    scrollTo: (options: ScrollToOptions) => void;
    scrollToEnd: (options?: {animated?: boolean}) => void;
    getScrollResponder: () => {scrollResponderScrollTo: (options?: ScrollToOptions) => void};
};

const LIST_CONTENT_HEIGHT = 5000;

const mountedRoots: Root[] = [];

function setProperty(element: HTMLElement, key: string, value: unknown) {
    Object.defineProperty(element, key, {value, configurable: true, writable: true});
}

/** Renders a real react-native-web ScrollView marked as the table's scroller, so the tests go through react-native-web's own scrolling. */
function buildList() {
    const container = document.createElement('div');
    document.body.append(container);
    const root = createRoot(container);
    mountedRoots.push(root);
    // eslint-disable-next-line testing-library/no-unnecessary-act -- this is react-dom's root.render, not Testing Library's, and act commits it before the test reads the DOM
    act(() => {
        root.render(createElement(ReactNativeWebScrollView, {dataSet: PINNED_TABLE_SCROLLER_DATA_SET}));
    });

    // react-native-web adds its ScrollView methods to the scrolling element.
    const scroller = container.querySelector<ReactNativeWebScrollNode>(PINNED_TABLE_SCROLLER_SELECTOR);
    if (!scroller) {
        throw new Error('Expected the table scroller to render');
    }

    // jsdom has no layout, so the list's content height is given, which react-native-web's scrollToEnd scrolls to.
    setProperty(scroller, 'scrollHeight', LIST_CONTENT_HEIGHT);
    const scrollResponder = scroller.getScrollResponder();
    const reactNativeWebScrollTo = scrollResponder.scrollResponderScrollTo;

    // The hook reads the DOM node behind the ref, which is what react-native-web hands it on web.
    // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- a DOM node stands in for the react-native-web View
    const containerRef = {current: container as unknown as ComponentRef<typeof View>} as RefObject<ComponentRef<typeof View> | null>;
    return {scroller, containerRef, reactNativeWebScrollTo, scrollResponder};
}

function createOffsetStore(initialOffset = 0): HorizontalScrollOffsetStore & {offset: number} {
    const store = {
        offset: initialOffset,
        get: () => store.offset,
        set: (offset: number) => {
            store.offset = offset;
        },
    };
    return store;
}

function scrollSideways(scroller: HTMLElement, scrollLeft: number) {
    // eslint-disable-next-line no-param-reassign -- the user's scroll moves the scroller itself
    scroller.scrollLeft = scrollLeft;
    scroller.dispatchEvent(new Event('scroll'));
}

describe('useTableScrollOffset', () => {
    beforeEach(() => {
        document.body.innerHTML = '';
    });

    afterEach(() => {
        act(() => {
            for (const root of mountedRoots.splice(0)) {
                root.unmount();
            }
        });
    });

    it('restores the offset a previous search left once the table mounts', () => {
        // Given a search that was scrolled 90px sideways before the query changed
        const {scroller, containerRef} = buildList();

        // When the new results mount
        renderHook(() => useTableScrollOffset(containerRef, true, createOffsetStore(90), undefined));

        // Then the table opens where it was left
        expect(scroller.scrollLeft).toBe(90);
    });

    it('keeps the offset each sideways scroll reaches', () => {
        // Given a table whose list scrolls both ways
        const {scroller, containerRef} = buildList();
        const offsetStore = createOffsetStore();
        renderHook(() => useTableScrollOffset(containerRef, true, offsetStore, undefined));

        // When the user scrolls it sideways
        scrollSideways(scroller, 130);

        // Then the next search will open where this one is left
        expect(offsetStore.offset).toBe(130);
    });

    it('restores the kept offset when a new search loads into the same table', () => {
        // Given a table scrolled 200px sideways, which stays mounted when the next search's results arrive
        const {scroller, containerRef} = buildList();
        const offsetStore = createOffsetStore();
        const {rerender} = renderHook(({dataKey}: {dataKey: string}) => useTableScrollOffset(containerRef, true, offsetStore, dataKey), {
            initialProps: {dataKey: 'first search'},
        });
        scrollSideways(scroller, 200);

        // When the new results reset the scroller to its start, without a scroll event, and reach the hook as a new key
        scroller.scrollLeft = 0;
        rerender({dataKey: 'second search'});

        // Then the table is back on the columns the user had scrolled to
        expect(scroller.scrollLeft).toBe(200);
    });

    it("keeps the table's sideways offset when the list scrolls itself vertically", () => {
        // Given a table scrolled 200px sideways, whose list then scrolls to a row, as FlashList does for the arrow keys
        const {scroller, containerRef} = buildList();
        renderHook(() => useTableScrollOffset(containerRef, true, createOffsetStore(), undefined));
        scrollSideways(scroller, 200);

        // When FlashList asks react-native-web for the row's vertical offset, with x: 0 as it always does for a vertical list
        scroller.scrollTo({x: 0, y: 480, animated: false});

        // Then the list moves down and the table stays on the columns the user scrolled to
        expect(scroller.scrollLeft).toBe(200);
        expect(scroller.scrollTop).toBe(480);
    });

    it('still scrolls sideways when asked for a sideways offset', () => {
        // Given a table scrolled 200px sideways
        const {scroller, containerRef} = buildList();
        renderHook(() => useTableScrollOffset(containerRef, true, createOffsetStore(), undefined));
        scrollSideways(scroller, 200);

        // When something scrolls its list to another sideways offset
        scroller.scrollTo({x: 150, y: 0, animated: false});

        // Then the table moves there, since only FlashList's vertical scrolls, which ask for `x: 0`, keep the current offset
        expect(scroller.scrollLeft).toBe(150);
    });

    it("keeps the table's sideways offset when the list scrolls to its end", () => {
        // Given a table scrolled 200px sideways, whose list then scrolls to its end, as FlashList does when a scroll to a row runs out of rows
        const {scroller, containerRef} = buildList();
        renderHook(() => useTableScrollOffset(containerRef, true, createOffsetStore(), undefined));
        scrollSideways(scroller, 200);

        // When react-native-web's scrollToEnd runs, which skips the element's scrollTo
        scroller.scrollToEnd({animated: false});

        // Then the list reaches its end and the table stays on the same columns
        expect(scroller.scrollTop).toBe(LIST_CONTENT_HEIGHT);
        expect(scroller.scrollLeft).toBe(200);
    });

    it("puts react-native-web's scrolling back and stops keeping offsets once the table unmounts", () => {
        // Given a table that unmounts
        const {scroller, containerRef, reactNativeWebScrollTo, scrollResponder} = buildList();
        const offsetStore = createOffsetStore();
        const {unmount} = renderHook(() => useTableScrollOffset(containerRef, true, offsetStore, undefined));
        unmount();

        // When its scroller still scrolls, e.g. while it animates out
        scrollSideways(scroller, 300);

        // Then nothing is kept anymore and the ScrollView scrolls the way react-native-web made it to
        expect(offsetStore.offset).toBe(0);
        expect(scrollResponder.scrollResponderScrollTo).toBe(reactNativeWebScrollTo);
    });

    it('leaves a list that only scrolls vertically alone', () => {
        // Given a table scrolled by an outer horizontal ScrollView, whose own offset that ScrollView restores
        const {scroller, containerRef, reactNativeWebScrollTo, scrollResponder} = buildList();

        // When the hook runs for it with an offset kept from a previous search
        renderHook(() => useTableScrollOffset(containerRef, false, createOffsetStore(90), undefined));

        // Then its list's scroller is neither moved nor wrapped
        expect(scroller.scrollLeft).toBe(0);
        expect(scrollResponder.scrollResponderScrollTo).toBe(reactNativeWebScrollTo);
    });
});

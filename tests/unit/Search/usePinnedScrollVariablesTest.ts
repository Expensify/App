import {renderHook} from '@testing-library/react-native';

import type UsePinnedScrollVariables from '@components/Search/hooks/usePinnedScrollVariables/index.web';
import {
    PINNED_END_EDGE_OPACITY_VARIABLE,
    PINNED_END_GROUP_DATA_SET,
    PINNED_END_LINE_WIDTH_VARIABLE,
    PINNED_GROUP_DATA_SET,
    PINNED_HEADER_ROW_DATA_SET,
    PINNED_LINE_WIDTH_VARIABLE,
    PINNED_START_EDGE_OPACITY_VARIABLE,
    PINNED_TABLE_SCROLLER_DATA_SET,
    STICKY_HEADER_HEIGHT_VARIABLE,
} from '@components/Search/pinnedCellStyles/pinnedScrollVariables';
import {PinnedColumnsContext} from '@components/Search/PinnedColumnsContext';
import type {SearchColumnType} from '@components/Search/types';
import {TABLE_ROW_DATA_SET} from '@components/Table/columnResize/columnWidthExpressions';

import CONST from '@src/CONST';

import type {ComponentRef, RefObject} from 'react';
import type {View} from 'react-native';

import React from 'react';

// Jest resolves the native no-op, so the web hook is loaded by its file name.
const {default: usePinnedScrollVariables} = jest.requireActual<{default: typeof UsePinnedScrollVariables}>('@components/Search/hooks/usePinnedScrollVariables/index.web.ts');

/** Records what the hook observes and lets a test fire the callback a resize would. */
class MockResizeObserver {
    static instances: MockResizeObserver[] = [];

    readonly callback: () => void;

    readonly observed: Element[] = [];

    readonly disconnect = jest.fn();

    constructor(callback: () => void) {
        this.callback = callback;
        MockResizeObserver.instances.push(this);
    }

    observe(element: Element) {
        this.observed.push(element);
    }
}

const PINNED_COLUMNS: SearchColumnType[] = [CONST.SEARCH.TABLE_COLUMNS.MERCHANT, CONST.SEARCH.TABLE_COLUMNS.DESCRIPTION];
const NO_PINNED_COLUMNS: SearchColumnType[] = [];

const HEADER_HEIGHT = 37;
const GROUP_WIDTH = 376;

function setProperty(element: HTMLElement, key: string, value: unknown) {
    Object.defineProperty(element, key, {value, configurable: true, writable: true});
}

/** Marks an element the way react-native-web renders a `dataSet` prop, so the tests carry the app's own markers. */
function applyDataSet(element: HTMLElement, dataSet: Record<string, boolean>) {
    for (const [key, value] of Object.entries(dataSet)) {
        // eslint-disable-next-line no-param-reassign -- marking the element is the point
        element.dataset[key] = String(value);
    }
}

/** jsdom has no layout, so a box reports the size a test gives it. */
function setReportedSize(element: HTMLElement, size: {width?: number; height?: number}) {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- only width and height are read from the rect
    setProperty(element, 'getBoundingClientRect', () => ({width: size.width ?? 0, height: size.height ?? 0}) as DOMRect);
}

/** Places a box, for tests that read where it sits rather than only its size. */
function setReportedBox(element: HTMLElement, box: {left: number; right: number; top?: number; bottom?: number}) {
    const {left, right, top = 0, bottom = 0} = box;
    // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- only the edges and size are read from the rect
    setProperty(element, 'getBoundingClientRect', () => ({left, right, top, bottom, width: right - left, height: bottom - top}) as DOMRect);
}

/** Height of a row's main line, which its pinned group spans. Its error line sits below it. */
const ROW_LINE_HEIGHT = 52;

/** Adds a data row whose pinned group ends at the group width, like a Spend row while pins hold. */
function addRow(scroller: HTMLElement) {
    const row = document.createElement('div');
    applyDataSet(row, TABLE_ROW_DATA_SET);
    const rowGroup = document.createElement('div');
    applyDataSet(rowGroup, PINNED_GROUP_DATA_SET);
    setReportedBox(rowGroup, {left: 0, right: GROUP_WIDTH, bottom: ROW_LINE_HEIGHT});
    row.append(rowGroup);
    scroller.append(row);
    return row;
}

/** Adds a focusable box. */
function addFocusable(parent: HTMLElement, box: {left: number; right: number; top?: number; bottom?: number}) {
    const element = document.createElement('div');
    element.tabIndex = 0;
    setReportedBox(element, box);
    parent.append(element);
    return element;
}

function createHeaderRow() {
    const headerRow = document.createElement('div');
    applyDataSet(headerRow, PINNED_HEADER_ROW_DATA_SET);
    setReportedSize(headerRow, {height: HEADER_HEIGHT});
    const group = document.createElement('div');
    applyDataSet(group, PINNED_GROUP_DATA_SET);
    setReportedSize(group, {width: GROUP_WIDTH});
    headerRow.append(group);
    return {headerRow, group};
}

/** Overflowing scroller with a header whose group is `GROUP_WIDTH` wide. */
function buildTable() {
    const container = document.createElement('div');
    const scroller = document.createElement('div');
    applyDataSet(scroller, PINNED_TABLE_SCROLLER_DATA_SET);
    const {headerRow, group} = createHeaderRow();
    scroller.append(headerRow);
    container.append(scroller);
    document.body.append(container);

    setProperty(scroller, 'scrollLeft', 0);
    setProperty(scroller, 'clientWidth', 900);
    setProperty(scroller, 'scrollWidth', 1400);

    // The hook reads the DOM node behind the ref, which is what react-native-web hands it on web.
    // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- a DOM node stands in for the react-native-web View
    const containerRef = {current: container as unknown as ComponentRef<typeof View>} as RefObject<ComponentRef<typeof View> | null>;

    return {container, scroller, headerRow, group, containerRef};
}

function readVariable(element: HTMLElement, name: string) {
    return element.style.getPropertyValue(name);
}

function scrollTo(scroller: HTMLElement, scrollLeft: number) {
    setProperty(scroller, 'scrollLeft', scrollLeft);
    scroller.dispatchEvent(new Event('scroll'));
}

type HookProps = {leftPinned: SearchColumnType[]; rightPinned?: SearchColumnType[]; dataKey?: string};

/** Renders the hook with the given pins; pins and data can change later. */
function renderVariables(containerRef: RefObject<ComponentRef<typeof View> | null>, isListScrollingBothAxes: boolean, initialProps: HookProps) {
    let props = initialProps;
    const wrapper = ({children}: React.PropsWithChildren) =>
        React.createElement(PinnedColumnsContext.Provider, {value: {left: props.leftPinned, right: props.rightPinned ?? NO_PINNED_COLUMNS}}, children);
    const hook = renderHook(() => usePinnedScrollVariables(containerRef, isListScrollingBothAxes, props.dataKey), {wrapper});
    const rerenderWith = (nextProps: Partial<HookProps>) => {
        props = {...props, ...nextProps};
        hook.rerender({});
    };
    return {...hook, rerenderWith};
}

const END_GROUP_WIDTH = 240;

/** Gives the header a right group, `END_GROUP_WIDTH` wide and ending at the scroller's right edge, like a header while right pins hold. */
function addHeaderEndGroup(headerRow: HTMLElement) {
    const endGroup = document.createElement('div');
    applyDataSet(endGroup, PINNED_END_GROUP_DATA_SET);
    setReportedBox(endGroup, {left: 900 - END_GROUP_WIDTH, right: 900, bottom: HEADER_HEIGHT});
    headerRow.append(endGroup);
    return endGroup;
}

/** Adds a data row whose right group starts `END_GROUP_WIDTH` before the scroller's right edge. */
function addRowWithEndGroup(scroller: HTMLElement) {
    const row = document.createElement('div');
    applyDataSet(row, TABLE_ROW_DATA_SET);
    const rowEndGroup = document.createElement('div');
    applyDataSet(rowEndGroup, PINNED_END_GROUP_DATA_SET);
    setReportedBox(rowEndGroup, {left: 900 - END_GROUP_WIDTH, right: 900, bottom: ROW_LINE_HEIGHT});
    row.append(rowEndGroup);
    scroller.append(row);
    return row;
}

/** The group's resize observer. */
function getGroupObserver(group: HTMLElement) {
    return MockResizeObserver.instances.find((observer) => observer.observed.includes(group));
}

describe('usePinnedScrollVariables', () => {
    beforeAll(() => {
        Object.defineProperty(global, 'ResizeObserver', {value: MockResizeObserver, writable: true});
    });

    beforeEach(() => {
        MockResizeObserver.instances = [];
        document.body.innerHTML = '';
    });

    it("publishes the sticky column header's height even without pins, since focus scrolling clears it either way", () => {
        // Given a list that scrolls both ways with nothing pinned
        const {container, containerRef} = buildTable();

        // When the hook runs for it
        renderVariables(containerRef, true, {leftPinned: NO_PINNED_COLUMNS});

        // Then only the header height is written, so unpinned tables do no scroll work
        expect(readVariable(container, STICKY_HEADER_HEIGHT_VARIABLE)).toBe(`${HEADER_HEIGHT}px`);
        expect(readVariable(container, PINNED_LINE_WIDTH_VARIABLE)).toBe('');
        expect(readVariable(container, PINNED_START_EDGE_OPACITY_VARIABLE)).toBe('');
    });

    it("cuts the error lines at the pinned group even when the table fits, so the group's edge runs down them too", () => {
        // Given a table with pins that fits its scroller
        const {container, scroller, containerRef} = buildTable();
        setProperty(scroller, 'scrollWidth', 900);

        // When the hook runs for it
        renderVariables(containerRef, true, {leftPinned: PINNED_COLUMNS});

        // Then the error lines still end at the group, where its border is
        expect(readVariable(container, PINNED_LINE_WIDTH_VARIABLE)).toBe(`${GROUP_WIDTH}px`);
    });

    it('follows the group when a pinned column is resized, which fires no scroll event', () => {
        // Given a table with pins whose error lines are cut to the group
        const {container, group, containerRef} = buildTable();
        renderVariables(containerRef, true, {leftPinned: PINNED_COLUMNS});

        // When a pinned column is dragged wider
        setReportedSize(group, {width: GROUP_WIDTH + 50});
        getGroupObserver(group)?.callback();

        // Then the error lines end at the group's new edge
        expect(readVariable(container, PINNED_LINE_WIDTH_VARIABLE)).toBe(`${GROUP_WIDTH + 50}px`);
    });

    it('writes only when a scroll flips the shadow, and never the scroll offset itself', () => {
        // Given a table with pins at rest
        const {container, scroller, containerRef} = buildTable();
        renderVariables(containerRef, true, {leftPinned: PINNED_COLUMNS});
        const setPropertySpy = jest.spyOn(container.style, 'setProperty');

        // When it scrolls sideways three times and then back to its start
        scrollTo(scroller, 40);
        const writesOnFirstScroll = setPropertySpy.mock.calls.length;
        scrollTo(scroller, 80);
        scrollTo(scroller, 120);
        const writesWhileScrolled = setPropertySpy.mock.calls.length - writesOnFirstScroll;
        scrollTo(scroller, 0);

        // Then the first scroll shows the shadow, the rest write nothing, the return hides it
        expect(writesOnFirstScroll).toBe(1);
        expect(writesWhileScrolled).toBe(0);
        expect(readVariable(container, PINNED_START_EDGE_OPACITY_VARIABLE)).toBe('0');
    });

    it('clears what it published for the group once the last pin goes, and stops following the scroll', () => {
        // Given a scrolled pinned table with a shadow and cut error lines
        const {container, scroller, containerRef} = buildTable();
        const {rerenderWith} = renderVariables(containerRef, true, {leftPinned: PINNED_COLUMNS});
        scrollTo(scroller, 40);

        // When every column is unpinned and the table scrolls again
        rerenderWith({leftPinned: NO_PINNED_COLUMNS});
        scrollTo(scroller, 80);

        // Then no stale shadow or cut remains; the header height stays
        expect(readVariable(container, PINNED_START_EDGE_OPACITY_VARIABLE)).toBe('');
        expect(readVariable(container, PINNED_LINE_WIDTH_VARIABLE)).toBe('');
        expect(readVariable(container, STICKY_HEADER_HEIGHT_VARIABLE)).toBe(`${HEADER_HEIGHT}px`);
    });

    it('measures a header that replaced the old one once the data changes', () => {
        // Given a table whose header has been measured for one search
        const {container, scroller, headerRow, containerRef} = buildTable();
        const {rerenderWith} = renderVariables(containerRef, true, {leftPinned: PINNED_COLUMNS, dataKey: 'first search'});

        // When the next search brings a taller header with a wider group
        const replacement = createHeaderRow();
        setReportedSize(replacement.headerRow, {height: 52});
        setReportedSize(replacement.group, {width: 420});
        headerRow.replaceWith(replacement.headerRow);
        expect(scroller.contains(replacement.headerRow)).toBe(true);
        rerenderWith({dataKey: 'second search'});

        // Then the new header is measured and observed; old observers are released
        expect(readVariable(container, STICKY_HEADER_HEIGHT_VARIABLE)).toBe('52px');
        expect(readVariable(container, PINNED_LINE_WIDTH_VARIABLE)).toBe('420px');
        expect(getGroupObserver(replacement.group)).toBeDefined();
        expect(MockResizeObserver.instances.at(0)?.disconnect).toHaveBeenCalled();
    });

    it('publishes nothing for a list that only scrolls vertically, since an outer ScrollView scrolls its table sideways', () => {
        // Given a pinned table scrolled sideways by an outer ScrollView
        const {container, containerRef} = buildTable();

        // When the hook runs for it
        renderVariables(containerRef, false, {leftPinned: PINNED_COLUMNS});

        // Then nothing is published or observed
        expect(readVariable(container, STICKY_HEADER_HEIGHT_VARIABLE)).toBe('');
        expect(readVariable(container, PINNED_LINE_WIDTH_VARIABLE)).toBe('');
        expect(MockResizeObserver.instances).toHaveLength(0);
    });

    it('stops listening and clears what it published once the table unmounts', () => {
        // Given a table with pins that then unmounts
        const {container, scroller, containerRef} = buildTable();
        const {unmount} = renderVariables(containerRef, true, {leftPinned: PINNED_COLUMNS});
        unmount();

        // When its scroller still fires a scroll (e.g. animating out)
        scrollTo(scroller, 300);

        // Then nothing is written or left behind, header height included, and all observers are released
        expect(readVariable(container, PINNED_START_EDGE_OPACITY_VARIABLE)).toBe('');
        expect(readVariable(container, STICKY_HEADER_HEIGHT_VARIABLE)).toBe('');
        for (const observer of MockResizeObserver.instances) {
            expect(observer.disconnect).toHaveBeenCalled();
        }
    });

    it('moves a focused cell out from under the pinned group, which the browser leaves covered', () => {
        // Given a table scrolled sideways with pins, where a cell in a row's main line sits 100px under its group's right edge
        const {scroller, containerRef} = buildTable();
        renderVariables(containerRef, true, {leftPinned: PINNED_COLUMNS});
        scrollTo(scroller, 500);
        const cell = addFocusable(addRow(scroller), {left: GROUP_WIDTH - 100, right: GROUP_WIDTH + 44, bottom: ROW_LINE_HEIGHT});

        // When the cell gets focus
        cell.focus();

        // Then the table scrolls back by the covered width, so the cell starts at the group's edge
        expect(scroller.scrollLeft).toBe(400);
    });

    it('moves a focused heading out from under the header group, as Shift+Tab through the headings does', () => {
        // Given a table scrolled sideways with pins, where a heading in the header sits 60px under the header group's right edge
        const {scroller, headerRow, group, containerRef} = buildTable();
        renderVariables(containerRef, true, {leftPinned: PINNED_COLUMNS});
        scrollTo(scroller, 500);
        setReportedBox(group, {left: 0, right: GROUP_WIDTH, bottom: HEADER_HEIGHT});
        const heading = addFocusable(headerRow, {left: GROUP_WIDTH - 60, right: GROUP_WIDTH + 60, bottom: HEADER_HEIGHT});

        // When the heading gets focus
        heading.focus();

        // Then the table scrolls back by the covered width
        expect(scroller.scrollLeft).toBe(440);
    });

    it('leaves the scroll alone when a whole row gets focus, since the row holds the group and is wider than the view', () => {
        // Given a table scrolled sideways with pins, and a focusable row that wraps its data row and pinned group, as the Spend list renders it
        const {scroller, containerRef} = buildTable();
        renderVariables(containerRef, true, {leftPinned: PINNED_COLUMNS});
        scrollTo(scroller, 500);
        const row = addFocusable(scroller, {left: -500, right: 900, bottom: ROW_LINE_HEIGHT});
        addRow(row);

        // When the row gets focus
        row.focus();

        // Then the table keeps its scroll instead of jumping back to the start
        expect(scroller.scrollLeft).toBe(500);
    });

    it("leaves the scroll alone for a link in a row's error line, which sits below the group and is never covered", () => {
        // Given a table scrolled sideways with pins, and a link in a row's error line that starts left of the group's edge but below it
        const {scroller, containerRef} = buildTable();
        renderVariables(containerRef, true, {leftPinned: PINNED_COLUMNS});
        scrollTo(scroller, 500);
        const link = addFocusable(addRow(scroller), {left: 40, right: 160, top: ROW_LINE_HEIGHT, bottom: ROW_LINE_HEIGHT + 22});

        // When the link gets focus
        link.focus();

        // Then the table keeps its scroll, since the group doesn't cover the line
        expect(scroller.scrollLeft).toBe(500);
    });

    it("shows the right group's shadow until the table is scrolled to its end, and leaves the left group's alone", () => {
        // Given a table that scrolls 500px sideways, with only a right pin
        const {container, scroller, headerRow, containerRef} = buildTable();
        addHeaderEndGroup(headerRow);
        renderVariables(containerRef, true, {leftPinned: NO_PINNED_COLUMNS, rightPinned: PINNED_COLUMNS});
        const shadowAtStart = readVariable(container, PINNED_END_EDGE_OPACITY_VARIABLE);

        // When it scrolls to its end
        scrollTo(scroller, 500);

        // Then columns are beneath the right group only before the end, and nothing is written for the missing left group
        expect(shadowAtStart).toBe('1');
        expect(readVariable(container, PINNED_END_EDGE_OPACITY_VARIABLE)).toBe('0');
        expect(readVariable(container, PINNED_START_EDGE_OPACITY_VARIABLE)).toBe('');
    });

    it("hides the right group's shadow when a resize leaves nothing to scroll, which fires no scroll event", () => {
        // Given a table with a right pin, scrolled partway, so columns are beneath the right group
        const {container, scroller, headerRow, containerRef} = buildTable();
        const endGroup = addHeaderEndGroup(headerRow);
        renderVariables(containerRef, true, {leftPinned: NO_PINNED_COLUMNS, rightPinned: PINNED_COLUMNS});
        scrollTo(scroller, 200);

        // When the window grows until the whole table fits
        setProperty(scroller, 'clientWidth', 1400);
        setProperty(scroller, 'scrollLeft', 0);
        getGroupObserver(endGroup)?.callback();

        // Then the shadow goes, since nothing is beneath the group any more
        expect(readVariable(container, PINNED_END_EDGE_OPACITY_VARIABLE)).toBe('0');
    });

    it("publishes the right group's width, so error lines carry its edge down, and clears it once the last right pin goes", () => {
        // Given a table with a right pin
        const {container, headerRow, containerRef} = buildTable();
        addHeaderEndGroup(headerRow);
        const {rerenderWith} = renderVariables(containerRef, true, {leftPinned: NO_PINNED_COLUMNS, rightPinned: PINNED_COLUMNS});
        const widthWhilePinned = readVariable(container, PINNED_END_LINE_WIDTH_VARIABLE);

        // When the column is unpinned
        rerenderWith({rightPinned: NO_PINNED_COLUMNS});

        // Then the width was published while pinned and nothing stale remains after
        expect(widthWhilePinned).toBe(`${END_GROUP_WIDTH}px`);
        expect(readVariable(container, PINNED_END_LINE_WIDTH_VARIABLE)).toBe('');
        expect(readVariable(container, PINNED_END_EDGE_OPACITY_VARIABLE)).toBe('');
    });

    it('moves a focused cell out from under the right group, which the browser leaves covered', () => {
        // Given a table with a right pin, where a cell in a row's main line ends 80px under the row's right group
        const {scroller, headerRow, containerRef} = buildTable();
        addHeaderEndGroup(headerRow);
        renderVariables(containerRef, true, {leftPinned: NO_PINNED_COLUMNS, rightPinned: PINNED_COLUMNS});
        scrollTo(scroller, 100);
        const groupStart = 900 - END_GROUP_WIDTH;
        const cell = addFocusable(addRowWithEndGroup(scroller), {left: groupStart - 120, right: groupStart + 80, bottom: ROW_LINE_HEIGHT});

        // When the cell gets focus
        cell.focus();

        // Then the table scrolls on by the covered width, so the cell ends at the group's edge
        expect(scroller.scrollLeft).toBe(180);
    });
});

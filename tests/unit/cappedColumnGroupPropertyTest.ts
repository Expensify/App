import getDraggedSize from '@components/ResizeHandle/getDraggedSize';
import getPersistedColumnLayout from '@components/Table/columnResize/getPersistedColumnLayout';
import type {PersistedColumnLayout} from '@components/Table/columnResize/getPersistedColumnLayout';
import type {RowChromeWidths} from '@components/Table/columnResize/getResizableColumnLayout';
import type {ResizableColumn} from '@components/Table/columnResize/resolveDraggedColumnWidths';
import {getFixedColumn} from '@components/Table/columnResize/resolveDraggedColumnWidths';

import CONST from '@src/CONST';
import type {StoredTableColumnWidths} from '@src/types/onyx/TableColumnWidths';

// No checkbox, gaps, margin or padding, so the columns share the whole table width.
const NO_ROW_CHROME: RowChromeWidths = {selectionColumnWidth: 0, totalGapWidth: 0, rowMarginWidth: 0, rowPaddingWidth: 0};

const MIN_WIDTH = CONST.TABLES.COLUMN_RESIZE.MIN_WIDTH;
const SEEDS = Array.from({length: 200}, (_, index) => index + 1);
const STEPS_PER_SEED = 60;
const MIN_TABLE_WIDTH = 450;
const MAX_TABLE_WIDTH = 2200;
const ARROW_WIDTH = 40;

// What a generated table is made of: how many data columns, the content and fixed widths they get, and the minimum absorbing leaves them.
const DATA_COLUMN_COUNT = {min: 3, max: 6};
const CONTENT_WIDTH = {min: 60, max: 400};
const FIXED_COLUMN_WIDTH = {min: 60, max: 140};
const ABSORBER_MIN_WIDTH = {min: 80, max: 120};

// How often a data column has a declared width, and how often the row ends with an arrow.
const FIXED_COLUMN_CHANCE = 0.2;
const ARROW_CHANCE = 0.5;

// The most pointer moves one drag has, and the most arrow key presses one keyboard resize has.
const MAX_POINTER_MOVES = 5;
const MAX_KEY_PRESSES = 6;

// The fewest data columns a hide step leaves shown.
const MIN_SHOWN_DATA_COLUMN_COUNT = 2;

// How often an arrow key press goes the way the keyboard resize started in, and not back.
const SAME_DIRECTION_CHANCE = 0.8;

// How many values the generator skips first, and how many violations a failing check prints.
const SKIPPED_RANDOM_VALUE_COUNT = 10;
const PRINTED_VIOLATION_COUNT = 5;

// Window widths every saved layout is also painted at, from one where the row overflows a lot to one with room to spare.
const CHECKED_TABLE_WIDTHS = [450, 600, 800, 1000, 1300, 1600, 2000];

// How far one pointer move travels at most, in px.
const MAX_POINTER_TRAVEL = 250;

// The shortest travel a drag paints: one px past the slop.
const FIRST_PAINTED_TRAVEL = CONST.RESIZE_HANDLE.DRAG_SLOP + 1;

// How far past its start width a column is dragged when checking that its edge only moves with the pointer.
const EDGE_SWEEP_WIDTH = 600;
const EDGE_SWEEP_STEP = 13;

// The multiplier and the prime modulus, 2^31 - 1, of a common multiplicative random number generator.
const RANDOM_MULTIPLIER = 48271;
const RANDOM_MODULUS = 2147483647;

/** Small seeded generator, so a failing run can be replayed from its seed. */
function createRandom(seed: number) {
    let state = seed;
    const next = () => {
        state = (state * RANDOM_MULTIPLIER) % RANDOM_MODULUS;
        return (state - 1) / (RANDOM_MODULUS - 1);
    };

    // The first values after a small seed are small too, so they are skipped.
    for (let index = 0; index < SKIPPED_RANDOM_VALUE_COUNT; index++) {
        next();
    }

    return {
        int: (min: number, max: number) => min + Math.floor(next() * (max - min + 1)),
        pick: <T>(items: T[]): T | undefined => items.at(Math.floor(next() * items.length)),
        chance: (probability: number) => next() < probability,
    };
}

type Random = ReturnType<typeof createRandom>;

type Table = {
    columns: ResizableColumn[];
    freshColumnWidths: Record<string, number>;

    /** Columns the user can pin, which is every column but the arrow. */
    dataColumnCount: number;
};

/** A row of free-text columns, some with a declared width, sometimes ended by a headless arrow the way Search rows are. */
function createTable(random: Random): Table {
    const columns: ResizableColumn[] = [];
    const freshColumnWidths: Record<string, number> = {};
    const dataColumnCount = random.int(DATA_COLUMN_COUNT.min, DATA_COLUMN_COUNT.max);

    for (let index = 0; index < dataColumnCount; index++) {
        const key = `column${index}`;
        if (random.chance(FIXED_COLUMN_CHANCE)) {
            const width = random.int(FIXED_COLUMN_WIDTH.min, FIXED_COLUMN_WIDTH.max);
            columns.push(getFixedColumn(key, width));
            freshColumnWidths[key] = width;
            continue;
        }

        const contentWidth = random.int(CONTENT_WIDTH.min, CONTENT_WIDTH.max);
        columns.push({
            key,
            label: key,
            declaredWidth: undefined,
            contentWidth,
            minWidth: Math.min(contentWidth, random.int(ABSORBER_MIN_WIDTH.min, ABSORBER_MIN_WIDTH.max)),
            maxWidth: Number.POSITIVE_INFINITY,
        });
        freshColumnWidths[key] = contentWidth;
    }

    if (random.chance(ARROW_CHANCE)) {
        columns.push(getFixedColumn('arrow', ARROW_WIDTH));
        freshColumnWidths.arrow = ARROW_WIDTH;
    }

    return {columns, freshColumnWidths, dataColumnCount};
}

function getWidthSum(keys: string[], widths: Record<string, number>): number {
    return keys.reduce((sum, key) => sum + (widths[key] ?? 0), 0);
}

/** The columns whose width differs between the two, as `key from -> to`. */
function getChangedWidths(expectedWidths: Record<string, number>, actualWidths: Record<string, number>): string[] {
    return Object.keys(expectedWidths)
        .filter((key) => actualWidths[key] !== expectedWidths[key])
        .map((key) => `${key} ${expectedWidths[key]} -> ${actualWidths[key]}`);
}

type Violations = {
    startsWithoutJump: string[];
    releasesWithoutJump: string[];
    keepsEarlierColumns: string[];
    followsPointer: string[];
    keepsGroupUnderCap: string[];
    narrowsGroupOnlyToCap: string[];
    narrowsHeldColumnLast: string[];
    widensWithTable: string[];
    keepsPinnedColumnsThroughOtherSaves: string[];
    paintsWholePixels: string[];
    savesConsistentGroupState: string[];
    keepsWidthsThroughPinChanges: string[];
};

/**
 * Puts one random table through random window widths, drags, arrow keys, clicks on an edge, pin changes and hidden columns,
 * the way `useColumnResize` paints and saves them, and records every broken invariant with the seed and step that broke it.
 */
function simulate(seed: number, violations: Violations) {
    const random = createRandom(seed);
    const table = createTable(random);
    const dataColumnKeys = table.columns.slice(0, table.dataColumnCount).map((column) => column.key);
    const hiddenKeys = new Set<string>();
    const getColumns = () => table.columns.filter((column) => !hiddenKeys.has(column.key));
    const getKeys = () => getColumns().map((column) => column.key);
    const getGrowableColumnKey = () => getColumns().findLast((column) => !!column.label)?.key;
    let pinnedCount = random.int(0, table.dataColumnCount);
    let tableWidth = random.int(MIN_TABLE_WIDTH, MAX_TABLE_WIDTH);
    let stored: StoredTableColumnWidths | undefined;
    let context = '';

    const report = (invariant: keyof Violations, detail: string) => {
        violations[invariant].push(`seed ${seed}, ${pinnedCount} pinned, ${context}: ${detail}`);
    };

    const getPinnedKeys = () => dataColumnKeys.slice(0, pinnedCount).filter((key) => !hiddenKeys.has(key));

    /** Whether a column after the pinned ones can use the room their cap frees. Without one, the last pinned column fills it. */
    const hasHeadedColumnAfterPins = () => table.columns.slice(pinnedCount).some((column) => !!column.label && !hiddenKeys.has(column.key));

    const getLayout = (width: number, storedTableColumnWidths = stored, maxGroupWidth = Math.floor(width * CONST.SEARCH.PINNED_COLUMNS_MAX_TABLE_SHARE)) => {
        const columnKeys = getPinnedKeys();
        return getPersistedColumnLayout({
            columns: getColumns(),
            // Content sizing only knows the columns that are shown.
            freshColumnWidths: Object.fromEntries(getKeys().map((key) => [key, table.freshColumnWidths[key] ?? 0])),
            storedTableColumnWidths,
            tableWidth: width,
            rowChromeWidths: NO_ROW_CHROME,
            cappedColumnGroup: columnKeys.length > 0 ? {columnKeys, maxWidth: maxGroupWidth} : undefined,
        });
    };

    /**
     * How much the cap needs the pinned columns to narrow: what they take over it. Pinned columns that hold every headed
     * column give up only what the row overflows by.
     */
    const getNeededNarrowingWidth = (width: number) => {
        const uncappedWidths = getLayout(width, stored, Number.MAX_SAFE_INTEGER).resolvedColumnWidths;
        const uncappedGroupWidth = getWidthSum(getPinnedKeys(), uncappedWidths);
        const overCapWidth = uncappedGroupWidth - Math.floor(width * CONST.SEARCH.PINNED_COLUMNS_MAX_TABLE_SHARE);
        const neededWidth = hasHeadedColumnAfterPins() ? overCapWidth : Math.min(overCapWidth, getWidthSum(getKeys(), uncappedWidths) - width);
        return {uncappedGroupWidth, neededWidth: Math.max(neededWidth, 0)};
    };

    /** The widths a person sees: the growable column's track also stretches over room the other columns leave in the row. */
    const getVisibleWidths = (widths: Record<string, number>) => {
        const growableColumnKey = getGrowableColumnKey();
        if (!growableColumnKey) {
            return widths;
        }
        const leftoverWidth = Math.max(tableWidth - getWidthSum(getKeys(), widths), 0);
        return {...widths, [growableColumnKey]: (widths[growableColumnKey] ?? 0) + leftoverWidth};
    };

    /** Paints one frame of a drag or arrow key, the way the table writes the resized widths over what is on screen. */
    const paintFrame = (layout: PersistedColumnLayout, paintedWidths: Record<string, number>, columnKey: string, width: number) => {
        const frameWidths = {...paintedWidths, ...layout.getResizedColumnWidths(columnKey, width)};
        const startWidth = layout.resolvedColumnWidths[columnKey] ?? 0;

        const earlierKeys = getKeys().slice(0, getKeys().indexOf(columnKey));
        const movedEarlierWidths = getChangedWidths(Object.fromEntries(earlierKeys.map((key) => [key, layout.resolvedColumnWidths[key] ?? 0])), frameWidths);
        if (movedEarlierWidths.length > 0) {
            report('keepsEarlierColumns', `${columnKey} at ${width}px moved ${movedEarlierWidths.join(', ')}`);
        }

        const paintedWidth = frameWidths[columnKey] ?? 0;
        if (paintedWidth < Math.min(startWidth, width) || paintedWidth > Math.max(startWidth, width)) {
            report('followsPointer', `${columnKey} asked for ${width}px from ${startWidth}px and painted ${paintedWidth}px`);
        }

        return frameWidths;
    };

    const checkSavedGroupState = (
        layout: PersistedColumnLayout,
        nextStored: StoredTableColumnWidths | undefined,
        columnKey: string | undefined,
        isResized: boolean,
        screenWidths: Record<string, number>,
    ) => {
        if (!nextStored) {
            return;
        }

        const pinnedKeys = getPinnedKeys();
        const resizablePinnedKeys = pinnedKeys.filter((key) => layout.resizableColumnKeys.includes(key));
        const {heldColumnKey, narrowedColumnWidths, slackWidth} = nextStored.cappedGroup ?? {};
        const problems: string[] = [];

        if (pinnedKeys.length === 0 && nextStored.cappedGroup !== undefined) {
            problems.push('group state saved without pins');
        }
        if (heldColumnKey && !pinnedKeys.includes(heldColumnKey)) {
            problems.push(`held ${heldColumnKey} isn't pinned`);
        }
        if (heldColumnKey && columnKey && pinnedKeys.includes(columnKey) && !isResized) {
            problems.push(`held ${heldColumnKey} kept after ${columnKey} was reset`);
        }
        if (nextStored.cappedGroup && !heldColumnKey) {
            problems.push('group state saved without a held column');
        }
        for (const [key, width] of Object.entries(narrowedColumnWidths ?? {})) {
            if (key === heldColumnKey || !resizablePinnedKeys.includes(key) || width >= (nextStored.columnWidths[key] ?? 0) || !Number.isInteger(width)) {
                problems.push(`narrowed width ${key} ${width}px next to ${nextStored.columnWidths[key]}px`);
            }
        }
        if (narrowedColumnWidths && Object.keys(narrowedColumnWidths).length === 0) {
            problems.push('narrowed widths saved with no column in them');
        }
        if (slackWidth !== undefined && (!narrowedColumnWidths || slackWidth <= 0)) {
            problems.push(`slack ${slackWidth}px`);
        }

        // A client without the cap paints the saved widths as they are, so no pinned column is saved narrower than it shows.
        for (const key of resizablePinnedKeys) {
            if (key !== getGrowableColumnKey() && (nextStored.columnWidths[key] ?? 0) < (screenWidths[key] ?? 0)) {
                problems.push(`${key} saved at ${nextStored.columnWidths[key]}px while it shows ${screenWidths[key]}px`);
            }
        }

        if (problems.length > 0) {
            report('savesConsistentGroupState', problems.join(', '));
        }
    };

    /** A save that resizes no pinned column leaves the cap as it was, so it has no reason to move a pinned column. */
    const checkPinnedColumnsKept = (previousStored: StoredTableColumnWidths | undefined, nextStored: StoredTableColumnWidths | undefined) => {
        // The last reset returns the whole table to content sizing, which may move every column.
        if (!nextStored) {
            return;
        }

        const pinnedKeys = getPinnedKeys();
        for (const width of [tableWidth, ...CHECKED_TABLE_WIDTHS]) {
            const previousWidths = getLayout(width, previousStored).resolvedColumnWidths;
            const movedWidths = getChangedWidths(Object.fromEntries(pinnedKeys.map((key) => [key, previousWidths[key] ?? 0])), getLayout(width, nextStored).resolvedColumnWidths);
            if (movedWidths.length > 0) {
                report('keepsPinnedColumnsThroughOtherSaves', `at ${width}px pinned ${movedWidths.join(', ')}`);
            }
        }
    };

    /** Saves the column at `width` the way the table does once a resize ends, after painting it with its absorbers. */
    const settle = (layout: PersistedColumnLayout, paintedWidths: Record<string, number>, columnKey: string, width: number, isResized: boolean) => {
        const screenWidths = {...paintedWidths, ...layout.getResizedColumnWidths(columnKey, width)};
        const nextStored = layout.getStoredTableColumnWidths(screenWidths, columnKey, isResized) ?? undefined;
        const isPinned = getPinnedKeys().includes(columnKey);

        if (isResized && nextStored) {
            const jumpedWidths = getChangedWidths(getVisibleWidths(screenWidths), getVisibleWidths(getLayout(tableWidth, nextStored).resolvedColumnWidths));
            if (jumpedWidths.length > 0) {
                report('releasesWithoutJump', jumpedWidths.join(', '));
            }
        }

        checkSavedGroupState(layout, nextStored, columnKey, isResized, screenWidths);
        if (!isPinned) {
            checkPinnedColumnsKept(stored, nextStored);
        }

        stored = nextStored;
    };

    /** Saves what a drag or arrow keys painted, and nothing when the column is back at the width it started from. */
    const settlePaintedWidth = (layout: PersistedColumnLayout, paintedWidths: Record<string, number>, columnKey: string) => {
        const width = paintedWidths[columnKey] ?? 0;
        if (width === layout.resolvedColumnWidths[columnKey]) {
            return;
        }

        // The table paints the column at its painted width once more before saving, which must move nothing.
        const repaintedWidths = getChangedWidths(paintedWidths, {...paintedWidths, ...layout.getResizedColumnWidths(columnKey, width)});
        if (repaintedWidths.length > 0) {
            report('releasesWithoutJump', `the release repainted ${repaintedWidths.join(', ')}`);
        }

        settle(layout, paintedWidths, columnKey, width, true);
    };

    /** Fits the column to its content, or resets it when it already fits, the same as a click on its edge. */
    const toggleColumnFit = (layout: PersistedColumnLayout, columnKey: string) => {
        const fitWidth = layout.getTargetColumnWidth(columnKey, CONST.TABLES.COLUMN_RESIZE.WIDTH_TARGET.FIT);
        if (fitWidth === undefined) {
            return;
        }

        if (layout.resolvedColumnWidths[columnKey] !== fitWidth) {
            settle(layout, layout.resolvedColumnWidths, columnKey, fitWidth, true);
            return;
        }

        const resetWidth = layout.getTargetColumnWidth(columnKey, CONST.TABLES.COLUMN_RESIZE.WIDTH_TARGET.RESET);
        if (resetWidth !== undefined) {
            settle(layout, layout.resolvedColumnWidths, columnKey, resetWidth, false);
        }
    };

    const drag = (layout: PersistedColumnLayout, step: number, columnKey: string) => {
        const startWidth = layout.resolvedColumnWidths[columnKey] ?? 0;
        const minWidth = layout.dragMinWidths[columnKey] ?? MIN_WIDTH;
        const travels: number[] = [];
        for (let move = random.int(1, MAX_POINTER_MOVES); move > 0; move--) {
            travels.push((travels.at(-1) ?? 0) + random.int(-MAX_POINTER_TRAVEL, MAX_POINTER_TRAVEL));
        }
        context = `step ${step}, drag ${columnKey} from ${startWidth}px by ${travels.join(', ')} at ${tableWidth}px`;

        // Nothing paints until the pointer leaves the slop, and a press that never leaves it is a click.
        const firstMoveIndex = travels.findIndex((travel) => Math.abs(travel) > CONST.RESIZE_HANDLE.DRAG_SLOP);
        if (firstMoveIndex === -1) {
            toggleColumnFit(layout, columnKey);
            return;
        }

        let paintedWidths = layout.resolvedColumnWidths;
        for (const travel of travels.slice(firstMoveIndex)) {
            paintedWidths = paintFrame(layout, paintedWidths, columnKey, getDraggedSize(startWidth, travel, {min: minWidth}));
        }
        settlePaintedWidth(layout, paintedWidths, columnKey);
    };

    const pressArrowKeys = (layout: PersistedColumnLayout, step: number, columnKey: string) => {
        const startWidth = layout.resolvedColumnWidths[columnKey] ?? 0;
        const minWidth = layout.dragMinWidths[columnKey] ?? MIN_WIDTH;
        const direction = random.chance(0.5) ? 1 : -1;
        const keySteps = Array.from({length: random.int(1, MAX_KEY_PRESSES)}, () => (random.chance(SAME_DIRECTION_CHANCE) ? direction : -direction) * CONST.RESIZE_HANDLE.KEYBOARD_STEP);
        context = `step ${step}, arrow keys ${keySteps.join(', ')} on ${columnKey} from ${startWidth}px at ${tableWidth}px`;

        let size = startWidth;
        let paintedWidths = layout.resolvedColumnWidths;
        for (const keyStep of keySteps) {
            const steppedSize = getDraggedSize(size, keyStep, {min: minWidth, max: layout.getResizedColumnWidths(columnKey, Number.MAX_SAFE_INTEGER)[columnKey]});

            // A size already past the bound would otherwise jump to it, against the arrow pressed.
            if (Math.sign(steppedSize - size) !== Math.sign(keyStep)) {
                continue;
            }

            size = steppedSize;
            paintedWidths = paintFrame(layout, paintedWidths, columnKey, size);
        }
        settlePaintedWidth(layout, paintedWidths, columnKey);
    };

    const checkLayout = (width: number) => {
        const layout = getLayout(width);
        const widths = layout.resolvedColumnWidths;
        const pinnedKeys = getPinnedKeys();
        const resizablePinnedKeys = pinnedKeys.filter((key) => layout.resizableColumnKeys.includes(key));

        const fractionalKeys = getKeys().filter((key) => !Number.isInteger(widths[key]));
        if (fractionalKeys.length > 0) {
            report('paintsWholePixels', `at ${width}px: ${fractionalKeys.map((key) => `${key} ${widths[key]}`).join(', ')}`);
        }

        if (pinnedKeys.length === 0) {
            return widths;
        }

        const maxGroupWidth = Math.floor(width * CONST.SEARCH.PINNED_COLUMNS_MAX_TABLE_SHARE);
        const groupWidth = getWidthSum(pinnedKeys, widths);
        const isEveryPinnedColumnAtFloor = resizablePinnedKeys.every((key) => (widths[key] ?? 0) <= MIN_WIDTH);

        // Pinned columns that hold every headed column may fill the table, so their cap only counts once the row overflows.
        const isCapApplied = hasHeadedColumnAfterPins() || getWidthSum(getKeys(), widths) > width;
        if (isCapApplied && groupWidth > maxGroupWidth && !isEveryPinnedColumnAtFloor) {
            report('keepsGroupUnderCap', `at ${width}px the pinned columns take ${groupWidth}px, over their ${maxGroupWidth}px cap`);
        }

        // A group saved narrower than its cap asked stays that much narrower, so only a group saved without that slack is checked.
        if (stored?.cappedGroup?.slackWidth === undefined) {
            const {uncappedGroupWidth, neededWidth} = getNeededNarrowingWidth(width);
            if (uncappedGroupWidth - groupWidth > neededWidth) {
                report('narrowsGroupOnlyToCap', `at ${width}px the pinned columns narrowed ${uncappedGroupWidth - groupWidth}px where ${neededWidth}px was needed`);
            }
        }

        const heldColumnKey = stored?.cappedGroup?.heldColumnKey;
        if (heldColumnKey && resizablePinnedKeys.includes(heldColumnKey) && (widths[heldColumnKey] ?? 0) < (stored?.columnWidths[heldColumnKey] ?? 0)) {
            const widerKeys = resizablePinnedKeys.filter((key) => key !== heldColumnKey && (widths[key] ?? 0) > MIN_WIDTH);
            if (widerKeys.length > 0) {
                report('narrowsHeldColumnLast', `at ${width}px held ${heldColumnKey} narrowed to ${widths[heldColumnKey]}px while ${widerKeys.join(', ')} are above their floor`);
            }
        }

        return widths;
    };

    const checkDragStarts = (layout: PersistedColumnLayout) => {
        for (const columnKey of layout.resizableColumnKeys) {
            const startWidths = layout.resolvedColumnWidths;
            const jumpedWidths = getChangedWidths(startWidths, {...startWidths, ...layout.getResizedColumnWidths(columnKey, startWidths[columnKey] ?? 0)});
            if (jumpedWidths.length > 0) {
                report('startsWithoutJump', `${columnKey}: ${jumpedWidths.join(', ')}`);
            }

            // The first frame the table paints is one px past the slop, so no column may move further than that.
            for (const travel of [FIRST_PAINTED_TRAVEL, -FIRST_PAINTED_TRAVEL]) {
                const width = getDraggedSize(startWidths[columnKey] ?? 0, travel, {min: layout.dragMinWidths[columnKey] ?? MIN_WIDTH});
                const frameWidths = {...startWidths, ...layout.getResizedColumnWidths(columnKey, width)};
                const farMovedKeys = getKeys().filter((key) => Math.abs((frameWidths[key] ?? 0) - (startWidths[key] ?? 0)) > FIRST_PAINTED_TRAVEL);
                if (farMovedKeys.length > 0) {
                    report('startsWithoutJump', `${columnKey} dragged ${travel}px moved ${farMovedKeys.map((key) => `${key} ${startWidths[key]} -> ${frameWidths[key]}`).join(', ')}`);
                }
            }
        }
    };

    const checkEdgeSweep = (layout: PersistedColumnLayout, columnKey: string) => {
        const startWidth = layout.resolvedColumnWidths[columnKey] ?? 0;
        let previousWidth = 0;
        for (let width = layout.dragMinWidths[columnKey] ?? MIN_WIDTH; width <= startWidth + EDGE_SWEEP_WIDTH; width += EDGE_SWEEP_STEP) {
            const paintedWidth = layout.getResizedColumnWidths(columnKey, width)[columnKey] ?? startWidth;
            if (paintedWidth < previousWidth) {
                report('followsPointer', `${columnKey} dragged to ${width}px painted ${paintedWidth}px, narrower than ${previousWidth}px a step before`);
            }
            previousWidth = paintedWidth;
        }
    };

    const checkState = () => {
        const layout = getLayout(tableWidth);
        checkLayout(tableWidth);
        checkDragStarts(layout);
        const sweptColumnKey = random.pick(layout.resizableColumnKeys);
        if (sweptColumnKey) {
            checkEdgeSweep(layout, sweptColumnKey);
        }

        const checkedWidths = CHECKED_TABLE_WIDTHS.map((width) => checkLayout(width));
        for (const [index, widths] of checkedWidths.entries()) {
            const narrowerTableWidths = checkedWidths.at(index - 1);
            if (index === 0 || !narrowerTableWidths) {
                continue;
            }

            // Whole px widths that fill the cap exactly can take 1px from one column while the others gain more.
            const narrowedKeys = getPinnedKeys().filter((key) => (widths[key] ?? 0) < (narrowerTableWidths[key] ?? 0) - 1);
            if (narrowedKeys.length > 0) {
                const narrowedWidths = narrowedKeys.map((key) => `${key} ${narrowerTableWidths[key]} -> ${widths[key]}`).join(', ');
                report('widensWithTable', `${narrowedWidths} from ${CHECKED_TABLE_WIDTHS.at(index - 1)}px to ${CHECKED_TABLE_WIDTHS.at(index)}px`);
            }
        }
    };

    /** Changes how many columns are pinned the way the pin menu does: it saves the widths on screen first when a layout is saved. */
    const changePins = (layout: PersistedColumnLayout, step: number) => {
        context = `step ${step}, pins changing at ${tableWidth}px`;
        const shownStored = layout.getShownTableColumnWidths() ?? undefined;
        if (shownStored) {
            const jumpedWidths = getChangedWidths(layout.resolvedColumnWidths, getLayout(tableWidth, shownStored).resolvedColumnWidths);
            if (jumpedWidths.length > 0) {
                report('keepsWidthsThroughPinChanges', `the save moved ${jumpedWidths.join(', ')}`);
            }
            checkSavedGroupState(layout, shownStored, undefined, false, layout.resolvedColumnWidths);
            checkPinnedColumnsKept(stored, shownStored);
            stored = shownStored;
        }

        // The cap is the one thing that may move a column here, so the widths are compared without it.
        const previousWidths = getLayout(tableWidth, stored, Number.MAX_SAFE_INTEGER).resolvedColumnWidths;
        pinnedCount = random.int(0, table.dataColumnCount);
        context = `step ${step}, ${pinnedCount} columns pinned at ${tableWidth}px`;
        if (!stored) {
            return;
        }

        const movedWidths = getChangedWidths(previousWidths, getLayout(tableWidth, stored, Number.MAX_SAFE_INTEGER).resolvedColumnWidths);
        if (movedWidths.length > 0) {
            report('keepsWidthsThroughPinChanges', `the pin change moved ${movedWidths.join(', ')}`);
        }
    };

    for (let step = 0; step < STEPS_PER_SEED; step++) {
        const layout = getLayout(tableWidth);
        const columnKey = random.pick(layout.resizableColumnKeys);
        const operation = random.pick(['window', 'drag', 'drag', 'keys', 'click', 'doubleClick', 'pin', 'hide']);

        if (operation === 'pin') {
            changePins(layout, step);
        } else if (operation === 'hide') {
            // Shows a hidden column again, or hides one while at least two would stay, pinned and held ones included.
            const toggledKey = random.pick(dataColumnKeys) ?? '';
            if (hiddenKeys.has(toggledKey)) {
                hiddenKeys.delete(toggledKey);
            } else if (dataColumnKeys.length - hiddenKeys.size > MIN_SHOWN_DATA_COLUMN_COUNT) {
                hiddenKeys.add(toggledKey);
            }
            context = `step ${step}, ${toggledKey} ${hiddenKeys.has(toggledKey) ? 'hidden' : 'shown'} at ${tableWidth}px`;
        } else if (operation === 'window' || !columnKey) {
            // A step that resizes a column becomes a window resize while no resizable column is shown.
            tableWidth = random.int(MIN_TABLE_WIDTH, MAX_TABLE_WIDTH);
            context = `step ${step}, window to ${tableWidth}px`;
        } else if (operation === 'drag') {
            drag(layout, step, columnKey);
        } else if (operation === 'keys') {
            pressArrowKeys(layout, step, columnKey);
        } else {
            context = `step ${step}, ${operation} on ${columnKey} at ${tableWidth}px`;
            toggleColumnFit(layout, columnKey);
            if (operation === 'doubleClick') {
                toggleColumnFit(getLayout(tableWidth), columnKey);
            }
        }

        checkState();
    }
}

describe('getPersistedColumnLayout with a capped column group, put through random resizes', () => {
    // Every test reads the same runs: random tables with up to every data column pinned, put through random window widths,
    // drags, arrow keys, clicks on an edge, pin changes and hidden columns, painted and saved the way the table does.
    const violations: Violations = {
        startsWithoutJump: [],
        releasesWithoutJump: [],
        keepsEarlierColumns: [],
        followsPointer: [],
        keepsGroupUnderCap: [],
        narrowsGroupOnlyToCap: [],
        narrowsHeldColumnLast: [],
        widensWithTable: [],
        keepsPinnedColumnsThroughOtherSaves: [],
        paintsWholePixels: [],
        savesConsistentGroupState: [],
        keepsWidthsThroughPinChanges: [],
    };

    beforeAll(() => {
        for (const seed of SEEDS) {
            simulate(seed, violations);
        }
    });

    function expectNoViolations(invariant: keyof Violations) {
        expect({count: violations[invariant].length, examples: violations[invariant].slice(0, PRINTED_VIOLATION_COUNT)}).toEqual({count: 0, examples: []});
    }

    it('moves nothing when a drag starts, and no column further than the pointer in the first frame', () => {
        // Given the layout after every step of the runs
        // When each resizable edge is grabbed before the pointer moves, and then moved one px past the drag slop
        // Then every column keeps its width at the grab, because a drag starts from what is on screen, and no column moves
        // further than the pointer travelled in the first frame the table paints
        expectNoViolations('startsWithoutJump');
    });

    it('moves nothing when a drag, arrow key or fit is saved', () => {
        // Given every resize in the runs that saved the column as resized
        // When the saved layout is painted at the same table width
        // Then every column keeps the width the resize showed, so letting go of an edge never makes the table jump. Painting the
        // column at its painted width once more before the save moves nothing either
        expectNoViolations('releasesWithoutJump');
    });

    it('never moves the columns before the resized one', () => {
        // Given every frame a drag or arrow key painted in the runs
        // When it is compared with the widths the resize started from
        // Then the columns before the resized one are unchanged, because only the columns after it give or take the room
        expectNoViolations('keepsEarlierColumns');
    });

    it('moves the resized edge only with the pointer', () => {
        // Given every frame a drag or arrow key painted, and a sweep of one edge from its floor to well past its width
        // When the width the resize asked for is compared with the width painted
        // Then the painted width lies between the start and the asked width and grows with it, so the edge follows the pointer and then stops
        expectNoViolations('followsPointer');
    });

    it('keeps the pinned columns within their cap, whether or not the row overflows', () => {
        // Given the layout after every step, painted at the current table width and at a range of others
        // When the pinned columns are measured against their share of the table
        // Then they take no more than it, unless every resizable one is already at its floor, so the columns after them
        // always get the rest. Pinned columns that hold every headed column are held to it only once the row overflows,
        // because their own last column would fill the room otherwise
        expectNoViolations('keepsGroupUnderCap');
    });

    it('narrows the pinned columns no further than their cap asks', () => {
        // Given the layout after every step that has no slack saved with it, at a range of table widths
        // When the pinned columns are compared with how wide they would be without a cap
        // Then they give up only what they take over the cap, so they are never narrower than it needs
        expectNoViolations('narrowsGroupOnlyToCap');
    });

    it('narrows the held column only after the other pinned columns reach their floor', () => {
        // Given the layout after every step that holds a pinned column, at a range of table widths
        // When the held column is painted narrower than it was saved
        // Then every other resizable pinned column is at its floor, because the column the user resized last narrows last
        expectNoViolations('narrowsHeldColumnLast');
    });

    it('never narrows a pinned column by more than 1px of rounding as the table widens', () => {
        // Given the layout after every step
        // When it is painted at table widths from narrowest to widest
        // Then no pinned column gets more than 1px narrower, which is all that rounding to whole px can take from it, so
        // widening the window only gives the pinned columns their width back
        expectNoViolations('widensWithTable');
    });

    it('keeps the pinned columns through saves that resize none of them', () => {
        // Given every save that resizes no pinned column: a resize or a reset of a column outside the pinned group, and the
        // save of the widths on screen before a pin change
        // When the layouts before and after the save are painted at the current table width and at a range of others
        // Then no pinned column moves at any of them, because these saves keep the pinned columns' own saved widths, and the
        // cap doesn't depend on the columns after them
        expectNoViolations('keepsPinnedColumnsThroughOtherSaves');
    });

    it('paints every column at a whole pixel width', () => {
        // Given the layout after every step, at a range of table widths
        // When its widths are read
        // Then all of them are whole px, so neighboring edges never blur or shake by a fraction
        expectNoViolations('paintsWholePixels');
    });

    it('saves only group state that matches the pins', () => {
        // Given every save in the runs
        // When its held column, narrowed widths and slack are compared with the pins at the time
        // Then group state is saved only while columns are pinned, and it always names a held pinned column, which a reset
        // of a pinned column lets go of. The narrowed widths are never saved empty, are whole px, belong to other resizable
        // pinned columns and are narrower than their saved widths, and slack is positive and comes only with them. Nothing
        // pinned is saved narrower than it shows, so a client without the cap paints a sensible table
        expectNoViolations('savesConsistentGroupState');
    });

    it('moves no column when the pins change, apart from what the cap asks', () => {
        // Given every pin change in the runs made while a layout is saved, which first saves the widths the table shows
        // When the table is painted before and after the save, and before and after the pin change with the cap out of the way
        // Then every column keeps its width, because a column that joins or leaves the pinned ones starts from the width it
        // shows and not from the width it had when the layout was last saved at another table width
        expectNoViolations('keepsWidthsThroughPinChanges');
    });
});

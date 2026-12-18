import Hoverable from '@components/Hoverable';
import ResizeHandleBase from '@components/ResizeHandle/ResizeHandleBase';
import {useColumnResizeController} from '@components/Table/columnResize/ColumnResizeContext';
import {
    RESIZE_GRIP_HOVER_VARIABLE,
    RESIZE_INDICATOR_DATA_ATTRIBUTE,
    RESIZE_INDICATOR_HEIGHT_VARIABLE,
    RESIZE_INDICATOR_OPACITY_VARIABLE,
    RESIZE_INDICATOR_TOP_VARIABLE,
} from '@components/Table/columnResize/columnWidthExpressions';
import type {ColumnResizeHandleProps} from '@components/Table/columnResize/types';

import useLocalize from '@hooks/useLocalize';
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';

import CONST from '@src/CONST';

import React from 'react';

// DOM `div` styles, which the React Native style system can't type because of the custom property expressions.
// Both bars sit at the handle's left, which is flush against the column's edge, unless `edgeOffset` moves them into the gap.
const BAR_STYLE: React.CSSProperties = {
    position: 'absolute',
    left: 0,
    width: CONST.RESIZE_HANDLE.INDICATOR_WIDTH,
};

const GRIP_STYLE: React.CSSProperties = {
    ...BAR_STYLE,
    top: `${((1 - CONST.TABLES.COLUMN_RESIZE.GRIP_HEIGHT_RATIO) / 2) * 100}%`,
    height: `${CONST.TABLES.COLUMN_RESIZE.GRIP_HEIGHT_RATIO * 100}%`,
    borderRadius: CONST.RESIZE_HANDLE.INDICATOR_WIDTH / 2,
    opacity: `var(${RESIZE_GRIP_HOVER_VARIABLE}, 0)`,
    transitionProperty: 'opacity',
    transitionDuration: `${CONST.TABLES.COLUMN_RESIZE.INDICATOR_MORPH_DURATION}ms`,
    // A transition takes the delay of the state it heads to, so only fading in waits, and a pointer sweeping across the headings doesn't flash every grip.
    transitionDelay: `calc(var(${RESIZE_GRIP_HOVER_VARIABLE}, 0) * ${CONST.RESIZE_HANDLE.HOVER_REVEAL_DELAY}ms)`,
};

const INDICATOR_STYLE: React.CSSProperties = {
    ...BAR_STYLE,
    // Spans heading row to lowest row, which the handle's box doesn't match, so both are measured.
    top: `var(${RESIZE_INDICATOR_TOP_VARIABLE}, 0px)`,
    height: `var(${RESIZE_INDICATOR_HEIGHT_VARIABLE}, 100%)`,
    opacity: `var(${RESIZE_INDICATOR_OPACITY_VARIABLE}, 0)`,
    // Keeps its height while hidden, so it would otherwise hand the rows below the header to the handle.
    pointerEvents: 'none',
};

// Centred on the column's edge, so it reaches into the column as far as into the gap after it. It stays there when `edgeOffset` moves the grip into the gap, so it doesn't reach over the next column.
// A child of the handle, so its presses, hovers and pointer capture are the handle's.
const HIT_AREA_STYLE: React.CSSProperties = {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: (CONST.RESIZE_HANDLE.INDICATOR_WIDTH - CONST.TABLES.COLUMN_RESIZE.HIT_AREA_WIDTH) / 2,
    width: CONST.TABLES.COLUMN_RESIZE.HIT_AREA_WIDTH,
};

/** Drag the strip over a column's right edge. Carries the grip and the indicator line, so they move with the column through drags and scrolls. */
function ColumnResizeHandle({columnKey, columnLabel, edgeOffset = 0}: ColumnResizeHandleProps) {
    const theme = useTheme();
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const columnResize = useColumnResizeController();
    const handleParts = columnResize?.getHandleParts(columnKey);

    if (!handleParts) {
        return null;
    }

    const {handleProps, inputProps} = handleParts;

    return (
        <Hoverable>
            {(isHovered) => (
                <ResizeHandleBase
                    {...handleProps}
                    sentryLabel={CONST.SENTRY_LABEL.TABLE.COLUMN_RESIZE_HANDLE}
                    label={translate('common.resizeColumn', {columnName: columnLabel})}
                    inputProps={inputProps}
                >
                    <div
                        aria-hidden
                        style={HIT_AREA_STYLE}
                    />
                    <div
                        aria-hidden
                        // Takes the line's color while the handle itself is hovered, hinting that dragging grows it into the line.
                        style={{...GRIP_STYLE, left: edgeOffset, backgroundColor: isHovered ? theme.iconMenu : theme.icon}}
                    />
                    <div
                        aria-hidden
                        {...{[RESIZE_INDICATOR_DATA_ATTRIBUTE]: true}}
                        style={{...INDICATOR_STYLE, left: edgeOffset, ...styles.resizeIndicator}}
                    />
                </ResizeHandleBase>
            )}
        </Hoverable>
    );
}

export default ColumnResizeHandle;

/**
 * Lays a Home spend section's stats out in rows, using getStatRows for the per-count layouts.
 */
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useThemeStyles from '@hooks/useThemeStyles';

import type {ReactElement} from 'react';
import type {LayoutChangeEvent} from 'react-native';

import React, {useState} from 'react';
import {View} from 'react-native';

import {MIN_STAT_COLUMN_WIDTH, NARROW_STATS_PER_ROW, WIDE_MAX_STATS_PER_ROW} from './const';
import getStatRows from './getStatRows';
import SpendStatGridContext from './SpendStatGridContext';

type SpendStatGridProps = {
    /** Reimbursable total stats, laid out before the cards. Each element needs a `key`. */
    totals?: ReactElement[];

    /** Card stats. Each element needs a `key`. */
    cards: ReactElement[];
};

function SpendStatGrid({totals = [], cards}: SpendStatGridProps) {
    const styles = useThemeStyles();
    const {shouldUseNarrowLayout: isNarrowScreen} = useResponsiveLayout();
    // A wide screen can still leave Home's column too narrow for three stats, e.g. with the navigation expanded.
    // It stays undefined until the first measurement, which on web lands only after the first paint.
    const [isTooNarrowForWideRows, setIsTooNarrowForWideRows] = useState<boolean>();

    const updateRowWidth = (event: LayoutChangeEvent) => {
        setIsTooNarrowForWideRows(event.nativeEvent.layout.width / WIDE_MAX_STATS_PER_ROW < MIN_STAT_COLUMN_WIDTH);
    };

    const hasNarrowColumns = isNarrowScreen || !!isTooNarrowForWideRows;
    const rows = getStatRows({totals, cards, shouldUseNarrowLayout: isNarrowScreen, isTooNarrowForWideRows: !!isTooNarrowForWideRows});
    // Until the width is known, a wide layout could paint three per row and then jump to two, so it stays hidden.
    const isWaitingForWidth = !isNarrowScreen && isTooNarrowForWideRows === undefined;
    const columnCount = hasNarrowColumns ? NARROW_STATS_PER_ROW : Math.max(1, ...rows.map((row) => row.length));

    // Stats pad their hover fill, so the grid pulls out by the same amount to line the text up with the header and to
    // keep the header's usual gap above it. The bottom keeps the padding so the card stays as tall below the text as
    // above the title. That padding also spaces the rows as far apart as the columns, so the rows need no gap of their own.
    return (
        <SpendStatGridContext.Provider value={{hasNarrowColumns}}>
            <View
                style={[styles.mhn3, styles.mtn3, isWaitingForWidth && styles.opacity0]}
                onLayout={updateRowWidth}
            >
                {rows.map((row) => (
                    <View
                        key={row.map((stat) => stat.key).join('|')}
                        style={styles.flexRow}
                    >
                        {row.map((stat) => (
                            <View
                                key={stat.key}
                                style={styles.flex1}
                            >
                                {stat}
                            </View>
                        ))}
                        {/* Empty cells keep a short row's stats in the same columns as a full row, aligned to the left. */}
                        {Array.from({length: columnCount - row.length}, (_, index) => (
                            <View
                                key={`empty-${index}`}
                                style={styles.flex1}
                            />
                        ))}
                    </View>
                ))}
            </View>
        </SpendStatGridContext.Provider>
    );
}

export default SpendStatGrid;

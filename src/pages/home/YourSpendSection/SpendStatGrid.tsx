/**
 * Lays a Home spend section's stats out in rows, using getStatRows for the per-count layouts.
 */
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useThemeStyles from '@hooks/useThemeStyles';

import type {ReactElement} from 'react';

import React from 'react';
import {View} from 'react-native';

import getStatRows from './getStatRows';

type SpendStatGridProps = {
    /** Reimbursable total stats, laid out before the cards. Each element needs a `key`. */
    totals?: ReactElement[];

    /** Card stats. Each element needs a `key`. */
    cards: ReactElement[];
};

function SpendStatGrid({totals = [], cards}: SpendStatGridProps) {
    const styles = useThemeStyles();
    const {shouldUseNarrowLayout} = useResponsiveLayout();

    const rows = getStatRows({totals, cards, shouldUseNarrowLayout});

    // Stats pad their hover fill, so the grid pulls out by the same amount to line the text up with the header.
    return (
        <View style={[styles.mhn2, styles.gap2]}>
            {rows.map((row) => (
                <View
                    key={row.map((stat) => stat.key).join('|')}
                    style={styles.flexRow}
                >
                    {row.map((stat) => (
                        // Narrow rows keep fixed halves so a lone stat doesn't stretch across the row.
                        <View
                            key={stat.key}
                            style={shouldUseNarrowLayout ? styles.w50 : styles.flex1}
                        >
                            {stat}
                        </View>
                    ))}
                </View>
            ))}
        </View>
    );
}

export default SpendStatGrid;

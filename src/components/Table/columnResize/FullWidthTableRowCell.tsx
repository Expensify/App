import useThemeStyles from '@hooks/useThemeStyles';

import type {ComponentRef} from 'react';
import type {ViewProps} from 'react-native';

import React from 'react';
import {View} from 'react-native';

import {TABLE_ROW_DATA_SET} from './columnWidthExpressions';

type FullWidthTableRowCellProps = ViewProps & {
    ref?: React.Ref<ComponentRef<typeof View>>;
};

/**
 * A FlashList cell that follows its list's width as it changes, rather than holding the width the list last measured.
 * Each cell is a whole row, so the resize line spans every row without each row component marking itself.
 */
function FullWidthTableRowCell({children, style, ref, ...props}: FullWidthTableRowCellProps) {
    const styles = useThemeStyles();

    return (
        <View
            ref={ref}
            {...props}
            style={[style, styles.w100]}
            dataSet={TABLE_ROW_DATA_SET}
        >
            {children}
        </View>
    );
}

export default FullWidthTableRowCell;

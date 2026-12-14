/**
 * A checkbox in the leading column of a table row or header. It reacts to the whole column: the full height of the row,
 * and the row padding and column gap beside the box. Its parent must be a row that spans the table row's height.
 */
import Checkbox from '@components/Checkbox';
import type {CheckboxProps} from '@components/SelectionButton';

import useStyleUtils from '@hooks/useStyleUtils';
import useThemeStyles from '@hooks/useThemeStyles';

import type {ViewStyle} from 'react-native';

import React from 'react';

type TableCheckboxProps = Omit<CheckboxProps, 'wrapperStyle'> & {
    /** The style that pads the row vertically. The click area reaches through that padding to the row's edges */
    rowPaddingStyle?: ViewStyle;
};

function TableCheckbox({rowPaddingStyle, style, containerStyle, ...props}: TableCheckboxProps) {
    const styles = useThemeStyles();
    const StyleUtils = useStyleUtils();

    return (
        <Checkbox
            {...props}
            containerStyle={[styles.m0, containerStyle]}
            wrapperStyle={StyleUtils.getCheckboxTableHitAreaWrapperStyle(rowPaddingStyle)}
            style={[styles.checkboxTableHitArea, style]}
        />
    );
}

export default TableCheckbox;

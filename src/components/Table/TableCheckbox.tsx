/**
 * A checkbox in the leading column of a table row or header. It reacts to the whole column: the row padding and column gap
 * beside the box, and the full height of its parent.
 */
import Checkbox from '@components/Checkbox';
import type {CheckboxProps} from '@components/SelectionButton';

import useThemeStyles from '@hooks/useThemeStyles';

import React from 'react';

type TableCheckboxProps = CheckboxProps;

function TableCheckbox({style, containerStyle, wrapperStyle, ...props}: TableCheckboxProps) {
    const styles = useThemeStyles();

    return (
        <Checkbox
            {...props}
            containerStyle={[styles.m0, containerStyle]}
            wrapperStyle={[styles.alignSelfStretch, wrapperStyle]}
            style={[styles.checkboxTableHitArea, style]}
        />
    );
}

export default TableCheckbox;

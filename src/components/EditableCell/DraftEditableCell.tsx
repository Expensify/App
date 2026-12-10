/**
 * A cell in table edit mode. Its inline editor stays open in every row. Unlike EditableCell, it never claims the
 * app-wide editing state, because many drafting cells mount and unmount together and would race it. Edit mode blocks
 * row presses itself.
 */
import useThemeStyles from '@hooks/useThemeStyles';

import type {ReactNode} from 'react';
import type {StyleProp, ViewStyle} from 'react-native';

import React from 'react';
import {View} from 'react-native';

type DraftEditableCellProps = {
    children: ReactNode;

    editContentContainerStyle?: StyleProp<ViewStyle>;

    /** Switches the border to the focus color */
    isFocused: boolean;
};

function DraftEditableCell({children, editContentContainerStyle, isFocused}: DraftEditableCellProps) {
    const styles = useThemeStyles();
    return <View style={[styles.editableCell, styles.editableCellOpen, isFocused && styles.borderColorFocus, editContentContainerStyle]}>{children}</View>;
}

export default DraftEditableCell;
export type {DraftEditableCellProps};

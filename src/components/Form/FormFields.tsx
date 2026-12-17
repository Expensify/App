/**
 * Lays out a group of form fields with the shared field gap from `formSpacing`, so fields don't set their own vertical
 * margins. The gap applies between every rendered child, so render fields directly and avoid empty wrapper views.
 */
import formSpacingStyles from '@styles/formSpacingStyles';

import type {ReactNode} from 'react';

import React from 'react';
import {View} from 'react-native';

type FormFieldsProps = {
    children: ReactNode;
};

function FormFields({children}: FormFieldsProps) {
    return <View style={formSpacingStyles.fieldGap}>{children}</View>;
}

export default FormFields;

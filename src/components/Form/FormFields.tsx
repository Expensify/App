/**
 * Lays out a group of form fields with the shared field gap from `formSpacing`, so fields don't set their own vertical
 * margins. The gap applies between every rendered child, so render fields directly and avoid empty wrapper views.
 */
import {formSpacingStyles} from '@styles/formSpacing';

import type {ReactNode} from 'react';
import type {StyleProp, ViewStyle} from 'react-native';

import React from 'react';
import {View} from 'react-native';

import FormFieldsContext from './FormFieldsContext';

type FormFieldsProps = {
    children: ReactNode;

    /** Applied after the field gap. Use it for spacing around the group, not between its fields */
    style?: StyleProp<ViewStyle>;
};

function FormFields({children, style}: FormFieldsProps) {
    return (
        <FormFieldsContext.Provider value>
            <View style={[formSpacingStyles.fieldGap, style]}>{children}</View>
        </FormFieldsContext.Provider>
    );
}

export default FormFields;
export type {FormFieldsProps};

/**
 * Title and optional description at the top of a form, spaced with the `formSpacing` tokens and followed by the gap
 * before the first field.
 *
 * @example
 * ```tsx
 * <FormHeader>
 *     <FormHeader.Title>{title}</FormHeader.Title>
 *     <FormHeader.Description>{description}</FormHeader.Description>
 * </FormHeader>
 * <FormFields>...</FormFields>
 * ```
 */
import Text from '@components/Text';

import useThemeStyles from '@hooks/useThemeStyles';

import {formSpacingStyles} from '@styles/formSpacing';

import type {ReactNode} from 'react';

import React from 'react';
import {View} from 'react-native';

type FormHeaderProps = {
    children: ReactNode;
};

type FormHeaderTextProps = {
    children: ReactNode;
};

function FormHeaderRoot({children}: FormHeaderProps) {
    return <View style={[formSpacingStyles.titleToDescriptionGap, formSpacingStyles.headerToFieldsGap]}>{children}</View>;
}

function FormHeaderTitle({children}: FormHeaderTextProps) {
    const styles = useThemeStyles();

    return <Text style={styles.textHeadlineLineHeightXXL}>{children}</Text>;
}

function FormHeaderDescription({children}: FormHeaderTextProps) {
    const styles = useThemeStyles();

    return <Text style={styles.textSupporting}>{children}</Text>;
}

const FormHeader = Object.assign(FormHeaderRoot, {
    Title: FormHeaderTitle,
    Description: FormHeaderDescription,
});

export default FormHeader;
export type {FormHeaderProps, FormHeaderTextProps};

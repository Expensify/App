/**
 * Title and optional description at the top of a form, spaced with the `formSpacing` values and followed by the gap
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

import CONST from '@src/CONST';

import type {ReactNode} from 'react';

import React from 'react';
import {View} from 'react-native';

type FormHeaderProps = {
    children: ReactNode;
};

function FormHeaderRoot({children}: FormHeaderProps) {
    return <View style={formSpacingStyles.header}>{children}</View>;
}

function FormHeaderTitle({children}: FormHeaderProps) {
    const styles = useThemeStyles();

    return (
        <Text
            style={styles.textHeadlineLineHeightXXL}
            accessibilityRole={CONST.ROLE.HEADER}
        >
            {children}
        </Text>
    );
}

function FormHeaderDescription({children}: FormHeaderProps) {
    const styles = useThemeStyles();

    return <Text style={styles.textSupporting}>{children}</Text>;
}

const FormHeader = Object.assign(FormHeaderRoot, {
    Title: FormHeaderTitle,
    Description: FormHeaderDescription,
});

export default FormHeader;
export type {FormHeaderProps};

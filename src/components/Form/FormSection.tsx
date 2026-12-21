/**
 * A titled group of form fields, like "Address" in Profile > Personal details. A divider line above the title separates
 * the section from the fields before it, so the first section of a form leaves it out. All gaps come from the
 * `formSpacing` values.
 *
 * @example
 * ```tsx
 * <FormSection>
 *     <FormSection.Title>{translate('privatePersonalDetails.basicDetails')}</FormSection.Title>
 *     <FormFields>...</FormFields>
 * </FormSection>
 * <FormSection>
 *     <FormSection.Divider />
 *     <FormSection.Title>{translate('privatePersonalDetails.address')}</FormSection.Title>
 *     <FormFields>...</FormFields>
 * </FormSection>
 * ```
 */
import Text from '@components/Text';

import useThemeStyles from '@hooks/useThemeStyles';

import formSpacingStyles from '@styles/formSpacingStyles';

import CONST from '@src/CONST';

import type {ReactNode} from 'react';

import React from 'react';
import {View} from 'react-native';

type FormSectionProps = {
    children: ReactNode;
};

/** Keeps the divider, title and fields together, so a section rendered conditionally appears or disappears as one piece */
function FormSectionRoot({children}: FormSectionProps) {
    return <View>{children}</View>;
}

function FormSectionDivider() {
    const styles = useThemeStyles();

    // The form's own padding already insets the fields, so the line spans their width instead of adding its side inset
    return <View style={[styles.dividerLine, styles.mh0, formSpacingStyles.sectionDivider]} />;
}

function FormSectionTitle({children}: FormSectionProps) {
    return (
        <Text
            variant="labelStrong"
            style={formSpacingStyles.sectionLabel}
            accessibilityRole={CONST.ROLE.HEADER}
            aria-level={3}
        >
            {children}
        </Text>
    );
}

const FormSection = Object.assign(FormSectionRoot, {
    Divider: FormSectionDivider,
    Title: FormSectionTitle,
});

export default FormSection;

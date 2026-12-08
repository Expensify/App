/**
 * A titled group of form fields, like "Address" in Profile > Personal details. A divider line above the title separates
 * the section from the fields before it, and the fields inside are laid out like `FormFields`. All gaps come from the
 * `formSpacing` values.
 *
 * @example
 * ```tsx
 * <FormSection title={translate('privatePersonalDetails.basicDetails')} shouldShowDivider={false}>
 *     <InputWrapper ... />
 * </FormSection>
 * <FormSection title={translate('privatePersonalDetails.address')}>
 *     <InputWrapper ... />
 * </FormSection>
 * ```
 */
import Divider from '@components/Divider';
import Text from '@components/Text';

import useThemeStyles from '@hooks/useThemeStyles';

import {formSpacingStyles} from '@styles/formSpacing';

import CONST from '@src/CONST';

import type {ReactNode} from 'react';

import React from 'react';
import {View} from 'react-native';

import FormFields from './FormFields';

type FormSectionProps = {
    /** Label shown above the section's fields */
    title: string;

    /** The section's fields, spaced like the children of `FormFields` */
    children: ReactNode;

    /**
     * Pass false for the first section of a form, which has no fields above it to separate from. A prop rather than a
     * divider element, so a section rendered conditionally always carries its own divider and callers don't have to
     * order the divider, title and fields themselves. Defaults to true
     */
    shouldShowDivider?: boolean;
};

function FormSection({title, children, shouldShowDivider = true}: FormSectionProps) {
    const styles = useThemeStyles();

    return (
        <View>
            {/* The form's own padding already insets the fields, so the line spans their width instead of adding its side inset */}
            {shouldShowDivider && <Divider style={[styles.mh0, formSpacingStyles.sectionDivider]} />}
            <Text
                variant="labelStrong"
                style={formSpacingStyles.sectionLabel}
                accessibilityRole={CONST.ROLE.HEADER}
            >
                {title}
            </Text>
            <FormFields>{children}</FormFields>
        </View>
    );
}

export default FormSection;
export type {FormSectionProps};

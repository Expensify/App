/**
 * Vertical spacing tokens for forms. `FormHeader` and `FormFields` read them, so a form lays out its header and
 * fields without writing margin helpers, and a design change to form rhythm happens in this one file.
 */
import spacing from './utils/spacing';

// Placeholder values that keep today's most common gaps, pending design sign-off.
const formSpacingStyles = {
    fieldGap: spacing.gap4,
    titleToDescriptionGap: spacing.gap3,
    headerToFieldsGap: spacing.mb5,
} as const;

const formSpacing = {
    fieldGap: formSpacingStyles.fieldGap.gap,
    titleToDescriptionGap: formSpacingStyles.titleToDescriptionGap.gap,
    headerToFieldsGap: formSpacingStyles.headerToFieldsGap.marginBottom,
    // The `mt5` FormWrapper puts above the submit button. FormWrapper does not read this token yet.
    fieldsToSubmitGap: spacing.mt5.marginTop,
} as const satisfies Record<string, number>;

export default formSpacing;
export {formSpacingStyles};

/**
 * Vertical spacing for forms, agreed with design in https://github.com/Expensify/App/issues/109125. The numbers are the
 * single source of truth, and the shared form components (`FormHeader`, `FormFields`, `FormSection`) read the styles
 * derived from them, so a form doesn't write margin helpers and a change to the form rhythm happens in this one file.
 */

const formSpacing = {
    /** Between fields, where a field and its hint count as one, and between rows like Country with a chevron */
    fieldGap: 16,

    /** From a field to the hint or error message under it. The field components read it, not the forms */
    hintGap: 8,

    /** From a form title to the description under it */
    titleToDescriptionGap: 12,

    /** From the title, or the description when there is one, to the first field */
    headerToFieldsGap: 24,

    /** Above the divider line that opens a section */
    sectionDividerTop: 12,

    /** From the divider line to the section label */
    sectionDividerToLabelGap: 16,

    /** From a section label to its first field */
    sectionLabelToFieldsGap: 8,

    /** Above the submit button. A short form pins the button to the bottom, so this only shows when the fields push it down */
    fieldsToSubmitGap: 16,

    /** From the step progress bar of a multi-step flow to the form title */
    progressBarToTitleGap: 12,
} as const satisfies Record<string, number>;

const formSpacingStyles = {
    fieldGap: {gap: formSpacing.fieldGap},
    header: {gap: formSpacing.titleToDescriptionGap, marginBottom: formSpacing.headerToFieldsGap},
    sectionDivider: {marginTop: formSpacing.sectionDividerTop, marginBottom: formSpacing.sectionDividerToLabelGap},
    sectionLabel: {marginBottom: formSpacing.sectionLabelToFieldsGap},
    submitButton: {marginTop: formSpacing.fieldsToSubmitGap},
    progressBar: {marginBottom: formSpacing.progressBarToTitleGap},
} as const;

export default formSpacing;
export {formSpacingStyles};

/**
 * Vertical spacing for forms, agreed with design in https://github.com/Expensify/App/issues/109125. The numbers are the
 * single source of truth. The shared form components (`FormHeader`, `FormFields`, `FormSection`) and the field components
 * that render their own message (`BaseTextInput`, `BasePicker`, `DropdownFieldRow`) read the styles derived from them, so a
 * form doesn't write margin helpers and a change to the form rhythm happens in this one file.
 */

const formSpacing = {
    /** Between fields, where a field and its hint count as one */
    fieldGap: 16,

    /**
     * How far a push row, like Country with a chevron, reaches into the field gap above and below it. The row pads its text
     * by 12px, so without this its text sits 28px from the field next to it and two rows in a row sit 40px apart
     */
    pushRowOverlap: 8,

    /**
     * From a field to the hint or error message under it. Text inputs, pickers and dropdown fields place their own message,
     * so a field and its message end where the text ends and the next field follows after `fieldGap`
     */
    fieldMessageGap: 8,

    /** From a form title to the description under it */
    titleToDescriptionGap: 12,

    /** From the title, or the description when there is one, to the first field */
    headerToFieldsGap: 24,

    /** Above and below the divider line that opens a section */
    sectionDividerGap: 12,

    /** From the space under the divider line to the section label, so the label sits 28px under the line */
    sectionLabelTop: 16,

    /** From a section label to its first field */
    sectionLabelToFieldsGap: 16,

    /** Above the submit button. A short form pins the button to the bottom, so this only shows when the fields push it down */
    fieldsToSubmitGap: 16,

    /** From the step progress bar of a multi-step flow to the form title */
    progressBarToTitleGap: 24,
} as const satisfies Record<string, number>;

const formSpacingStyles = {
    fieldGap: {gap: formSpacing.fieldGap},
    pushRow: {marginVertical: -formSpacing.pushRowOverlap},
    fieldMessage: {marginTop: formSpacing.fieldMessageGap, marginBottom: 0},
    header: {gap: formSpacing.titleToDescriptionGap, marginBottom: formSpacing.headerToFieldsGap},
    // A section is a chunk, so the field gap separates it from the fields above before the divider's own gap starts.
    // The first section has no divider and its label starts at the top, so the label's top gap also goes on the divider
    sectionDivider: {
        marginTop: formSpacing.fieldGap + formSpacing.sectionDividerGap,
        marginBottom: formSpacing.sectionDividerGap + formSpacing.sectionLabelTop,
    },
    sectionLabel: {marginBottom: formSpacing.sectionLabelToFieldsGap},
    submitButton: {marginTop: formSpacing.fieldsToSubmitGap},
    progressBar: {marginBottom: formSpacing.progressBarToTitleGap},
} as const;

export default formSpacingStyles;

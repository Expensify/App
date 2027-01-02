# Creating and Using Forms

This document lists specific guidelines for using our Form component and general forms guidelines.

## General Form UI/UX

### Inputs
Any form input needs to be wrapped in [InputWrapper](https://github.com/Expensify/App/blob/029d009731dcd3c44cd1321672b9672ef0d3d7d9/src/components/Form/InputWrapper.js) and passed as `InputComponent` property, additionally, it's necessary to pass an unique `inputID`. All other props of the input can be passed as `InputWrapper` props.

```jsx
<InputWrapper
    // `InputWrapper` required props
    InputComponent={TextInput}
    inputID={INPUT_IDS.UNIQUE_INPUT_ID}
    // `TextInput` specific props
    placeholder="Text input placeholder"
    label="Text input label"
    shouldSaveDraft
/>
```

### Checkbox Inputs

When using `CheckboxWithLabel` in a form, it should be wrapped with `InputWrapper` just like other form inputs. The `CheckboxWithLabel` component automatically handles controlled/uncontrolled behavior when used with `FormProvider`:

- When used within a `FormProvider`, the `value` prop is automatically provided by `InputWrapper`, making the checkbox a controlled component
- The checkbox will always synchronize with the form's state, ensuring the visual state matches the actual form value
- This prevents issues where the checkbox state could diverge from the form state during validation or state updates

```jsx
<InputWrapper
    InputComponent={CheckboxWithLabel}
    inputID={INPUT_IDS.ACCEPT_TERMS}
    label="I accept the Terms of Service"
/>
```

> [!NOTE]
> The `CheckboxWithLabel` component prioritizes the `value` prop (provided by `FormProvider`) over internal state when the `value` prop is defined. This ensures proper synchronization between the checkbox's visual state and the form's actual state, preventing scenarios where a checkbox might appear unchecked even though the form state indicates it should be checked.

### Labels, Placeholders, & Hints

Labels are required for each input and should clearly mark the field. Optional text may appear below a field when a hint, suggestion, or context feels necessary. If validation fails on such a field, its error should clearly explain why without relying on the hint. Inline errors should always replace the microcopy hints. Placeholders should not be used as it’s customary for labels to appear inside form fields and animate them above the field when focused.

![hint](https://user-images.githubusercontent.com/22219519/156266779-72deaf42-832c-453c-a5c2-1b2073b8b3b7.png)

Labels and hints are enabled by passing the appropriate props to each input:

```jsx
<InputWrapper
    InputComponent={TextInput}
    label="Value"
    hint="Hint text goes here"
/>
```

### Native Keyboards

We should always set people up for success on native platforms by enabling the best keyboard for the type of input we’re asking them to provide. See [inputMode](https://reactnative.dev/docs/textinput#inputmode) in the React Native documentation.

We have a list of input modes [defined](https://github.com/Expensify/App/blob/9418b870515102631ea2156b5ea253ee05a98ff1/src/CONST.js#L765-L774) and should be used like so:

```jsx
<InputWrapper
    InputComponent={TextInput}
    inputMode={CONST.INPUT_MODE.NUMERIC}
/>
```

We also have [keyboardType](https://github.com/Expensify/App/blob/9418b870515102631ea2156b5ea253ee05a98ff1/src/CONST.js#L760-L763) and should be used for specific use cases when there is no `inputMode` equivalent of the value exist, and should be used like so:

```jsx
<InputWrapper
    InputComponent={TextInput}
    keyboardType={CONST.KEYBOARD_TYPE.ASCII_CAPABLE}
/>
```


### Autofill Behavior

Forms should autofill information whenever possible i.e. they should work with browsers and password managers auto-complete features.

As a best practice, we should avoid asking for information we can get via other means e.g. asking for City, State, and Zip if we can use Google Places to gather information with the least amount of hassle to the user.

Browsers use the name prop to autofill information into the input. Here's a [reference](https://developers.google.com/web/fundamentals/design-and-ux/input/forms#recommended_input_name_and_autocomplete_attribute_values) for available values for the name prop.

```jsx
<InputWrapper
    InputComponent={TextInput}
    name="fname"
/>
```

### Focus and Tab Behavior

All forms should define an order in which the inputs should be filled out, and using tab / shift + tab to navigate through the form should traverse the inputs in that order/reversed order, respectively. In most cases, this can be achieved by composition, i.e. rendering the components in the correct order. If we come across a situation where composition is not enough, we can:

1. Create a local tab index state
2. Assign a tab index to each form input
3. Add an event listener to the page/component we are creating and update the tab index state on tab/shift + tab key press
4. Set focus to the input with that tab index.

Additionally, pressing the enter key on any focused field should submit the form.

Note: This doesn't apply to the multiline fields. To keep the browser behavior consistent, pressing enter on the multiline should not be intercepted. It should follow the default browser behavior (such as adding a newline).

### Modifying User Input on Change

User input that may include optional characters (e.g. (, ), - in a phone number) should never be restricted on input, nor be modified or formatted on blur. This type of input jacking is disconcerting and makes things feel broken.

Instead, we will format and clean the user input internally before using the value (e.g. making an API request where the user will never see this transformation happen). Additionally, users should always be able to copy/paste whatever characters they want into fields.

To give a slightly more detailed example of how this would work with phone numbers, we should:

1. Allow any character to be entered in the field.
2. On blur, strip all non-number characters (with the exception of + if the API accepts it) and validate the result against the E.164 regex pattern we use for a valid phone. This change is internal and the user should not see any changes. This should be done in the validate callback passed as a prop to Form.
3. On submit, repeat validation and submit with the clean value.

### Form Drafts

Form inputs will NOT store draft values by default. This is to avoid accidentally storing any sensitive information like passwords, SSN or bank account information. We need to explicitly tell each form input to save draft values by passing the `shouldSaveDraft` prop to the input. Saving draft values is highly desirable and we should always try to save draft values. This way when a user continues a given flow they can easily pick up right where they left off if they accidentally exited a flow. Inputs with saved draft values [will be cleared when a user logs out](https://github.com/Expensify/App/blob/aa1f0f34eeba5d761657168255a1ae9aebdbd95e/src/libs/actions/SignInRedirect.js#L52) (like most data). Additionally, we should clear draft data once the form is successfully submitted by calling `Onyx.set(ONYXKEY.FORM_ID, null)` in the onSubmit callback passed to Form.

```jsx
<InputWrapper
    shouldSaveDraft
/>
```

### Stored Settings

A form keeps the first `defaultValue` it gets. When a form edits a stored setting, that value can arrive or change after the form has opened, for example on a new device or when another admin changes it. Pressing Save would then replace the real setting with the old value.

Pass `shouldFollowStoredValue` to the input when its `defaultValue` is a stored setting. The input then shows a new stored value until the user edits it. In `onSubmit`, send nothing when the value is still the stored one:

```jsx
<FormProvider
    onSubmit={({name}) => {
        if (name !== policy?.name) {
            updateName(name);
        }
        Navigation.goBack();
    }}
>
    <InputWrapper
        InputComponent={TextInput}
        inputID={INPUT_IDS.NAME}
        defaultValue={policy?.name}
        shouldFollowStoredValue
    />
</FormProvider>
```

- Inputs with a `value` or `shouldSaveDraft` ignore the prop.
- `onValueChange` is only called for the user's own edits on these inputs, not for a new stored value.
- When a page keeps a setting in its own state, store only what the user changed (`const isEnabled = editedIsEnabled ?? storedIsEnabled`) instead of copying the stored value into the state.

## Form Validation and Error handling

### Validate on Blur, on Change and Submit

Each individual form field that requires validation will have its own validate test defined. When the form field loses focus (blur) we will run that validate test and show feedback. A blur on one field will not cause other fields to validate or show errors unless they have already been blurred.

Once a user has “touched” an input, i.e. blurred the input, we will also start validating that input on change when the user goes back to editing it.

All form fields will additionally be validated when the form is submitted. Although we are validating on blur this additional step is necessary to cover edge cases where forms are auto-filled or when a form is submitted by pressing enter (i.e. there will be only a ‘submit’ event and no ‘blur’ event to hook into).

The Form component takes care of validation internally and the only requirement is that we pass a validate callback prop. The validate callback takes in the input values as argument and should return an object with shape `{[inputID]: errorMessage}`.

Here's an example for a form that has two inputs, `routingNumber` and `accountNumber`:

```js
function validate(values) {
    const errors = {};
    if (!values.routingNumber) {
        errors.routingNumber = CONST.ERRORS.ROUTING_NUMBER;
    }
    if (!values.accountNumber) {
        errors.accountNumber = CONST.ERRORS.ACCOUNT_NUMBER;
    }
    return errors;
}
```

When more than one method is used to validate the value, the `addErrorMessage` function from `ErrorUtils` should be used. Here's an example for a form with a field with multiple validators for `firstName` input:

```js
function validate(values) {
        let errors = {};

        if (!ValidationUtils.isValidDisplayName(values.firstName)) {
            errors = ErrorUtils.addErrorMessage(errors, 'firstName', 'personalDetails.error.hasInvalidCharacter');
        }

        if (ValidationUtils.doesContainReservedWord(values.firstName, CONST.DISPLAY_NAME.RESERVED_NAMES)) {
            errors = ErrorUtils.addErrorMessage(errors, 'firstName', 'personalDetails.error.containsReservedWord');
        }

        if (!ValidationUtils.isValidDisplayName(values.lastName)) {
            errors.lastName = 'personalDetails.error.hasInvalidCharacter';
        }

        return errors;
    }
```

For a working example, check [Form story](https://github.com/Expensify/App/blob/aa1f0f34eeba5d761657168255a1ae9aebdbd95e/src/stories/Form.stories.js#L63-L72)

### Character Limits

If a field has a character limit, we should give that field a max limit. This is done by passing the character limit validation in the validate function. Our general guidelines for character limits are 100 characters for titles/names and 500 characters for supporting/description messages. If a field has a specific need for a different limit, that is fine. Otherwise, please follow the guidelines for consistency.

Here's an example for a form that has one input `name`, and has character limit of 100:

```js
function validate(values) {
    const errors = {};
    if (values.name.length > 100) {
        ErrorUtils.addErrorMessage(errors, 'name', translate('common.error.characterLimitExceedCounter', values.name.length, 100));
    }
    return errors;
}
```

> [!NOTE]
>  We shouldn't place a max limit on a field if the entered value can be formatted. eg: Phone number.
> The phone number can be formatted in different ways.
> 
> - 2109400803
> - +12109400803
> - (210)-940-0803

> [!NOTE]
>  If we want to count number of Unicode code points instead of the number of UTF-16 code units, we should use the spread syntax.
> Example - `[...newCategoryName].length`

### Highlight Fields and Inline Errors

Individual form fields should be highlighted with a red error outline and present supporting inline error text below the field. Error text will be required for all required fields and optional fields that require validation. This will keep our error handling consistent and ensure we put in a good effort to help the user fix the problem by providing more information than less.

![error](https://user-images.githubusercontent.com/22219519/156267035-af40fe93-da27-4e16-bc55-b7cd40b0f1f2.png)

### Multiple Types of Errors for Individual Fields

Individual fields should support multiple messages depending on validation e.g. a date could be badly formatted or outside of an allowable range. We should not only say “Please enter a valid date” and instead always tell the user why something is failing if we can. The Form component supports an infinite number of possible error messages per field and they are displayed simultaneously if multiple validations fail.

### Form Alerts

When any form field fails to validate in addition to the inline error below a field, an error message will also appear inline above the submit button indicating that some fields need to be fixed. A “fix the errors” link will scroll the user to the first input that needs attention and focus on it (putting the cursor at the end of the existing value). By default, on form submit and when tapping the “fix the errors” link we should scroll the user to the first field that needs their attention.

![form-alert](https://user-images.githubusercontent.com/22219519/156267105-861fbe81-32cc-479d-8eff-3760bd0585b1.png)

### Handling Server Errors

Server errors related to form submission should appear in the Form Alert above the submit button. They should not appear in growls or other kinds of alerts. Additionally, as best practice moving forward server errors should never solely do the work that frontend validation can also do. This means that any error that can be validated in the frontend should be validated in the frontend and backend.

Note: This is not meant to suggest that we should avoid validating in the backend if the frontend already validates.

Note: There are edge cases where some server errors will inevitably relate to specific fields in a form with other fields unrelated to that error. We had trouble coming to a consensus on exactly how this edge case should be handled (e.g. show inline error, clear on blur, etc). For now, we will show the server error in the form alert and not inline (so the “fix the errors” link will not be present). In those cases, we will still attempt to inform the user which field needs attention, but not highlight the input or display an error below the input. We will be on the lookout for our first validation in the server that could benefit from being tied to a specific field and try to come up with a unified solution for all errors.

## Form Submission
### Submit Button Disabling

Submit buttons shall not be disabled or blocked from being pressed in most cases. We will allow the user to submit a form and point them in the right direction if anything needs their attention.

The only time we won’t allow a user to press the submit button is when we have submitted the form and are waiting for a response (e.g. from the API). In this case, we will show a loading indicator and additional taps on the submit button will have no effect. This is handled by the Form component and will also ensure that a form cannot be submitted multiple times.

## Using Form

The example below shows how to use [FormProvider](https://github.com/Expensify/App/blob/029d009731dcd3c44cd1321672b9672ef0d3d7d9/src/components/Form/FormProvider.js) and [InputWrapper](https://github.com/Expensify/App/blob/029d009731dcd3c44cd1321672b9672ef0d3d7d9/src/components/Form/InputWrapper.js) in our app. You can also refer to [Form.stories.js](https://github.com/Expensify/App/blob/c5a84e5b4c0b8536eed2214298a565e5237a27ca/src/stories/Form.stories.js) for more examples.

```jsx
function validate(values) {
    const errors = {};
    if (!values.routingNumber) {
        errors.routingNumber = 'Please enter a routing number';
    }
    if (!values.accountNumber) {
        errors.accountNumber = 'Please enter an account number';
    }
    return errors;
}

function onSubmit(values) {
    setTimeout(() => {
        alert(`Form submitted!`);
        FormActions.setIsLoading('TestForm', false);
    }, 1000);
}

<FormProvider
    formID="testForm"
    submitButtonText="Submit"
    validate={this.validate}
    onSubmit={this.onSubmit}
>
    // Wrapping InputWrapper in a View to show that Form inputs can be nested in other components
    <View>
        <InputWrapper
            InputComponent={TextInput}
            label="Routing number"
            inputID={INPUT_IDS.ROUTING_NUMBER}
            maxLength={8}
            shouldSaveDraft
        />
    </View>
    <InputWrapper
        InputComponent={TextInput}
        label="Account number"
        inputID={INPUT_IDS.ACCOUNT_NUMBER}
        containerStyles={[styles.mt4]}
    />
</FormProvider>
```

`FormProvider` also works with inputs nested in a custom component, e.g. [AddressForm](https://github.com/Expensify/App/blob/86579225ff30b21dea507347735259637a2df461/src/pages/ReimbursementAccount/AddressForm.js). The only exception is that the nested component shouldn't be wrapped around any HoC and all inputs in the component needs to be wrapped with `InputWrapper`.

```jsx
const BankAccountForm = () => (
    <>
        <View>
            <InputWrapper
                InputComponent={TextInput}
                label="Routing number"
                inputID={INPUT_IDS.ROUTING_NUMBER}
                maxLength={8}
                shouldSaveDraft
            />
        </View>
        <InputWrapper
            InputComponent={TextInput}
            label="Account number"
            inputID={INPUT_IDS.ACCOUNT_NUMBER}
            containerStyles={[styles.mt4]}
        />
    </>
);

// ...
<FormProvider
    formID="testForm"
    submitButtonText="Submit"
    validate={this.validate}
    onSubmit={this.onSubmit}
>
    <BankAccountForm />
</FormProvider>
```

### Props provided to Form inputs

The following prop is available to form inputs:

- inputID: An unique identifier for the input.
- shouldSaveDraft: Saves a draft of the input value.
- defaultValue: The initial value of the input.
- shouldFollowStoredValue: Shows a `defaultValue` that arrives or changes after the form has opened, until the user edits the input. See [Stored Settings](#stored-settings).
- value: The value to show for the input.
- onValueChange: A callback that is called when the input's value changes.

InputWrapper component will automatically provide the following props to any input with the inputID prop.

- ref: A React ref that must be attached to the input.
- value: The input value.
- errorText: The translated error text that is returned by validate for that specific input.
- onBlur: An onBlur handler that calls validate.
- onTouched: An onTouched handler that marks the input as touched.
- onInputChange: An onChange handler that saves draft values and calls validate for that input (inputA). Passing an inputID as a second param allows inputA to manipulate the input value of the provided inputID (inputB). Passing `false` as a third param reports a change that the input made by itself, which doesn't count as an edit by the user.
- onFocus: An onFocus handler that marks the input as focused.

### Dropdown rows

A field answered by picking from a list can be drawn as a dropdown row: a bordered box like a text input, whose options open in a container anchored to the row (a popover on wide layouts, a bottom sheet on narrow ones). The user stays on the form the whole time.

Use a dropdown row when:

- The options are a plain list the user picks one or several values from (a choice, a country, a state, a currency).
- The field sits among other inputs on a form page, and leaving the page for one answer would be disruptive.

Use a push row (`PushRowWithModal`, `ValuePicker`, or a `MenuItemWithTopDescription` that navigates to its own page) when:

- Picking the value needs more than a list: extra inputs, several steps, or its own validation.
- The field already has a route of its own that other screens link to.

The ready-made inputs live in `src/components` and work with `InputWrapper`:

| Component | Answer |
|---|---|
| `DropdownChoiceAdapter` | One option from `items` |
| `MultiChoiceDropdownAdapter` | Several options from `items`, applied together with the Apply button. Needs `valueType="stringList"` |
| `CurrencyDropdownAdapter` | A currency code from the searchable currency list |

```tsx
import DropdownChoiceAdapter from '@components/FormDropdownField/DropdownChoiceAdapter';

<InputWrapper
    InputComponent={DropdownChoiceAdapter}
    inputID={INPUT_IDS.ACCOUNT_TYPE}
    label={translate('myForm.accountType')}
    title={translate('myForm.selectAccountType')}
    items={[
        {value: 'CHECKING', label: translate('myForm.checking')},
        {value: 'SAVINGS', label: translate('myForm.savings')},
    ]}
    sentryLabel={CONST.SENTRY_LABEL.MY_FORM.ACCOUNT_TYPE}
    backButtonSentryLabel={CONST.SENTRY_LABEL.MY_FORM.ACCOUNT_TYPE_BACK}
/>
```

- `label` is the name shown in the row, and `title` is the heading of the list once it opens.
- Each form passes its own Sentry labels: `sentryLabel` for the row, `backButtonSentryLabel` for the back button in the header of the anchored list and of the full-page fallback, and `applyButtonSentryLabel` for the Apply button of `MultiChoiceDropdownAdapter`. Add them to `CONST.SENTRY_LABEL` as described in [SENTRY_LABEL.md](SENTRY_LABEL.md).
- An option can set `searchValue` to be found by text other than its label, e.g. a country by its ISO code.

#### Full-page fallback

A form field has no page of its own to navigate to, so the row opens its list on a full page (`FormDropdownFullPageList`, a right-docked modal) in two cases:

- There is no room for the anchored container on either side of the row.
- The row is rendered inside a modal. The anchored container draws below every modal, so it would open hidden behind it. The row detects this through `ModalContext`, which `BaseModal` provides to its children, so no prop is needed.

#### Building a dropdown row for another list

For a list the ready-made inputs do not cover, use `FormDropdownField` directly. It renders the row and the full-page fallback, and takes the list twice: `renderDropdown` for the anchored container and `renderFullPageList` for the full page. `CurrencyDropdownAdapter` is a short example to copy.

A new input built on it has to:

- Accept the `ref` that `InputWrapper` passes and forward it as `rowRef`, so `FormProvider` can scroll to the row and focus it.
- Pass `onBlur`, `forwardedFSClass`, `sentryLabel` and `backButtonSentryLabel` through to `FormDropdownField`. `DropdownRowInputProps` holds the props every dropdown row input takes from its form.
- In `renderDropdown`, spread the given props (anchor position, alignment, size and `onClose`) into the list's popover, which closes through that `onClose` after a pick or Apply. Pass `forwardedFSClass` to that list as well, because its container renders outside the row and is not masked with it.
- In `renderFullPageList`, call `onClose` after a pick or Apply. A list that keeps unapplied picks can reset them when `isVisible` changes.
- Take its Sentry labels with `DropdownRowSentryLabelProps`.

## Vertical Spacing in Forms

Use `FormHeader`, `FormSection` and `FormFields` for the vertical spacing in a form instead of margin helpers like `mb4` or `mb6` on each field. The values live in `src/styles/formSpacingStyles.ts`, so every form that uses these components keeps the same rhythm and a design change happens in one file. Forms move to them one area at a time (see https://github.com/Expensify/App/issues/109125), so forms that don't use them yet keep their own margins.

| Element | Spacing |
|---|---|
| Between fields | 16px |
| Push row, like Country with a chevron, to the field next to it | 8px to the row's edge, its text sits 20px away |
| Hint or error under a field | 8px |
| Title to description | 12px |
| Title or description to the first field | 24px |
| Help link under the fields, like "How do we protect your data?" | 16px |
| Section | 16px under the last field, then 12px above and below a divider line (28px from the field to the line), then 16px to the label (28px from the line), 16px from the label to the first field (8px under the label, then 8px around the field) |
| Above the submit button | 16px when the fields push it down |
| Step progress bar to the title | 24px |

- `FormHeader` lays out a title and an optional description and leaves the gap before the first field.
- `FormFields` puts the field gap between its children.
- `FormSection` is a titled group of fields: `FormSection.Divider`, `FormSection.Title` and the fields in `FormFields`. Leave `FormSection.Divider` out of the first section, which has nothing above it to separate.
- Use the `hint` prop of `TextInput` for a hint under a field. The field places the hint, so the form doesn't set any spacing for it.
- `DatePicker` ships with its own vertical margin, so pass `wrapperStyle={styles.mv0}` to a `DatePicker` inside `FormFields`.
- Pass `formSpacingStyles.submitButton` to `FormProvider`'s `submitButtonStyles` for the gap above the submit button.

### Migrating a form

- Move the title and description into `FormHeader` and drop their `mb3`/`mb5`/`mb6`. `FormHeader` draws the big title that step-by-step flows use, so only move a title that already has that style (`textHeadlineLineHeightXXL`). A form with a smaller title or only an intro sentence keeps it as it is, because design doesn't want existing title styles changed.
- Move the fields into `FormFields`, inside a `FormSection` when the form has sections, and drop `mb4`/`mt4`/`mt5`/`mv2` on the fields and their wrapper views. Give each `DatePicker` `wrapperStyle={styles.mv0}`.
- Give each field at most one wrapper view (`FSClassView`, `FormPushRow`). Wrap a push row in `FormPushRow`, so the row's own padding doesn't add to the field gap, and pass it `forwardedFSClass` when the row shows sensitive data. Never wrap several fields in one view, because `FormFields` only spaces its direct children. An input that renders several sibling views, like `AddressSearch`, needs its own wrapper.
- A component that renders several fields uses `FormFields` as its root and sets no margins on its parts. Inside another `FormFields` it counts as one child, so the gap stays the same inside and around it.
- `{condition && <Field />}` is fine, but a child component that renders an empty view adds a gap.
- Keep FullStory masking on sensitive fields: `FSClassView`, `forwardedFSClass` or a sensitive `autoComplete`.
- Put a help link under the fields as the last child of `FormFields` and drop its `mt4`/`mt6`, so it sits 16px under the last field like another field would.

```tsx
<FormProvider
    submitButtonStyles={formSpacingStyles.submitButton}
    ...
>
    <FormHeader>
        <FormHeader.Title>{translate('personalInfoStep.whatsYourLegalName')}</FormHeader.Title>
        <FormHeader.Description>{translate('personalInfoStep.legalNameSubtitle')}</FormHeader.Description>
    </FormHeader>
    <FormFields>
        <InputWrapper InputComponent={TextInput} inputID={INPUT_IDS.FIRST_NAME} ... />
        <InputWrapper InputComponent={TextInput} inputID={INPUT_IDS.LAST_NAME} ... />
    </FormFields>
</FormProvider>
```

A form with sections:

```tsx
<FormSection>
    <FormSection.Title>{translate('privatePersonalDetails.basicDetails')}</FormSection.Title>
    <FormFields>
        <InputWrapper ... />
    </FormFields>
</FormSection>
<FormSection>
    <FormSection.Divider />
    <FormSection.Title>{translate('privatePersonalDetails.address')}</FormSection.Title>
    <FormFields>
        <InputWrapper ... />
    </FormFields>
</FormSection>
```

## Dynamic Form Inputs

For forms whose fields are described by data rather than JSX, use the schema-driven renderer in [DYNAMIC_FORMS.md](DYNAMIC_FORMS.md).

It's possible to conditionally render inputs (or more complex components with multiple inputs) inside a form. For example, an IdentityForm might be nested as input for a Form component.
In order for Form to track the nested values properly, each field must have a unique identifier. It's not safe to use an index because adding or removing fields from the child Form component will not update these internal keys. Therefore, we will need to define keys and dynamically access the correlating child form data for validation/submission.

To generate these unique keys, use `Str.guid()`.

An example of this can be seen in the [ACHContractStep](https://github.com/Expensify/App/blob/f2973f88cfc0d36c0dbe285201d3ed5e12f29d87/src/pages/ReimbursementAccount/ACHContractStep.js), where each key is stored in an array in state, and IdentityForms are dynamically rendered based on which keys are present in the array.

### Keyboard Dismissal on Submit

By default, `FormProvider` waits for the keyboard to fully dismiss before calling `onSubmit`. This is controlled by the `keyboardSubmitBehavior` prop (defaults to `'dismiss-then-submit'`).

On some platforms, this default behavior causes visual glitches when the form's `onSubmit` triggers navigation (e.g. `Navigation.goBack()`), because `KeyboardAvoidingView` removes its keyboard offset before the screen finishes unmounting — making the submit button appear to float briefly.

The prop accepts three values:

| Value | Behavior | Best for |
|---|---|---|
| `'dismiss-then-submit'` | Waits for keyboard to fully dismiss, then calls `onSubmit` | Forms that stay on-screen after submission |
| `'submit-and-dismiss'` | Calls `onSubmit` immediately via `dismissKeyboardAndExecute` | iOS native / web forms that navigate on submit |
| `'submit-only'` | Calls `onSubmit` immediately, no keyboard dismissal | Android native forms that navigate on submit (navigation handles keyboard cleanup) |

Since the correct value is platform-specific, use a platform-specific constant file to export the appropriate value:

```
myFeature/keyboardSubmitBehavior/
├── index.ts           → 'submit-and-dismiss'  (web + iOS native)
└── index.android.ts   → 'submit-only'          (Android native)
```

```jsx
import KEYBOARD_SUBMIT_BEHAVIOR from './keyboardSubmitBehavior';

<FormProvider
    formID="myForm"
    onSubmit={onSubmit}
    keyboardSubmitBehavior={KEYBOARD_SUBMIT_BEHAVIOR}
>
    {/* form inputs */}
</FormProvider>
```

> [!NOTE]
> Only override `keyboardSubmitBehavior` on screens where `onSubmit` triggers navigation. For forms that stay on-screen after submission, keep the default (`'dismiss-then-submit'`) to avoid layout jumps.

### Reacting to form value changes (`FormValueWatcher`)

Sometimes a parent screen needs to react when a form value changes from outside the form — for example when an RHP picker writes to the Onyx draft via `setDraftValues` and the parent has to re-sync `FormProvider`'s internal state (clear `touched` flags, wipe local errors via `resetForm`, etc.).

Instead of adding a `useEffect` inside the parent (which can't see `FormProvider`'s `inputValues` directly), use the `FormValueWatcher` primitive together with `FormProvider`'s children render prop. It's a render-null component that fires `onValuesChange(current, previous)` whenever the `values` reference changes, and short-circuits when the reference is identical (no spurious fires).

```jsx
<FormProvider formID={ONYXKEYS.FORMS.MY_FORM} ref={formRef} /* ... */>
    {({inputValues}) => (
        <>
            <FormValueWatcher
                values={inputValues}
                onValuesChange={(current, previous) => {
                    if (current.type === previous.type) {
                        return;
                    }
                    formRef.current?.resetForm(current);
                }}
            />
            {/* ...InputWrappers... */}
        </>
    )}
</FormProvider>
```

Use it only when you genuinely need a cross-component reaction; for in-form logic, prefer `onValueChange` / `onInputChange` on the specific input.

### Safe Area Padding

Any `FormProvider.tsx` that has a button at the bottom. If the `<FormProvider>` is inside a `<ScreenWrapper>`, the bottom safe area inset is handled automatically (`includeSafeAreaPaddingBottom` needs to be set to `true`, but its the default).
If you have custom requirements and can't use `<ScreenWrapper includeSafeAreaPaddingBottom={true}>`, you can use the `useSafeAreaPaddings()` hook:

```jsx
const { paddingTop, paddingBottom, safeAreaPaddingBottomStyle } = useSafeAreaPaddings();

<View styles={[safeAreaPaddingBottomStyle, styles.pb5]}>
    <FormProvider>
        {...}
    </FormProvider>
</View>
```

### Handling nested Pickers in Form

In case there's a nested Picker in Form, we should pass the props below to Form, as needed:

#### Enable ScrollContext

Pass the `scrollContextEnabled` prop to enable scrolling up when Picker is pressed, making sure the Picker is always in view and doesn't get covered by virtual keyboards for example.

#### Enable Form to Scroll to the End

Pass the `shouldScrollToEnd` prop to automatically scroll to the bottom when the form is opened. Ensure that the scrolling stops at the appropriate limit so that the button remains visible above the keypad.

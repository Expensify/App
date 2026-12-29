import type {Rule} from 'eslint';

import {RuleTester} from 'eslint';

const rule = jest.requireActual<Rule.RuleModule>('../../eslint-plugin-local-rules/no-screen-autofocus');
const ruleTester = new RuleTester({languageOptions: {parserOptions: {ecmaFeatures: {jsx: true}}}});

ruleTester.run('no-screen-autofocus', rule, {
    valid: [
        // Given a screen that defers focus until navigation settles
        // When the input registers a callback ref
        // Then allow the ref because it leaves focus timing to the screen
        '<ScreenWrapper><TextInput ref={inputCallbackRef} /></ScreenWrapper>',

        // Given a field that should stay unfocused on entry
        // When the screen explicitly disables autofocus
        // Then allow the prop because false cannot trigger the keyboard
        '<ScreenWrapper><TextInput autoFocus={false} /></ScreenWrapper>',

        // Given a form that opens a date picker
        // When the picker requests focus through InputWrapper
        // Then allow it because the rule only covers text and address inputs
        '<ScreenWrapper><InputWrapper InputComponent={DatePicker} autoFocus /></ScreenWrapper>',

        // Given an editor hidden until the user starts editing
        // When the editing flag reveals the input
        // Then allow immediate focus so the user can start typing
        '<ScreenWrapper>{isEditing && <TextInput autoFocus />}</ScreenWrapper>',

        // Given a form that offers a custom value
        // When the user selects the branch that shows a text field
        // Then allow focus because the choice can happen after navigation
        '<ScreenWrapper>{isCustom ? <InputWrapper InputComponent={TextInput} autoFocus /> : null}</ScreenWrapper>',

        // Given a field inside a render prop
        // When a later choice reveals the field
        // Then keep allowing focus on that choice
        '<ScreenWrapper><AutoGrowHeightInputContainer>{() => isEditing && <TextInput autoFocus />}</AutoGrowHeightInputContainer></ScreenWrapper>',

        // Given an editor opened by a button
        // When the press handler creates the field
        // Then the field is outside the screen's initial render
        '<ScreenWrapper><Button onPress={() => openEditor(<TextInput autoFocus />)} /></ScreenWrapper>',

        // Given a reusable view outside ScreenWrapper
        // When its input requests focus on mount
        // Then allow it because the rule cannot infer a screen transition
        '<View><TextInput autoFocus /></View>',
    ],
    invalid: [
        // Given a text field visible as the screen opens
        // When it requests focus with the shorthand prop
        // Then report it because the keyboard can interrupt navigation
        {code: '<ScreenWrapper><TextInput autoFocus /></ScreenWrapper>', errors: [{messageId: 'immediateFocus'}]},

        // Given a form that wraps a text input
        // When the wrapper explicitly enables autofocus
        // Then report it because the form still focuses the field on entry
        {code: '<ScreenWrapper><FormProvider><InputWrapper autoFocus={true} InputComponent={TextInput} /></FormProvider></ScreenWrapper>', errors: [{messageId: 'immediateFocus'}]},

        // Given the workspace description field rendered by the container's child function
        // When the field requests immediate focus
        // Then report it because the container renders it on entry
        {
            code: '<ScreenWrapper><AutoGrowHeightInputContainer>{(height) => <InputWrapper InputComponent={TextInput} maxAutoGrowHeight={height} autoFocus />}</AutoGrowHeightInputContainer></ScreenWrapper>',
            errors: [{messageId: 'immediateFocus'}],
        },

        // Given the default report title field inside a fragment and offline feedback wrapper
        // When the child function returns the field with autofocus enabled
        // Then the extra wrappers must not hide it from the rule
        {
            code: '<ScreenWrapper><AutoGrowHeightInputContainer>{() => <><OfflineWithFeedback><InputWrapper InputComponent={TextInput} autoFocus /></OfflineWithFeedback></>}</AutoGrowHeightInputContainer></ScreenWrapper>',
            errors: [{messageId: 'immediateFocus'}],
        },

        // Given a screen that can open directly on the address field
        // When the focus condition depends on the selected field
        // Then report it because the condition can be true on mount
        {code: '<ScreenWrapper><InputWrapper InputComponent={AddressSearch} autoFocus={field === address} /></ScreenWrapper>', errors: [{messageId: 'immediateFocus'}]},
    ],
});

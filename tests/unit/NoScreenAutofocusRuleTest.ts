import type {Rule} from 'eslint';

import {RuleTester} from 'eslint';

const rule = jest.requireActual<Rule.RuleModule>('../../eslint-plugin-local-rules/no-screen-autofocus');
const ruleTester = new RuleTester({languageOptions: {parserOptions: {ecmaFeatures: {jsx: true}}}});

ruleTester.run('no-screen-autofocus', rule, {
    valid: [
        // Given a screen that delegates focus, the input can wait for navigation.
        '<ScreenWrapper><TextInput ref={inputCallbackRef} /></ScreenWrapper>',
        '<ScreenWrapper><TextInput autoFocus={false} /></ScreenWrapper>',
        '<ScreenWrapper><InputWrapper InputComponent={DatePicker} autoFocus /></ScreenWrapper>',
        // When an editor appears after a user action, immediate focus is intentional.
        '<ScreenWrapper>{isEditing && <TextInput autoFocus />}</ScreenWrapper>',
        '<ScreenWrapper>{isCustom ? <InputWrapper InputComponent={TextInput} autoFocus /> : null}</ScreenWrapper>',
        '<View><TextInput autoFocus /></View>',
    ],
    invalid: [
        // Then only fields that request immediate focus on screen entry should be reported.
        {code: '<ScreenWrapper><TextInput autoFocus /></ScreenWrapper>', errors: [{messageId: 'immediateFocus'}]},
        {code: '<ScreenWrapper><FormProvider><InputWrapper autoFocus={true} InputComponent={TextInput} /></FormProvider></ScreenWrapper>', errors: [{messageId: 'immediateFocus'}]},
        {code: '<ScreenWrapper><InputWrapper InputComponent={AddressSearch} autoFocus={field === address} /></ScreenWrapper>', errors: [{messageId: 'immediateFocus'}]},
    ],
});

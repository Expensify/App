import type {Rule} from 'eslint';

import {RuleTester} from 'eslint';
import {parser as tsParser} from 'typescript-eslint';

type LocalRuleModule = Rule.RuleModule & {
    name: string;
};

function isLocalRuleModule(ruleModule: unknown): ruleModule is LocalRuleModule {
    if (typeof ruleModule !== 'object' || ruleModule === null) {
        return false;
    }

    const ruleName: unknown = Reflect.get(ruleModule, 'name');
    const create: unknown = Reflect.get(ruleModule, 'create');
    const meta: unknown = Reflect.get(ruleModule, 'meta');

    return typeof ruleName === 'string' && typeof create === 'function' && typeof meta === 'object' && meta !== null;
}

const ruleModule: unknown = require('../../eslint-plugin-local-rules/no-modal-boolean-props');

if (!isLocalRuleModule(ruleModule)) {
    throw new TypeError('Expected no-modal-boolean-props to export an ESLint rule module.');
}

const ruleTester = new RuleTester({
    languageOptions: {
        ecmaVersion: 2022,
        sourceType: 'module',
        parser: tsParser,
    },
});

// The error names the prop, so the author sees which one to replace with composition.
const errors = [{messageId: 'modalBooleanProp', data: {prop: 'shouldShowIcon'}}];

describe('no-modal-boolean-props', () => {
    ruleTester.run(ruleModule.name, ruleModule, {
        valid: [
            // Given a boolean that does not multiply the variants of a modal
            // When the rule checks the type
            // Then nothing is reported, because composition could not replace it

            // The caller opens and closes the modal with it.
            'type FooProps = {isVisible: boolean};',
            'type FooProps = {isVisible?: boolean | undefined};',
            // The value can be turned off.
            'type FooProps = {iconFill?: string | false};',
            // Functions and data that contain a boolean.
            'type FooProps = {canClose: () => boolean; onToggle: (isOpen: boolean) => void};',
            'type FooProps = {onChange: (state: {isOpen: boolean}) => void};',
            'type FooProps = {items: Array<{isSelected: boolean}>; option: {isLoading: boolean}};',
            'type FooProps = {title: string} & WithResult<{isLoading: boolean}>;',
            'type FooProps = PropsWithChildren<{option: {isLoading: boolean}}>;',
            'type FooProps = Partial<{option: {isLoading: boolean}}>;',
            'type ItemsProps = Record<string, {isSelected: boolean}>;',
            // Types that are not props.
            'type OnToggle = (state: {isOpen: boolean}) => void;',
            'type ModalState = {isClosing: boolean};',
        ],
        invalid: [
            // Given a boolean prop in one of the ways a props type can declare it
            // When the rule checks the type
            // Then the prop is reported, because it doubles the variants of the modal
            {code: 'type FooProps = {shouldShowIcon: boolean};', errors},
            {code: 'type FooProps = {shouldShowIcon?: boolean | undefined};', errors},
            {code: 'type FooProps = {shouldShowIcon: boolean | null};', errors},
            {code: 'type FooProps = {shouldShowIcon?: true};', errors},
            {code: 'type FooProps = {shouldShowIcon?: false};', errors},
            {code: 'type FooProps = {shouldShowIcon?: true | null | undefined};', errors},
            {code: "type FooProps = {'shouldShowIcon': boolean};", errors},
            {code: 'type FooProps = ViewProps & {shouldShowIcon?: boolean};', errors},
            {code: 'type FooProps = {title: string} | {shouldShowIcon: boolean};', errors},
            {code: 'type FooProps = PropsWithChildren<{shouldShowIcon: boolean}>;', errors},
            {code: 'type FooProps = ViewProps & React.PropsWithChildren<{title: string} & {shouldShowIcon?: boolean}>;', errors},
            {code: 'type FooProps = ViewProps & Partial<{shouldShowIcon: boolean}>;', errors},
            {code: 'type FooProps = Readonly<PropsWithChildren<{shouldShowIcon: boolean}>>;', errors},
            {code: 'type FooProps = Required<{shouldShowIcon?: boolean}>;', errors},
            {code: "type FooProps = Omit<ViewProps & {shouldShowIcon: boolean}, 'style'>;", errors},
        ],
    });
});

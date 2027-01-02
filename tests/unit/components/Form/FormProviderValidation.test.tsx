import {act, render, screen} from '@testing-library/react-native';

import FormContext from '@components/Form/FormContext';
import type {FormProviderProps} from '@components/Form/FormProvider';
import FormProvider from '@components/Form/FormProvider';
import type * as IsTabbingToInputModule from '@components/Form/isTabbingToInput.web';
import type {FormInputErrors, InputComponentBaseProps} from '@components/Form/types';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';
import Text from '@components/Text';

import {markHadTabNavigation, resetForTests} from '@libs/hadTabNavigation';
import {isValidNameOnCard} from '@libs/ValidationUtils';
import Visibility from '@libs/Visibility';

import ONYXKEYS from '@src/ONYXKEYS';
import INPUT_IDS from '@src/types/form/ReimbursementAccountForm';

import type * as ReactNavigationNative from '@react-navigation/native';

import React, {useContext, useEffect} from 'react';
import {View} from 'react-native';
import Onyx from 'react-native-onyx';

import waitForBatchedUpdatesWithAct from '../../../utils/waitForBatchedUpdatesWithAct';

jest.mock('@components/Form/isTabbingToInput', () => jest.requireActual<typeof IsTabbingToInputModule>('@components/Form/isTabbingToInput.web'));

jest.mock('@hooks/useResponsiveLayout', () =>
    jest.fn(() => ({
        shouldUseNarrowLayout: false,
        isInNarrowPaneModal: false,
    })),
);

jest.mock('@react-navigation/native', () => {
    const actualNav = jest.requireActual<typeof ReactNavigationNative>('@react-navigation/native');
    return {
        ...actualNav,
        useIsFocused: () => true,
        useNavigation: () => ({navigate: jest.fn(), addListener: jest.fn(), goBack: jest.fn(), isFocused: () => true}),
        useFocusEffect: jest.fn(),
        usePreventRemove: jest.fn(),
    };
});

const FORM_ID = ONYXKEYS.FORMS.REIMBURSEMENT_ACCOUNT_FORM;
const STREET = INPUT_IDS.PERSONAL_INFO_STEP.STREET;
const PO_BOX_ERROR = 'A physical address is required. PO boxes and mail drops are not accepted.';
const CUSTOM_TAG_ERROR = 'Name on card cannot contain tags';
const PO_BOX_VALUE = 'po box 123';
const VALID_STREET = '123 Main St';
const HTML_TAG_VALUE = '<script>';

type CapturedHandlers = Pick<InputComponentBaseProps, 'onBlur' | 'onInputChange' | 'onTouched'>;

/**
 * A tiny consumer that registers a single input with the surrounding FormProvider and hands the
 * `onInputChange`, `onTouched` and `onBlur` callbacks it receives back to the test (and renders the resolved
 * `errorText`). Exposing them lets the test drive validation directly and — crucially — hold onto a
 * *stale* `onInputChange` reference captured before an error was committed, mirroring the async
 * address-selection flow.
 */
function CaptureInput({onCapture, inputID = STREET, shouldSetTouchedOnBlurOnly}: {onCapture: (handlers: CapturedHandlers) => void; inputID?: string; shouldSetTouchedOnBlurOnly?: boolean}) {
    const {registerInput} = useContext(FormContext);
    const registeredProps = registerInput(inputID, false, {shouldSetTouchedOnBlurOnly});
    const errorText = registeredProps.errorText ?? '';
    const {onBlur, onInputChange, onTouched} = registeredProps;
    useEffect(() => {
        onCapture({onBlur, onInputChange, onTouched});
    }, [onBlur, onCapture, onInputChange, onTouched]);
    return <Text testID={`${inputID}-error`}>{errorText}</Text>;
}

function renderForm(handlers: {current: CapturedHandlers | undefined}, formProviderProps: Partial<FormProviderProps<typeof FORM_ID>> = {}, shouldSetTouchedOnBlurOnly = false) {
    return render(
        <OnyxListItemProvider>
            <LocaleContextProvider>
                <FormProvider
                    formID={FORM_ID}
                    submitButtonText="Save"
                    onSubmit={jest.fn()}
                    validate={(values) => {
                        const errors: FormInputErrors<typeof FORM_ID> = {};
                        const street = values[STREET];
                        if (typeof street === 'string' && street.toLowerCase().includes('po box')) {
                            errors[STREET] = PO_BOX_ERROR;
                        }
                        if (typeof street === 'string' && !isValidNameOnCard(street)) {
                            errors[STREET] = CUSTOM_TAG_ERROR;
                        }
                        return errors;
                    }}
                    {...formProviderProps}
                >
                    <View>
                        <CaptureInput
                            shouldSetTouchedOnBlurOnly={shouldSetTouchedOnBlurOnly}
                            onCapture={(captured) => {
                                // eslint-disable-next-line no-param-reassign
                                handlers.current = captured;
                            }}
                        />
                    </View>
                </FormProvider>
            </LocaleContextProvider>
        </OnyxListItemProvider>,
    );
}

async function touchAndChange(handlers: {current: CapturedHandlers | undefined}, value: string) {
    await act(async () => {
        // The FormProvider `onTouched` handler only flags the field as touched and never reads the event.
        // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion
        handlers.current?.onTouched?.({} as Parameters<NonNullable<CapturedHandlers['onTouched']>>[0]);
    });
    await act(async () => {
        handlers.current?.onInputChange?.(value, STREET);
    });
}

describe('FormProvider validation', () => {
    afterEach(async () => {
        await act(async () => {
            await Onyx.clear();
        });
    });

    describe('web blur validation', () => {
        afterEach(() => {
            jest.useRealTimers();
            jest.restoreAllMocks();
            resetForTests();
        });

        async function blurInvalidInput(target: HTMLElement) {
            const handlers: {current: CapturedHandlers | undefined} = {current: undefined};
            jest.spyOn(Visibility, 'isVisible').mockReturnValue(true);
            jest.spyOn(Visibility, 'hasFocus').mockReturnValue(true);
            renderForm(handlers, {}, true);
            await waitForBatchedUpdatesWithAct();
            await act(async () => {
                handlers.current?.onInputChange?.(PO_BOX_VALUE, STREET);
            });
            expect(screen.getByTestId(`${STREET}-error`)).toHaveTextContent(/^$/);
            jest.useFakeTimers();
            const onBlur = handlers.current?.onBlur;
            if (!onBlur) {
                throw new Error('Missing blur handler');
            }
            Reflect.apply(onBlur, undefined, [{nativeEvent: new FocusEvent('blur', {relatedTarget: target})}]);
            act(() => {
                jest.advanceTimersByTime(0);
            });
        }

        it('shows the validation error on the next task when tabbing to another text field', async () => {
            // Given keyboard navigation with no pending pointer click
            markHadTabNavigation();

            // When the invalid field loses focus to the next text field
            await blurInvalidInput(document.createElement('textarea'));

            // Then the error is visible before the usual click delay expires
            expect(screen.getByTestId(`${STREET}-error`)).toHaveTextContent(PO_BOX_ERROR);
        });

        it.each(['pointer', 'checkbox'])('keeps the layout stable for a %s interaction', async (interaction) => {
            // Given either a pointer click into another field or keyboard navigation to a checkbox
            const target = document.createElement('input');
            if (interaction === 'checkbox') {
                target.type = 'checkbox';
                markHadTabNavigation();
            }

            // When the previous field loses focus
            await blurInvalidInput(target);

            // Then the error waits for the existing 200 ms click delay
            expect(screen.getByTestId(`${STREET}-error`)).toHaveTextContent(/^$/);
            act(() => {
                jest.advanceTimersByTime(200);
            });
            expect(screen.getByTestId(`${STREET}-error`)).toHaveTextContent(PO_BOX_ERROR);
        });
    });

    it('clears a touched error when a valid value is committed via a handler captured before the error was set', async () => {
        const handlers: {current: CapturedHandlers | undefined} = {current: undefined};
        renderForm(handlers);
        await waitForBatchedUpdatesWithAct();

        // 1. User types a PO box value. The field is not touched yet, so no error is displayed, but this
        //    render's `onInputChange` closes over the pre-error (empty) `errors` snapshot.
        await act(async () => {
            handlers.current?.onInputChange?.(PO_BOX_VALUE, STREET);
        });
        expect(screen.getByTestId(`${STREET}-error`)).toHaveTextContent('');

        // Snapshot the stale handler — this is the reference the async address selection would still hold.
        const staleOnInputChange = handlers.current?.onInputChange;

        // 2. The field is marked touched and re-validated against the PO box value, so the error appears.
        await touchAndChange(handlers, PO_BOX_VALUE);
        expect(screen.getByTestId(`${STREET}-error`)).toHaveTextContent(PO_BOX_ERROR);

        // 3. The async suggestion selection commits a valid street using the STALE handler captured in step 1.
        //    The error must clear even though that handler closed over the old (empty) `errors` snapshot.
        await act(async () => {
            staleOnInputChange?.(VALID_STREET, STREET);
        });
        expect(screen.getByTestId(`${STREET}-error`)).toHaveTextContent('');
    });

    it('overrides custom validation with the HTML error by default', async () => {
        const handlers: {current: CapturedHandlers | undefined} = {current: undefined};
        renderForm(handlers);
        await waitForBatchedUpdatesWithAct();

        await touchAndChange(handlers, HTML_TAG_VALUE);

        expect(screen.getByTestId(`${STREET}-error`)).toHaveTextContent('Invalid character');
    });

    it('preserves custom validation errors when shouldPreserveCustomValidationErrors is enabled', async () => {
        const handlers: {current: CapturedHandlers | undefined} = {current: undefined};
        renderForm(handlers, {shouldPreserveCustomValidationErrors: true});
        await waitForBatchedUpdatesWithAct();

        await touchAndChange(handlers, HTML_TAG_VALUE);

        expect(screen.getByTestId(`${STREET}-error`)).toHaveTextContent(CUSTOM_TAG_ERROR);
    });

    it('still applies HTML validation when shouldPreserveCustomValidationErrors is enabled and there is no custom error', async () => {
        const handlers: {current: CapturedHandlers | undefined} = {current: undefined};
        render(
            <OnyxListItemProvider>
                <LocaleContextProvider>
                    <FormProvider
                        formID={FORM_ID}
                        submitButtonText="Save"
                        onSubmit={jest.fn()}
                        shouldPreserveCustomValidationErrors
                        validate={() => ({})}
                    >
                        <View>
                            <CaptureInput
                                onCapture={(captured) => {
                                    handlers.current = captured;
                                }}
                            />
                        </View>
                    </FormProvider>
                </LocaleContextProvider>
            </OnyxListItemProvider>,
        );
        await waitForBatchedUpdatesWithAct();

        await touchAndChange(handlers, HTML_TAG_VALUE);

        expect(screen.getByTestId(`${STREET}-error`)).toHaveTextContent('Invalid character');
    });

    it('skips marking inputs touched and blur validation while shouldSkipBlur returns true', async () => {
        // Given a FormProvider with an invalid value and a shouldSkipBlur predicate that initially returns true
        jest.useFakeTimers();
        try {
            let isSkippingBlur = true;
            const handlers: {current: CapturedHandlers | undefined} = {current: undefined};
            renderForm(handlers, {shouldSkipBlur: () => isSkippingBlur});
            await waitForBatchedUpdatesWithAct();

            await act(async () => {
                handlers.current?.onInputChange?.(PO_BOX_VALUE, STREET);
            });

            // The FormProvider `onBlur` handler only inspects `nativeEvent.relatedTarget`.
            // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion
            const blurEvent = {nativeEvent: {}} as Parameters<NonNullable<CapturedHandlers['onBlur']>>[0];

            // When the input blurs while shouldSkipBlur returns true
            await act(async () => {
                handlers.current?.onBlur?.(blurEvent);
                jest.runOnlyPendingTimers();
            });
            await waitForBatchedUpdatesWithAct();

            // Then the field stays untouched and shows no validation error
            expect(screen.getByTestId(`${STREET}-error`)).toHaveTextContent('');

            // When shouldSkipBlur returns false and the input blurs again
            isSkippingBlur = false;
            await act(async () => {
                handlers.current?.onBlur?.(blurEvent);
                jest.runOnlyPendingTimers();
            });
            await waitForBatchedUpdatesWithAct();

            // Then blur validation runs and shows the error
            expect(screen.getByTestId(`${STREET}-error`)).toHaveTextContent(PO_BOX_ERROR);
        } finally {
            jest.useRealTimers();
        }
    });
});

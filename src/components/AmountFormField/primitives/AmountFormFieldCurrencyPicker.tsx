import {AmountCurrencyPickerButton} from '@components/AmountActionButtons';
import {useAmountFormFieldActions} from '@components/AmountFormField/context';

import type {ComponentRef} from 'react';
import type {View} from 'react-native';

import React, {useRef} from 'react';

type AmountFormFieldCurrencyPickerProps = {
    /** Currency the field's amount is in */
    currency: string;

    /** Called with the currency the user picked. The picker closes on its own. */
    onCurrencyChange: (currency: string) => void;

    /** Called when the button is pressed, before the currency list opens */
    onPress?: () => void;
};

/**
 * The currency button inside an amount field. The currency list it opens is rendered by the field's root, outside the
 * input. Focus returns to the button when the list closes.
 */
function AmountFormFieldCurrencyPicker({currency, onCurrencyChange, onPress}: AmountFormFieldCurrencyPickerProps) {
    const {openCurrencyPicker} = useAmountFormFieldActions();
    const buttonRef = useRef<ComponentRef<typeof View>>(null);

    return (
        <AmountCurrencyPickerButton
            ref={buttonRef}
            currency={currency}
            onPress={() => {
                onPress?.();
                openCurrencyPicker({currency, onCurrencyChange, launcherRef: buttonRef});
            }}
            shouldUseBorderlessStyle
        />
    );
}

export default AmountFormFieldCurrencyPicker;

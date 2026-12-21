import {AmountCurrencyPickerButton} from '@components/AmountActionButtons';

import useLocalize from '@hooks/useLocalize';

import IOURequestStepCurrencyModal from '@pages/iou/request/step/IOURequestStepCurrencyModal';

import type {ComponentRef} from 'react';
import type {View} from 'react-native';

import React, {useRef, useState} from 'react';

type AmountFormFieldCurrencyPickerProps = {
    /** Currency the field's amount is in */
    currency: string;

    /** Called with the currency the user picked. The picker closes on its own. */
    onCurrencyChange: (currency: string) => void;
};

/** The currency button inside an amount field, and the currency list it opens. Focus returns to the button when the list closes. */
function AmountFormFieldCurrencyPicker({currency, onCurrencyChange}: AmountFormFieldCurrencyPickerProps) {
    const {translate} = useLocalize();
    const [isPickerVisible, setIsPickerVisible] = useState(false);
    const buttonRef = useRef<ComponentRef<typeof View>>(null);

    const pickCurrency = (newCurrency: string) => {
        setIsPickerVisible(false);
        onCurrencyChange(newCurrency);
    };

    return (
        <>
            <AmountCurrencyPickerButton
                ref={buttonRef}
                currency={currency}
                onPress={() => setIsPickerVisible(true)}
                shouldUseBorderlessStyle
            />
            <IOURequestStepCurrencyModal
                isPickerVisible={isPickerVisible}
                hidePickerModal={() => setIsPickerVisible(false)}
                headerText={translate('common.selectCurrency')}
                value={currency}
                onInputChange={pickCurrency}
                launcherRef={buttonRef}
            />
        </>
    );
}

export default AmountFormFieldCurrencyPicker;

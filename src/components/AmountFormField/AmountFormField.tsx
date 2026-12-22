import {useAmountEditingController} from '@components/AmountEditingController';

import useLocalize from '@hooks/useLocalize';

import IOURequestStepCurrencyModal from '@pages/iou/request/step/IOURequestStepCurrencyModal';

import React, {useImperativeHandle, useState} from 'react';

import type {AmountFormFieldActionsContextValue, AmountFormFieldStateContextValue, CurrencyPickerRequest} from './context/types';
import type {AmountFormFieldProps} from './types';

import {AmountFormFieldActionsContext, AmountFormFieldStateContext} from './context';

function AmountFormField({value = '', onInputChange, allowNegative = false, decimals = 0, maxLength, errorText, errorSize, ref, children}: AmountFormFieldProps) {
    const {translate} = useLocalize();
    const controller = useAmountEditingController({value, onInputChange, allowNegative, decimals, maxLength});
    // Kept after the list closes, so it can animate out.
    const [currencyPicker, setCurrencyPicker] = useState<CurrencyPickerRequest & {isVisible: boolean}>();
    const hideCurrencyPicker = () => setCurrencyPicker((picker) => picker && {...picker, isVisible: false});

    useImperativeHandle(ref, () => ({
        clearSelection: controller.clearSelection,
        getNumber: controller.getNumber,
        updateNumber: controller.updateNumber,
    }));

    const stateContextValue: AmountFormFieldStateContextValue = {
        value: controller.value,
        formattedNumber: controller.formattedNumber,
        selection: controller.selection,
        allowNegative,
        errorText,
        errorSize,
    };

    const toggleSign = () => {
        if (!allowNegative) {
            return;
        }

        const currentValue = controller.getNumber();
        controller.setNumber(currentValue.startsWith('-') ? currentValue.slice(1) : `-${currentValue}`);
    };

    const actionsContextValue: AmountFormFieldActionsContextValue = {
        setNumber: controller.setNumber,
        toggleSign,
        handleSelectionChange: controller.handleSelectionChange,
        handleKeyPress: controller.handleKeyPress,
        openCurrencyPicker: (request) => setCurrencyPicker({...request, isVisible: true}),
    };

    return (
        <AmountFormFieldStateContext.Provider value={stateContextValue}>
            <AmountFormFieldActionsContext.Provider value={actionsContextValue}>
                {children}
                {/* Outside the input, whose wrapper would otherwise take presses in the list as presses on the input. */}
                {!!currencyPicker && (
                    <IOURequestStepCurrencyModal
                        isPickerVisible={currencyPicker.isVisible}
                        hidePickerModal={hideCurrencyPicker}
                        headerText={translate('common.selectCurrency')}
                        value={currencyPicker.currency}
                        onInputChange={(newCurrency) => {
                            hideCurrencyPicker();
                            currencyPicker.onCurrencyChange(newCurrency);
                        }}
                        launcherRef={currencyPicker.launcherRef}
                    />
                )}
            </AmountFormFieldActionsContext.Provider>
        </AmountFormFieldStateContext.Provider>
    );
}

export default AmountFormField;

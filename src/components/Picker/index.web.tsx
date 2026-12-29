import React from 'react';

import type {AdditionalPickerEvents, BasePickerProps, OnChange, OnMouseDown} from './types';

import BasePicker from './BasePicker';

function Picker<TPickerValue>({ref, ...props}: BasePickerProps<TPickerValue>) {
    const additionalPickerEvents = (onMouseDown: OnMouseDown, onChange: OnChange<TPickerValue>): AdditionalPickerEvents => ({
        onMouseDown,
        onChange: (e) => {
            if (e.target.selectedIndex === undefined) {
                return;
            }
            const index = e.target.selectedIndex;
            // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- the DOM gives every option value as a string, so this is a TPickerValue only when the items have string values, as in LocalePicker, the only caller in the app. The true callback type is TPickerValue | string | undefined, because the picker library can also send a placeholder value or undefined; that change needs 3 more files (types.ts, LocalePicker.tsx and Picker.stories.tsx). The value is passed on unchanged as before
            const value = e.target.options[index].value as TPickerValue;
            onChange(value, index);
        },
    });

    return (
        <BasePicker
            {...props}
            // Forward the ref to Picker, as we implement imperative methods there
            ref={ref}
            // On the Web, focusing the inner picker improves the accessibility,
            // but doesn't open the picker (which we don't want), like it does on
            // Native.
            shouldFocusPicker
            key={props.inputID}
            additionalPickerEvents={additionalPickerEvents}
        />
    );
}

export default Picker;

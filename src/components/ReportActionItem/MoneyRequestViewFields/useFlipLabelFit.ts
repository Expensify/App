/**
 * Works out whether the amount field has room for the text of its sign flip button. The field's label floats over the
 * whole input, so in languages with longer words it runs under the buttons on the right. The widths are only known
 * after layout, so the answer starts out unknown.
 */
import useThemeStyles from '@hooks/useThemeStyles';

import type {LayoutChangeEvent} from 'react-native';

import {useRef, useState} from 'react';

type FlipLabelFit = {
    /** Whether the label, and the buttons with the flip text, fit side by side. Undefined until all three are measured. */
    doesFlipLabelFit: boolean | undefined;

    /** Layout handler for the view that spans the whole field */
    measureField: (event: LayoutChangeEvent) => void;

    /** Layout handler for an unconstrained copy of the label's text */
    measureLabel: (event: LayoutChangeEvent) => void;

    /** Layout handler for the view that wraps the field's buttons */
    measureButtons: (event: LayoutChangeEvent) => void;
};

function useFlipLabelFit(): FlipLabelFit {
    const styles = useThemeStyles();
    const [doesFlipLabelFit, setDoesFlipLabelFit] = useState<boolean>();
    const fieldWidth = useRef<number>(undefined);
    const labelWidth = useRef<number>(undefined);
    const buttonsWidthWithFlipText = useRef<number>(undefined);

    // What the input puts around the label and the buttons, plus the gap that keeps them apart.
    const reservedWidth = styles.textInputContainer.borderWidth * 2 + styles.textInputLabelContainer.left + styles.textInputContainer.padding + styles.gap2.gap;

    const updateFit = () => {
        if (fieldWidth.current === undefined || labelWidth.current === undefined || buttonsWidthWithFlipText.current === undefined) {
            return;
        }
        setDoesFlipLabelFit(labelWidth.current + buttonsWidthWithFlipText.current + reservedWidth <= fieldWidth.current);
    };

    const measureField = (event: LayoutChangeEvent) => {
        fieldWidth.current = event.nativeEvent.layout.width;
        updateFit();
    };

    const measureLabel = (event: LayoutChangeEvent) => {
        const {width} = event.nativeEvent.layout;
        if (width === labelWidth.current) {
            return;
        }
        labelWidth.current = width;
        if (doesFlipLabelFit === false) {
            // The flip text may have changed along with the label, as on a language switch, so the buttons are measured with it again
            buttonsWidthWithFlipText.current = undefined;
            setDoesFlipLabelFit(undefined);
            return;
        }
        updateFit();
    };

    const measureButtons = (event: LayoutChangeEvent) => {
        // Only the width with the flip text counts. Storing the narrower one would bring the text back, which would hide
        // it again, on every layout.
        if (doesFlipLabelFit === false) {
            return;
        }
        buttonsWidthWithFlipText.current = event.nativeEvent.layout.width;
        updateFit();
    };

    return {doesFlipLabelFit, measureField, measureLabel, measureButtons};
}

export default useFlipLabelFit;

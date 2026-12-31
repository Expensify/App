/**
 * Shares one press between buttons that each give a different answer to the same question. The pressed button shows its
 * spinner right away, and the others do nothing until its work is done, so a quick second press can't send another answer.
 */
import {useState} from 'react';

import usePressLoading from './usePressLoading';

function usePressLoadingGroup() {
    const {isLoading, startWithLoading} = usePressLoading();
    const [pressedButton, setPressedButton] = useState<string>();

    const pressButton = (button: string, runAfterPaint: () => void) => {
        if (isLoading) {
            return;
        }
        setPressedButton(button);
        startWithLoading(runAfterPaint);
    };

    return {
        isButtonLoading: (button: string) => isLoading && pressedButton === button,
        pressButton,
    };
}

export default usePressLoadingGroup;

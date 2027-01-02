/**
 * Shares one press between buttons that each give a different answer to the same question. The pressed button shows its
 * spinner right away, and the others are ignored while its press is pending, so a quick second press can't send another answer.
 * Chat messages reuse their components, so there the component that calls this needs a key per message.
 */
import {useState} from 'react';

import usePressLoading from './usePressLoading';

function usePressLoadingGroup() {
    const {isLoading, startWithLoading} = usePressLoading();
    const [pressedButton, setPressedButton] = useState<string>();

    if (!isLoading && pressedButton !== undefined) {
        setPressedButton(undefined);
    }

    const pressButton = (button: string, runAfterPaint: () => void | Promise<void>) => {
        // Two presses can come before the next render. startWithLoading runs the first one, so the first one has to keep the spinner too.
        setPressedButton((current) => current ?? button);
        return startWithLoading(runAfterPaint);
    };

    return {
        isButtonLoading: (button: string) => isLoading && pressedButton === button,
        pressButton,
    };
}

export default usePressLoadingGroup;

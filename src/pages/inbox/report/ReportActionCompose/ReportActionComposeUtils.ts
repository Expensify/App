import type {ComposerRef} from '@components/Composer/types';

import type {RefObject} from 'react';

const updateNativeSelectionValue = (composerRef: RefObject<ComposerRef | null>, start: number, end: number) => {
    // The web composer has no setSelection because it applies the selection through its `selection` prop.
    if (!composerRef.current?.setSelection) {
        return;
    }

    // Ensure that native selection value is set imperatively after all state changes are effective
    requestIdleCallback(() => {
        composerRef.current?.setSelection?.(start, end);
    });
};

const ReportActionComposeUtils = {
    updateNativeSelectionValue,
};

export default ReportActionComposeUtils;

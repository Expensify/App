import SelectedTabContext from '@components/ScreenWrapper/SelectedTabContext';

import {useContext} from 'react';

/** Whether the bottom tab this component lives in is the selected one, and true outside the bottom tabs. Re-renders when that changes. */
export default function useIsInSelectedTab(): boolean {
    return useContext(SelectedTabContext);
}

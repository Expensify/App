import NativeModules from '@libs/NativeModules';

import type ReportFullyDrawn from './types';

const reportFullyDrawn: ReportFullyDrawn = () => {
    NativeModules.AppStateTracker.reportFullyDrawn?.();
};

export default reportFullyDrawn;

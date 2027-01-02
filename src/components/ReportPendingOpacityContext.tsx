/** Shares the report body's effective opacity ownership with cached expense descendants. */
import useNetwork from '@hooks/useNetwork';

import shouldApplyPendingOpacity from '@libs/shouldApplyPendingOpacity';

import {isEmptyValueObject} from '@src/types/utils/EmptyObject';

import React, {createContext, useContext} from 'react';

import type {OfflineWithFeedbackProps} from './OfflineWithFeedback';

const ReportPendingOpacityContext = createContext(false);

type ReportPendingOpacityProviderProps = Pick<OfflineWithFeedbackProps, 'pendingAction' | 'errors' | 'children'>;

function ReportPendingOpacityProvider({pendingAction, errors, children}: ReportPendingOpacityProviderProps) {
    const {isOffline} = useNetwork();
    const hasPendingOpacity = shouldApplyPendingOpacity(isOffline, pendingAction, !isEmptyValueObject(errors ?? {}));
    return <ReportPendingOpacityContext.Provider value={hasPendingOpacity}>{children}</ReportPendingOpacityContext.Provider>;
}

function useReportPendingOpacity() {
    return useContext(ReportPendingOpacityContext);
}

export {ReportPendingOpacityProvider, useReportPendingOpacity};

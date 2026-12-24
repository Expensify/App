import useReportHeaderFeedback from '@hooks/useReportHeaderFeedback';

import type {Route} from '@src/ROUTES';

import type {ReactNode} from 'react';

import React, {createContext, useContext} from 'react';

type PaymentAnimationsContextType = ReturnType<typeof useReportHeaderFeedback>;

type PaymentAnimationsProviderProps = {
    reportID: string | undefined;
    backTo?: Route;
    hasPrimaryAction: boolean;
    children: ReactNode;
};

const PaymentAnimationsContext = createContext<PaymentAnimationsContextType | null>(null);

function usePaymentAnimationsContext(): PaymentAnimationsContextType {
    const context = useContext(PaymentAnimationsContext);
    if (!context) {
        throw new Error('usePaymentAnimationsContext must be used within a PaymentAnimationsProvider');
    }
    return context;
}

function PaymentAnimationsProvider({reportID, backTo, hasPrimaryAction, children}: PaymentAnimationsProviderProps) {
    const animations = useReportHeaderFeedback(reportID, backTo, hasPrimaryAction);
    return <PaymentAnimationsContext.Provider value={animations}>{children}</PaymentAnimationsContext.Provider>;
}

export {PaymentAnimationsProvider, usePaymentAnimationsContext};

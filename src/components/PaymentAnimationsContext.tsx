import useReportHeaderFeedback from '@hooks/useReportHeaderFeedback';

import type {Route} from '@src/ROUTES';

import type {ReactNode} from 'react';

import React, {createContext, useContext} from 'react';

type PaymentAnimationsContextType = ReturnType<typeof useReportHeaderFeedback>;

type PaymentAnimationsProviderProps = {
    /** The report whose header shows the feedback */
    reportID: string | undefined;

    /** Route to return to, used to detect a Home to-do review */
    backTo?: Route;

    /** Whether an action replaces the feedback; when false, the action slot collapses after the feedback */
    hasPrimaryAction: boolean;

    /** Header content that reads the feedback */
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

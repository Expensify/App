import {DYNAMIC_ROUTES} from '@src/ROUTES';
import type {Route} from '@src/ROUTES';

import createDynamicRoute from './dynamicRoutesUtils/createDynamicRoute';

/** How Wise's hosted page ended, as its redirect back to the status page says */
type WiseEmbeddedFlowRedirectParams = {
    /** How the page ended */
    status: string;

    /** The payment instrument Wise created on its direct-debit page */
    paymentInstrumentID?: string;

    /** Whether the server marked the KYC form's redirect to continue to Wise's direct-debit page */
    shouldContinueToDirectDebit?: boolean;
};

/**
 * Builds the path of the status page of the account's Wise onboarding, <entryPath>/global-reimbursements/<bankAccountID>/status, with how Wise's hosted page ended when it is
 * given. The stack can hold the status page without the intro underneath, so a path rebuilt from the stack would lose the bank account.
 */
function getWiseOnboardingStatusRoute(bankAccountID: number, entryPath?: string, redirectParams?: WiseEmbeddedFlowRedirectParams): Route {
    const introPath = createDynamicRoute(DYNAMIC_ROUTES.WISE_GLOBAL_REIMBURSEMENTS_INTRO.getRoute(bankAccountID), entryPath);
    const statusSuffix = redirectParams
        ? DYNAMIC_ROUTES.WISE_ONBOARDING_STATUS.getRoute(redirectParams.status, redirectParams.paymentInstrumentID, redirectParams.shouldContinueToDirectDebit)
        : DYNAMIC_ROUTES.WISE_ONBOARDING_STATUS.path;
    return createDynamicRoute(statusSuffix, introPath);
}

export default getWiseOnboardingStatusRoute;
export type {WiseEmbeddedFlowRedirectParams};

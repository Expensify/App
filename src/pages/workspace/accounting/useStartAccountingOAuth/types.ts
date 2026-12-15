import type {Route} from '@src/ROUTES';

type StartAccountingOAuthParams = {
    /** Builds the integration's sign-in link, which web opens in a new tab */
    getSetupLink: (policyID: string) => string;

    /** Builds the route of the integration's in-app sign-in page, which native opens */
    getOAuthRoute: (policyID: string) => Route;
};

type StartAccountingOAuthOptions = {
    /** Closes the RHP after the sign-in opens on web. Native ignores it, because its sign-in page goes back by itself */
    shouldDismissModal?: boolean;
};

type StartAccountingOAuth = (policyID: string, options?: StartAccountingOAuthOptions) => void;

export type {StartAccountingOAuth, StartAccountingOAuthParams};

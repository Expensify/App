import type {LinkEventMetadata, LinkSuccessMetadata} from 'react-native-plaid-link-sdk';
import type {PlaidLinkOnEventMetadata, PlaidLinkOnSuccessMetadata} from 'react-plaid-link';

/** What callers read from a Plaid Link error. Web passes the DOM's `ErrorEvent`, which has no type on iOS and Android. */
type PlaidLinkError = {
    message: string;
};

type PlaidLinkProps = {
    /** Plaid Link SDK public token used to initialize the Plaid SDK */
    token: string;

    /** Callback to execute once the user taps continue after successfully entering their account information */
    onSuccess?: (args: {publicToken: string; metadata: PlaidLinkOnSuccessMetadata | LinkSuccessMetadata}) => void;

    /** Called on web when Plaid Link fails to load. The native SDK reports its errors through `onExit` instead. */
    onError?: (error: PlaidLinkError | null) => void;

    /** Callback to execute when the user leaves the Plaid widget flow without entering any information */
    onExit?: () => void;

    onEvent: (eventName: string, metadata?: PlaidLinkOnEventMetadata | LinkEventMetadata) => void;

    /**
     * The redirect URI with an OAuth state ID. Needed to re-initialize the PlaidLink after directing the
     * user to their respective bank platform
     */
    receivedRedirectURI?: string;
};

export default PlaidLinkProps;
export type {PlaidLinkError};

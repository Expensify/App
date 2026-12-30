type ClientConfig = {
    clientId?: string;
    redirectURI?: string;
    scope?: string;
    state?: string;
    nonce?: string;
    usePopup?: boolean;
};

type Auth = {
    init: (config: ClientConfig) => void;
    signIn: (signInConfig?: ClientConfig) => Promise<SignInResponseI>;
    renderButton: () => void;
};

type AppleID = {
    // Apple's script sets this last, so it is missing when the script fails part way through
    auth?: Auth;
};

declare global {
    // eslint-disable-next-line @typescript-eslint/consistent-type-definitions
    interface Window {
        AppleID?: AppleID;
        appleAuthScriptLoaded: boolean;
    }
}

export {};

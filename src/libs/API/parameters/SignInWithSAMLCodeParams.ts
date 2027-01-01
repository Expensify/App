type SignInWithSAMLCodeParams = {
    samlCode: string;
    // eslint-disable-next-line hosted/naming-convention -- Standard PKCE parameter name
    code_verifier: string;
    currentAuthToken?: string;
    deviceInfo: string;
    skipReauthentication: boolean;
};

export default SignInWithSAMLCodeParams;

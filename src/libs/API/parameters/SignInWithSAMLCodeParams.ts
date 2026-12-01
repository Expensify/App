type SignInWithSAMLCodeParams = {
    nativeSAMLCode: string;
    nativeSAMLVerifier: string;
    currentAuthToken?: string;
    deviceInfo: string;
    skipReauthentication: boolean;
};

export default SignInWithSAMLCodeParams;

type AccountingOAuthPageProps = {
    policyID: string;

    /** Builds the integration's sign-in link, which only native loads, because web opens the sign-in in a new tab instead */
    getSetupLink: (policyID: string) => string;

    /** Test ID of the native sign-in page */
    testID: string;
};

export default AccountingOAuthPageProps;

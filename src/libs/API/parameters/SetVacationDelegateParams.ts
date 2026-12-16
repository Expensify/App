type SetVacationDelegateParams = {
    creator: string;
    vacationerEmail?: string;
    vacationDelegateEmail: string;

    /** UTC datetime (yyyy-MM-dd HH:mm:ss) when the backend should clear the vacation delegate */
    clearAfter?: string;
    overridePolicyDiffWarning: boolean;

    /** Gets the workspaces the delegate is missing from as Onyx data instead of a 305 error */
    returnPolicyDiffAsOnyxData?: boolean;
    domainAccountID?: number;
};

export default SetVacationDelegateParams;

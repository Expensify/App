type SetPolicyCommuterExclusionsWeekdaysOnlyParams = {
    policyID: string;

    /** When true, the home and office exclusion skips weekend trips, except ones straight between home and the office */
    isWeekdaysOnly: boolean;
};

export default SetPolicyCommuterExclusionsWeekdaysOnlyParams;

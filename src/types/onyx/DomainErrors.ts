import type CONST from '@src/CONST';
import type PrefixedRecord from '@src/types/utils/PrefixedRecord';

import type * as OnyxCommon from './OnyxCommon';

/**
 * Basic errors for domain members and admins
 */
type GeneralDomainMemberErrors = {
    errors: OnyxCommon.Errors;
};

/**
 * Errors for domain members
 */
type DomainMemberErrors = {
    /**
     * Errors related to a specific domain vacation delegate
     */
    vacationDelegateErrors?: OnyxCommon.Errors;

    /**
     * Errors related to the list of emails exempt from the 2FA requirement
     */
    twoFactorAuthExemptEmailsError?: OnyxCommon.Errors;

    /**
     * Errors related to specific domain member lock account status.
     */
    lockAccountErrors?: OnyxCommon.Errors;

    unlockAccountErrors?: OnyxCommon.Errors;
    /**
     * Errors related to changing domain member group.
     */
    changeDomainSecurityGroupErrors?: OnyxCommon.Errors;
} & GeneralDomainMemberErrors;

/**
 * Errors related to a domain security group
 */
type DomainSecurityGroupErrors = {
    /**
     * Errors related to the security group name
     */
    nameErrors?: OnyxCommon.Errors;

    /**
     * Errors related to the default security group ID setting
     */
    defaultSecurityGroupIDErrors?: OnyxCommon.Errors;

    /**
     * Errors related to the strictly enforce workspace rules setting
     */
    enableStrictPolicyRulesErrors?: OnyxCommon.Errors;

    /**
     * Errors related to the restricted expense workspace creation
     */
    enableRestrictedPolicyCreationErrors?: OnyxCommon.Errors;

    /**
     * Errors related to group-level operations (create, delete) on the security group
     */
    errors?: OnyxCommon.Errors;

    /**
     * Errors related to toggling the preferred workspace setting
     */
    enableRestrictedPrimaryPolicyErrors?: OnyxCommon.Errors;

    /**
     * Errors related to changing the preferred workspace ID
     */
    restrictedPrimaryPolicyIDErrors?: OnyxCommon.Errors;

    /**
     * Errors related to the restricted default login selection
     */
    enableRestrictedPrimaryLoginErrors?: OnyxCommon.Errors;

    /**
     * Errors related to the override preferred policy with card policy setting
     */
    overridePreferredPolicyWithCardPolicyErrors?: OnyxCommon.Errors;

    /**
     * Errors related to the group's default Expensify Card limit
     */
    defaultCardUnapprovedExpenseLimitErrors?: OnyxCommon.Errors;
};

/**
 * Collection of errors related to domain operations received from the backend
 */
type DomainErrors = {
    /**
     * Errors related to specific domain administrators, keyed by their adminID
     */
    adminErrors?: Record<number, GeneralDomainMemberErrors>;

    /**
     * Errors related to approving/denying a pending domain adminship request, keyed by the requester's accountID
     */
    adminshipRequesterErrors?: Record<number, GeneralDomainMemberErrors>;

    /**
     * Errors related to resolving a pending account merge request, keyed by the merge request ID. Stored here rather than on the
     * review entry because the OpenDomainPage response replaces that collection and would otherwise clear a failed action's error.
     */
    accountMergeRequestErrors?: Record<string, GeneralDomainMemberErrors>;

    technicalContactEmailErrors?: OnyxCommon.Errors;

    /**
     * Errors related to the "use technical contact billing card" setting
     */
    useTechnicalContactBillingCardErrors?: OnyxCommon.Errors;

    /**
     * Errors related to specific domain member, keyed by their user email, (NOT accountID)
     */
    memberErrors?: Record<string | number, DomainMemberErrors>;

    /**
     * Errors for the domain itself
     */
    errors: OnyxCommon.Errors;

    /**
     * Errors related to the 2FA toggle
     */
    setTwoFactorAuthRequiredError?: OnyxCommon.Errors;

    /**
     * Errors related to requesting adminship of a domain already claimed by someone else
     */
    requestAdminshipError?: OnyxCommon.Errors;
} & PrefixedRecord<typeof CONST.DOMAIN.DOMAIN_SECURITY_GROUP_PREFIX, DomainSecurityGroupErrors>;

export type {DomainMemberErrors, DomainSecurityGroupErrors};
export default DomainErrors;

import type CONST from '@src/CONST';
import type PrefixedRecord from '@src/types/utils/PrefixedRecord';

import type * as OnyxCommon from './OnyxCommon';

/**
 * General pending action structure for domain members and admins
 * Pending actions structure is dictated by how `domain_` updates are handled in the app to prevent them from resetting unintentionally.
 */
type GeneralDomainMemberPendingAction = {
    /**
     * Base pending actions
     */
    pendingAction?: OnyxCommon.PendingAction;
};

/**
 * Pending actions structure for domain members
 */
type DomainMemberPendingActions = {
    /**
     * Pending action related to a specific domain vacation delegate
     */
    vacationDelegate?: OnyxCommon.PendingAction;

    /** Pending action for the list of emails exempt from the 2FA requirement */
    twoFactorAuthExemptEmails?: OnyxCommon.PendingAction;

    /**
     * Pending actions for specific domain member lock account action.
     */
    lockAccount?: OnyxCommon.PendingAction;

    unlockAccount?: OnyxCommon.PendingAction;

    changeDomainSecurityGroup?: OnyxCommon.PendingAction;
} & GeneralDomainMemberPendingAction;

/**
 * Represents the pending actions related to a domain's security group.
 */
type DomainSecurityGroupPendingActions = {
    /**
     * Pending action for deleting a security group
     */
    deleteGroup?: OnyxCommon.PendingAction;

    /**
     * Pending action for creating a new security group
     */
    createGroup?: OnyxCommon.PendingAction;

    /**
     * Pending action for the security group name
     */
    name?: OnyxCommon.PendingAction;

    /**
     * Pending action for the strictly enforce workspace rules setting
     */
    enableStrictPolicyRules?: OnyxCommon.PendingAction;

    defaultSecurityGroupID?: OnyxCommon.PendingAction;

    /**
     * Pending action for the restricted expense workspace creation
     */
    enableRestrictedPolicyCreation?: OnyxCommon.PendingAction;

    /**
     * Pending action for toggling the preferred workspace setting
     */
    enableRestrictedPrimaryPolicy?: OnyxCommon.PendingAction;

    /**
     * Pending action for changing the preferred workspace ID
     */
    restrictedPrimaryPolicyID?: OnyxCommon.PendingAction;

    /**
     * Pending action for the restricted default login selection
     */
    enableRestrictedPrimaryLogin?: OnyxCommon.PendingAction;

    /**
     * Pending action for the override preferred policy with card policy setting
     */
    overridePreferredPolicyWithCardPolicy?: OnyxCommon.PendingAction;

    /**
     * Pending action for the group's default Expensify Card limit
     */
    defaultCardUnapprovedExpenseLimit?: OnyxCommon.PendingAction;
};

/**
 * Pending actions triggered by user operations on the domain
 */
type DomainPendingAction = {
    /**
     * Pending actions for specific administrators, keyed by their accountID
     */
    admin?: Record<number, GeneralDomainMemberPendingAction>;

    /**
     * Pending actions for approving/denying a pending domain adminship request, keyed by the requester's accountID
     */
    adminshipRequester?: Record<number, GeneralDomainMemberPendingAction>;

    /**
     * Pending actions for resolving a pending account merge request, keyed by the merge request ID. Stored here rather than on the
     * review entry because the OpenDomainPage response replaces that collection and would otherwise clear an action still in flight.
     */
    accountMergeRequest?: Record<string, GeneralDomainMemberPendingAction>;

    /**
     * Confirmation markers for denied account merge requests, keyed by the merge request ID. Set by the denial's successData so the page can
     * show the confirmation toast only once the server actually applied the denial, and cleared once that toast has been shown.
     */
    accountMergeRequestDenySuccess?: Record<string, boolean>;

    /**
     * Confirmation markers for approved account merge requests, keyed by the merge request ID. Set by the approval's successData so the page can
     * show the confirmation toast only once the server actually applied the approval, and cleared once that toast has been shown.
     */
    accountMergeRequestApproveSuccess?: Record<string, boolean>;

    technicalContactEmail?: OnyxCommon.PendingAction;

    /**
     * Pending action for the "use technical contact billing card" setting
     */
    useTechnicalContactBillingCard?: OnyxCommon.PendingAction;

    /**
     * Pending actions for specific domain member, keyed by their email
     */
    member?: Record<string | number, DomainMemberPendingActions>;

    /**
     * Pending action for the 2FA toggle
     */
    twoFactorAuthRequired?: OnyxCommon.PendingAction;

    /**
     * Pending action for the domain itself
     */
    pendingAction?: OnyxCommon.PendingAction;

    /**
     * Pending action for requesting adminship of a domain already claimed by someone else
     */
    requestAdminship?: OnyxCommon.PendingAction;
} & PrefixedRecord<typeof CONST.DOMAIN.DOMAIN_SECURITY_GROUP_PREFIX, DomainSecurityGroupPendingActions>;

export type {DomainSecurityGroupPendingActions};
export default DomainPendingAction;

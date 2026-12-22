import ONYXKEYS from '@src/ONYXKEYS';

import type {ValueOf} from 'type-fest';

import type {OnyxDerivedValueConfig} from './types';

import approvalRulesByPolicyIDConfig from './configs/approvalRulesByPolicyID';
import conciergeThreadsConfig from './configs/conciergeThreads';
import hasSentInvoiceReportConfig from './configs/hasSentInvoiceReport';
import oneOnOneChatReportIDsConfig from './configs/oneOnOneChatReportIDs';
import personalAndWorkspaceCardListConfig from './configs/personalAndWorkspaceCardList';
import sortedReportActionsConfig from './configs/sortedReportActions';
import spendDataSignatureConfig from './configs/spendDataSignature';
import visibleReportActionsConfig from './configs/visibleReportActions';

/**
 * Global map of derived configs.
 * This object holds our derived value configurations.
 */
const ONYX_DERIVED_VALUES = {
    [ONYXKEYS.DERIVED.VISIBLE_REPORT_ACTIONS]: visibleReportActionsConfig,
    [ONYXKEYS.DERIVED.PERSONAL_AND_WORKSPACE_CARD_LIST]: personalAndWorkspaceCardListConfig,
    [ONYXKEYS.DERIVED.RAM_ONLY_SORTED_REPORT_ACTIONS]: sortedReportActionsConfig,
    [ONYXKEYS.DERIVED.SPEND_DATA_SIGNATURE]: spendDataSignatureConfig,
    [ONYXKEYS.DERIVED.ONE_ON_ONE_CHAT_REPORT_IDS]: oneOnOneChatReportIDsConfig,
    [ONYXKEYS.DERIVED.HAS_SENT_INVOICE_REPORT]: hasSentInvoiceReportConfig,
    [ONYXKEYS.DERIVED.RAM_ONLY_APPROVAL_RULES_BY_POLICY_ID]: approvalRulesByPolicyIDConfig,
    [ONYXKEYS.DERIVED.RAM_ONLY_CONCIERGE_THREADS]: conciergeThreadsConfig,
} as const satisfies {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    [Key in ValueOf<typeof ONYXKEYS.DERIVED>]: OnyxDerivedValueConfig<Key, any>;
};

export default ONYX_DERIVED_VALUES;

/** Integrations whose connector isn't released yet, so the Connections page only offers an account-wide waitlist signup. */
import CONST from '@src/CONST';
import type {MergeATSProviderSlug} from '@src/CONST/MERGE_ATS_PROVIDERS';
import ONYXKEYS from '@src/ONYXKEYS';
import type {AccountingIntegrationWaitlistConnectionName} from '@src/types/onyx/AccountingIntegrationWaitlist';

const CONNECTION_WAITLIST_NVP_KEYS = {
    [CONST.POLICY.CONNECTIONS.NAME.EXACT_ONLINE]: ONYXKEYS.NVP_EXACT_ONLINE_WAITLIST,
    [CONST.POLICY.CONNECTIONS.NAME.ODOO]: ONYXKEYS.NVP_ODOO_WAITLIST,
} as const;

// All ATS providers share the merge_ats connection, so each provider's waitlist is keyed by its Merge provider slug instead.
const ATS_WAITLIST_NVP_KEYS = {
    greenhouse: ONYXKEYS.NVP_GREENHOUSE_WAITLIST,
} as const satisfies Partial<Record<MergeATSProviderSlug, string>>;

const INTEGRATION_WAITLIST_NVP_KEYS = {...CONNECTION_WAITLIST_NVP_KEYS, ...ATS_WAITLIST_NVP_KEYS};

type WaitlistIntegration = keyof typeof INTEGRATION_WAITLIST_NVP_KEYS;
type ConnectionWaitlistIntegration = keyof typeof CONNECTION_WAITLIST_NVP_KEYS;
type ATSWaitlistIntegration = keyof typeof ATS_WAITLIST_NVP_KEYS;
type OnboardingAccountingWaitlist = ConnectionWaitlistIntegration | AccountingIntegrationWaitlistConnectionName;

function isConnectionWaitlistIntegration(name: string): name is ConnectionWaitlistIntegration {
    return Object.hasOwn(CONNECTION_WAITLIST_NVP_KEYS, name);
}

function isOnboardingAccountingWaitlist(name: string): name is OnboardingAccountingWaitlist {
    return isConnectionWaitlistIntegration(name) || CONST.POLICY.CONNECTIONS.WAITLIST_CONNECTION_NAMES.some((connectionName) => connectionName === name);
}

function getIntegrationWaitlistNames(): ConnectionWaitlistIntegration[] {
    return Object.keys(CONNECTION_WAITLIST_NVP_KEYS).filter(isConnectionWaitlistIntegration);
}

/** Account field that holds the pending action and errors of a waitlist signup. */
type IntegrationWaitlistField = `${WaitlistIntegration}Waitlist`;

function isWaitlistIntegration(name: string): name is WaitlistIntegration {
    return Object.hasOwn(INTEGRATION_WAITLIST_NVP_KEYS, name);
}

function isATSWaitlistIntegration(name: string): name is ATSWaitlistIntegration {
    return Object.hasOwn(ATS_WAITLIST_NVP_KEYS, name);
}

function getIntegrationWaitlistNVPKey(integration: WaitlistIntegration) {
    return INTEGRATION_WAITLIST_NVP_KEYS[integration];
}

function getIntegrationWaitlistField(integration: WaitlistIntegration): IntegrationWaitlistField {
    return `${integration}Waitlist`;
}

export {
    isWaitlistIntegration,
    isATSWaitlistIntegration,
    isConnectionWaitlistIntegration,
    isOnboardingAccountingWaitlist,
    getIntegrationWaitlistNVPKey,
    getIntegrationWaitlistField,
    getIntegrationWaitlistNames,
};
export type {WaitlistIntegration, ConnectionWaitlistIntegration, OnboardingAccountingWaitlist};

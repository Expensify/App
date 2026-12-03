/** Integrations whose connector isn't released yet, so the Connections page only offers an account-wide waitlist signup. */
import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {AccountingIntegrationWaitlistConnectionName} from '@src/types/onyx/AccountingIntegrationWaitlist';

const INTEGRATION_WAITLIST_NVP_KEYS = {
    [CONST.POLICY.CONNECTIONS.NAME.EXACT_ONLINE]: ONYXKEYS.NVP_EXACT_ONLINE_WAITLIST,
    [CONST.POLICY.CONNECTIONS.NAME.ODOO]: ONYXKEYS.NVP_ODOO_WAITLIST,
} as const;

type WaitlistIntegration = keyof typeof INTEGRATION_WAITLIST_NVP_KEYS;
type OnboardingAccountingWaitlist = WaitlistIntegration | AccountingIntegrationWaitlistConnectionName;

function isOnboardingAccountingWaitlist(name: string): name is OnboardingAccountingWaitlist {
    return isWaitlistIntegration(name) || CONST.POLICY.CONNECTIONS.WAITLIST_CONNECTION_NAMES.some((connectionName) => connectionName === name);
}

function getIntegrationWaitlistNames(): WaitlistIntegration[] {
    return Object.keys(INTEGRATION_WAITLIST_NVP_KEYS).filter(isWaitlistIntegration);
}

/** Account field that holds the pending action and errors of a waitlist signup. */
type IntegrationWaitlistField = `${WaitlistIntegration}Waitlist`;

function isWaitlistIntegration(name: string): name is WaitlistIntegration {
    return Object.hasOwn(INTEGRATION_WAITLIST_NVP_KEYS, name);
}

function getIntegrationWaitlistNVPKey(integration: WaitlistIntegration) {
    return INTEGRATION_WAITLIST_NVP_KEYS[integration];
}

function getIntegrationWaitlistField(integration: WaitlistIntegration): IntegrationWaitlistField {
    return `${integration}Waitlist`;
}

export {isWaitlistIntegration, isOnboardingAccountingWaitlist, getIntegrationWaitlistNVPKey, getIntegrationWaitlistField, getIntegrationWaitlistNames};
export type {WaitlistIntegration, OnboardingAccountingWaitlist};

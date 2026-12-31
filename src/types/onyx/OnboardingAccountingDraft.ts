import type {OnboardingAccountingWaitlist} from '@libs/IntegrationWaitlistUtils';

/** Retains catalog identity separately from the canonical integration values accepted by the onboarding API. */
import type CONST from '@src/CONST';
import type {OnboardingAccounting} from '@src/CONST';

import type {TupleToUnion} from 'type-fest';

/** A catalog connector identity, including the distinct IES onboarding alias. */
type OnboardingAccountingConnector =
    | TupleToUnion<typeof CONST.POLICY.CONNECTIONS.ACCOUNTING_CONNECTION_NAMES>
    | typeof CONST.POLICY.CONNECTIONS.ACCOUNTING_INTEGRATION_ALIASES.INTUIT_ENTERPRISE_SUITE;

/** The selected answer and its explicit catalog identity before submission. */
type OnboardingAccountingDraft = {
    integration: OnboardingAccounting;
    name?: string;
    /** Retains the released connector's client-side identity without changing its canonical API answer. */
    connectionName?: OnboardingAccountingConnector;
    /** Explicit catalog waitlist consent; a matching software name alone must never opt the user in. */
    waitlistConnectionName?: OnboardingAccountingWaitlist;
};

export default OnboardingAccountingDraft;
export type {OnboardingAccountingConnector};

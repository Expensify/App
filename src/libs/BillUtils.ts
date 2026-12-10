import CONST from '@src/CONST';
import type {Domain, OnyxInputOrEntry, Policy, Report} from '@src/types/onyx';

import type {OnyxCollection} from 'react-native-onyx';

import {Str} from 'expensify-common';

import {isPolicyAdmin} from './PolicyUtils/permissions';
// eslint-disable-next-line no-restricted-imports -- Classic lets only admins of a Collect or Control policy create bills, so Submit policies are excluded on purpose.
import {isArchivedPolicy, isPaidGroupPolicy} from './PolicyUtils/policyType';

type BillReceiverEmailParams = {
    /** Email of the current user */
    email: string | undefined;

    /** Whether the user's email domain is a public one, such as gmail.com, which has no technical contact */
    isFromPublicDomain: boolean | undefined;

    policies: OnyxCollection<Policy>;

    domains: OnyxCollection<Domain>;
};

/** Bills are the reports that receivers approve and pay for a vendor's invoice. */
function isBillReport(report: OnyxInputOrEntry<Report>): boolean {
    return report?.type === CONST.REPORT.TYPE.BILL;
}

/** Bills stay hidden from users without the newDotBillPay beta. */
function shouldHideBillReport(reportType: string | undefined, isBillPayBetaEnabled: boolean): boolean {
    return reportType === CONST.REPORT.TYPE.BILL && !isBillPayBetaEnabled;
}

/**
 * Returns the technical contact of the user's email domain, who receives the bills that the user creates. Returns
 * undefined when the user can't create bills. As in Classic, only an admin of a Collect or Control policy on a private
 * domain with a technical contact can create them.
 */
function getBillReceiverEmail({email, isFromPublicDomain, policies, domains}: BillReceiverEmailParams): string | undefined {
    if (!email || isFromPublicDomain) {
        return undefined;
    }
    const isPaidPolicyAdmin = Object.values(policies ?? {}).some(
        (policy) => isPolicyAdmin(policy) && isPaidGroupPolicy(policy) && !isArchivedPolicy(policy) && policy?.pendingAction !== CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE,
    );
    if (!isPaidPolicyAdmin) {
        return undefined;
    }
    const emailDomain = Str.extractEmailDomain(email).toLowerCase();
    const domain = Object.values(domains ?? {}).find((item) => !!item?.email && Str.extractEmailDomain(item.email).toLowerCase() === emailDomain);
    return domain?.technicalContactEmail ? domain.technicalContactEmail : undefined;
}

export {isBillReport, shouldHideBillReport, getBillReceiverEmail};

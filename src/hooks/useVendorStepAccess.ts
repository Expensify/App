import {canCreatePolicyVendor, hasVendorFeature} from '@libs/PolicyUtils';
import {isSelfDM} from '@libs/ReportUtils';
import {isExpenseUnreported} from '@libs/TransactionUtils';

import {getQuickbooksOnlineIntegrationName} from '@pages/workspace/accounting/utils';

import CONST from '@src/CONST';
import type {IOUAction, IOUType} from '@src/CONST';
import type {Policy, Report, Transaction} from '@src/types/onyx';

/**
 * Shared eligibility and access checks for expense Vendor picker and Add vendor steps.
 * Computes vendor feature availability, creation permission, integration display name,
 * and whether the current route should render the Not Found state.
 */
import type {OnyxEntry} from 'react-native-onyx';

import useCurrentUserPersonalDetails from './useCurrentUserPersonalDetails';
import useLocalize from './useLocalize';
import usePermissions from './usePermissions';
import useShowNotFoundPageInIOUStep from './useShowNotFoundPageInIOUStep';

type UseVendorStepAccessParams = {
    action: IOUAction;
    iouType: IOUType;
    reportActionID: string | undefined;
    report: OnyxEntry<Report>;
    parentReport: OnyxEntry<Report>;
    transaction: OnyxEntry<Transaction>;
    policy: OnyxEntry<Policy>;
    requireCanCreate?: boolean;
};

function useVendorStepAccess({action, iouType, reportActionID, report, parentReport, transaction, policy, requireCanCreate = false}: UseVendorStepAccessParams) {
    const {translate} = useLocalize();
    const {isBetaEnabled} = usePermissions();
    const currentUserPersonalDetails = useCurrentUserPersonalDetails();
    const isNotFoundInIOUStep = useShowNotFoundPageInIOUStep(action, iouType, reportActionID, report, transaction);

    const isVendorMatchingBetaEnabled = isBetaEnabled(CONST.BETAS.VENDOR_MATCHING);
    const isFeatureAvailable = hasVendorFeature(policy, isVendorMatchingBetaEnabled);
    const canCreateVendor = canCreatePolicyVendor(policy, currentUserPersonalDetails.email);
    const integrationName = getQuickbooksOnlineIntegrationName(policy, translate);

    // Vendor is scoped to non-reimbursable workspace expenses. Block reimbursable, invoice, or self-DM tracked expenses.
    const isReimbursable = !!transaction?.reimbursable;
    const isInvoice = iouType === CONST.IOU.TYPE.INVOICE;
    const isTrackExpense = iouType === CONST.IOU.TYPE.TRACK || isExpenseUnreported(transaction) || isSelfDM(parentReport) || isSelfDM(report);
    const shouldShowNotFoundPage = isNotFoundInIOUStep || !isFeatureAvailable || (requireCanCreate && !canCreateVendor) || isReimbursable || isInvoice || isTrackExpense;

    return {
        isFeatureAvailable,
        canCreateVendor,
        integrationName,
        shouldShowNotFoundPage,
    };
}

export default useVendorStepAccess;

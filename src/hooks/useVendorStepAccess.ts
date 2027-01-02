/**
 * Shared eligibility and access checks for expense Vendor picker and Add vendor steps.
 * Computes vendor feature availability, creation permission, integration display name,
 * and whether the current route should render the Not Found state.
 */
import {canCreatePolicyVendor, getVendorCreationIntegrationName, hasVendorFeature} from '@libs/PolicyUtils';
import {isSelfDM} from '@libs/ReportUtils';
import {isExpenseUnreported} from '@libs/TransactionUtils';

import CONST from '@src/CONST';
import type {IOUAction, IOUType} from '@src/CONST';
import type {Policy, Report, Transaction} from '@src/types/onyx';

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
    // In-picker vendor creation requires a saved transactionID so the backend can bind the created vendor's real externalID.
    const canCreateVendor = action === CONST.IOU.ACTION.EDIT && canCreatePolicyVendor(policy, currentUserPersonalDetails.email);
    const integrationName = getVendorCreationIntegrationName(policy, translate);

    // Block invoice and self-DM track access because those flows do not use expense-level vendors.
    const isInvoice = iouType === CONST.IOU.TYPE.INVOICE;
    const isTrackExpense = iouType === CONST.IOU.TYPE.TRACK || isExpenseUnreported(transaction) || (action !== CONST.IOU.ACTION.CREATE && (isSelfDM(parentReport) || isSelfDM(report)));
    const shouldShowNotFoundPage = isNotFoundInIOUStep || !isFeatureAvailable || (requireCanCreate && !canCreateVendor) || isInvoice || isTrackExpense;

    return {
        isFeatureAvailable,
        canCreateVendor,
        integrationName,
        shouldShowNotFoundPage,
    };
}

export default useVendorStepAccess;

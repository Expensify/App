/**
 * RHP step that lets a workspace admin create a new policy vendor during the money-request flow
 * and apply it to the current transaction.
 */
import type {FormOnyxValues} from '@components/Form/types';

import useCreateAndApplyVendor from '@hooks/useCreateAndApplyVendor';
import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useDelegateAccountID from '@hooks/useDelegateAccountID';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import usePermissions from '@hooks/usePermissions';
import usePolicyForTransaction from '@hooks/usePolicyForTransaction';
import useShowNotFoundPageInIOUStep from '@hooks/useShowNotFoundPageInIOUStep';

import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';
import Navigation from '@libs/Navigation/Navigation';
import {canCreatePolicyVendor, hasVendorFeature} from '@libs/PolicyUtils';
import {isSelfDM} from '@libs/ReportUtils';
import {isExpenseUnreported, isPerDiemRequest} from '@libs/TransactionUtils';

import {getQuickbooksOnlineIntegrationName} from '@pages/workspace/accounting/utils';
import VendorForm from '@pages/workspace/vendors/VendorForm';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type SCREENS from '@src/SCREENS';

import {StackActions} from '@react-navigation/native';
import React from 'react';

import type {WithFullTransactionOrNotFoundProps} from './withFullTransactionOrNotFound';
import type {WithWritableReportOrNotFoundProps} from './withWritableReportOrNotFound';

import StepScreenWrapper from './StepScreenWrapper';
import withFullTransactionOrNotFound from './withFullTransactionOrNotFound';
import withWritableReportOrNotFound from './withWritableReportOrNotFound';

type IOURequestStepVendorCreateProps = WithWritableReportOrNotFoundProps<typeof SCREENS.MONEY_REQUEST.STEP_VENDOR_CREATE> &
    WithFullTransactionOrNotFoundProps<typeof SCREENS.MONEY_REQUEST.STEP_VENDOR_CREATE>;

function IOURequestStepVendorCreate({
    navigation,
    report,
    route: {
        params: {action, iouType, transactionID, reportActionID},
    },
    transaction,
}: IOURequestStepVendorCreateProps) {
    const {translate} = useLocalize();
    const {isBetaEnabled} = usePermissions();
    const currentUserPersonalDetails = useCurrentUserPersonalDetails();
    const delegateAccountID = useDelegateAccountID();

    const {policy} = usePolicyForTransaction({
        transaction,
        reportPolicyID: report?.policyID,
        action,
        iouType,
        isPerDiemRequest: isPerDiemRequest(transaction),
    });
    const [parentReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${getNonEmptyStringOnyxID(report?.parentReportID)}`);
    const [transactionViolations] = useOnyx(`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${getNonEmptyStringOnyxID(transactionID)}`);
    const [policyVendors] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY_VENDORS}${policy?.id}`);

    const isVendorMatchingBetaEnabled = isBetaEnabled(CONST.BETAS.VENDOR_MATCHING);
    const isFeatureAvailable = hasVendorFeature(policy, isVendorMatchingBetaEnabled);
    const canCreateVendor = canCreatePolicyVendor(policy, currentUserPersonalDetails.email);
    const integrationName = getQuickbooksOnlineIntegrationName(policy, translate);

    const isReimbursable = !!transaction?.reimbursable;
    const isInvoice = iouType === CONST.IOU.TYPE.INVOICE;
    const isTrackExpense = iouType === CONST.IOU.TYPE.TRACK || isExpenseUnreported(transaction) || isSelfDM(parentReport) || isSelfDM(report);
    const shouldShowNotFoundPage =
        useShowNotFoundPageInIOUStep(action, iouType, reportActionID, report, transaction) || !isFeatureAvailable || !canCreateVendor || isReimbursable || isInvoice || isTrackExpense;

    const createAndApplyVendor = useCreateAndApplyVendor({
        policy,
        integrationName,
        transactionID,
        isDraft: action === CONST.IOU.ACTION.CREATE,
        transaction,
        transactionThreadReport: report,
        parentReport,
        delegateAccountID,
        transactionViolations,
    });

    const navigateBackToVendorList = () => {
        Navigation.goBack();
    };

    const createVendorFromForm = (values: FormOnyxValues<typeof ONYXKEYS.FORMS.WORKSPACE_VENDOR_FORM>) => {
        if (!createAndApplyVendor(values.vendorName)) {
            return;
        }

        // Pop both Add vendor and Vendor picker when another screen sits underneath in the same stack.
        // Otherwise pop the enclosing MoneyRequest stack from RightModalNavigator so an underlying Search expense RHP stays open.
        if (navigation.getState().routes.length > 2) {
            navigation.dispatch(StackActions.pop(2));
        } else {
            const parentNavigation = navigation.getParent();
            if (parentNavigation?.canGoBack()) {
                parentNavigation.goBack();
            } else {
                Navigation.dismissModal();
            }
        }
    };

    return (
        <StepScreenWrapper
            headerTitle={translate('workspace.vendors.addVendor')}
            onBackButtonPress={navigateBackToVendorList}
            shouldShowWrapper
            shouldShowNotFoundPage={shouldShowNotFoundPage}
            testID="IOURequestStepVendorCreate"
            includeSafeAreaPaddingBottom
        >
            <VendorForm
                policyVendors={policyVendors}
                integrationName={integrationName}
                onSubmit={createVendorFromForm}
                addBottomSafeAreaPadding={false}
            />
        </StepScreenWrapper>
    );
}

const IOURequestStepVendorCreateWithFullTransactionOrNotFound = withFullTransactionOrNotFound(IOURequestStepVendorCreate);
const IOURequestStepVendorCreateWithWritableReportOrNotFound = withWritableReportOrNotFound(IOURequestStepVendorCreateWithFullTransactionOrNotFound);

export default IOURequestStepVendorCreateWithWritableReportOrNotFound;

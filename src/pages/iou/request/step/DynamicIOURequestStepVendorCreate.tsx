/**
 * Dynamic RHP step that lets a workspace admin create a new policy vendor during the money-request
 * flow and apply it to the current transaction.
 */
import type {FormOnyxValues} from '@components/Form/types';

import useCreateAndApplyVendor from '@hooks/useCreateAndApplyVendor';
import useDelegateAccountID from '@hooks/useDelegateAccountID';
import useDynamicBackPath from '@hooks/useDynamicBackPath';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import usePolicyForTransaction from '@hooks/usePolicyForTransaction';
import useVendorStepAccess from '@hooks/useVendorStepAccess';

import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';
import Navigation from '@libs/Navigation/Navigation';
import {isPerDiemRequest} from '@libs/TransactionUtils';

import VendorForm from '@pages/workspace/vendors/VendorForm';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import {DYNAMIC_ROUTES} from '@src/ROUTES';
import type SCREENS from '@src/SCREENS';

import {StackActions} from '@react-navigation/native';
import React from 'react';

import type {WithFullTransactionOrNotFoundProps} from './withFullTransactionOrNotFound';
import type {WithWritableReportOrNotFoundProps} from './withWritableReportOrNotFound';

import StepScreenWrapper from './StepScreenWrapper';
import withFullTransactionOrNotFound from './withFullTransactionOrNotFound';
import withWritableReportOrNotFound from './withWritableReportOrNotFound';

type DynamicIOURequestStepVendorCreateProps = WithWritableReportOrNotFoundProps<typeof SCREENS.MONEY_REQUEST.DYNAMIC_STEP_VENDOR_CREATE> &
    WithFullTransactionOrNotFoundProps<typeof SCREENS.MONEY_REQUEST.DYNAMIC_STEP_VENDOR_CREATE>;

function DynamicIOURequestStepVendorCreate({
    navigation,
    report,
    route: {
        params: {action, iouType, transactionID, reportActionID},
    },
    transaction,
}: DynamicIOURequestStepVendorCreateProps) {
    const {translate} = useLocalize();
    const backPath = useDynamicBackPath(DYNAMIC_ROUTES.MONEY_REQUEST_STEP_VENDOR_CREATE.path);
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

    const {integrationName, shouldShowNotFoundPage} = useVendorStepAccess({
        action,
        iouType,
        reportActionID,
        report,
        parentReport,
        transaction,
        policy,
        requireCanCreate: true,
    });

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
        Navigation.goBack(backPath);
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
            testID="DynamicIOURequestStepVendorCreate"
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

const DynamicIOURequestStepVendorCreateWithFullTransactionOrNotFound = withFullTransactionOrNotFound(DynamicIOURequestStepVendorCreate);
const DynamicIOURequestStepVendorCreateWithWritableReportOrNotFound = withWritableReportOrNotFound(DynamicIOURequestStepVendorCreateWithFullTransactionOrNotFound);

export default DynamicIOURequestStepVendorCreateWithWritableReportOrNotFound;

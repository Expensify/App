import {useDelegateNoAccessActions, useDelegateNoAccessState} from '@components/DelegateNoAccessModalProvider';
import type {FormInputErrors, FormOnyxValues} from '@components/Form/types';
import {useSearchSelectionActions} from '@components/Search/SearchContext';
import {useWideRHPState} from '@components/WideRHPContextProvider';

import {useCurrencyListActions} from '@hooks/useCurrencyList';
import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useDelegateAccountID from '@hooks/useDelegateAccountID';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import usePermissions from '@hooks/usePermissions';
import {useGetPersonalDetailsByLogin} from '@hooks/usePersonalDetailByLogin';
import usePolicy from '@hooks/usePolicy';
import useReportIsArchived from '@hooks/useReportIsArchived';

import getIsSmallScreenWidth from '@libs/getIsSmallScreenWidth';
import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';
import Navigation from '@libs/Navigation/Navigation';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import type {MoneyRequestNavigatorParamList, SearchReportActionsParamList} from '@libs/Navigation/types';
import {getFieldRequiredErrors} from '@libs/ValidationUtils';

import {clearErrorFields, clearErrors} from '@userActions/FormActions';
import {rejectMoneyRequest} from '@userActions/IOU/RejectMoneyRequest';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type SCREENS from '@src/SCREENS';
import INPUT_IDS from '@src/types/form/MoneyRequestRejectReasonForm';

import {reportPolicyAndChatReportIDsSelector} from '@selectors/Report';
import {getReportTransactionsAndViolationsIndex} from '@selectors/ReportTransactionsAndViolations';
import React, {useEffect} from 'react';
import Onyx from 'react-native-onyx';

import RejectReasonFormView from './RejectReasonFormView';

type RejectReasonPageProps =
    | PlatformStackScreenProps<MoneyRequestNavigatorParamList, typeof SCREENS.MONEY_REQUEST.REJECT>
    | PlatformStackScreenProps<SearchReportActionsParamList, typeof SCREENS.SEARCH.TRANSACTION_HOLD_REASON_RHP>;

function RejectReasonPage({route}: RejectReasonPageProps) {
    const {translate} = useLocalize();
    const {getCurrencyDecimals} = useCurrencyListActions();

    const {transactionID, reportID, backTo} = route.params;
    const {removeTransaction} = useSearchSelectionActions();
    const [reportIDs] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${getNonEmptyStringOnyxID(reportID)}`, {selector: reportPolicyAndChatReportIDsSelector});
    const isChatReportArchived = useReportIsArchived(reportIDs?.chatReportID);
    const policy = usePolicy(reportIDs?.policyID);
    const {superWideRHPRouteKeys} = useWideRHPState();
    const {accountID: currentUserAccountID, login: currentUserLogin} = useCurrentUserPersonalDetails();
    const {isBetaEnabled} = usePermissions();
    const delegateAccountID = useDelegateAccountID();
    const {isDelegateAccessRestricted} = useDelegateNoAccessState();
    const {showDelegateNoAccessModal} = useDelegateNoAccessActions();
    const getPersonalDetailsByLogin = useGetPersonalDetailsByLogin();
    const submitRejection = async (values: FormOnyxValues<typeof ONYXKEYS.FORMS.MONEY_REQUEST_REJECT_FORM>) => {
        if (isDelegateAccessRestricted) {
            showDelegateNoAccessModal();
            return;
        }

        // eslint-disable-next-line rulesdir/no-onyx-get-snapshot-key -- Reject has always checked the expense's current report in live Onyx, not the Search snapshot.
        const [rules, allTransactions, allTransactionViolations, allReports] = await Onyx.multiGet([
            ONYXKEYS.COLLECTION.RULE,
            ONYXKEYS.COLLECTION.TRANSACTION,
            ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS,
            ONYXKEYS.COLLECTION.REPORT,
        ]);
        const reportTransactionsCollection = getReportTransactionsAndViolationsIndex(allTransactions, allTransactionViolations)?.[reportID]?.transactions ?? {};
        const urlToNavigateBack = rejectMoneyRequest({
            transactionID,
            transaction: allTransactions?.[`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`],
            reportID,
            comment: values.comment,
            policy,
            currentUserAccountIDParam: currentUserAccountID,
            currentUserLogin: currentUserLogin ?? '',
            isASAPSubmitBetaEnabled: isBetaEnabled(CONST.BETAS.ASAP_SUBMIT),
            delegateAccountID,
            getCurrencyDecimals,
            rules,
            personalDetailsByLogins: getPersonalDetailsByLogin(),
            reportTransactionsCollection,
            isChatReportArchived,
            allReports,
        });
        removeTransaction(transactionID, {isDeleted: false});
        // If the super wide rhp is not opened, dismiss the entire modal.
        if (superWideRHPRouteKeys.length > 0) {
            Navigation.dismissToSuperWideRHP();
        } else {
            Navigation.dismissModal();
        }
        if (urlToNavigateBack && getIsSmallScreenWidth()) {
            Navigation.isNavigationReady().then(() => Navigation.goBack(urlToNavigateBack));
        }
    };

    const validate = (values: FormOnyxValues<typeof ONYXKEYS.FORMS.MONEY_REQUEST_REJECT_FORM>) => {
        const errors: FormInputErrors<typeof ONYXKEYS.FORMS.MONEY_REQUEST_REJECT_FORM> = getFieldRequiredErrors(values, [INPUT_IDS.COMMENT], translate);

        if (!values.comment) {
            errors.comment = translate('common.error.fieldRequired');
        }
        return errors;
    };

    useEffect(() => {
        clearErrors(ONYXKEYS.FORMS.MONEY_REQUEST_REJECT_FORM);
        clearErrorFields(ONYXKEYS.FORMS.MONEY_REQUEST_REJECT_FORM);
    }, []);

    return (
        <RejectReasonFormView
            onSubmit={submitRejection}
            validate={validate}
            backTo={backTo}
        />
    );
}

export default RejectReasonPage;

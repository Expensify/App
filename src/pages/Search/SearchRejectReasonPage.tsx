import {useDelegateNoAccessActions, useDelegateNoAccessState} from '@components/DelegateNoAccessModalProvider';
import type {FormInputErrors, FormOnyxValues} from '@components/Form/types';
import {useSearchQueryContext, useSearchResultsContext, useSearchSelectionActions, useSearchSelectionContext} from '@components/Search/SearchContext';
import {getRowsCheckedInExcludedGroups} from '@components/Search/selectionBuilders';

import useAllReportsTransactionsAndViolations from '@hooks/useAllReportsTransactionsAndViolations';
import {useCurrencyListActions} from '@hooks/useCurrencyList';
import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useDelegateAccountID from '@hooks/useDelegateAccountID';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import usePermissions from '@hooks/usePermissions';
import {useGetPersonalDetailsByLogin} from '@hooks/usePersonalDetailByLogin';

import {clearErrorFields, clearErrors} from '@libs/actions/FormActions';
import {queueBulkExpenseAction, rejectExpenseReportsOnSearch, rejectMoneyRequestsOnSearch} from '@libs/actions/Search';
import Navigation from '@libs/Navigation/Navigation';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import {getAllMatchingExpenseActionQuery} from '@libs/SearchUIUtils';
import {getFieldRequiredErrors} from '@libs/ValidationUtils';

import type {SearchReportActionsParamList} from '@navigation/types';

import RejectReasonFormView from '@pages/iou/RejectReasonFormView';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Route} from '@src/ROUTES';
import SCREENS from '@src/SCREENS';
import INPUT_IDS from '@src/types/form/MoneyRequestRejectReasonForm';

import {isActingAsDelegateSelector} from '@selectors/Account';
import {isTrackIntentUserSelector} from '@selectors/Onboarding';
import React, {useEffect} from 'react';
import Onyx from 'react-native-onyx';

type SearchRejectReasonPageProps =
    | PlatformStackScreenProps<SearchReportActionsParamList, typeof SCREENS.SEARCH.MONEY_REQUEST_REPORT_REJECT_TRANSACTIONS>
    | PlatformStackScreenProps<SearchReportActionsParamList, typeof SCREENS.SEARCH.SEARCH_REJECT_REASON_RHP>;

function SearchRejectReasonPage({route}: SearchRejectReasonPageProps) {
    const {selectedTransactionIDs, selectedTransactions, selectedReports, excludedTransactions, areAllMatchingItemsSelected} = useSearchSelectionContext();
    const {currentSearchHash, currentSearchKey, currentSearchQueryJSON} = useSearchQueryContext();
    const {currentSearchResults} = useSearchResultsContext();
    const {clearSelectedTransactions} = useSearchSelectionActions();
    const {reportID} = route.params ?? {};
    const [allPolicies] = useOnyx(ONYXKEYS.COLLECTION.POLICY);
    const [allReports] = useOnyx(ONYXKEYS.COLLECTION.REPORT);
    const allReportsTransactionsAndViolations = useAllReportsTransactionsAndViolations();
    const {translate} = useLocalize();
    const {getCurrencyDecimals} = useCurrencyListActions();
    const getPersonalDetailsByLogin = useGetPersonalDetailsByLogin();

    const {isBetaEnabled} = usePermissions();
    const {accountID: currentUserAccountID, login: currentUserLogin, displayName: currentUserDisplayName, avatar: currentUserAvatar} = useCurrentUserPersonalDetails();
    const delegateAccountID = useDelegateAccountID();
    const [isActingAsDelegate = false] = useOnyx(ONYXKEYS.ACCOUNT, {selector: isActingAsDelegateSelector});
    // When coming from the report view, selectedTransactions is empty, build it from selectedTransactionIDs
    const selectedTransactionsForReject =
        route.name === SCREENS.SEARCH.MONEY_REQUEST_REPORT_REJECT_TRANSACTIONS && reportID
            ? selectedTransactionIDs.reduce<
                  Record<
                      string,
                      {
                          reportID: string;
                      }
                  >
              >((acc, transactionID) => {
                  acc[transactionID] = {
                      reportID,
                  };
                  return acc;
              }, {})
            : selectedTransactions;

    const {isDelegateAccessRestricted} = useDelegateNoAccessState();
    const {showDelegateNoAccessModal} = useDelegateNoAccessActions();
    // "Select all" can cover more expenses than are loaded, so the backend rejects every match.
    const shouldQueueOnServer = route.name === SCREENS.SEARCH.SEARCH_REJECT_REASON_RHP && areAllMatchingItemsSelected;
    // The Reports view only offers Reject for whole reports, so the reason goes on each selected report rather than on its expenses.
    const shouldRejectReports = route.name === SCREENS.SEARCH.SEARCH_REJECT_REASON_RHP && currentSearchQueryJSON?.type === CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT;
    const rejectSelectedMoneyRequests = async ({comment}: FormOnyxValues<typeof ONYXKEYS.FORMS.MONEY_REQUEST_REJECT_FORM>) => {
        if (isDelegateAccessRestricted) {
            showDelegateNoAccessModal();
            return;
        }

        if (shouldQueueOnServer) {
            queueBulkExpenseAction(
                CONST.SEARCH.BULK_ACTION_TYPES.REJECT,
                getAllMatchingExpenseActionQuery(currentSearchQueryJSON, excludedTransactions, currentSearchResults?.data, currentSearchKey),
                getRowsCheckedInExcludedGroups(selectedTransactions, excludedTransactions),
                comment,
            );
            clearSelectedTransactions();
            Navigation.dismissToSuperWideRHP();
            return;
        }

        if (shouldRejectReports) {
            const [rules, introSelected] = await Onyx.multiGet([ONYXKEYS.COLLECTION.RULE, ONYXKEYS.NVP_INTRO_SELECTED]);
            rejectExpenseReportsOnSearch({
                hash: currentSearchHash,
                currentSearchKey,
                reportIDs: selectedReports.map((report) => report.reportID).filter((selectedReportID): selectedReportID is string => !!selectedReportID),
                comment,
                searchData: currentSearchResults?.data,
                allReports,
                currentUserAccountID,
                currentUserDisplayName,
                currentUserAvatarSource: currentUserAvatar,
                isTrackIntentUser: isTrackIntentUserSelector(introSelected),
                delegateAccountID,
                isActingAsDelegate,
                rules,
            });
            clearSelectedTransactions();
            Navigation.dismissToSuperWideRHP();
            return;
        }

        // eslint-disable-next-line rulesdir/no-onyx-get-snapshot-key -- Reject has always read the selected expenses and their reports from live Onyx, not the Search snapshot.
        const [allReportNameValuePairs, rules, allTransactions] = await Onyx.multiGet([
            ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS,
            ONYXKEYS.COLLECTION.RULE,
            ONYXKEYS.COLLECTION.TRANSACTION,
        ]);
        const urlToNavigateBack = rejectMoneyRequestsOnSearch({
            hash: currentSearchHash,
            selectedTransactions: selectedTransactionsForReject,
            comment,
            allPolicies,
            allReports,
            allReportNameValuePairs,
            currentUserAccountIDParam: currentUserAccountID,
            currentUserLogin: currentUserLogin ?? '',
            isASAPSubmitBetaEnabled: isBetaEnabled(CONST.BETAS.ASAP_SUBMIT),
            delegateAccountID,
            isActingAsDelegate,
            getCurrencyDecimals,
            allReportsTransactionsAndViolations,
            allTransactions,
            rules,
            personalDetailsByLogins: getPersonalDetailsByLogin(),
        });
        if (route.name === SCREENS.SEARCH.MONEY_REQUEST_REPORT_REJECT_TRANSACTIONS) {
            clearSelectedTransactions(true);
        } else {
            clearSelectedTransactions();
        }
        Navigation.dismissToSuperWideRHP();
        if (urlToNavigateBack) {
            Navigation.isNavigationReady().then(() => Navigation.goBack(urlToNavigateBack as Route));
        }
    };

    const validate = (values: FormOnyxValues<typeof ONYXKEYS.FORMS.MONEY_REQUEST_REJECT_FORM>) => {
        const errors: FormInputErrors<typeof ONYXKEYS.FORMS.MONEY_REQUEST_REJECT_FORM> = getFieldRequiredErrors(values, [INPUT_IDS.COMMENT], translate);
        return errors;
    };

    useEffect(() => {
        clearErrors(ONYXKEYS.FORMS.MONEY_REQUEST_REJECT_FORM);
        clearErrorFields(ONYXKEYS.FORMS.MONEY_REQUEST_REJECT_FORM);
    }, []);

    return (
        <RejectReasonFormView
            onSubmit={(values) => {
                rejectSelectedMoneyRequests(values);
            }}
            validate={validate}
            enabledWhenOffline={!shouldQueueOnServer}
            title={shouldRejectReports ? translate('iou.rejectReport.title', {count: selectedReports.length}) : undefined}
            description={shouldRejectReports ? translate('iou.rejectReport.description', {count: selectedReports.length}) : undefined}
        />
    );
}

export default SearchRejectReasonPage;

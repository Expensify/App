/** Runs the action button of a Search row, or opens the row when there is nothing to run. Pay and Approve never get here, because their own cells handle the press. */
import type {PersonalDetailsByLogin} from '@components/PersonalDetailsByLoginProvider';

import type {ConfirmSubmitReportViolationsOnProceed} from '@hooks/useConfirmSubmitViolations';
import type {CurrencyListActionsContextType} from '@hooks/useCurrencyList';
import type {ReportSubmitToPopoverOpenOptions} from '@hooks/useReportSubmitToPopover';

import {exportToIntegrationOnSearch, submitMoneyRequestOnSearch} from '@libs/actions/Search';
import isTransactionGroupListItemType from '@libs/isTransactionGroupListItemType';
import Log from '@libs/Log';
import Navigation from '@libs/Navigation/Navigation';
import {getValidConnectedIntegration, isSubmitPolicy} from '@libs/PolicyUtils';
import {hasHeldExpenses} from '@libs/ReportUtils';
import type {SearchKey} from '@libs/SearchKeyUtils';
import {shouldRestrictUserBillableActions} from '@libs/SubscriptionUtils';
import {getSubmitBlockReason} from '@libs/TransactionUtils';
import type {SubmitBlockReason} from '@libs/TransactionUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type {BillingGraceEndPeriod, Policy, Report, Rule, Transaction} from '@src/types/onyx';
import type {SearchResultDataType} from '@src/types/onyx/SearchResults';

import type {OnyxCollection, OnyxEntry} from 'react-native-onyx';

import {isCardStatementReportSelector} from '@selectors/ReportNameValuePairs';

import type {TransactionListItemType, TransactionReportGroupListItemType} from './types';

type HandleActionButtonPressParams = {
    hash: number;
    item: TransactionListItemType | TransactionReportGroupListItemType;
    goToItem: () => void;
    policyID: string | undefined;
    snapshotReport: Report;
    snapshotPolicy: Policy;
    submitterLogin: string | undefined;
    policy: OnyxEntry<Policy>;
    userBillingGracePeriodEnds: OnyxCollection<BillingGraceEndPeriod>;
    currentSearchKey?: SearchKey;
    ownerBillingGracePeriodEnd: OnyxEntry<number>;
    amountOwed: OnyxEntry<number>;
    onUndelete?: () => void | Promise<void>;
    onSubmitBlock?: (submitBlockReason: SubmitBlockReason, transactions: Transaction[]) => void;
    /** The report's transactions with live Onyx entries over the Search snapshot ones, so the SUBMIT block check sees current holds. Defaults to the item's transactions. */
    mergedReportTransactions?: Transaction[];
    /** Confirms any unacknowledged report violations before proceeding with the SUBMIT action. */
    confirmSubmitReportViolations: (onProceed: ConfirmSubmitReportViolationsOnProceed) => void | Promise<void>;
    openReportSubmitToPopover?: (options?: ReportSubmitToPopoverOpenOptions) => void;
    currentUserAccountID: number;
    searchData?: SearchResultDataType;
    delegateAccountID: number | undefined;
    rules: OnyxCollection<Rule>;
    personalDetailsByLogins: PersonalDetailsByLogin;
    getCurrencyDecimals: CurrencyListActionsContextType['getCurrencyDecimals'];
};

function handleActionButtonPress({
    hash,
    item,
    goToItem,
    policyID,
    snapshotReport,
    snapshotPolicy,
    submitterLogin,
    policy,
    userBillingGracePeriodEnds,
    currentSearchKey,
    ownerBillingGracePeriodEnd,
    amountOwed,
    onUndelete,
    onSubmitBlock,
    mergedReportTransactions,
    confirmSubmitReportViolations,
    currentUserAccountID,
    openReportSubmitToPopover,
    searchData,
    delegateAccountID,
    rules,
    personalDetailsByLogins,
    getCurrencyDecimals,
}: HandleActionButtonPressParams) {
    const allReportTransactions = (isTransactionGroupListItemType(item) ? item.transactions : [item]) as Transaction[];
    const hasHeldExpense = hasHeldExpenses(allReportTransactions);

    if (hasHeldExpense && item.action !== CONST.SEARCH.ACTION_TYPES.SUBMIT && item.action !== CONST.SEARCH.ACTION_TYPES.UNDELETE) {
        goToItem();
        return;
    }

    switch (item.action) {
        case CONST.SEARCH.ACTION_TYPES.SUBMIT: {
            if (snapshotReport.policyID && shouldRestrictUserBillableActions(policy, ownerBillingGracePeriodEnd, userBillingGracePeriodEnds, amountOwed, currentUserAccountID)) {
                Navigation.navigate(ROUTES.RESTRICTED_ACTION.getRoute(snapshotReport.policyID));
                return;
            }
            const reportTransactions = mergedReportTransactions ?? allReportTransactions;
            const submitBlockReason = getSubmitBlockReason(
                reportTransactions,
                isCardStatementReportSelector(searchData?.[`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${snapshotReport.reportID}`]),
            );
            if (submitBlockReason) {
                onSubmitBlock?.(submitBlockReason, reportTransactions);
                return;
            }
            const policyForSubmit = policy ?? snapshotPolicy;
            if (isSubmitPolicy(policyForSubmit) && openReportSubmitToPopover) {
                confirmSubmitReportViolations((shouldResolveViolations) => {
                    openReportSubmitToPopover({
                        shouldResolveAcknowledgedViolations: shouldResolveViolations,
                        onSubmitWithManagerEmail: (managerEmail, managerAccountID, shouldResolveAcknowledgedViolations) => {
                            submitMoneyRequestOnSearch({
                                hash,
                                reportList: [snapshotReport],
                                policy: [policyForSubmit],
                                submitterLogin,
                                getCurrencyDecimals,
                                rules,
                                personalDetailsByLogins,
                                currentSearchKey,
                                managerEmail,
                                managerAccountID,
                                currentUserAccountID,
                                delegateAccountID,
                                shouldResolveAcknowledgedViolations,
                            });
                        },
                    });
                });
                return;
            }
            confirmSubmitReportViolations((shouldResolveAcknowledgedViolations) => {
                submitMoneyRequestOnSearch({
                    hash,
                    reportList: [snapshotReport],
                    policy: [policyForSubmit],
                    submitterLogin,
                    getCurrencyDecimals,
                    rules,
                    personalDetailsByLogins,
                    currentSearchKey,
                    currentUserAccountID,
                    delegateAccountID,
                    shouldResolveAcknowledgedViolations,
                });
            });
            return;
        }
        case CONST.SEARCH.ACTION_TYPES.EXPORT_TO_ACCOUNTING: {
            if (!item) {
                return;
            }

            const exportPolicy = snapshotPolicy ?? {};
            const connectedIntegration = getValidConnectedIntegration(exportPolicy);

            if (!connectedIntegration) {
                Log.info('[SearchExport] Dropping export to accounting: policy has no valid connected integration', false, {reportID: item?.reportID, policyID});
                return;
            }

            if (!item?.reportID) {
                Log.info('[SearchExport] Dropping export to accounting: item has no reportID');
                return;
            }

            exportToIntegrationOnSearch(hash, [item.reportID], connectedIntegration, exportPolicy, currentSearchKey);
            return;
        }
        case CONST.SEARCH.ACTION_TYPES.UNDELETE:
            onUndelete?.();
            return;
        default:
            goToItem();
    }
}

export default handleActionButtonPress;

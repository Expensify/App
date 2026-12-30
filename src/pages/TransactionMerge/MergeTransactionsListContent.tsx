import EmptyStateComponent from '@components/EmptyStateComponent';
import RenderHTML from '@components/RenderHTML';
import ScrollView from '@components/ScrollView';
import SelectionList from '@components/SelectionList';
import MergeExpensesSkeleton from '@components/Skeletons/MergeExpensesSkeleton';

import {useCurrencyListActions} from '@hooks/useCurrencyList';
import useDebouncedState from '@hooks/useDebouncedState';
import {useMemoizedLazyIllustrations} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useMergeTransactions from '@hooks/useMergeTransactions';
import useNetwork from '@hooks/useNetwork';
import useNonPersonalAndWorkspaceCardList from '@hooks/useNonPersonalAndWorkspaceCardList';
import useOnyx from '@hooks/useOnyx';
import {useAllPersonalDetails} from '@hooks/usePersonalDetails';
import useReportTransactions from '@hooks/useReportTransactions';
import useThemeStyles from '@hooks/useThemeStyles';

import {getTransactionsForMerging, selectTransactionToMerge, setupMergeTransactionDataAndNavigate} from '@libs/actions/MergeTransaction';
import {fillMissingReceiptSource} from '@libs/MergeTransactionUtils';
import {getReportOrDraftReport, getTransactionReportName, isIOUReport} from '@libs/ReportUtils';
import tokenizedSearch from '@libs/tokenizedSearch';
import {getAmount, getCreated, getCurrency, getDescription, getMerchant, isExpenseUnreported} from '@libs/TransactionUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {MergeTransaction, Policy, Report} from '@src/types/onyx';

import type {OnyxCollection, OnyxEntry} from 'react-native-onyx';

import React, {useEffect, useRef} from 'react';
import {View} from 'react-native';

import type {MergeTransactionListItemType} from './MergeTransactionItem';

import MergeTransactionItem from './MergeTransactionItem';

type MergeTransactionsListContentProps = {
    transactionID: string;
    mergeTransaction: OnyxEntry<MergeTransaction>;
};

const reportsSelector = (reports: OnyxCollection<Report>): OnyxCollection<Report> =>
    Object.fromEntries(
        Object.entries(reports ?? {}).map(([key, report]) => [
            key,
            report && {
                reportID: report.reportID,
                type: report.type,
                policyID: report.policyID,
                ownerAccountID: report.ownerAccountID,
                managerID: report.managerID,
                stateNum: report.stateNum,
                statusNum: report.statusNum,
                total: report.total,
            },
        ]),
    ) as OnyxCollection<Report>;

function MergeTransactionsListContent({transactionID, mergeTransaction}: MergeTransactionsListContentProps) {
    const illustrations = useMemoizedLazyIllustrations(['EmptyShelves']);
    const {translate, localeCompare} = useLocalize();
    const styles = useThemeStyles();
    const [searchValue, debouncedSearchValue, setSearchValue] = useDebouncedState('');

    const [session] = useOnyx(ONYXKEYS.SESSION);
    const currentUserLogin = session?.email;
    const currentUserAccountID = session?.accountID;
    const [cardList] = useOnyx(ONYXKEYS.CARD_LIST);
    const nonPersonalAndWorkspaceCards = useNonPersonalAndWorkspaceCardList();
    const [transactions] = useOnyx(ONYXKEYS.COLLECTION.TRANSACTION);
    const [rules] = useOnyx(ONYXKEYS.COLLECTION.RULE);
    const policiesSelector = (policies: OnyxCollection<Policy>): OnyxCollection<Policy> =>
        // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- only the fields used by the admin check are kept
        Object.fromEntries(
            Object.entries(policies ?? {}).map(([key, policy]) => {
                const login = currentUserLogin ?? '';
                const employee = policy?.employeeList?.[login] ?? policy?.employeeList?.[login.toLowerCase()];
                return [
                    key,
                    policy && {
                        id: policy.id,
                        role: policy.role,
                        employeeList: employee ? {[login]: employee} : undefined,
                    },
                ];
            }),
        ) as OnyxCollection<Policy>;
    const [allPolicies] = useOnyx(ONYXKEYS.COLLECTION.POLICY, {
        selector: policiesSelector,
    });
    const [allReports] = useOnyx(ONYXKEYS.COLLECTION.REPORT, {
        selector: reportsSelector,
    });
    const [personalDetails] = useAllPersonalDetails();
    const {isOffline} = useNetwork();
    const {convertToDisplayString, getCurrencyDecimals, getCurrencySymbol} = useCurrencyListActions();

    const eligibleTransactions = mergeTransaction?.eligibleTransactions;
    const isPreview = !!mergeTransaction?.isEligibleTransactionsPreview;
    const {targetTransaction, sourceTransaction, targetTransactionReport, sourceTransactionReport, targetTransactionPolicy, sourceTransactionPolicy} = useMergeTransactions({
        mergeTransaction,
    });
    const targetReportTransactions = useReportTransactions(targetTransactionReport?.reportID);

    const hasRequestedServerListRef = useRef(false);

    useEffect(() => {
        // The server can't confirm the preview once the user is offline, so replace it with the offline list, which can have more expenses.
        // A preview this page didn't request is left from before a page reload, which also cancelled its request, so ask the server again.
        const shouldReplacePreview = isPreview && (isOffline || !hasRequestedServerListRef.current);

        // If the eligible transactions are already loaded, don't fetch them again
        if ((Array.isArray(mergeTransaction?.eligibleTransactions) && !shouldReplacePreview) || !targetTransaction) {
            return;
        }

        if (!isOffline) {
            hasRequestedServerListRef.current = true;
        }

        getTransactionsForMerging({
            isOffline,
            targetTransaction,
            transactions,
            reportTransactions: targetReportTransactions,
            policy: targetTransactionPolicy,
            report: targetTransactionReport,
            currentUserLogin,
            currentUserAccountID,
            cardList,
            nonPersonalAndWorkspaceCards,
            rules,
            personalDetails,
            allPolicies,
            allReports,
        });
    }, [
        transactions,
        isOffline,
        isPreview,
        mergeTransaction?.eligibleTransactions,
        targetTransactionPolicy,
        targetTransactionReport,
        currentUserLogin,
        currentUserAccountID,
        cardList,
        nonPersonalAndWorkspaceCards,
        targetTransaction,
        targetReportTransactions,
        rules,
        personalDetails,
        allPolicies,
        allReports,
    ]);

    // Continuing with a card or split expense swaps the two IDs, so after going back the picked expense is stored as the target
    const selectedTransactionID = mergeTransaction?.sourceTransactionID === transactionID ? mergeTransaction?.targetTransactionID : mergeTransaction?.sourceTransactionID;

    const data = !eligibleTransactions
        ? []
        : eligibleTransactions
              .filter((transaction) => {
                  if (isExpenseUnreported(transaction)) {
                      return true;
                  }

                  return !isIOUReport(transaction?.reportID);
              })
              .map((eligibleTransaction): MergeTransactionListItemType => ({
                  transaction: fillMissingReceiptSource(eligibleTransaction),
                  keyForList: eligibleTransaction.transactionID,
                  isSelected: eligibleTransaction.transactionID === selectedTransactionID,
              }))
              // Expenses from the same day are ordered by ID, so rows don't move when the server's list replaces the local one
              .sort((a, b) => localeCompare(getCreated(b.transaction), getCreated(a.transaction)) || localeCompare(b.keyForList, a.keyForList));

    // The server's list can leave out an expense that was picked from the local one, so only a listed expense counts as selected
    const hasSelectedTransaction = data.some((item) => item.isSelected);

    const shouldShowTextInput = data.length >= CONST.STANDARD_LIST_ITEM_LIMIT;

    const filteredData =
        !debouncedSearchValue.trim() || !shouldShowTextInput
            ? data
            : tokenizedSearch(data, debouncedSearchValue, ({transaction}) => {
                  const searchableFields: string[] = [];
                  const merchant = getMerchant(transaction);
                  if (merchant !== CONST.TRANSACTION.PARTIAL_TRANSACTION_MERCHANT && merchant !== CONST.TRANSACTION.DEFAULT_MERCHANT) {
                      searchableFields.push(merchant);
                  }
                  const description = getDescription(transaction);
                  if (description.trim()) {
                      searchableFields.push(description);
                  }
                  const amount = getAmount(transaction);
                  const currency = getCurrency(transaction);
                  searchableFields.push(convertToDisplayString(amount, currency));
                  searchableFields.push((amount / 100).toString());
                  return searchableFields;
              });

    const headerMessage = debouncedSearchValue.trim() && filteredData.length === 0 ? translate('common.noResultsFound') : '';

    const textInputOptions = {
        value: searchValue,
        label: shouldShowTextInput ? translate('common.search') : undefined,
        onChangeText: setSearchValue,
        headerMessage,
    };

    const handleSelectRow = (item: MergeTransactionListItemType) => {
        selectTransactionToMerge(transactionID, item.transaction.transactionID, mergeTransaction);
    };

    const transactionDisplayName = targetTransaction
        ? getTransactionReportName({
              translate,
              convertToDisplayString,
              getCurrencySymbol,
              reportAction: undefined,
              linkedTransaction: targetTransaction,
              // Only chats of a workspace being created are ever drafts, so an expense report has none to resolve
              report: getReportOrDraftReport({
                  reportID: targetTransaction?.reportID,
                  searchReports: targetTransactionReport ? [targetTransactionReport] : [],
                  report: targetTransactionReport,
                  reportDraft: {},
              }),
          })
        : '';

    const headerContent = (
        <View style={[styles.renderHTML, styles.ph5, styles.pb5, styles.textLabel, styles.minHeight5, styles.flexRow]}>
            <RenderHTML
                html={translate('transactionMerge.listPage.selectTransactionToMerge', {
                    reportName: transactionDisplayName,
                })}
            />
        </View>
    );

    const subTitleContent = (
        <View style={[styles.renderHTML, styles.textNormal, styles.textAlignCenter, styles.alignItemsCenter]}>
            <RenderHTML html={translate('transactionMerge.listPage.noEligibleExpenseFoundSubtitle')} />
        </View>
    );

    const handleConfirm = () => {
        if (!sourceTransaction || !targetTransaction) {
            return;
        }

        const reports = targetTransactionReport && sourceTransactionReport ? [targetTransactionReport, sourceTransactionReport] : undefined;
        setupMergeTransactionDataAndNavigate(transactionID, [targetTransaction, sourceTransaction], localeCompare, translate, getCurrencyDecimals, reports, true, undefined, [
            targetTransactionPolicy,
            sourceTransactionPolicy,
        ]);
    };

    // The server can still leave out an expense from the preview or add more, so wait for its list before moving on
    const isWaitingForServerList = isPreview && !isOffline;

    const confirmButtonOptions = {
        showButton: true,
        text: translate('common.continue'),
        style: styles.justifyContentCenter,
        isDisabled: !hasSelectedTransaction || isWaitingForServerList,
        isLoading: isWaitingForServerList,
        onConfirm: handleConfirm,
    };

    const filteredTransactions = eligibleTransactions?.filter((transaction) => {
        return !isIOUReport(transaction?.reportID);
    });

    if (filteredTransactions?.length === 0) {
        return (
            <ScrollView contentContainerStyle={[styles.flexGrow1, styles.flexShrink0]}>
                <EmptyStateComponent
                    cardStyles={[styles.appBG]}
                    cardContentStyles={[styles.p0]}
                    headerMedia={illustrations.EmptyShelves}
                    title={translate('transactionMerge.listPage.noEligibleExpenseFound')}
                    subtitleText={subTitleContent}
                    headerStyles={[styles.emptyStateCardIllustrationContainer, styles.mb5]}
                    headerContentStyles={styles.emptyStateTransactionMergeIllustration}
                />
            </ScrollView>
        );
    }

    return (
        <SelectionList<MergeTransactionListItemType>
            data={filteredData}
            onSelectRow={handleSelectRow}
            ListItem={MergeTransactionItem}
            customListHeader={headerContent}
            confirmButtonOptions={confirmButtonOptions}
            customLoadingPlaceholder={<MergeExpensesSkeleton fixedNumItems={3} />}
            shouldShowLoadingPlaceholder={!eligibleTransactions}
            listFooterContent={
                isWaitingForServerList ? (
                    <View style={[styles.mhn4, styles.ph1]}>
                        <MergeExpensesSkeleton fixedNumItems={1} />
                    </View>
                ) : undefined
            }
            textInputOptions={textInputOptions}
            shouldShowTextInput={shouldShowTextInput}
            style={{
                listStyle: [styles.mh5, styles.tableTopRadius, styles.tableBottomRadius, styles.mb4, styles.overflowHidden],
                contentContainerStyle: [styles.pb0, styles.tableBottomRadius, styles.overflowHidden],
            }}
        />
    );
}

export default MergeTransactionsListContent;

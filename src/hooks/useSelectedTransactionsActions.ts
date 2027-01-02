import type {DropdownOption} from '@components/ButtonWithDropdownMenu/types';
import {useDelegateNoAccessActions, useDelegateNoAccessState} from '@components/DelegateNoAccessModalProvider';
import type {PopoverMenuItem} from '@components/PopoverMenu';
import {useSearchQueryContext, useSearchSelectionActions, useSearchSelectionContext} from '@components/Search/SearchContext';

import {canQueueBulkAction} from '@libs/actions/BulkAction';
import {initBulkEditDraftTransaction} from '@libs/actions/IOU/BulkEdit';
import {unholdRequest} from '@libs/actions/IOU/Hold';
import {setupMergeTransactionDataAndNavigate} from '@libs/actions/MergeTransaction';
import {exportReportToCSV} from '@libs/actions/Report';
import {getExportTemplates, handlePreventSearchAPI, queueBulkUnholdSelectedExpenses} from '@libs/actions/Search';
import initSplitExpense from '@libs/actions/SplitExpenses';
import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';
import createDynamicRoute from '@libs/Navigation/helpers/dynamicRoutesUtils/createDynamicRoute';
import Navigation, {navigationRef} from '@libs/Navigation/Navigation';
import {getLoginByAccountID} from '@libs/PersonalDetailsUtils';
import {getIOUActionForTransactionID, getOriginalMessage, getReportAction, isDeletedAction, isMoneyRequestAction} from '@libs/ReportActionsUtils';
import {isMergeActionForSelectedTransactions, isSplitAction} from '@libs/ReportSecondaryActionUtils';
import {
    canDeleteCardTransaction,
    canDeleteMoneyRequestReport,
    canDeleteTransaction,
    canEditFieldOfMoneyRequest,
    canEditMultipleTransactions,
    canHoldUnholdReportAction,
    canRejectReportAction,
    canUserPerformWriteAction as canUserPerformWriteActionReportUtils,
    getReportOrDraftReport,
    isInvoiceReport,
    isMoneyRequestReport as isMoneyRequestReportUtils,
    isTrackExpenseReport,
} from '@libs/ReportUtils';
import {getCurrentSearchQueryJSON} from '@libs/SearchQueryUtils';
import {getChildTransactions, getOriginalTransactionWithSplitInfo, hasTransactionBeenRejected, isManagedCardTransaction} from '@libs/TransactionUtils';

import type {IOUType} from '@src/CONST';
import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES, {DYNAMIC_ROUTES} from '@src/ROUTES';
import type {Route} from '@src/ROUTES';
import type {ExportTemplate, Policy, Report, ReportAction, Session, Transaction} from '@src/types/onyx';

import {isActingAsDelegateSelector} from '@selectors/Account';
import {isTrackIntentUserSelector} from '@selectors/Onboarding';
import {policyExpenseChatSelector} from '@selectors/Report';
import {isActionLoadingSelector} from '@selectors/ReportMetaData';
import {useCallback, useMemo, useRef, useState} from 'react';
import {DeviceEventEmitter} from 'react-native';

import useAllTransactions from './useAllTransactions';
import useConfirmModal from './useConfirmModal';
import {useCurrencyListActions} from './useCurrencyList';
import useCurrentUserPersonalDetails from './useCurrentUserPersonalDetails';
import useDefaultExpensePolicy from './useDefaultExpensePolicy';
import useDelegateAccountID from './useDelegateAccountID';
import useDeleteTransactions from './useDeleteTransactions';
import useDuplicateTransactionsAndViolations from './useDuplicateTransactionsAndViolations';
import {useMemoizedLazyExpensifyIcons} from './useLazyAsset';
import useLocalize from './useLocalize';
import useNetworkWithOfflineStatus from './useNetworkWithOfflineStatus';
import useOnyx from './useOnyx';
import useOutstandingReportsByPolicyID from './useOutstandingReportsByPolicyID';
import usePermissions from './usePermissions';
import {useAllPersonalDetails} from './usePersonalDetails';
import usePersonalPolicy from './usePersonalPolicy';
import useReportIsArchived from './useReportIsArchived';
import useReportTransactions from './useReportTransactions';
import useRestrictedActionPolicyID from './useRestrictedActionPolicyID';
import {shouldShowBulkDuplicateOption} from './useSearchBulkActions';
import useSplitEffectivePolicy from './useSplitEffectivePolicy';

const {HOLD, UNHOLD, MOVE, MERGE, SPLIT, DUPLICATE} = CONST.REPORT.SELECTED_TRANSACTIONS_BULK_ACTION_TYPES;

function useSelectedTransactionsActions({
    report,
    reportActions,
    allTransactionsLength,
    session,
    onExportFailed,
    onExportOffline,
    policy,
    beginExportWithTemplate,
    isOnSearch,
    onDeleteSelected,
}: {
    report?: Report;
    reportActions: ReportAction[];
    allTransactionsLength: number;
    session?: Session;
    onExportFailed?: () => void;
    onExportOffline?: () => void;
    policy?: Policy;
    beginExportWithTemplate: (templateName: string, templateType: string, transactionIDList: string[], exportName: string, policyID?: string) => void;
    isOnSearch?: boolean;
    onDeleteSelected?: (handleDeleteTransactions: () => void, handleDeleteTransactionsWithNavigation: (backToRoute?: Route) => void) => void | Promise<void>;
}) {
    const {isOffline} = useNetworkWithOfflineStatus();
    const {isDelegateAccessRestricted} = useDelegateNoAccessState();
    const {showDelegateNoAccessModal} = useDelegateNoAccessActions();
    const {selectedTransactionIDs, selectedTransactions: selectedTransactionsMeta} = useSearchSelectionContext();
    const {currentSearchHash} = useSearchQueryContext();
    const {clearSelectedTransactions} = useSearchSelectionActions();
    const allTransactions = useAllTransactions();
    const [allReports] = useOnyx(ONYXKEYS.COLLECTION.REPORT);
    const [allReportActions] = useOnyx(ONYXKEYS.COLLECTION.REPORT_ACTIONS);
    const [allPolicies] = useOnyx(ONYXKEYS.COLLECTION.POLICY);
    const [cardList] = useOnyx(ONYXKEYS.CARD_LIST);
    const outstandingReportsByPolicyID = useOutstandingReportsByPolicyID();
    const [integrationsExportTemplates] = useOnyx(ONYXKEYS.NVP_INTEGRATION_SERVER_EXPORT_TEMPLATES);
    const [csvExportLayouts] = useOnyx(ONYXKEYS.NVP_CSV_EXPORT_LAYOUTS);
    const [allTransactionViolations] = useOnyx(ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS);
    const [allReportNameValuePairs] = useOnyx(ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS);
    const [selfDMReportID] = useOnyx(ONYXKEYS.SELF_DM_REPORT_ID);
    const [rules] = useOnyx(ONYXKEYS.COLLECTION.RULE);
    const firstSelectedTransaction = allTransactions?.[`${ONYXKEYS.COLLECTION.TRANSACTION}${selectedTransactionIDs.at(0)}`];
    const splitEffectivePolicy = useSplitEffectivePolicy(report, undefined, firstSelectedTransaction);
    const personalPolicy = usePersonalPolicy();
    const restrictedActionPolicyID = useRestrictedActionPolicyID(policy);
    const {getCurrencyDecimals, getCurrencySymbol} = useCurrencyListActions();
    const [isTrackIntentUser] = useOnyx(ONYXKEYS.NVP_INTRO_SELECTED, {selector: isTrackIntentUserSelector});

    const expensifyIcons = useMemoizedLazyExpensifyIcons([
        'Stopwatch',
        'Trashcan',
        'ArrowRight',
        'Table',
        'TablePencil',
        'DocumentMerge',
        'Export',
        'ArrowCollapse',
        'ArrowSplit',
        'ThumbsDown',
        'ExpenseCopy',
        'Pencil',
    ] as const);

    const {duplicateTransactions, duplicateTransactionViolations} = useDuplicateTransactionsAndViolations(selectedTransactionIDs);
    const isReportArchived = useReportIsArchived(report?.reportID);
    const reportTransactions = useReportTransactions(report?.reportID);
    const {isBetaEnabled} = usePermissions();
    const {deleteTransactions, shouldOpenSplitExpenseEditFlowOnDelete} = useDeleteTransactions({report, reportActions, policy});
    const {login, accountID: currentUserAccountID} = useCurrentUserPersonalDetails();
    const delegateAccountID = useDelegateAccountID();
    const [isActingAsDelegate = false] = useOnyx(ONYXKEYS.ACCOUNT, {selector: isActingAsDelegateSelector});
    const [isReportActionLoading] = useOnyx(`${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}${getNonEmptyStringOnyxID(report?.reportID)}`, {selector: isActionLoadingSelector});
    const [personalDetails] = useAllPersonalDetails();
    const defaultExpensePolicy = useDefaultExpensePolicy();

    const selectedTransactionsList = selectedTransactionIDs.reduce((acc, transactionID) => {
        const transaction = allTransactions?.[`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`];
        if (transaction) {
            acc.push(transaction);
        }
        return acc;
    }, [] as Transaction[]);

    const knownOwnerIDs = new Set<number>();
    let hasUnknownOwner = false;

    for (const selectedTransaction of selectedTransactionsList) {
        const transactionID = selectedTransaction?.transactionID;
        const reportID = selectedTransaction?.reportID;

        const metadataOwnerID = selectedTransactionsMeta?.[transactionID]?.ownerAccountID;
        if (typeof metadataOwnerID === 'number') {
            knownOwnerIDs.add(metadataOwnerID);
            continue;
        }

        if (!reportID || reportID === CONST.REPORT.UNREPORTED_REPORT_ID) {
            hasUnknownOwner = true;
            continue;
        }

        // reportID is the selected expense's own report, which is never a draft, so there is nothing to look up in REPORT_DRAFT.
        const parentReport = getReportOrDraftReport({reportID, report: allReports?.[`${ONYXKEYS.COLLECTION.REPORT}${reportID}`], reportDraft: {}});
        const ownerAccountID = parentReport?.ownerAccountID;

        if (typeof ownerAccountID === 'number') {
            knownOwnerIDs.add(ownerAccountID);
        } else {
            hasUnknownOwner = true;
        }
    }

    const hasTransactionsFromMultipleOwners = hasUnknownOwner ? knownOwnerIDs.size > 0 || selectedTransactionIDs.length > 1 : knownOwnerIDs.size > 1;

    // The `reportActions` prop is the paginated chain, so it can miss IOU actions that are already in Onyx. Also search the full collection.
    // Build each report's combined list once per render, because this is called inside several loops over the selected transactions.
    const combinedReportActionsByReportID = new Map<string | undefined, ReportAction[]>();
    const getCombinedReportActions = (reportID: string | undefined) => {
        let combinedReportActions = combinedReportActionsByReportID.get(reportID);
        if (!combinedReportActions) {
            const onyxReportActions = Object.values(allReportActions?.[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`] ?? {});
            // Search both sources together, so a live action in either one wins over a deleted action in the collection
            combinedReportActions = [...onyxReportActions, ...reportActions];
            combinedReportActionsByReportID.set(reportID, combinedReportActions);
        }
        return combinedReportActions;
    };
    const getTransactionIOUAction = (transaction: Transaction | undefined, transactionID: string) => {
        // Unreported expenses keep their IOU action under the self-DM report rather than under `transaction.reportID`
        const transactionReportID = !transaction?.reportID || transaction.reportID === CONST.REPORT.UNREPORTED_REPORT_ID ? selfDMReportID : transaction.reportID;
        return getIOUActionForTransactionID(getCombinedReportActions(transactionReportID), transactionID, true);
    };

    const {translate, localeCompare} = useLocalize();
    const {showConfirmModal} = useConfirmModal();
    const [isDeleteModalVisible, setIsDeleteModalVisible] = useState(false);

    const selectedTransactionsForDuplicate = useMemo(() => {
        const map: Record<string, {reportID?: string}> = {};
        for (const id of selectedTransactionIDs) {
            const transaction = allTransactions?.[`${ONYXKEYS.COLLECTION.TRANSACTION}${id}`];
            map[id] = {reportID: transaction?.reportID};
        }
        return map;
    }, [selectedTransactionIDs, allTransactions]);

    const activePolicyExpenseChatSelector = useMemo(() => policyExpenseChatSelector(currentUserAccountID, defaultExpensePolicy?.id), [currentUserAccountID, defaultExpensePolicy?.id]);
    const [activePolicyExpenseChat] = useOnyx(ONYXKEYS.COLLECTION.REPORT, {selector: activePolicyExpenseChatSelector});

    const isDuplicateOptionVisible = useMemo(
        () =>
            shouldShowBulkDuplicateOption({
                selectedTransactionsKeys: selectedTransactionIDs,
                selectedTransactions: selectedTransactionsForDuplicate,
                allTransactions,
                allReports,
                allTransactionViolations,
                allReportNameValuePairs,
                defaultExpensePolicyID: defaultExpensePolicy?.id,
                activePolicyExpenseChat,
                typeExpenseReport: false,
                searchData: undefined,
            }),
        [
            selectedTransactionIDs,
            selectedTransactionsForDuplicate,
            allTransactions,
            allReports,
            allTransactionViolations,
            allReportNameValuePairs,
            defaultExpensePolicy?.id,
            activePolicyExpenseChat,
        ],
    );

    const duplicateHandlerRef = useRef<() => void>(() => {});
    const setDuplicateHandler = useCallback((handler: () => void) => {
        duplicateHandlerRef.current = handler;
    }, []);
    const invokeDuplicateHandler = useCallback(() => {
        duplicateHandlerRef.current();
    }, []);

    const isTrackExpenseThread = isTrackExpenseReport(report);
    const isInvoice = isInvoiceReport(report);

    let iouType: IOUType = CONST.IOU.TYPE.SUBMIT;

    if (isTrackExpenseThread) {
        iouType = CONST.IOU.TYPE.TRACK;
    }
    if (isInvoice) {
        iouType = CONST.IOU.TYPE.INVOICE;
    }

    const handleDeleteTransactions = () => {
        const deleteResult = deleteTransactions(selectedTransactionIDs, duplicateTransactions, duplicateTransactionViolations, isOnSearch ? currentSearchHash : undefined);
        setIsDeleteModalVisible(false);

        if (deleteResult.action === 'redirected') {
            return deleteResult;
        }

        clearSelectedTransactions(true);
        Navigation.removeReportScreen(new Set(deleteResult.deletedTransactionThreadReportIDs));
        return deleteResult;
    };

    const handleDeleteTransactionsWithNavigation = (backToRoute?: Route) => {
        if (shouldOpenSplitExpenseEditFlowOnDelete(selectedTransactionIDs)) {
            handleDeleteTransactions();
            return;
        }

        Navigation.goBack(backToRoute);

        if (!backToRoute && !navigationRef.canGoBack()) {
            handleDeleteTransactions();
            return;
        }

        // When deleting IOUs on the search route, as soon as Navigation.goBack returns to the search route,
        // the search API may be triggered.
        // At this point, the transaction has not yet been deleted on the server, which causes the report
        // to disappear > reappear > and then disappear again.
        // Since the search API above will return data where the transaction has not yet been deleted,
        // we temporarily prevent the search API from being triggered until handleDeleteTransactions is completed.
        const currentSearchQueryJSON = getCurrentSearchQueryJSON();
        const {enableSearchAPIPrevention, disableSearchAPIPrevention} = handlePreventSearchAPI(currentSearchQueryJSON?.hash);
        enableSearchAPIPrevention?.();

        const listener = DeviceEventEmitter.addListener(CONST.EVENTS.TRANSITION_END_SCREEN_WRAPPER, () => {
            handleDeleteTransactions();
            listener.remove();
            disableSearchAPIPrevention?.();
        });
    };

    const showDeleteModal = () => {
        setIsDeleteModalVisible(true);
    };

    const hideDeleteModal = () => {
        setIsDeleteModalVisible(false);
    };

    let computedOptions: Array<DropdownOption<string>> = [];
    if (selectedTransactionIDs.length) {
        const options = [];

        // Check the beta first, so users without it skip checking edit permissions for every selected expense on each selection change
        const canEditMultiple = isBetaEnabled(CONST.BETAS.BULK_EDIT) && canEditMultipleTransactions(selectedTransactionsList, allReportActions, allReports, allPolicies, rules);

        if (canEditMultiple) {
            options.push({
                text: translate('search.bulkActions.editMultiple'),
                icon: expensifyIcons.Pencil,
                value: CONST.SEARCH.BULK_ACTION_TYPES.EDIT,
                sentryLabel: CONST.SENTRY_LABEL.REPORT.SELECTED_EXPENSES_MENU_EDIT_MULTIPLE,
                onSelected: () => {
                    initBulkEditDraftTransaction(selectedTransactionIDs);
                    Navigation.navigate(ROUTES.SEARCH_EDIT_MULTIPLE_TRANSACTIONS_RHP);
                },
            });
        }
        const isMoneyRequestReport = isMoneyRequestReportUtils(report);
        const isReportReimbursed = report?.stateNum === CONST.REPORT.STATE_NUM.APPROVED && report?.statusNum === CONST.REPORT.STATUS_NUM.REIMBURSED;

        let canHoldTransactions = selectedTransactionsList.length > 0 && isMoneyRequestReport && !isReportReimbursed;
        let canUnholdTransactions = selectedTransactionsList.length > 0 && isMoneyRequestReport;
        const reportOwnerLogin = getLoginByAccountID(report?.ownerAccountID, personalDetails);
        const reportManagerLogin = getLoginByAccountID(report?.managerID, personalDetails);

        for (const selectedTransaction of selectedTransactionsList) {
            if (!canHoldTransactions && !canUnholdTransactions) {
                continue;
            }

            if (!selectedTransaction?.transactionID) {
                canHoldTransactions = false;
                canUnholdTransactions = false;
                continue;
            }
            const iouReportAction = getTransactionIOUAction(selectedTransaction, selectedTransaction.transactionID);
            const holdReportAction = getReportAction(iouReportAction?.childReportID, `${selectedTransaction?.comment?.hold ?? ''}`);
            const {canHoldRequest, canUnholdRequest} = canHoldUnholdReportAction(
                report,
                iouReportAction,
                holdReportAction,
                selectedTransaction,
                policy,
                currentUserAccountID,
                rules,
                reportOwnerLogin,
                reportManagerLogin,
                // The paginated `reportActions` prop can miss the report's latest forward, so the hold check reads its combined history like the delete check
                getCombinedReportActions(report?.reportID),
            );

            canHoldTransactions = canHoldTransactions && canHoldRequest;
            canUnholdTransactions = canUnholdTransactions && canUnholdRequest;
        }

        if (canHoldTransactions) {
            options.push({
                text: translate('iou.hold'),
                icon: expensifyIcons.Stopwatch,
                value: HOLD,
                sentryLabel: CONST.SENTRY_LABEL.REPORT.SELECTED_EXPENSES_MENU_HOLD,
                onSelected: () => {
                    if (isDelegateAccessRestricted) {
                        showDelegateNoAccessModal();
                        return;
                    }

                    if (!report?.reportID) {
                        return;
                    }
                    Navigation.navigate(createDynamicRoute(DYNAMIC_ROUTES.HOLD_TRANSACTIONS.path));
                },
            });
        }

        // The hold can't be removed again while the bulk action that removes it is still running
        if (canUnholdTransactions && (isOffline || !isReportActionLoading)) {
            options.push({
                text: translate('iou.unhold'),
                icon: expensifyIcons.Stopwatch,
                value: UNHOLD,
                sentryLabel: CONST.SENTRY_LABEL.REPORT.SELECTED_EXPENSES_MENU_UNHOLD,
                onSelected: () => {
                    if (isDelegateAccessRestricted) {
                        showDelegateNoAccessModal();
                        return;
                    }

                    if (canQueueBulkAction(selectedTransactionIDs.length, isActingAsDelegate)) {
                        const selectedReportIDs = [...new Set(selectedTransactionsList.map((transaction) => transaction.reportID).filter((reportID) => reportID !== undefined))];
                        queueBulkUnholdSelectedExpenses(selectedTransactionIDs, selectedReportIDs);
                        clearSelectedTransactions(true);
                        return;
                    }

                    // allReports is a render snapshot, so each unhold starts from the totals the previous unhold on the same
                    // report returned. Otherwise every unhold adds to the original totals and the last one overwrites the others.
                    const updatedReports = new Map<string, Report>();
                    for (const transactionID of selectedTransactionIDs) {
                        const transaction = allTransactions?.[`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`];
                        const action = getTransactionIOUAction(transaction, transactionID);
                        if (!action?.childReportID) {
                            continue;
                        }
                        const transactionViolations = allTransactionViolations?.[`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transactionID}`];
                        const transactionReportKey = `${ONYXKEYS.COLLECTION.REPORT}${transaction?.reportID}`;
                        const updatedReport = unholdRequest({
                            transactionID,
                            transaction,
                            reportID: action.childReportID,
                            transactionReport: updatedReports.get(transactionReportKey) ?? allReports?.[transactionReportKey],
                            report: allReports?.[`${ONYXKEYS.COLLECTION.REPORT}${action.childReportID}`],
                            policy,
                            isOffline,
                            currentUserLogin: login ?? '',
                            currentUserAccountID,
                            transactionViolations,
                            isTrackIntentUser,
                            delegateAccountID,
                            rules,
                        });
                        if (updatedReport) {
                            updatedReports.set(transactionReportKey, updatedReport);
                        }
                    }
                    clearSelectedTransactions(true);
                },
            });
        }

        const hasNoRejectedTransaction = selectedTransactionIDs.every((id) => !hasTransactionBeenRejected(allTransactionViolations?.[ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS + id] ?? []));
        const canRejectTransactions =
            selectedTransactionsList.length > 0 && isMoneyRequestReport && !!report && canRejectReportAction(report, session?.accountID, policy) && hasNoRejectedTransaction;
        if (canRejectTransactions) {
            options.push({
                text: translate('search.bulkActions.reject'),
                icon: expensifyIcons.ThumbsDown,
                value: CONST.REPORT.SECONDARY_ACTIONS.REJECT,
                sentryLabel: CONST.SENTRY_LABEL.REPORT.SELECTED_EXPENSES_MENU_REJECT,
                onSelected: () => {
                    if (isDelegateAccessRestricted) {
                        showDelegateNoAccessModal();
                        return;
                    }

                    Navigation.navigate(ROUTES.SEARCH_MONEY_REQUEST_REPORT_REJECT_TRANSACTIONS.getRoute({reportID: report.reportID}));
                },
            });
        }

        // Gets the list of options for the export sub-menu
        const getExportOptions = (): PopoverMenuItem[] => {
            const exportOptions: PopoverMenuItem[] = [];

            // If we've selected all the transactions on the report, we can also provide the report level export option
            const includeReportLevelExport = allTransactionsLength === selectedTransactionIDs.length;

            // The export templates available to the user, pre-grouped and sorted alphabetically. The basic export is part of the default group so it's sorted alongside the other default templates.
            const {customTemplates, defaultTemplates} = getExportTemplates(
                integrationsExportTemplates ?? [],
                csvExportLayouts ?? {},
                translate,
                localeCompare,
                policy,
                includeReportLevelExport,
                true,
            );
            // Builds a single export sub-menu item for a template. `isDefaultTemplate` picks the icon and `addSeparatorBefore` draws the divider at the top of each group.
            const buildExportOption = (template: ExportTemplate, isDefaultTemplate: boolean, addSeparatorBefore: boolean): PopoverMenuItem => {
                // The basic export is a plain CSV download, so it uses its own handler rather than the template export flow
                const isBasicExport = template.templateName === CONST.REPORT.EXPORT_OPTIONS.DOWNLOAD_CSV;
                return {
                    text: template.name,
                    icon: isDefaultTemplate ? expensifyIcons.Table : expensifyIcons.TablePencil,
                    description: template.description,
                    sentryLabel: CONST.SENTRY_LABEL.REPORT.SELECTED_EXPENSES_EXPORT_TEMPLATE,
                    onSelected: isBasicExport
                        ? () => {
                              if (!report) {
                                  return;
                              }
                              if (isOffline) {
                                  onExportOffline?.();
                                  return;
                              }
                              exportReportToCSV(
                                  {reportID: report.reportID, transactionIDList: selectedTransactionIDs},
                                  () => {
                                      onExportFailed?.();
                                  },
                                  translate,
                                  reportTransactions,
                              );
                              clearSelectedTransactions(true);
                          }
                        : () => beginExportWithTemplate(template.templateName, template.type, selectedTransactionIDs, template.name, template.policyID),
                    shouldCallAfterModalHide: true,
                    addSeparatorBefore,
                };
            };

            // Add each group's templates separately so the icon and the group-boundary divider come from the group itself, not from an index into a combined list.
            for (const [index, template] of customTemplates.entries()) {
                exportOptions.push(buildExportOption(template, false, index === 0));
            }
            for (const [index, template] of defaultTemplates.entries()) {
                exportOptions.push(buildExportOption(template, true, index === 0));
            }

            return exportOptions;
        };

        options.push({
            value: CONST.REPORT.SECONDARY_ACTIONS.EXPORT,
            sentryLabel: CONST.SENTRY_LABEL.REPORT.SELECTED_EXPENSES_MENU_EXPORT,
            text: translate('common.export'),
            backButtonText: translate('common.export'),
            icon: expensifyIcons.Export,
            rightIcon: expensifyIcons.ArrowRight,
            subMenuItems: getExportOptions(),
        });

        const canSelectedExpensesBeMoved = selectedTransactionsList.every((transaction) => {
            if (!transaction) {
                return false;
            }
            const iouReportAction = getTransactionIOUAction(transaction, transaction.transactionID);
            const moneyRequestReportID =
                iouReportAction?.reportID ?? (isMoneyRequestAction(iouReportAction) ? getOriginalMessage(iouReportAction)?.IOUReportID : undefined) ?? transaction.reportID;
            const canMoveExpense = canEditFieldOfMoneyRequest({
                reportAction: iouReportAction,
                reportActions: allReportActions?.[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${moneyRequestReportID}`],
                fieldToEdit: CONST.EDIT_REQUEST_FIELD.REPORT,
                outstandingReportsByPolicyID,
                transaction,
                report,
                policy,
                reportNameValuePairs: allReportNameValuePairs,
                rules,
            });
            return canMoveExpense;
        });

        const canMergeTransaction =
            selectedTransactionsList.length < 3 && report && policy && isMergeActionForSelectedTransactions(selectedTransactionsList, [report], [policy], rules, personalDetails);
        if (canMergeTransaction) {
            const transactionID = selectedTransactionsList.at(0)?.transactionID;
            if (transactionID) {
                options.push({
                    text: translate('common.merge'),
                    icon: expensifyIcons.ArrowCollapse,
                    value: MERGE,
                    sentryLabel: CONST.SENTRY_LABEL.REPORT.SELECTED_EXPENSES_MENU_MERGE,
                    onSelected: () =>
                        setupMergeTransactionDataAndNavigate(
                            transactionID,
                            selectedTransactionsList,
                            localeCompare,
                            translate,
                            getCurrencyDecimals,
                            [],
                            false,
                            isOnSearch,
                            selectedTransactionsList.length > 1 ? [policy, policy] : undefined,
                        ),
                });
            }
        }

        const canUserPerformWriteAction = canUserPerformWriteActionReportUtils(report, isReportArchived);
        if (canSelectedExpensesBeMoved && canUserPerformWriteAction && !hasTransactionsFromMultipleOwners) {
            options.push({
                text: translate('iou.moveExpenses'),
                icon: expensifyIcons.DocumentMerge,
                value: MOVE,
                sentryLabel: CONST.SENTRY_LABEL.REPORT.SELECTED_EXPENSES_MENU_MOVE_EXPENSES,
                onSelected: () => {
                    const shouldTurnOffSelectionMode = allTransactionsLength - selectedTransactionIDs.length <= 1;
                    const route = createDynamicRoute(DYNAMIC_ROUTES.MONEY_REQUEST_EDIT_REPORT.getRoute(CONST.IOU.ACTION.EDIT, iouType, report?.reportID, shouldTurnOffSelectionMode));
                    Navigation.navigate(route);
                },
            });
        }

        const firstTransaction = allTransactions?.[`${ONYXKEYS.COLLECTION.TRANSACTION}${selectedTransactionIDs.at(0)}`];
        const originalTransaction = allTransactions?.[`${ONYXKEYS.COLLECTION.TRANSACTION}${firstTransaction?.comment?.originalTransactionID}`];

        const {isExpenseSplit} = getOriginalTransactionWithSplitInfo(firstTransaction, originalTransaction);
        const parentReport = allReports?.[`${ONYXKEYS.COLLECTION.REPORT}${report?.parentReportID}`];
        const canSplitTransaction =
            selectedTransactionsList.length === 1 &&
            report &&
            !(isExpenseSplit && getChildTransactions(allTransactions, firstTransaction?.comment?.originalTransactionID).length > 1) &&
            isSplitAction({
                report,
                reportTransactions: [firstTransaction],
                originalTransaction,
                currentUserLogin: login ?? '',
                currentUserAccountID,
                rules,
                reportOwnerLogin,
                reportManagerLogin,
                policy,
                parentReport,
                // The paginated `reportActions` prop can miss the report's latest forward, so the split check reads its combined history like the delete check
                reportActions: getCombinedReportActions(report?.reportID),
            });

        if (canSplitTransaction) {
            options.push({
                text: translate('iou.split'),
                icon: expensifyIcons.ArrowSplit,
                value: SPLIT,
                sentryLabel: CONST.SENTRY_LABEL.REPORT.SELECTED_EXPENSES_MENU_SPLIT,
                onSelected: () => {
                    initSplitExpense(
                        firstTransaction,
                        report,
                        splitEffectivePolicy,
                        selfDMReportID,
                        restrictedActionPolicyID,
                        personalPolicy?.outputCurrency,
                        getCurrencyDecimals,
                        getCurrencySymbol,
                    );
                },
            });
        }

        if (isDuplicateOptionVisible) {
            const exceedsBulkDuplicateLimit = selectedTransactionIDs.length > CONST.SEARCH.BULK_DUPLICATE_LIMIT;
            // eslint-disable-next-line react-hooks/refs -- invokeDuplicateHandler reads a ref, but only at event-handler time (onSelected), never during render
            options.push({
                text: translate('search.bulkActions.duplicateExpense', {count: selectedTransactionIDs.length}),
                icon: expensifyIcons.ExpenseCopy,
                value: DUPLICATE,
                sentryLabel: CONST.SENTRY_LABEL.REPORT.SELECTED_EXPENSES_MENU_DUPLICATE,
                shouldCloseModalOnSelect: true,
                onSelected: () => {
                    if (exceedsBulkDuplicateLimit) {
                        showConfirmModal({
                            title: translate('common.duplicateExpense'),
                            prompt: translate('iou.bulkDuplicateLimit'),
                            confirmText: translate('common.buttonConfirm'),
                            shouldShowCancelButton: false,
                        });
                        return;
                    }
                    invokeDuplicateHandler();
                },
            });
        }

        const canAllSelectedTransactionsBeRemoved =
            !isReportArchived &&
            selectedTransactionsList.every((transaction) => {
                const action = getTransactionIOUAction(transaction, transaction.transactionID);

                // Some reported expenses have no IOU action, and the API still deletes them by transactionID, so the report-level delete rules decide.
                // The paginated `reportActions` prop can miss the latest workflow actions, so the check gets the report's combined history instead:
                // ownership fails closed on IOU reports, unreported expenses fall back to the card holder for managed cards, expense reports check
                // the submitter, and a forward since the last submit is not missed.
                if (!action) {
                    return (
                        !!report &&
                        typeof session?.accountID === 'number' &&
                        canDeleteMoneyRequestReport({
                            report,
                            reportTransactions: [transaction],
                            reportActions: getCombinedReportActions(report.reportID),
                            currentUserAccountID: session.accountID,
                            rules,
                            reportOwnerLogin,
                            reportManagerLogin,
                            policy,
                            cardList,
                        })
                    );
                }

                if (isDeletedAction(action)) {
                    return false;
                }

                if (isManagedCardTransaction(transaction)) {
                    return canDeleteCardTransaction(transaction, policy, cardList);
                }

                return typeof action?.actorAccountID === 'number' && typeof session?.accountID === 'number' && action.actorAccountID === session?.accountID;
            });

        const canRemoveReportTransaction = canDeleteTransaction(report, rules, isReportArchived);

        const shouldShowEditSplitOnDeleteAction = shouldOpenSplitExpenseEditFlowOnDelete(selectedTransactionIDs);

        if (canRemoveReportTransaction && canAllSelectedTransactionsBeRemoved) {
            options.push({
                text: shouldShowEditSplitOnDeleteAction ? translate('iou.editSplits') : translate('common.delete'),
                icon: shouldShowEditSplitOnDeleteAction ? expensifyIcons.ArrowSplit : expensifyIcons.Trashcan,
                value: CONST.REPORT.SECONDARY_ACTIONS.DELETE,
                sentryLabel: shouldShowEditSplitOnDeleteAction ? CONST.SENTRY_LABEL.REPORT.SELECTED_EXPENSES_MENU_SPLIT : CONST.SENTRY_LABEL.REPORT.SELECTED_EXPENSES_MENU_DELETE,
                shouldSkipDeleteModal: shouldShowEditSplitOnDeleteAction,
                onSelected: () => {
                    if (shouldShowEditSplitOnDeleteAction) {
                        handleDeleteTransactions();
                        return;
                    }

                    if (onDeleteSelected) {
                        onDeleteSelected(handleDeleteTransactions, handleDeleteTransactionsWithNavigation);
                    } else {
                        showDeleteModal();
                    }
                },
            });
        }

        computedOptions = options;
    }

    return {
        options: computedOptions,
        handleDeleteTransactions,
        handleDeleteTransactionsWithNavigation,
        isDeleteModalVisible,
        showDeleteModal,
        hideDeleteModal,
        isDuplicateOptionVisible,
        setDuplicateHandler,
        allTransactions,
        allReports,
    };
}

export default useSelectedTransactionsActions;

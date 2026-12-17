import EmptyStateComponent from '@components/EmptyStateComponent';

import useBlockDistanceRequest from '@hooks/useBlockDistanceRequest';
import {useMemoizedLazyExpensifyIcons, useMemoizedLazyIllustrations} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import useThemeStyles from '@hooks/useThemeStyles';

import {getDistanceExpenseTypeForPolicy} from '@libs/PolicyDistanceRatesUtils';
import {canAddTransaction, isArchivedReport, isTeachersUniteReport} from '@libs/ReportUtils';
import {shouldRestrictUserBillableActions} from '@libs/SubscriptionUtils';
import {cancelSpan} from '@libs/telemetry/activeSpans';

import Navigation from '@navigation/Navigation';

import {startDistanceRequest, startMoneyRequest} from '@userActions/IOU/MoneyRequest';
import {openUnreportedExpense} from '@userActions/Report';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import {validTransactionDraftIDsSelector} from '@src/selectors/TransactionDraft';
import type * as OnyxTypes from '@src/types/onyx';

import type {LayoutChangeEvent} from 'react-native';

import {accountIDSelector} from '@selectors/Session';
import React, {useEffect} from 'react';
import {View} from 'react-native';
import Onyx from 'react-native-onyx';

const minModalHeight = 380;

function SearchMoneyRequestReportEmptyState({report, policy, onLayout}: {report: OnyxTypes.Report; policy?: OnyxTypes.Policy; onLayout?: (event: LayoutChangeEvent) => void}) {
    const [reportNameValuePairs] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${report.reportID}`);
    const {translate} = useLocalize();
    const styles = useThemeStyles();
    const illustrations = useMemoizedLazyIllustrations(['FolderWithPapersAndWatch']);
    const expensifyIcons = useMemoizedLazyExpensifyIcons(['Location', 'Plus']);
    const [rules] = useOnyx(ONYXKEYS.COLLECTION.RULE);
    const reportId = report.reportID;
    const isReportArchived = isArchivedReport(reportNameValuePairs);
    const icons = useMemoizedLazyExpensifyIcons(['ReceiptPlus']);
    const canAddTransactionToReport = canAddTransaction(report, rules, isReportArchived);
    const blockDistanceRequestIfNeeded = useBlockDistanceRequest({
        policyID: policy?.id,
        isDistanceRequest: true,
    });
    const isReportTeachersUnite = isTeachersUniteReport(report);
    const addExpenseDropdownOptions = [
        // Teachers Unite doesn't support reimbursement, so "Create expense" and "Track distance" are hidden for those reports.
        ...(isReportTeachersUnite
            ? []
            : [
                  {
                      value: CONST.REPORT.ADD_EXPENSE_OPTIONS.CREATE_NEW_EXPENSE,
                      text: translate('iou.createExpense'),
                      sentryLabel: CONST.SENTRY_LABEL.REPORT.EMPTY_STATE.CREATE_EXPENSE,
                      icon: expensifyIcons.Plus,
                      shouldPassMenuHidden: true,
                      onSelected: async (menuHidden?: Promise<void>) => {
                          if (!reportId) {
                              return;
                          }
                          const [session, ownerBillingGracePeriodEnd, userBillingGracePeriodEnds, amountOwed, draftTransactions] = await Onyx.multiGet([
                              ONYXKEYS.SESSION,
                              ONYXKEYS.NVP_PRIVATE_OWNER_BILLING_GRACE_PERIOD_END,
                              ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_USER_BILLING_GRACE_PERIOD_END,
                              ONYXKEYS.NVP_PRIVATE_AMOUNT_OWED,
                              ONYXKEYS.COLLECTION.TRANSACTION_DRAFT,
                          ]);
                          const accountID = accountIDSelector(session) ?? CONST.DEFAULT_NUMBER_ID;
                          const draftTransactionIDs = validTransactionDraftIDsSelector(draftTransactions);
                          await menuHidden;
                          if (policy && shouldRestrictUserBillableActions(policy, ownerBillingGracePeriodEnd, userBillingGracePeriodEnds, amountOwed, accountID)) {
                              Navigation.navigate(ROUTES.RESTRICTED_ACTION.getRoute(policy.id));
                              return;
                          }
                          startMoneyRequest(CONST.IOU.TYPE.SUBMIT, reportId, draftTransactionIDs);
                      },
                  },
                  {
                      value: CONST.REPORT.ADD_EXPENSE_OPTIONS.TRACK_DISTANCE_EXPENSE,
                      text: translate('iou.trackDistance'),
                      sentryLabel: CONST.SENTRY_LABEL.REPORT.EMPTY_STATE.TRACK_DISTANCE,
                      icon: expensifyIcons.Location,
                      shouldPassMenuHidden: true,
                      onSelected: async (menuHidden?: Promise<void>) => {
                          if (!reportId) {
                              return;
                          }
                          const [session, ownerBillingGracePeriodEnd, userBillingGracePeriodEnds, amountOwed, draftTransactions, lastDistanceExpenseType] = await Onyx.multiGet([
                              ONYXKEYS.SESSION,
                              ONYXKEYS.NVP_PRIVATE_OWNER_BILLING_GRACE_PERIOD_END,
                              ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_USER_BILLING_GRACE_PERIOD_END,
                              ONYXKEYS.NVP_PRIVATE_AMOUNT_OWED,
                              ONYXKEYS.COLLECTION.TRANSACTION_DRAFT,
                              ONYXKEYS.NVP_LAST_DISTANCE_EXPENSE_TYPE,
                          ]);
                          const accountID = accountIDSelector(session) ?? CONST.DEFAULT_NUMBER_ID;
                          const draftTransactionIDs = validTransactionDraftIDsSelector(draftTransactions);
                          const distanceExpenseType = getDistanceExpenseTypeForPolicy(policy, lastDistanceExpenseType);
                          await menuHidden;
                          if (policy && shouldRestrictUserBillableActions(policy, ownerBillingGracePeriodEnd, userBillingGracePeriodEnds, amountOwed, accountID)) {
                              Navigation.navigate(ROUTES.RESTRICTED_ACTION.getRoute(policy.id));
                              return;
                          }
                          if (blockDistanceRequestIfNeeded()) {
                              return;
                          }
                          startDistanceRequest(CONST.IOU.TYPE.SUBMIT, reportId, draftTransactionIDs, distanceExpenseType);
                      },
                  },
              ]),
        {
            value: CONST.REPORT.ADD_EXPENSE_OPTIONS.ADD_EXISTING_EXPENSE,
            text: translate('iou.addExistingExpense'),
            sentryLabel: CONST.SENTRY_LABEL.REPORT.EMPTY_STATE.ADD_EXISTING_EXPENSE,
            icon: icons.ReceiptPlus,
            shouldPassMenuHidden: true,
            onSelected: async (menuHidden?: Promise<void>) => {
                const [session, ownerBillingGracePeriodEnd, userBillingGracePeriodEnds, amountOwed] = await Onyx.multiGet([
                    ONYXKEYS.SESSION,
                    ONYXKEYS.NVP_PRIVATE_OWNER_BILLING_GRACE_PERIOD_END,
                    ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_USER_BILLING_GRACE_PERIOD_END,
                    ONYXKEYS.NVP_PRIVATE_AMOUNT_OWED,
                ]);
                const accountID = accountIDSelector(session) ?? CONST.DEFAULT_NUMBER_ID;
                await menuHidden;
                if (policy && shouldRestrictUserBillableActions(policy, ownerBillingGracePeriodEnd, userBillingGracePeriodEnds, amountOwed, accountID)) {
                    Navigation.navigate(ROUTES.RESTRICTED_ACTION.getRoute(policy.id));
                    return;
                }
                openUnreportedExpense(reportId);
            },
        },
    ];

    useEffect(() => {
        cancelSpan(`${CONST.TELEMETRY.SPAN_OPEN_REPORT}_${report.reportID}`);
    }, [report.reportID]);

    return (
        <View
            style={styles.flex1}
            onLayout={onLayout}
        >
            <EmptyStateComponent
                cardStyles={[styles.appBG]}
                cardContentStyles={[styles.pb0]}
                headerMedia={illustrations.FolderWithPapersAndWatch}
                title={translate('search.moneyRequestReport.emptyStateTitle')}
                headerStyles={[styles.emptyStateMoneyRequestReport]}
                headerContentStyles={[styles.emptyStateFolderStaticIllustration]}
                minModalHeight={minModalHeight}
                buttons={
                    canAddTransactionToReport
                        ? [
                              {
                                  buttonText: translate('iou.addExpense'),
                                  sentryLabel: CONST.SENTRY_LABEL.REPORT.EMPTY_STATE.ADD_EXPENSE,
                                  buttonAction: () => {},
                                  buttonVariant: CONST.BUTTON_VARIANT.SUCCESS,
                                  isDisabled: false,
                                  dropDownOptions: addExpenseDropdownOptions,
                              },
                          ]
                        : []
                }
            />
        </View>
    );
}

export default SearchMoneyRequestReportEmptyState;

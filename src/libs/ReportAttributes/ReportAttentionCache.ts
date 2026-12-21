/**
 * The attention part of the report attributes: whether each report needs the current user (with its green badge), its
 * errors and its one-transaction thread. The LHN filters every report by it, so it is kept for all reports.
 */
import {hasKeyTriggeredCompute} from '@libs/actions/OnyxDerived/utils';
import {getCachedEnvironment} from '@libs/Environment/getEnvironment';
import {getIsOffline} from '@libs/NetworkState';
import Permissions from '@libs/Permissions';
import {generateReportAttributes, isArchivedReport, isSupportTicket, isValidReport} from '@libs/ReportUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {ReportAttention, ReportAttentionDerivedValue} from '@src/types/onyx';
import type {Errors} from '@src/types/onyx/OnyxCommon';
import {isEmptyObject} from '@src/types/utils/EmptyObject';
import ObjectUtils from '@src/types/utils/ObjectUtils';

import type {OnyxStateView} from 'react-native-onyx';

import type {DependencyValues} from './createReportPartCache';

import createReportChangeTracker from './createReportChangeTracker';
import createReportPartCache from './createReportPartCache';
import getReportIDFromKey from './getReportIDFromKey';
import getTransactionsByReportID from './getTransactionsByReportID';
import isChildOfAccessiblePolicyExpenseChat from './isChildOfAccessiblePolicyExpenseChat';

const REPORT_ATTENTION_DEPENDENCIES = [
    ONYXKEYS.COLLECTION.REPORT,
    ONYXKEYS.COLLECTION.REPORT_ACTIONS,
    ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS,
    ONYXKEYS.COLLECTION.TRANSACTION,
    ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS,
    ONYXKEYS.COLLECTION.POLICY,
    ONYXKEYS.COLLECTION.REPORT_METADATA,
    ONYXKEYS.CARD_LIST,
    ONYXKEYS.SESSION,
    ONYXKEYS.BETAS,
    ONYXKEYS.BETA_CONFIGURATION,
    ONYXKEYS.BETA_OVERRIDES,
] as const;

type ReportAttentionInputs = DependencyValues<typeof REPORT_ATTENTION_DEPENDENCIES>;

const EMPTY_REPORT_ATTENTION: ReportAttentionDerivedValue = {};

const changeTracker = createReportChangeTracker();

// The errors are rebuilt on every compute, but their values are the messages stored on the report and its actions.
const areReportErrorsEqual = (previous: Errors, next: Errors): boolean => {
    const previousKeys = Object.keys(previous);
    return previousKeys.length === Object.keys(next).length && previousKeys.every((key) => key in next && previous[key] === next[key]);
};

// Lists every ReportAttention field, so a field added to the type fails the typecheck until it's compared below.
const REPORT_ATTENTION_FIELDS: Record<keyof ReportAttention, true> = {
    requiresAttention: true,
    actionBadge: true,
    actionTargetReportActionID: true,
    reportErrors: true,
    areErrorsShownOnParentChat: true,
    hasViolationsToDisplayInLHN: true,
    oneTransactionThreadReportID: true,
};

const REPORT_ATTENTION_FIELD_NAMES = ObjectUtils.typedKeys(REPORT_ATTENTION_FIELDS);

const areReportAttentionsEqual = (previous: ReportAttention, next: ReportAttention): boolean =>
    REPORT_ATTENTION_FIELD_NAMES.every((field) => (field === 'reportErrors' ? areReportErrorsEqual(previous.reportErrors, next.reportErrors) : previous[field] === next[field]));

function isTravelApprovalEnabled([, , , , , , , , , betas, betaConfiguration, betaOverrides]: ReportAttentionInputs) {
    return Permissions.isBetaEnabled(CONST.BETAS.TRAVEL_APPROVAL, betas, betaConfiguration, betaOverrides, getCachedEnvironment());
}

function computeAttention(reportID: string, inputs: ReportAttentionInputs, travelApprovalEnabled: boolean): ReportAttention | undefined {
    const [reports, reportActions, reportNameValuePairs, transactions, transactionViolations, policies, reportMetadata, cardList, session] = inputs;
    const report = reports?.[`${ONYXKEYS.COLLECTION.REPORT}${reportID}`];
    if (!report || !isValidReport(report)) {
        return undefined;
    }
    const chatReport = reports?.[`${ONYXKEYS.COLLECTION.REPORT}${report.chatReportID}`];
    const isReportArchived = isArchivedReport(reportNameValuePairs?.[`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${report.reportID}`]);
    const {hasAnyViolations, requiresAttention, reportErrors, oneTransactionThreadReportID, actionBadge, actionTargetReportActionID} = generateReportAttributes({
        report,
        chatReport,
        reportActions,
        transactionViolations,
        isReportArchived,
        allTransactions: transactions,
        reports,
        policies,
        reportMetadata: reportMetadata?.[`${ONYXKEYS.COLLECTION.REPORT_METADATA}${report.reportID}`],
        cardList,
        currentUserAccountID: session?.accountID ?? CONST.DEFAULT_NUMBER_ID,
        currentUserLogin: session?.email ?? '',
        // Read the in-memory offline state directly. Going offline doesn't trigger a recompute.
        isOffline: getIsOffline(),
        reportsTransactions: getTransactionsByReportID(transactions),
        allReportNameValuePairs: reportNameValuePairs,
        isTravelApprovalEnabled: travelApprovalEnabled,
    });

    // A report with errors always has a red dot reason. The status part shows it on the parent workspace chat instead of
    // on the report when the user can see that chat and the report shows no green dot of its own.
    const areErrorsShownOnParentChat =
        !isEmptyObject(reportErrors) && !isReportArchived && !isSupportTicket(report) && !requiresAttention && isChildOfAccessiblePolicyExpenseChat(chatReport, policies);

    return {
        requiresAttention,
        actionBadge,
        actionTargetReportActionID,
        reportErrors,
        areErrorsShownOnParentChat,
        hasViolationsToDisplayInLHN: hasAnyViolations,
        oneTransactionThreadReportID,
    };
}

const reportAttentionCache = createReportPartCache({
    name: 'attention',
    dependencies: REPORT_ATTENTION_DEPENDENCIES,
    emptyValue: EMPTY_REPORT_ATTENTION,
    compute: (inputs, {sourceValues, triggeredKeys, isFullCompute}, previousValue) => {
        const [reports, reportActions, , transactions, , policies, , cardList] = inputs;
        const travelApprovalEnabled = isTravelApprovalEnabled(inputs);
        const shouldRecomputeAll =
            isFullCompute ||
            !previousValue ||
            // The trip Approve badges show only with the TravelApproval beta, so a beta change can add or remove them anywhere
            hasKeyTriggeredCompute(ONYXKEYS.BETAS, triggeredKeys) ||
            hasKeyTriggeredCompute(ONYXKEYS.BETA_CONFIGURATION, triggeredKeys) ||
            hasKeyTriggeredCompute(ONYXKEYS.BETA_OVERRIDES, triggeredKeys);

        let reportIDs: Iterable<string>;
        if (shouldRecomputeAll) {
            changeTracker.seedBaselines({policies, cardList});
            reportIDs = Object.keys(reports ?? {}).map(getReportIDFromKey);
        } else {
            const changes = changeTracker.getChanges({
                triggeredKeys,
                sourceValues,
                reports,
                reportActions,
                transactions,
                policies,
                cardList,
                isTravelApprovalEnabled: travelApprovalEnabled,
            });
            reportIDs = Array.from(changes.reportKeys.keys(), getReportIDFromKey);
        }

        const attention: ReportAttentionDerivedValue = shouldRecomputeAll ? {} : {...previousValue};
        let hasChanges = shouldRecomputeAll;
        for (const reportID of reportIDs) {
            const nextAttention = computeAttention(reportID, inputs, travelApprovalEnabled);
            const previousAttention = previousValue?.[reportID];
            if (!nextAttention) {
                if (previousAttention) {
                    delete attention[reportID];
                    hasChanges = true;
                }
                continue;
            }
            // Most writes (a read receipt, a draft) leave the attention as it was. Keeping the previous entry, and the
            // previous map when none changed, lets every reader skip its comparison.
            if (previousAttention && areReportAttentionsEqual(previousAttention, nextAttention)) {
                attention[reportID] = previousAttention;
                continue;
            }
            attention[reportID] = nextAttention;
            hasChanges = true;
        }
        return hasChanges || !previousValue ? attention : previousValue;
    },
    saveComputeState: () => changeTracker.saveBaselines(),
    resetComputeState: () => changeTracker.reset(),
});

/** Returns the attention of every report. Keeps its reference until one of them changes. */
function getReportAttention(state: OnyxStateView): ReportAttentionDerivedValue {
    return reportAttentionCache.get(state);
}

/** Returns the attention last computed, for an event handler that reads it once. */
function getLastComputedReportAttention(): ReportAttentionDerivedValue {
    return reportAttentionCache.getLastComputed();
}

const resetReportAttentionCache = reportAttentionCache.reset;

export {getLastComputedReportAttention, getReportAttention, resetReportAttentionCache};

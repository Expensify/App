import TransactionPreview from '@components/ReportActionItem/TransactionPreview';
import {useIsOnSearch} from '@components/Search/SearchScopeProvider';

import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useOnyx from '@hooks/useOnyx';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useStyleUtils from '@hooks/useStyleUtils';
import useThemeStyles from '@hooks/useThemeStyles';

import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';
import createDynamicRoute from '@libs/Navigation/helpers/dynamicRoutesUtils/createDynamicRoute';
import getReportRouteForCurrentContext from '@libs/Navigation/helpers/getReportRouteForCurrentContext';
import Navigation from '@libs/Navigation/Navigation';
import {getAllPersonalDetails} from '@libs/PersonalDetailsStore';
import {getIOUReportIDFromReportActionPreview, getLinkedTransactionID, isSplitBillAction, isTrackExpenseAction} from '@libs/ReportActionsUtils';
import {getReportOrDraftReport} from '@libs/ReportUtils';

import {createTransactionThreadReport, setOptimisticTransactionThread} from '@userActions/Report';

import ONYXKEYS from '@src/ONYXKEYS';
import {DYNAMIC_ROUTES} from '@src/ROUTES';
import type * as OnyxTypes from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

import {guidedSetupAndTourStatusSelector} from '@selectors/Onboarding';
import {fullPolicySnapshotLastModifiedSelector} from '@selectors/Policy';
import React from 'react';
import {View} from 'react-native';
import Onyx from 'react-native-onyx';

type ChatTransactionPreviewProps = {
    /** All the data of the action, used for showing context menu and deriving the IOU report */
    action: OnyxTypes.ReportAction;

    /** The ID of the current report where the preview is rendered */
    reportID: string | undefined;

    /** The chat report that owns the transaction */
    chatReport: OnyxEntry<OnyxTypes.Report>;

    /** The IOU report linked to this transaction, used when creating a transaction thread on demand */
    iouReport: OnyxEntry<OnyxTypes.Report>;

    /** Whether the preview should navigate to the split bill details screen on press */
    shouldShowSplitPreview: boolean;

    transactionID: string | undefined;
};

function ChatTransactionPreview({action, reportID, chatReport, iouReport, shouldShowSplitPreview, transactionID}: ChatTransactionPreviewProps) {
    const styles = useThemeStyles();
    const StyleUtils = useStyleUtils();
    const {shouldUseNarrowLayout} = useResponsiveLayout();
    const isOnSearch = useIsOnSearch();
    const personalDetail = useCurrentUserPersonalDetails();
    const [isExpenseStored] = useOnyx(`${ONYXKEYS.COLLECTION.TRANSACTION}${getNonEmptyStringOnyxID(getLinkedTransactionID(action))}`, {selector: Boolean});

    const createAndOpenTransactionThread = async () => {
        const [introSelected, conciergeReportID, onboarding, fullPolicySnapshotData] = await Onyx.multiGet([
            ONYXKEYS.NVP_INTRO_SELECTED,
            ONYXKEYS.CONCIERGE_REPORT_ID,
            ONYXKEYS.NVP_ONBOARDING,
            `${ONYXKEYS.COLLECTION.RAM_ONLY_FULL_POLICY_SNAPSHOT}${getNonEmptyStringOnyxID(iouReport?.policyID)}`,
        ]);
        const conciergeChat = await Onyx.get(`${ONYXKEYS.COLLECTION.REPORT}${conciergeReportID}`);
        const {isSelfTourViewed, hasCompletedGuidedSetupFlow} = guidedSetupAndTourStatusSelector(onboarding);
        const createdTransactionThreadReport = createTransactionThreadReport({
            introSelected,
            conciergeChat,
            isSelfTourViewed,
            hasCompletedGuidedSetupFlow,
            currentUserLogin: personalDetail.email ?? '',
            currentUserAccountID: personalDetail.accountID,
            iouReport,
            iouReportAction: action,
            personalDetails: getAllPersonalDetails(),
            fullPolicySnapshotLastModified: fullPolicySnapshotLastModifiedSelector(fullPolicySnapshotData),
        });
        if (!createdTransactionThreadReport?.reportID) {
            return;
        }
        Navigation.navigate(getReportRouteForCurrentContext({reportID: createdTransactionThreadReport.reportID}));
    };

    const reportPreviewStyles = StyleUtils.getMoneyRequestReportPreviewStyle(shouldUseNarrowLayout, 1, undefined, undefined);

    return (
        <View style={[styles.mt1, styles.w100]}>
            <TransactionPreview
                iouReportID={getIOUReportIDFromReportActionPreview(action)}
                chatReport={chatReport}
                reportID={reportID}
                action={action}
                isBillSplit={isSplitBillAction(action)}
                transactionID={transactionID}
                containerStyles={[reportPreviewStyles.transactionPreviewStandaloneStyle, styles.mt1]}
                transactionPreviewWidth={reportPreviewStyles.transactionPreviewStandaloneStyle.width}
                onPreviewPressed={() => {
                    if (shouldShowSplitPreview) {
                        Navigation.navigate(createDynamicRoute(DYNAMIC_ROUTES.SPLIT_BILL_DETAILS.getRoute(action.reportActionID, isOnSearch ? reportID : undefined)));
                        return;
                    }

                    // If no childReportID exists, create transaction thread on-demand
                    if (!action.childReportID) {
                        createAndOpenTransactionThread();
                        return;
                    }

                    // The expense page shows only placeholders without its thread, so set a thread that has not been loaded yet, once the expense is stored. Its read time is not known.
                    // A card in Search shows the search results, not the stored data, so it is left out.
                    if (!isOnSearch && isExpenseStored && !getReportOrDraftReport({reportID: action.childReportID, reportDraft: {}})) {
                        setOptimisticTransactionThread(action.childReportID, reportID, action.reportActionID, iouReport?.policyID, action.created);
                    }
                    Navigation.navigate(getReportRouteForCurrentContext({reportID: action.childReportID}));
                }}
                isTrackExpense={isTrackExpenseAction(action)}
            />
        </View>
    );
}

export default ChatTransactionPreview;

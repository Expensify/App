import Button from '@components/Button';
import ScrollView from '@components/ScrollView';
import SelectionList from '@components/SelectionList';
import SingleSelectListItem from '@components/SelectionList/ListItem/SingleSelectListItem';

import useAccountIDToNameMap from '@hooks/useAccountIDToNameMap';
import useDebouncedState from '@hooks/useDebouncedState';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import {useAllPersonalDetails} from '@hooks/usePersonalDetails';
import {useReportIDToNameMapForReportIDs} from '@hooks/useReportIDToNameMap';
import useReportIsArchived from '@hooks/useReportIsArchived';
import {useReportName} from '@hooks/useReportNames';
import useThemeStyles from '@hooks/useThemeStyles';

import Navigation from '@libs/Navigation/Navigation';
import {getHeaderMessageForNonUserList} from '@libs/OptionsListUtils';
import Parser from '@libs/Parser';
import {getPersonalDetailsForAccountIDs} from '@libs/PersonalDetailsUtils';
import {getSortedReportActionsForDisplay} from '@libs/ReportActionsDisplayUtils';
import {getOriginalMessage, getReportActionMessage, getReportActionMessageText, isCreatedAction} from '@libs/ReportActionsUtils';
import {getMentionedReportIDsInReportActions} from '@libs/ReportIDToNameMapUtils';
import {
    canUserPerformWriteAction,
    formatReportLastMessageText,
    getInvoiceReceiverPolicyID,
    getMentionedReportIDsInDescriptions,
    getParticipantsAccountIDsForDisplay,
} from '@libs/ReportUtils';
import SidebarUtils from '@libs/SidebarUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type {ReportAction, ReportActions} from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

import React from 'react';

type DebugReportActionsProps = {
    reportID: string;
};

function DebugReportActions({reportID}: DebugReportActionsProps) {
    const {translate, datetimeToCalendarTime, localeCompare, formatPhoneNumber} = useLocalize();
    const styles = useThemeStyles();
    const accountIDToName = useAccountIDToNameMap();
    const [searchValue, debouncedSearchValue, setSearchValue] = useDebouncedState('');
    const [report] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`);
    const [policy] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY}${report?.policyID}`);
    const invoiceReceiverPolicyID = getInvoiceReceiverPolicyID(report);
    const [invoiceReceiverPolicy] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY}${invoiceReceiverPolicyID}`);
    const isReportArchived = useReportIsArchived(reportID);
    const ifUserCanPerformWriteAction = canUserPerformWriteAction(report, isReportArchived);
    const [personalDetails] = useAllPersonalDetails();
    const [conciergeReportID] = useOnyx(ONYXKEYS.CONCIERGE_REPORT_ID);
    const derivedReportName = useReportName(report?.reportID);

    const [sortedAllReportActions] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`, {
        selector: (allReportActions: OnyxEntry<ReportActions>): ReportAction[] => getSortedReportActionsForDisplay(allReportActions, ifUserCanPerformWriteAction, true, undefined, reportID),
    });
    // The list shows the text of every action, and the created action shows the welcome message, which is the room or workspace description
    const reportIDToName = useReportIDToNameMapForReportIDs([
        ...new Set([...getMentionedReportIDsInReportActions(sortedAllReportActions ?? []), ...getMentionedReportIDsInDescriptions(report, policy)]),
    ]);
    const participantAccountIDs = getParticipantsAccountIDsForDisplay(report, undefined, undefined, undefined, true);
    const participantPersonalDetailList = Object.values(getPersonalDetailsForAccountIDs(participantAccountIDs, personalDetails));

    const getReportActionDebugText = (reportAction: ReportAction) => {
        const reportActionMessage = getReportActionMessage(reportAction);
        const originalMessage = getOriginalMessage(reportAction);

        if (!reportActionMessage) {
            return '';
        }

        if (!!reportActionMessage.deleted || (originalMessage && 'deleted' in originalMessage && originalMessage.deleted)) {
            return `[${translate('parentReportAction.deletedMessage')}]`;
        }

        if (isCreatedAction(reportAction)) {
            return formatReportLastMessageText(
                SidebarUtils.getWelcomeMessage({
                    report,
                    policy,
                    invoiceReceiverPolicy,
                    participantPersonalDetailList,
                    translate,
                    localeCompare,
                    conciergeReportID,
                    derivedReportName,
                    isReportArchived,
                    formatPhoneNumber,
                    reportIDToName,
                }).messageText ?? translate('report.noActivityYet'),
            );
        }

        if (reportActionMessage.html) {
            return Parser.htmlToText(reportActionMessage.html.replaceAll(/<mention-user accountID=(\d+)>\s*<\/mention-user>/gi, '<mention-user accountID="$1"/>'), {
                accountIDToName,
                reportIDToName,
            });
        }

        return getReportActionMessageText(reportAction, reportIDToName);
    };

    const searchedReportActions = (sortedAllReportActions ?? [])
        .filter((reportAction) => reportAction?.reportActionID)
        .filter(
            (reportAction) =>
                reportAction.reportActionID?.includes(debouncedSearchValue) || getReportActionDebugText(reportAction).toLowerCase().includes(debouncedSearchValue.toLowerCase()),
        )
        .map((reportAction) => ({
            reportActionID: reportAction.reportActionID,
            text: getReportActionDebugText(reportAction),
            alternateText: `${reportAction.reportActionID} | ${datetimeToCalendarTime(reportAction.created, false, false)}`,
            keyForList: reportAction.reportActionID,
            titleStyles: styles.fontWeightNormal,
        }));

    const textInputOptions = {
        value: searchValue,
        label: translate('common.search'),
        onChangeText: setSearchValue,
        headerMessage: getHeaderMessageForNonUserList(translate, searchedReportActions.length > 0, debouncedSearchValue),
    };

    return (
        <ScrollView style={styles.mv3}>
            <Button
                sentryLabel={CONST.SENTRY_LABEL.DEBUG.REPORT_ACTIONS_CREATE}
                variant={CONST.BUTTON_VARIANT.SUCCESS}
                size={CONST.BUTTON_SIZE.LARGE}
                onPress={() => Navigation.navigate(ROUTES.DEBUG_REPORT_ACTION_CREATE.getRoute(reportID))}
                style={[styles.pb3, styles.ph3]}
            >
                <Button.Text>{translate('common.create')}</Button.Text>
            </Button>
            <SelectionList
                data={searchedReportActions}
                textInputOptions={textInputOptions}
                onSelectRow={(item) => Navigation.navigate(ROUTES.DEBUG_REPORT_ACTION.getRoute(reportID, item.reportActionID))}
                ListItem={SingleSelectListItem}
            />
        </ScrollView>
    );
}

export default DebugReportActions;

import {useCurrencyListActions} from '@hooks/useCurrencyList';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import {useAllPersonalDetails} from '@hooks/usePersonalDetails';

import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';
import {getPolicyReimburserAccountID} from '@libs/PolicyPaymentUtils';
import {getLinkedTransactionID, getOriginalMessage, isActionOfType} from '@libs/ReportActionsUtils';
import {getIOUReportActionDisplayMessage} from '@libs/ReportUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {ReportAction} from '@src/types/onyx';

import type {StyleProp, TextStyle, ViewStyle} from 'react-native';

import {policyPaymentAttributionSelector} from '@selectors/Policy';
import {getReportPolicyID} from '@selectors/Report';
import React from 'react';

import ReportActionMessageContent from './ReportActionMessageContent';

type IouReportActionMessageProps = {
    action: ReportAction;

    /** Should the comment have the appearance of being grouped with the previous comment? */
    displayAsGroup: boolean;

    /** Additional styles to add after local styles. */
    style?: StyleProp<ViewStyle & TextStyle>;

    /** Whether or not the message is hidden by moderation */
    isHidden?: boolean;

    reportID: string | undefined;
};

function IouReportActionMessage({action, displayAsGroup, reportID, style, isHidden = false}: IouReportActionMessageProps) {
    const {translate} = useLocalize();
    const {convertToDisplayString} = useCurrencyListActions();
    const [policyID] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${getNonEmptyStringOnyxID(reportID)}`, {selector: getReportPolicyID});
    const [transaction] = useOnyx(`${ONYXKEYS.COLLECTION.TRANSACTION}${getNonEmptyStringOnyxID(getLinkedTransactionID(action))}`);
    const [bankAccountList] = useOnyx(ONYXKEYS.BANK_ACCOUNT_LIST);
    const [policyPaymentAttribution] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY}${getNonEmptyStringOnyxID(policyID)}`, {selector: policyPaymentAttributionSelector});
    const [reimburserAccountID] = useAllPersonalDetails((personalDetails) => getPolicyReimburserAccountID(policyPaymentAttribution, personalDetails));

    let iouMessage: string | undefined;
    const isIOUAction = isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.IOU);
    const originalMessageType = isIOUAction ? getOriginalMessage(action)?.type : undefined;
    if (isIOUAction && originalMessageType !== CONST.IOU.REPORT_ACTION_TYPE.TRACK) {
        iouMessage = getIOUReportActionDisplayMessage(translate, action, convertToDisplayString, policyPaymentAttribution, transaction, bankAccountList, reimburserAccountID);
    }

    return (
        <ReportActionMessageContent
            action={action}
            displayAsGroup={displayAsGroup}
            reportID={reportID}
            style={style}
            isHidden={isHidden}
            iouMessage={iouMessage}
        />
    );
}

export default IouReportActionMessage;

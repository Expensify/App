/** Builds the names of workspace chats, invoice rooms and chats named after their participants. */
import type {LocaleContextProps, LocalizedTranslate} from '@components/LocaleContextProvider';

import CONST from '@src/CONST';
import type {PersonalDetailsList, Policy, Report} from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

import {temporaryGetDisplayNameOrDefault} from './PersonalDetailsUtils';
import {isPolicyAdmin} from './PolicyUtils';
import {getDisplayNameForParticipant, getPolicyName} from './ReportUtils';

/**
 * Generates a report title using the names of participants, excluding the current user.
 * This function is useful in contexts such as 1:1 direct messages (DMs) or other group chats.
 * It limits to a maximum of 5 participants for the title and uses short names unless there is only one participant.
 */
const buildReportNameFromParticipantNames = ({
    report,
    personalDetailsList: personalDetailsData,
    currentUserAccountID,
    translate,
    formatPhoneNumber,
}: {
    report: OnyxEntry<Report>;
    personalDetailsList?: Partial<PersonalDetailsList>;
    currentUserAccountID?: number;
    translate: LocalizedTranslate;
    formatPhoneNumber: LocaleContextProps['formatPhoneNumber'];
}) =>
    Object.keys(report?.participants ?? {})
        .map(Number)
        .filter((id) => id !== currentUserAccountID)
        .slice(0, 5)
        .map((accountID) => ({
            accountID,
            name: getDisplayNameForParticipant({
                accountID,
                shouldUseShortForm: true,
                personalDetailsData,
                formatPhoneNumber,
                hiddenTranslation: translate('common.hidden'),
            }),
        }))
        .filter((participant) => participant.name)
        .reduce((formattedNames, {name, accountID}, _, array) => {
            // If there is only one participant (if it is 0 or less the function will return empty string), return their full name
            if (array.length < 2) {
                return getDisplayNameForParticipant({
                    accountID,
                    personalDetailsData,
                    formatPhoneNumber,
                    hiddenTranslation: translate('common.hidden'),
                });
            }
            return formattedNames ? `${formattedNames}, ${name}` : name;
        }, '');

/**
 * Get the title for a policy expense chat
 */
function getPolicyExpenseChatName({
    report,
    personalDetailsList,
    translate,
    formatPhoneNumber,
}: {
    report: OnyxEntry<Report>;
    personalDetailsList?: Partial<PersonalDetailsList>;
    translate: LocalizedTranslate;
    formatPhoneNumber: LocaleContextProps['formatPhoneNumber'];
}): string | undefined {
    const ownerAccountID = report?.ownerAccountID;
    const personalDetails = ownerAccountID ? personalDetailsList?.[ownerAccountID] : undefined;
    const login = personalDetails ? personalDetails.login : null;

    const reportOwnerDisplayName =
        getDisplayNameForParticipant({accountID: ownerAccountID, shouldRemoveDomain: true, formatPhoneNumber, hiddenTranslation: translate('common.hidden')}) || login;

    if (reportOwnerDisplayName) {
        return translate('workspace.common.policyExpenseChatName', reportOwnerDisplayName);
    }

    return report?.reportName;
}

/**
 * Get the title for an invoice room.
 */
function getInvoicesChatName({
    report,
    receiverPolicy,
    personalDetails,
    policy,
    currentUserAccountID,
    translate,
    formatPhoneNumber,
}: {
    report: OnyxEntry<Report>;
    receiverPolicy: OnyxEntry<Policy>;
    personalDetails: Partial<PersonalDetailsList> | undefined;
    policy: OnyxEntry<Policy>;
    currentUserAccountID?: number;
    translate: LocalizedTranslate;
    formatPhoneNumber: LocaleContextProps['formatPhoneNumber'];
}): string {
    const invoiceReceiver = report?.invoiceReceiver;
    const isIndividual = invoiceReceiver?.type === CONST.REPORT.INVOICE_RECEIVER_TYPE.INDIVIDUAL;
    const invoiceReceiverAccountID = isIndividual ? invoiceReceiver.accountID : CONST.DEFAULT_NUMBER_ID;
    const isCurrentUserReceiver = (isIndividual && invoiceReceiverAccountID === currentUserAccountID) || (!isIndividual && isPolicyAdmin(receiverPolicy));

    if (isCurrentUserReceiver) {
        return getPolicyName({report, policy, unavailableTranslation: translate('workspace.common.unavailable')});
    }

    if (isIndividual) {
        return temporaryGetDisplayNameOrDefault({
            passedPersonalDetails: personalDetails?.[invoiceReceiverAccountID],
            translate,
            formatPhoneNumber,
        });
    }

    return getPolicyName({report, policy: receiverPolicy, unavailableTranslation: translate('workspace.common.unavailable')});
}

export {buildReportNameFromParticipantNames, getInvoicesChatName, getPolicyExpenseChatName};

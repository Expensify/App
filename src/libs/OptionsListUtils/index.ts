import FallbackAvatar from '@assets/images/avatars/fallback-avatar.svg';

import type {LocaleContextProps, LocalizedTranslate} from '@components/LocaleContextProvider';
import {getPersonalDetailsByLogin} from '@components/PersonalDetailsByLoginProvider';
import type {PersonalDetailsByLogin} from '@components/PersonalDetailsByLoginProvider';

import type {CurrencyListActionsContextType} from '@hooks/useCurrencyList';
import type {PrivateIsArchivedMap} from '@hooks/usePrivateIsArchivedMap';

import {getEnabledCategoriesCount} from '@libs/CategoryUtils';
import getCollator from '@libs/CollatorUtils';
import filterArrayByMatch from '@libs/filterArrayByMatch';
import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';
import {formatPhoneNumber as formatPhoneNumberPhoneUtils} from '@libs/LocalePhoneNumber';
import {translate as translateWithLocale, translateLocal} from '@libs/Localize';
import {appendCountryCode, getPhoneNumberWithoutSpecialChars} from '@libs/LoginUtils';
import MaxHeap from '@libs/MaxHeap';
import MinHeap from '@libs/MinHeap';
import Navigation from '@libs/Navigation/Navigation';
import {getIsOffline} from '@libs/NetworkState';
import Parser from '@libs/Parser';
import type {OptionData as PersonalDetailOptionData} from '@libs/PersonalDetailOptionsListUtils/types';
import {getPersonalDetailByEmail, getPersonalDetailForAccountID, getPersonalDetailsForAccountIDs, temporaryGetDisplayNameOrDefault} from '@libs/PersonalDetailsUtils';
import {addSMSDomainIfPhoneNumber, parsePhoneNumber} from '@libs/PhoneNumber';
import {
    canCreateExpensesOnPolicy,
    canSendInvoiceFromWorkspace,
    canSubmitPerDiemExpenseFromWorkspace,
    getCountOfEnabledTagsOfList,
    getCountOfRequiredTagLists,
    isTimeTrackingEnabled,
} from '@libs/PolicyUtils';
import {getIOUReportIDFromReportActionPreview, getOneTransactionThreadReportID, getOriginalMessage, isActionOfType, isSplitBillAction, isTrackExpenseAction} from '@libs/ReportActionsUtils';
import {getReportAlternateText, resolveLastActionContext} from '@libs/ReportAlternateTextUtils';
import {getReportName} from '@libs/ReportNameUtils';
import type {OptionData} from '@libs/ReportUtils';
import {
    canUserPerformWriteAction,
    formatReportLastMessageText,
    getChatRoomSubtitle,
    getDisplayNameForParticipant,
    getEffectiveReportErrors,
    getIcons,
    getParticipantsAccountIDsForDisplay,
    getPolicyName,
    getReportNotificationPreference,
    getReportOrDraftReport,
    getViolatingReportIDForRBRInLHN,
    hasExpensifyGuidesEmails,
    isChatThread,
    isDefaultRoom,
    isDM,
    isHiddenForCurrentUser,
    isInvoiceRoom,
    isMoneyRequest,
    isPolicyAdmin,
    isUnread,
    isAdminRoom as reportUtilsIsAdminRoom,
    isAnnounceRoom as reportUtilsIsAnnounceRoom,
    isChatRoom as reportUtilsIsChatRoom,
    isGroupChat as reportUtilsIsGroupChat,
    isMoneyRequestReport as reportUtilsIsMoneyRequestReport,
    isOneOnOneChat as reportUtilsIsOneOnOneChat,
    isPolicyExpenseChat as reportUtilsIsPolicyExpenseChat,
    isSelfDM as reportUtilsIsSelfDM,
    isSupportTicket as reportUtilsIsSupportTicket,
    isSystemChat as reportUtilsIsSystemChat,
    isTaskReport as reportUtilsIsTaskReport,
    shouldReportBeInOptionList,
} from '@libs/ReportUtils';
import {registerSessionCleanupCallback} from '@libs/SessionCleanup';
import StringUtils from '@libs/StringUtils';
import {generateAccountID} from '@libs/UserUtils';

import CONST from '@src/CONST';
import IntlStore from '@src/languages/IntlStore';
import ONYXKEYS from '@src/ONYXKEYS';
import type {
    BankAccountList,
    Locale,
    Login,
    OnyxInputOrEntry,
    PersonalDetails,
    PersonalDetailsList,
    Policy,
    PolicyCategories,
    PolicyCategory,
    PolicyTag,
    PolicyTagLists,
    Report,
    ReportAction,
    ReportAttentionDerivedValue,
    ReportEmptinessDerivedValue,
    ReportNamesDerivedValue,
    ReportStatusDerivedValue,
    Rule,
    Transaction,
    VisibleReportActionsDerivedValue,
} from '@src/types/onyx';
import type {Participant} from '@src/types/onyx/IOU';
import {isEmptyObject} from '@src/types/utils/EmptyObject';

import type {Locale as DateFnsLocale} from 'date-fns';
import type {OnyxCollection, OnyxEntry} from 'react-native-onyx';

import {Str} from 'expensify-common';
import deburr from 'lodash/deburr';
import lodashOrderBy from 'lodash/orderBy';

import type {
    FilterUserToInviteConfig,
    GetOptionsConfig,
    GetUserToInviteConfig,
    GetValidReportsConfig,
    HydratedPersonalDetailOption,
    IsValidReportsConfig,
    LazyHydrationContext,
    MemberForList,
    OptionList,
    Options,
    OptionsResult,
    OrderOptionsConfig,
    OrderReportOptionsConfig,
    PayeePersonalDetails,
    PersonalDetailFilterRankFields,
    PersonalDetailOptionOrShell,
    PersonalDetailShell,
    PreviewConfig,
    ReportAndPersonalDetailOptions,
    SearchOption,
    SearchOptionData,
    SectionForSearchTerm,
} from './types';

import {doesPersonalDetailMatchSearchTerm, getCurrentUserSearchTerms, getPersonalDetailSearchTerms} from './searchMatchUtils';

/**
 * OptionsListUtils is used to build a list options passed to the OptionsList component. Several different UI views can
 * be configured to display different results based on the options passed to the private getOptions() method. Public
 * methods should be named for the views they build options for and then exported for use in a component.
 */

/**
 * Return true if personal details data is ready, i.e. report list options can be created.
 */
function isPersonalDetailsReady(personalDetails: OnyxEntry<PersonalDetailsList>): boolean {
    const personalDetailsKeys = Object.keys(personalDetails ?? {});
    return personalDetailsKeys.some((key) => personalDetails?.[key]?.accountID);
}

/**
 * Get the participant option for a report.
 */
function getParticipantsOption(
    participant: OptionData | Participant,
    personalDetails: OnyxEntry<PersonalDetailsList>,
    translate: LocalizedTranslate,
    formatPhoneNumber: LocaleContextProps['formatPhoneNumber'],
): Participant & {keyForList: string} {
    // An optimistic accountID is dropped from personal details once the server assigns the real one, so a draft that
    // still holds it would point at no one. Resolve it by login to the canonical account. A phone number typed into the
    // participant search is stored without the SMS domain, but the canonical account's login has it.
    const canonicalDetail =
        participant.accountID && !personalDetails?.[participant.accountID] && participant.login ? getPersonalDetailByEmail(addSMSDomainIfPhoneNumber(participant.login)) : undefined;
    const detail = canonicalDetail ?? (participant.accountID ? getPersonalDetailsForAccountIDs([participant.accountID], personalDetails)[participant.accountID] : undefined);
    const login = detail?.login || participant.login || '';
    const formattedLogin = formatPhoneNumber(login);
    // When detail has a login the participant is a real Expensify user — use their profile name.
    // When detail has no login the participant is either a phone contact (optimistic stub with
    // no displayName) or a privacy-hidden user (detail has a displayName but no login). Prefer
    // participant.text (the device contact name for phone contacts); falling back through detail
    // preserves the displayName for hidden-login users while still resolving to the formatted
    // phone number for phone-contact stubs.
    let displayName: string;
    if (participant?.displayName) {
        displayName = participant.displayName;
    } else if (detail?.login) {
        displayName = temporaryGetDisplayNameOrDefault({passedPersonalDetails: detail, defaultValue: formattedLogin, translate, formatPhoneNumber});
    } else {
        const detailDisplayName = temporaryGetDisplayNameOrDefault({passedPersonalDetails: detail, defaultValue: formattedLogin, translate, formatPhoneNumber});
        // empty string from device contacts should fall through to the formatted phone number
        displayName = participant?.text || detailDisplayName;
    }

    return {
        keyForList: String(detail?.accountID ?? login),
        login,
        accountID: detail?.accountID,
        text: displayName,
        firstName: (detail?.firstName || participant.firstName) ?? '',
        lastName: (detail?.lastName || participant.lastName) ?? '',
        alternateText: formattedLogin || displayName,
        icons: [
            {
                source: (participant.avatar || detail?.avatar) ?? FallbackAvatar,
                name: login,
                type: CONST.ICON_TYPE_AVATAR,
                id: detail?.accountID,
            },
        ],
        phoneNumber: (detail?.phoneNumber || participant?.phoneNumber) ?? '',
        isSelected: participant.selected,
        selected: participant.selected, // Keep for backwards compatibility
        searchText: participant.searchText ?? undefined,
    };
}

/**
 * A very optimized method to remove duplicates from an array.
 * Taken from https://stackoverflow.com/a/9229821/9114791
 */
function uniqFast(items: string[]): string[] {
    const seenItems: Record<string, number> = {};
    const result: string[] = [];
    let j = 0;

    for (const item of items) {
        if (seenItems[item] !== 1) {
            seenItems[item] = 1;
            result[j++] = item;
        }
    }

    return result;
}

type GetAlternateTextConfig = {
    report: OnyxEntry<Report>;
    dateFnsLocale: DateFnsLocale | undefined;
    isReportArchived: boolean | undefined;
    personalDetails: OnyxEntry<PersonalDetailsList>;
    // We'll make it required in the next PR. Ref: https://github.com/Expensify/App/issues/66415
    policy?: OnyxEntry<Policy>;
    invoiceReceiverPolicy?: OnyxEntry<Policy>;
    visibleReportActionsData?: VisibleReportActionsDerivedValue;
    translate?: LocalizedTranslate;
    reportNames?: ReportNamesDerivedValue;
    policyTags?: OnyxEntry<PolicyTagLists>;
    conciergeReportID: string | undefined;
    transactionThreadIDs?: Record<string, string | undefined>;
    lastActions: Record<string, ReportAction> | undefined;
    isTrackIntentUser?: boolean;
    convertToDisplayString: CurrencyListActionsContextType['convertToDisplayString'];
    currentUserAccountID: number;
    // Only the chat preview line reads this, so builders that never render that line pass undefined.
    convertToDisplayStringWithoutCurrency: CurrencyListActionsContextType['convertToDisplayStringWithoutCurrency'] | undefined;
    currentUserLogin?: string;
    localeCompare?: LocaleContextProps['localeCompare'];
    formatPhoneNumber?: LocaleContextProps['formatPhoneNumber'];
    rules: OnyxCollection<Rule>;
    bankAccountList?: OnyxEntry<BankAccountList>;
    splitAndTrackTransactions?: Transaction[];
    accountIDToName?: Record<string, string>;
};

/**
 * Fallback for non-React callers that cannot provide the hook-bound localeCompare.
 */
function fallbackLocaleCompare(a: string, b: string): number {
    return getCollator(IntlStore.getCurrentLocale()).compare(a, b);
}

/**
 * Update alternate text for the option when applicable
 */
function getAlternateText(
    option: OptionData,
    {showChatPreviewLine = false, forcePolicyNamePreview = false}: PreviewConfig,
    {
        report,
        isReportArchived,
        personalDetails,
        policy,
        invoiceReceiverPolicy,
        visibleReportActionsData = {},
        translate,
        convertToDisplayString,
        convertToDisplayStringWithoutCurrency,
        dateFnsLocale,
        reportNames,
        policyTags,
        conciergeReportID,
        transactionThreadIDs,
        lastActions,
        isTrackIntentUser,
        currentUserAccountID,
        currentUserLogin,
        localeCompare,
        formatPhoneNumber,
        rules,
        bankAccountList,
        splitAndTrackTransactions,
        accountIDToName,
    }: GetAlternateTextConfig,
) {
    const isAdminRoom = reportUtilsIsAdminRoom(report);
    const isAnnounceRoom = reportUtilsIsAnnounceRoom(report);
    const isGroupChat = reportUtilsIsGroupChat(report);
    const isExpenseThread = isMoneyRequest(report);
    const translateFn = translate ?? translateLocal;

    const forcePolicyName = forcePolicyNamePreview && ((option.isPolicyExpenseChat ?? false) || isAdminRoom || isAnnounceRoom);
    if (showChatPreviewLine && !forcePolicyName) {
        // Every caller that renders a report's chat preview passes convertToDisplayStringWithoutCurrency. Only the option builders that
        // have no report or turn the preview off pass undefined, so this check never hides a preview the user should see.
        if (report && convertToDisplayStringWithoutCurrency) {
            const oneTransactionThreadReportID = transactionThreadIDs?.[report.reportID];
            const {lastAction, lastActionReport, movedFromReport, movedToReport} = resolveLastActionContext(
                report,
                isReportArchived,
                visibleReportActionsData,
                currentUserAccountID,
                oneTransactionThreadReportID,
            );
            const splitOrTrackTransactionID = isSplitBillAction(lastAction) || isTrackExpenseAction(lastAction) ? getOriginalMessage(lastAction)?.IOUTransactionID : undefined;
            return getReportAlternateText({
                report,
                lastAction,
                lastActionReport,
                movedFromReport,
                movedToReport,
                personalDetails,
                policy,
                invoiceReceiverPolicy,
                policyTags,
                isReportArchived,
                // The Search path has no separate report NVP source here. The archived flag and private_isArchived
                // both derive from the same NVP, so the option's archived flag is the equivalent input.
                privateIsArchived: !!isReportArchived,
                conciergeReportID,
                reportAttributesDerived: reportNames,
                visibleReportActionsData,
                // The LHN passes no `sortedActions`, so its preview reads the parent-only actions. The derived value
                // combines one-transaction reports with their thread and drops the IOU action the report preview needs.
                oneTransactionThreadReportID,
                lastOriginalAction: lastActions?.[report.reportID],
                currentUserAccountID,
                currentUserLogin: currentUserLogin ?? '',
                isTrackIntentUser,
                translate: translateFn,
                localeCompare: localeCompare ?? fallbackLocaleCompare,
                formatPhoneNumber: formatPhoneNumber ?? formatPhoneNumberPhoneUtils,
                dateFnsLocale,
                convertToDisplayString,
                convertToDisplayStringWithoutCurrency,
                rules,
                bankAccountList,
                lastActionTransaction: splitOrTrackTransactionID ? splitAndTrackTransactions?.find((transaction) => transaction.transactionID === splitOrTrackTransactionID) : undefined,
                accountIDToName,
            });
        }
        if (option.lastMessageText) {
            return formatReportLastMessageText(Parser.htmlToText(option.lastMessageText, {accountIDToName}));
        }
    }

    if (isExpenseThread || option.isMoneyRequestReport) {
        return translateFn('iou.expense');
    }

    if (option.isThread) {
        return translateFn('threads.thread');
    }

    if (option.isChatRoom && !isAdminRoom && !isAnnounceRoom) {
        return option.subtitle;
    }

    if ((option.isPolicyExpenseChat ?? false) || isAdminRoom || isAnnounceRoom) {
        return option.subtitle;
    }

    if (option.isTaskReport) {
        return translateFn('task.task');
    }

    if (isGroupChat) {
        return translateFn('common.group');
    }

    return formatPhoneNumberPhoneUtils(option.participantsList && option.participantsList.length > 0 ? (option.participantsList.at(0)?.login ?? '') : '');
}

/**
 * Searches for a match when provided with a value
 */
function isSearchStringMatch(searchValue: string, searchText?: string | null, participantNames = new Set<string>(), isReportChatRoom = false): boolean {
    const searchWords = Array.from(new Set(searchValue.replaceAll(',', ' ').split(/\s+/).filter(Boolean)));
    const valueToSearch = searchText?.replaceAll(new RegExp(/&nbsp;/g), '');
    for (const word of searchWords) {
        const regex = new RegExp(Str.escapeForRegExp(word), 'i');
        if (!(regex.test(valueToSearch ?? '') || (!isReportChatRoom && participantNames.has(word)))) {
            return false;
        }
    }
    return true;
}

type CreateOptionParams = {
    dateFnsLocale: DateFnsLocale | undefined;
    accountIDs: number[];
    personalDetails: OnyxEntry<PersonalDetailsList>;
    report: OnyxInputOrEntry<Report>;
    privateIsArchived: boolean | undefined;
    rules: OnyxCollection<Rule>;
    policy?: OnyxEntry<Policy>;
    config?: PreviewConfig;
    reportNames?: ReportNamesDerivedValue;
    reportAttention?: ReportAttentionDerivedValue;
    reportStatuses?: ReportStatusDerivedValue;
    policyTags?: OnyxEntry<PolicyTagLists>;
    visibleReportActionsData?: VisibleReportActionsDerivedValue;
    translate?: LocalizedTranslate;
    convertToDisplayString: CurrencyListActionsContextType['convertToDisplayString'];
    // Only the chat preview line reads this, so builders that never render that line pass undefined.
    convertToDisplayStringWithoutCurrency: CurrencyListActionsContextType['convertToDisplayStringWithoutCurrency'] | undefined;
    isTrackIntentUser?: boolean;
    conciergeReportID: string | undefined;
    // TODO: Remove optional (?) once all callers pass sortedActions. Refactor issue: https://github.com/Expensify/App/issues/66381
    sortedActions?: Record<string, ReportAction[]>;
    currentUserAccountID: number;
    transactionThreadIDs?: Record<string, string | undefined>;
    lastActions: Record<string, ReportAction> | undefined;
    // TODO: Remove optional (?) once all callers pass pendingDeleteMemberAccountIDs. Refactor issue: https://github.com/Expensify/App/issues/66421
    pendingDeleteMemberAccountIDs?: string[];
    formatPhoneNumber: LocaleContextProps['formatPhoneNumber'];
    currentUserLogin?: string;
    accountIDToName?: Record<string, string>;
    personalDetailsByLogin: PersonalDetailsByLogin | undefined;
};

/** Shared by createOption and shells so filtering uses the final display text. */
type GetPersonalDetailOptionTextProps = {
    accountID: number | undefined;
    hasReport: boolean;
    personalDetails: OnyxEntry<PersonalDetailsList>;
    login: string | undefined;
    translate: LocalizedTranslate;
};

function getPersonalDetailOptionText({accountID, hasReport, personalDetails, login, translate}: GetPersonalDetailOptionTextProps): string {
    return (
        getDisplayNameForParticipant({
            accountID,
            personalDetailsData: hasReport ? undefined : (personalDetails ?? undefined),
            formatPhoneNumber: formatPhoneNumberPhoneUtils,
            hiddenTranslation: translate('common.hidden'),
        }) || formatPhoneNumberPhoneUtils(login ?? '')
    );
}

/**
 * Creates a report list option - optimized for SearchOption context
 */
function createOption({
    accountIDs,
    personalDetails,
    report,
    privateIsArchived,
    rules,
    policy,
    config,
    reportNames,
    reportAttention,
    reportStatuses,
    policyTags,
    visibleReportActionsData = {},
    translate,
    convertToDisplayString,
    convertToDisplayStringWithoutCurrency,
    dateFnsLocale,
    isTrackIntentUser,
    conciergeReportID,
    transactionThreadIDs,
    lastActions,
    currentUserAccountID,
    pendingDeleteMemberAccountIDs,
    formatPhoneNumber,
    currentUserLogin,
    accountIDToName,
    personalDetailsByLogin,
}: CreateOptionParams): SearchOptionData {
    const {showChatPreviewLine = false, forcePolicyNamePreview = false, showPersonalDetails = false, selected, isSelected, isDisabled} = config ?? {};
    const translateFn = translate ?? translateLocal;

    // Initialize only the properties that are actually used in SearchOption context
    const result: SearchOptionData = {
        // Core identification - used in SearchOption context
        // We use empty string as a default for reportID as in many places the application uses conditional checks that test for reportID existence with truthiness operators
        // eslint-disable-next-line rulesdir/no-default-id-values
        reportID: report?.reportID ?? '',
        accountID: 0, // Set conditionally below
        login: undefined, // Set conditionally below
        policyID: report?.policyID,
        ownerAccountID: report?.ownerAccountID,

        // Display properties - used in SearchOption context
        text: undefined, // Set below
        alternateText: undefined, // Set below
        participantsList: undefined, // Set below

        // State properties - used in SearchOption context
        isSelected: isSelected ?? selected ?? false, // Use isSelected preferentially, fallback to selected for compatibility
        isDisabled,
        brickRoadIndicator: null,

        // Type/category flags - used in SearchOption context
        isPolicyExpenseChat: report ? reportUtilsIsPolicyExpenseChat(report) : false,
        isMoneyRequestReport: report ? reportUtilsIsMoneyRequestReport(report) : false,
        isThread: report ? isChatThread(report) : false,
        isTaskReport: report ? reportUtilsIsTaskReport(report) : false,
        isSelfDM: report ? reportUtilsIsSelfDM(report) : false,
        isChatRoom: report ? reportUtilsIsChatRoom(report) : false,
        isInvoiceRoom: report ? isInvoiceRoom(report) : false,
        isDM: report ? isDM(report) : false,

        // Status properties - used in SearchOption context
        private_isArchived: undefined, // Set from reportNameValuePairs below
        lastVisibleActionCreated: report?.lastVisibleActionCreated,
        notificationPreference: report ? getReportNotificationPreference(report) : undefined,
        lastMessageText: report?.lastMessageText ?? '',

        // Display properties needed for UI rendering
        icons: undefined, // Set below - needed for avatars
        subtitle: undefined, // Set below - needed for display
        keyForList: '', // Set below - needed for React keys

        // Legacy property kept for backwards compatibility
        selected: isSelected ?? selected ?? false, // Duplicate of isSelected for backwards compatibility
    };

    const personalDetailMap = getPersonalDetailsForAccountIDs(accountIDs, personalDetails);
    const personalDetailList = Object.values(personalDetailMap).filter((details): details is PersonalDetails => !!details);
    const personalDetail = personalDetailList.at(0);
    let hasMultipleParticipants = personalDetailList.length > 1;
    let subtitle;
    let reportName;
    result.participantsList = personalDetailList;

    // Resolve display-name translations once per option, then pass the strings to getDisplayNameForParticipant.
    const hiddenText = translateFn('common.hidden');
    const youText = translateFn('common.you').toLowerCase();

    if (report) {
        result.private_isArchived = privateIsArchived;
        result.keyForList = String(report.reportID);

        // Type/category flags already set in initialization above, but update brickRoadIndicator
        result.allReportErrors = getEffectiveReportErrors(reportAttention?.[report.reportID]);
        result.brickRoadIndicator = !isEmptyObject(result.allReportErrors) ? CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR : (reportStatuses?.[report.reportID]?.brickRoadStatus ?? '');

        hasMultipleParticipants = personalDetailList.length > 1 || result.isChatRoom || result.isPolicyExpenseChat || reportUtilsIsGroupChat(report);
        const approverLookup = personalDetailsByLogin ? {personalDetailsByLogin, rules} : undefined;
        subtitle = getChatRoomSubtitle(report, policy, conciergeReportID, translateFn, approverLookup, result.private_isArchived);

        result.alternateText =
            showPersonalDetails && personalDetail?.login
                ? personalDetail.login
                : getAlternateText(
                      result,
                      {showChatPreviewLine, forcePolicyNamePreview},
                      {
                          report,
                          dateFnsLocale,
                          isReportArchived: !!result.private_isArchived,
                          personalDetails,
                          policy,
                          visibleReportActionsData,
                          translate: translateFn,
                          convertToDisplayString,
                          convertToDisplayStringWithoutCurrency,
                          reportNames,
                          policyTags,
                          conciergeReportID,
                          transactionThreadIDs,
                          lastActions,
                          isTrackIntentUser,
                          currentUserAccountID,
                          currentUserLogin,
                          rules,
                          formatPhoneNumber,
                          accountIDToName,
                      },
                  );

        const computedReportName =
            getReportName(report, report?.reportID ? reportNames?.[report.reportID]?.reportName : undefined) ||
            (result.isSelfDM
                ? getDisplayNameForParticipant({
                      accountID: report.ownerAccountID,
                      shouldAddCurrentUserPostfix: true,
                      personalDetailsData: personalDetails ?? undefined,
                      formatPhoneNumber: formatPhoneNumberPhoneUtils,
                      hiddenTranslation: hiddenText,
                      youTranslation: youText,
                  })
                : '');

        reportName = showPersonalDetails
            ? getPersonalDetailOptionText({accountID: accountIDs.at(0), hasReport: true, personalDetails, login: personalDetail?.login, translate: translateFn})
            : computedReportName;
    } else {
        reportName = getPersonalDetailOptionText({accountID: accountIDs.at(0), hasReport: false, personalDetails, login: personalDetail?.login, translate: translateFn});
        result.keyForList = String(accountIDs.at(0));

        result.alternateText = formatPhoneNumberPhoneUtils(personalDetails?.[accountIDs[0]]?.login ?? '');
    }

    // Set core display properties that are used in SearchOption context
    result.text = reportName;
    result.icons = getIcons({
        report,
        formatPhoneNumber: formatPhoneNumberPhoneUtils,
        translate: translateFn,
        personalDetails,
        defaultIcon: personalDetail?.avatar,
        defaultName: personalDetail?.login,
        defaultAccountID: personalDetail?.accountID,
        policy: null,
        isReportArchived: result?.private_isArchived,
        pendingDeleteMemberAccountIDs,
        conciergeReportID,
    });
    result.subtitle = subtitle;

    // Set login and accountID only for single participant cases (used in SearchOption context)
    // Also always set for personal details options (showPersonalDetails: true) to ensure search filtering works correctly
    if (showPersonalDetails || (!hasMultipleParticipants && (!report || (report && !reportUtilsIsGroupChat(report) && !reportUtilsIsChatRoom(report))))) {
        result.login = personalDetail?.login;
        result.accountID = Number(personalDetail?.accountID);
    }

    return result;
}

type GetReportOptionParams = {
    participant: Participant;
    privateIsArchived: boolean | undefined;
    policy: OnyxEntry<Policy>;
    personalDetails: OnyxEntry<PersonalDetailsList>;
    conciergeReportID: string | undefined;
    reportNames: ReportNamesDerivedValue | undefined;
    reportDraft: OnyxEntry<Report>;
    currentUserAccountID: number;
    localize: {
        translate: LocalizedTranslate;
        dateFnsLocale: DateFnsLocale | undefined;
        convertToDisplayString: CurrencyListActionsContextType['convertToDisplayString'];
        formatPhoneNumber: LocaleContextProps['formatPhoneNumber'];
    };
    rules: OnyxCollection<Rule>;
    policyTags?: OnyxCollection<PolicyTagLists>;
    pendingDeleteMemberAccountIDs: string[] | undefined;
};

/**
 * Get the option for a given report.
 */
function getReportOption({
    participant,
    privateIsArchived,
    policy,
    personalDetails,
    conciergeReportID,
    reportNames,
    reportDraft,
    currentUserAccountID,
    localize,
    rules,
    policyTags,
    pendingDeleteMemberAccountIDs,
}: GetReportOptionParams): OptionData {
    const {translate, dateFnsLocale, convertToDisplayString, formatPhoneNumber} = localize;
    const report = getReportOrDraftReport({reportID: participant.reportID, reportDraft});
    const visibleParticipantAccountIDs = getParticipantsAccountIDsForDisplay(report, undefined, true);
    const reportPolicyTags = policyTags?.[`${ONYXKEYS.COLLECTION.POLICY_TAGS}${getNonEmptyStringOnyxID(report?.policyID)}`];

    const option = createOption({
        dateFnsLocale,
        convertToDisplayString,
        // Passing convertToDisplayStringWithoutCurrency as undefined is intentional, these options are static (`showChatPreviewLine: false`), so the chat preview that reads it is never built.
        convertToDisplayStringWithoutCurrency: undefined,
        accountIDs: visibleParticipantAccountIDs,
        personalDetails: personalDetails ?? {},
        report: !isEmptyObject(report) ? report : undefined,
        policy,
        privateIsArchived,
        rules,
        config: {
            showChatPreviewLine: false,
            forcePolicyNamePreview: false,
        },
        reportNames,
        policyTags: reportPolicyTags,
        visibleReportActionsData: {},
        conciergeReportID,
        // `sortedActions` is only read to build the report preview last message. These options are static (`showChatPreviewLine: false`) and their
        // consumers don't render `lastMessageText`, so we verified nothing in this flow depends on it and pass undefined instead of threading it from every caller.
        sortedActions: undefined,
        // `lastActions` is only read to build the chat preview line, which `showChatPreviewLine: false` disables, so we pass undefined.
        lastActions: undefined,
        // `transactionThreadIDs` is only read to resolve the chat preview's last action. With `showChatPreviewLine: false` the preview is never built
        // (and the row components set the subtitle themselves), so we pass undefined instead of threading it from every caller.
        transactionThreadIDs: undefined,
        currentUserAccountID,
        formatPhoneNumber,
        pendingDeleteMemberAccountIDs,
        // Passing personalDetailsByLogin as undefined is intentional, the confirmation list rows compute the workspace chat subtitle themselves (see useWorkspaceChatSubtitle).
        personalDetailsByLogin: undefined,
    });

    // Update text because createOption returns workspace name only if report is owned by the user
    if (option.isInvoiceRoom) {
        option.text = getReportName(report, report?.reportID ? reportNames?.[report.reportID]?.reportName : undefined);
    } else if (!option.isSelfDM) {
        option.text = getPolicyName({report, policy, unavailableTranslation: translate('workspace.common.unavailable')});
    }
    option.isDisabled = !!reportDraft;
    option.isSelected = participant.selected;
    option.selected = participant.selected; // Keep for backwards compatibility
    option.brickRoadIndicator = null;
    return option;
}

type GetReportDisplayOptionParams = {
    dateFnsLocale: DateFnsLocale | undefined;
    report: OnyxEntry<Report>;
    unknownUserDetails: OnyxEntry<Participant>;
    personalDetails: OnyxEntry<PersonalDetailsList>;
    privateIsArchived: boolean | undefined;
    rules: OnyxCollection<Rule>;
    policy: OnyxEntry<Policy>;
    conciergeReportID: string | undefined;
    translate: LocalizedTranslate;
    currentUserAccountID: number;
    reportNames?: ReportNamesDerivedValue;
    reportAttention?: ReportAttentionDerivedValue;
    reportStatuses?: ReportStatusDerivedValue;
    policyTags?: OnyxEntry<PolicyTagLists>;
    visibleReportActionsData?: VisibleReportActionsDerivedValue;
    convertToDisplayString: CurrencyListActionsContextType['convertToDisplayString'];
    formatPhoneNumber: LocaleContextProps['formatPhoneNumber'];
    pendingDeleteMemberAccountIDs: string[] | undefined;
};

/**
 * Get the display option for a given report.
 */
function getReportDisplayOption({
    report,
    unknownUserDetails,
    personalDetails,
    privateIsArchived,
    rules,
    policy,
    conciergeReportID,
    translate,
    convertToDisplayString,
    dateFnsLocale,
    currentUserAccountID,
    reportNames,
    reportAttention,
    reportStatuses,
    policyTags,
    visibleReportActionsData = {},
    formatPhoneNumber,
    pendingDeleteMemberAccountIDs,
}: GetReportDisplayOptionParams): OptionData {
    const visibleParticipantAccountIDs = getParticipantsAccountIDsForDisplay(report, undefined, true);

    const option = createOption({
        dateFnsLocale,
        convertToDisplayString,
        // Passing convertToDisplayStringWithoutCurrency as undefined is intentional, these options are static (`showChatPreviewLine: false`), so the chat preview that reads it is never built.
        convertToDisplayStringWithoutCurrency: undefined,
        accountIDs: visibleParticipantAccountIDs,
        personalDetails: personalDetails ?? {},
        report: !isEmptyObject(report) ? report : undefined,
        policy,
        privateIsArchived,
        rules,
        conciergeReportID,
        config: {
            showChatPreviewLine: false,
            forcePolicyNamePreview: false,
        },
        reportNames,
        reportAttention,
        reportStatuses,
        policyTags,
        visibleReportActionsData,
        // `sortedActions` is only read to build the report preview last message. These options are static (`showChatPreviewLine: false`) and their
        // consumers don't render `lastMessageText`, so we verified nothing in this flow depends on it and pass undefined instead of threading it from every caller.
        sortedActions: undefined,
        // `lastActions` is only read to build the chat preview line, which `showChatPreviewLine: false` disables, so we pass undefined.
        lastActions: undefined,
        // `transactionThreadIDs` is only read to resolve the chat preview's last action. With `showChatPreviewLine: false` the preview is never built,
        // so we pass undefined instead of threading it from every caller.
        transactionThreadIDs: undefined,
        currentUserAccountID,
        formatPhoneNumber,
        pendingDeleteMemberAccountIDs,
        // Passing personalDetailsByLogin as undefined is intentional, the alternateText of a workspace chat is replaced with "Workspace" below.
        personalDetailsByLogin: undefined,
    });

    // Update text & alternateText because createOption returns workspace name only if report is owned by the user
    if (option.isSelfDM) {
        option.alternateText = translate('reportActionsView.yourSpace');
    } else if (option.isInvoiceRoom) {
        option.text = getReportName(report, report?.reportID ? reportNames?.[report.reportID]?.reportName : undefined);
        option.alternateText = translate('workspace.common.invoices');
    } else if (unknownUserDetails) {
        option.text = unknownUserDetails.text ?? unknownUserDetails.login;
        option.alternateText = unknownUserDetails.login;
        option.participantsList = [{...unknownUserDetails, displayName: unknownUserDetails.login, accountID: unknownUserDetails.accountID ?? CONST.DEFAULT_NUMBER_ID}];
    } else if (report?.ownerAccountID !== 0 || !option.text) {
        option.text = getPolicyName({report, policy, unavailableTranslation: translate('workspace.common.unavailable')});
        option.alternateText = translate('workspace.common.workspace');
    }
    option.isDisabled = true;
    option.isSelected = false;
    option.selected = false; // Keep for backwards compatibility

    return option;
}
/**
 * Get the option for a policy expense report.
 */
// Refactoring this to a params object would touch every call site and is out of scope here.
// eslint-disable-next-line @typescript-eslint/max-params
function getPolicyExpenseReportOption(
    participant: Participant | SearchOptionData,
    privateIsArchived: boolean | undefined,
    personalDetails: OnyxEntry<PersonalDetailsList>,
    expenseReport: OnyxEntry<Report>,
    policy: OnyxEntry<Policy>,
    localize: {
        translate: LocalizedTranslate;
        dateFnsLocale: DateFnsLocale | undefined;
        convertToDisplayString: CurrencyListActionsContextType['convertToDisplayString'];
        formatPhoneNumber: LocaleContextProps['formatPhoneNumber'];
    },
    currentUserAccountID: number,
    rules: OnyxCollection<Rule>,
    reportNames?: ReportNamesDerivedValue,
    reportAttention?: ReportAttentionDerivedValue,
    reportStatuses?: ReportStatusDerivedValue,
    policyTags?: OnyxEntry<PolicyTagLists>,
    visibleReportActionsData: VisibleReportActionsDerivedValue = {},
): SearchOptionData {
    const {translate, dateFnsLocale, convertToDisplayString, formatPhoneNumber} = localize;
    const visibleParticipantAccountIDs = Object.entries(expenseReport?.participants ?? {})
        .filter(([, reportParticipant]) => reportParticipant && !isHiddenForCurrentUser(reportParticipant.notificationPreference))
        .map(([accountID]) => Number(accountID));

    const option = createOption({
        dateFnsLocale,
        convertToDisplayString,
        // Passing convertToDisplayStringWithoutCurrency as undefined is intentional, a policy expense chat option never builds the chat preview line that reads it.
        convertToDisplayStringWithoutCurrency: undefined,
        accountIDs: visibleParticipantAccountIDs,
        personalDetails: personalDetails ?? {},
        report: !isEmptyObject(expenseReport) ? expenseReport : null,
        policy,
        privateIsArchived,
        rules,
        // Passing conciergeReportID as undefined is intentional, a policy expense chat is never the Concierge chat.
        conciergeReportID: undefined,
        // Passing pendingDeleteMemberAccountIDs as undefined is intentional, a policy expense chat is never a group chat.
        pendingDeleteMemberAccountIDs: undefined,
        // Passing lastActions as undefined is intentional, a policy expense chat option never builds the chat preview line that reads it.
        lastActions: undefined,
        config: {
            showChatPreviewLine: false,
            forcePolicyNamePreview: false,
        },
        // Passing transactionThreadIDs as undefined is intentional, it is only read to build the chat preview line, which `showChatPreviewLine: false` disables.
        transactionThreadIDs: undefined,
        reportNames,
        reportAttention,
        reportStatuses,
        policyTags,
        visibleReportActionsData,
        currentUserAccountID,
        formatPhoneNumber,
        // Passing personalDetailsByLogin as undefined is intentional, the alternateText is replaced with "Workspace" below and the picker rows compute their own (see useWorkspaceChatSubtitle).
        personalDetailsByLogin: undefined,
    });

    // Update text & alternateText because createOption returns workspace name only if report is owned by the user
    option.text = getPolicyName({report: expenseReport, policy, unavailableTranslation: translate('workspace.common.unavailable')});
    option.alternateText = translate('workspace.common.workspace');
    option.isSelected = participant.selected;
    option.selected = participant.selected; // Keep for backwards compatibility
    return option;
}

/** Checks if the given login is the current user's email or one of their logins. Used when only a login is known, such as a typed search value. */
function isLoginOfCurrentUser(login: string | undefined, loginList: OnyxEntry<Login>, currentUserEmail: string): boolean {
    // If user login is a mobile number, append sms domain if not appended already.
    const normalizedLogin = addSMSDomainIfPhoneNumber(login ?? '');

    if (currentUserEmail.toLowerCase() === normalizedLogin.toLowerCase()) {
        return true;
    }

    // Check if the login exists in loginList
    return Object.keys(loginList ?? {}).some((existingLogin) => existingLogin.toLowerCase() === normalizedLogin.toLowerCase());
}

/**
 * Checks if the given userDetails is currentUser or not.
 * Note: We can't migrate this off of using logins because this is used to check if you're trying to start a chat with
 * yourself or a different user, and people won't be starting new chats via accountID usually.
 */
function isCurrentUser(userDetails: PersonalDetails, loginList: OnyxEntry<Login>, currentUserEmail: string): boolean {
    if (!userDetails) {
        return false;
    }

    return isLoginOfCurrentUser(userDetails.login, loginList, currentUserEmail);
}

function isDisablingOrDeletingLastEnabledCategory(
    policy: Policy | undefined,
    policyCategories: PolicyCategories | undefined,
    selectedCategories: Array<PolicyCategory | undefined>,
    enabledCategoriesCount: number = getEnabledCategoriesCount(policyCategories),
): boolean {
    if (!enabledCategoriesCount) {
        return false;
    }

    if (policy?.requiresCategory && selectedCategories.filter((selectedCategory) => selectedCategory?.enabled).length === enabledCategoriesCount) {
        return true;
    }

    return false;
}

function isDisablingOrDeletingLastEnabledTag(
    policyTagList: PolicyTagLists[string] | undefined,
    selectedTags: Array<PolicyTag | undefined>,
    enabledTagsCount: number = getCountOfEnabledTagsOfList(policyTagList?.tags),
): boolean {
    if (!enabledTagsCount) {
        return false;
    }

    if (policyTagList?.required && selectedTags.filter((selectedTag) => selectedTag?.enabled).length === enabledTagsCount) {
        return true;
    }
    return false;
}

function isMakingLastRequiredTagListOptional(policy: Policy | undefined, policyTags: PolicyTagLists | undefined, selectedTagLists: Array<PolicyTagLists[string] | undefined>): boolean {
    const requiredTagsCount = getCountOfRequiredTagLists(policyTags);

    if (!requiredTagsCount) {
        return false;
    }

    if (policy?.requiresTag && selectedTagLists.filter((selectedTagList) => selectedTagList?.required).length === requiredTagsCount) {
        return true;
    }
    return false;
}

function getSearchValueForPhoneOrEmail(searchTerm: string, countryCode: number) {
    const parsedPhoneNumber = parsePhoneNumber(appendCountryCode(Str.removeSMSDomain(searchTerm), countryCode));
    return parsedPhoneNumber.possible ? (parsedPhoneNumber.number?.e164 ?? '') : searchTerm.toLowerCase();
}

/**
 * Verifies that a single option (category or tag) is enabled and not pending deletion
 */
function isOptionEnabled(option?: PolicyTag | PolicyCategory): boolean {
    return !!option?.enabled && option.pendingAction !== CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE;
}

/**
 * Verifies that there is at least one enabled option
 */
function hasEnabledOptions(options: PolicyCategories | PolicyTag[] | null | undefined): boolean {
    if (!options) {
        return false;
    }

    return Object.values(options).some(isOptionEnabled);
}

type SelectedReportKeys = {
    accountIDs: Set<number>;
    reportIDs: Set<string>;
};

/**
 * Collects the non-empty accountIDs and reportIDs of the selected options, so each report option can be checked in O(1).
 */
function getSelectedReportKeys(selectedOptions: ReadonlyArray<Partial<SearchOptionData>>): SelectedReportKeys {
    const accountIDs = new Set<number>();
    const reportIDs = new Set<string>();
    for (const option of selectedOptions) {
        if (option.accountID) {
            accountIDs.add(option.accountID);
        }
        if (option.reportID) {
            reportIDs.add(option.reportID);
        }
    }
    return {accountIDs, reportIDs};
}

/**
 * Checks if a report option is selected based on matching accountID or reportID.
 *
 * @param reportOption - The report option to be checked.
 * @param selectedReportKeys - The accountIDs and reportIDs of the selected options, from getSelectedReportKeys.
 * @returns true if the report option matches any of the selected options by accountID or reportID, false otherwise.
 */
function isReportSelected(reportOption: SearchOptionData, selectedReportKeys: SelectedReportKeys) {
    return (
        (reportOption.accountID !== undefined && selectedReportKeys.accountIDs.has(reportOption.accountID)) ||
        (reportOption.reportID !== undefined && selectedReportKeys.reportIDs.has(reportOption.reportID))
    );
}

function processReport(
    report: OnyxEntry<Report> | null,
    personalDetails: OnyxEntry<PersonalDetailsList>,
    privateIsArchived: boolean | undefined,
    policy: OnyxEntry<Policy>,
    conciergeReportID: string | undefined,
    dateFnsLocale: DateFnsLocale | undefined,
    {
        reportNames,
        reportAttention,
        reportStatuses,
        policyTags,
        visibleReportActionsData = {},
        isTrackIntentUser,
        sortedActions,
        transactionThreadIDs,
        lastActions,
        currentUserAccountID,
        pendingDeleteMemberAccountIDs,
        currentUserLogin,
        convertToDisplayString,
        accountIDToName,
        personalDetailsByLogin,
    }: {
        currentUserAccountID: number;
        pendingDeleteMemberAccountIDs?: string[];
        convertToDisplayString: CurrencyListActionsContextType['convertToDisplayString'];
        reportNames?: ReportNamesDerivedValue;
        reportAttention?: ReportAttentionDerivedValue;
        reportStatuses?: ReportStatusDerivedValue;
        policyTags?: OnyxEntry<PolicyTagLists>;
        visibleReportActionsData?: VisibleReportActionsDerivedValue;
        isTrackIntentUser?: boolean;
        // TODO: Remove optional (?) once all callers pass sortedActions. Refactor issue: https://github.com/Expensify/App/issues/66381
        sortedActions?: Record<string, ReportAction[]>;
        transactionThreadIDs?: Record<string, string | undefined>;
        lastActions: Record<string, ReportAction> | undefined;
        currentUserLogin?: string;
        accountIDToName?: Record<string, string>;
        personalDetailsByLogin: PersonalDetailsByLogin | undefined;
    },
    rules: OnyxCollection<Rule>,
    formatPhoneNumber: LocaleContextProps['formatPhoneNumber'],
): {
    reportMapEntry?: [number, Report]; // The entry to add to reportMapForAccountIDs if applicable
    reportOption: SearchOption<Report> | null; // The report option to add to allReportOptions if applicable
} {
    if (!report?.reportID) {
        return {reportOption: null};
    }

    const isOneOnOneChat = reportUtilsIsOneOnOneChat(report);
    const accountIDs = getParticipantsAccountIDsForDisplay(report, undefined);
    const isChatRoom = reportUtilsIsChatRoom(report);

    if ((!accountIDs || accountIDs.length === 0) && !isChatRoom) {
        return {reportOption: null};
    }

    // Determine if this report should be mapped to a personal detail
    const firstAccountID = accountIDs.at(0);
    const reportMapEntry: [number, Report] | undefined = accountIDs.length <= 1 && isOneOnOneChat && firstAccountID !== undefined ? [firstAccountID, report] : undefined;

    return {
        reportMapEntry,
        reportOption: {
            item: report,
            ...createOption({
                dateFnsLocale,
                convertToDisplayString,
                // Passing convertToDisplayStringWithoutCurrency as undefined is intentional, the base option list is built without the chat preview line. prepareReportOptionsForDisplay rebuilds the alternate text with the caller's implementation.
                convertToDisplayStringWithoutCurrency: undefined,
                accountIDs,
                personalDetails,
                report,
                privateIsArchived,
                rules,
                policy,
                conciergeReportID,
                reportNames,
                reportAttention,
                reportStatuses,
                policyTags,
                visibleReportActionsData,
                isTrackIntentUser,
                sortedActions,
                transactionThreadIDs,
                lastActions,
                currentUserAccountID,
                pendingDeleteMemberAccountIDs,
                formatPhoneNumber,
                currentUserLogin,
                accountIDToName,
                personalDetailsByLogin,
            }),
        },
    };
}

/** Whether the report belongs to the default workspace (activePolicyID) and is owned by the current user. Combine with a workspace chat check. */
function isOwnDefaultWorkspaceChat(report: Pick<Report, 'policyID' | 'ownerAccountID'>, currentUserAccountID: number, activePolicyID: string | undefined): boolean {
    return !!activePolicyID && report.policyID === activePolicyID && report.ownerAccountID === currentUserAccountID;
}

/**
 * Sort Report objects by self-DM / default workspace chat status, archived status, and last visible action.
 * Mirrors recentReportComparator's isSelfDM priority so the raw top-N cap in createFilteredOptionList
 * can't exclude the self-DM report before recentReportComparator gets a chance to keep it.
 * The user's own expense chat in the default workspace gets the same priority, so it is kept even when it has no recent activity.
 */
const reportSortComparator = (report: Report, privateIsArchivedMap: PrivateIsArchivedMap, currentUserAccountID: number, activePolicyID: string | undefined): string => {
    const isArchived = privateIsArchivedMap[`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${report.reportID}`];
    const isSelfDM = report.chatType === CONST.REPORT.CHAT_TYPE.SELF_DM;
    const isDefaultWorkspaceChat = report.chatType === CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT && isOwnDefaultWorkspaceChat(report, currentUserAccountID, activePolicyID);
    return `${isSelfDM || isDefaultWorkspaceChat ? 1 : 0}_${isArchived ? 0 : 1}_${report.lastVisibleActionCreated ?? ''}`;
};

/** Builds an option list with pre-filtered reports and lazy contact shells. */
// Stable default used by the cache when no report-action data is provided.
const EMPTY_VISIBLE_REPORT_ACTIONS: VisibleReportActionsDerivedValue = {};

// Each configuration gets its own entry and is reused while its Onyx inputs are unchanged.
const filteredOptionListCache = new Map<string, {inputs: unknown[]; result: OptionList}>();

// Bound the LRU cache so pagination cannot evict every other screen's entry.
const FILTERED_OPTION_LIST_CACHE_MAX_ENTRIES = 8;

/** Builds the cache key from the option values that define a distinct screen configuration. */
function buildFilteredOptionListCacheKey(args: Array<string | number | boolean>): string {
    return args.join('_');
}

// Clone top-level options because consumers mutate their marks. Nested values and shell hydrators stay shared.
function cloneOptionList(optionList: OptionList): OptionList {
    return {
        reports: optionList.reports.map((option) => ({...option})),
        personalDetails: optionList.personalDetails.map((option) => ({...option})),
    };
}

// Freeze cached values in dev, except shared Onyx snapshots.
function deepFreeze(value: unknown) {
    if (typeof value !== 'object' || value === null || Object.isFrozen(value)) {
        return;
    }
    Object.freeze(value);
    for (const [key, child] of Object.entries(value)) {
        if (key === 'item') {
            continue;
        }
        if (key === 'participantsList') {
            if (Array.isArray(child)) {
                Object.freeze(child);
            }
            continue;
        }
        deepFreeze(child);
    }
}

/** Clears the createFilteredOptionList cache. For tests that measure or exercise the build path with unchanged inputs. */
function clearFilteredOptionListCache() {
    filteredOptionListCache.clear();
}

// The cached results (and the Onyx collection references in their keys) belong to the signed-in
// account, so drop them on sign-out instead of holding them until the next call.
registerSessionCleanupCallback(() => filteredOptionListCache.clear());

/** Builds the display option from the shell's captured inputs. */
function buildFullOption(
    accountID: number,
    item: PersonalDetails | null,
    report: Report | undefined,
    context: LazyHydrationContext,
    rules: OnyxCollection<Rule>,
): HydratedPersonalDetailOption {
    const {
        personalDetails,
        policiesCollection,
        reportNames,
        reportAttention,
        reportStatuses,
        policyTags,
        visibleReportActionsData,
        privateIsArchivedMap,
        conciergeReportID,
        currentUserAccountID,
        dateFnsLocale,
        translate,
        convertToDisplayString,
        formatPhoneNumber,
        accountIDToName,
    } = context;
    const privateIsArchived = report ? privateIsArchivedMap[`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${report.reportID}`] : undefined;
    const policy = policiesCollection?.[`${ONYXKEYS.COLLECTION.POLICY}${report?.policyID}`];
    const reportPolicyTags = policyTags?.[`${ONYXKEYS.COLLECTION.POLICY_TAGS}${getNonEmptyStringOnyxID(report?.policyID)}`];

    const built: HydratedPersonalDetailOption = {
        item,
        ...createOption({
            dateFnsLocale,
            convertToDisplayString,
            // Passing convertToDisplayStringWithoutCurrency as undefined is intentional, personal detail options show the login instead of a chat preview line.
            convertToDisplayStringWithoutCurrency: undefined,
            accountIDs: [accountID],
            personalDetails,
            report,
            policy,
            privateIsArchived,
            rules,
            conciergeReportID,
            config: {showPersonalDetails: true},
            reportNames,
            reportAttention,
            reportStatuses,
            policyTags: reportPolicyTags,
            visibleReportActionsData,
            currentUserAccountID,
            translate,
            // Passing pendingDeleteMemberAccountIDs as undefined is intentional, `report` here is always a 1:1 DM, never a group chat.
            pendingDeleteMemberAccountIDs: undefined,
            // Passing lastActions as undefined is intentional, contact options show personal details and never build the chat preview line that reads it.
            lastActions: undefined,
            // Passing transactionThreadIDs as undefined is intentional, contact options show personal details and never build the chat preview line that reads it.
            transactionThreadIDs: undefined,
            formatPhoneNumber,
            accountIDToName,
            // Passing personalDetailsByLogin as undefined is intentional, `report` here is always a 1:1 DM, never a workspace chat.
            personalDetailsByLogin: undefined,
        }),
        isHydrated: true,
    };

    // Freeze the shared value. Callers receive mutable top-level copies.
    if (__DEV__) {
        deepFreeze(built);
    }

    return built;
}

/**
 * Step 5 of createFilteredOptionList: one lightweight shell per personal detail.
 * Only filter/rank fields are computed here. getValidOptions hydrates survivors via hydrateContactOption.
 */
function buildPersonalDetailsOptions(reportMapForAccountIDs: Record<number, Report>, context: LazyHydrationContext, rules: OnyxCollection<Rule>): PersonalDetailShell[] {
    const {personalDetails, translate} = context;
    return Object.values(personalDetails ?? {}).map((personalDetail) => {
        const accountID = personalDetail?.accountID ?? CONST.DEFAULT_NUMBER_ID;
        const report = reportMapForAccountIDs[accountID];
        // Match createOption's personal-details lookup.
        const detail = getPersonalDetailForAccountID(accountID, personalDetails);
        // Keep shell text identical to the hydrated option.
        const text = getPersonalDetailOptionText({accountID, hasReport: !!report, personalDetails, login: detail?.login, translate});

        // Do not capture the shell: getValidOptions mutates its transient marks.
        let built: HydratedPersonalDetailOption | undefined;
        const hydrate = () => (built ??= buildFullOption(accountID, personalDetail, report, context, rules));

        return {
            item: personalDetail,
            isHydrated: false,
            hydrate,
            // Keep the falsy default expected by existing callers.
            // eslint-disable-next-line rulesdir/no-default-id-values
            reportID: report?.reportID ?? '',
            keyForList: report ? String(report.reportID) : String(accountID),
            text,
            login: detail?.login,
            accountID: Number(detail?.accountID),
            participantsList: detail ? [detail] : [],
            isSelected: false,
            selected: false,
        };
    });
}

/** Hydrates a shell, reusing its memoized display option. */
function hydrateContactOption(option: PersonalDetailOptionOrShell): HydratedPersonalDetailOption {
    if (option.isHydrated) {
        return option;
    }

    return {...option.hydrate(), isHydrated: true};
}

// Refactoring this to a params object would touch every call site and is out of scope here.
// eslint-disable-next-line @typescript-eslint/max-params
function createFilteredOptionList(
    personalDetails: OnyxEntry<PersonalDetailsList>,
    reports: OnyxCollection<Report>,
    reportNames: ReportNamesDerivedValue | undefined,
    reportAttention: ReportAttentionDerivedValue | undefined,
    reportStatuses: ReportStatusDerivedValue | undefined,
    privateIsArchivedMap: PrivateIsArchivedMap,
    policiesCollection: OnyxCollection<Policy>,
    options: {
        currentUserAccountID: number;
        currentUserLogin?: string;
        transactionThreadIDs?: Record<string, string | undefined>;
        lastActions: Record<string, ReportAction> | undefined;
        dateFnsLocale: DateFnsLocale | undefined;
        convertToDisplayString: CurrencyListActionsContextType['convertToDisplayString'];
        conciergeReportID: string | undefined;
        maxRecentReports?: number;
        /** Whether to build contact shells. */
        includeP2P?: boolean;
        isSearching?: boolean;
        /**
         * When true, personal details (contacts) are only built while searching (`isSearching`).
         * For screens whose idle/empty state shows no standalone contacts (e.g. the SearchRouter),
         * this skips building an option for every contact on open. Screens that show contacts at
         * empty state (contact pickers) must leave this false.
         */
        deferContactsUntilSearch?: boolean;
        locale?: Locale;
        /**
         * Account IDs pending removal, keyed by reportID, so group chat names and avatar labels leave them out.
         * TODO: Make it required once every caller passes it. Refactor issue: https://github.com/Expensify/App/issues/66421
         */
        pendingDeleteMemberAccountIDsByReportID?: Readonly<Record<string, string[]>>;
        formatPhoneNumber: LocaleContextProps['formatPhoneNumber'];
        /** The user's default workspace. Its expense chat is always kept by the recent-reports cap */
        activePolicyID?: string;
        accountIDToName?: Record<string, string>;
    },
    rules: OnyxCollection<Rule>,
    policyTags?: OnyxCollection<PolicyTagLists>,
    visibleReportActionsData: VisibleReportActionsDerivedValue = EMPTY_VISIBLE_REPORT_ACTIONS,
    isTrackIntentUser?: boolean,
    // TODO: Remove optional (?) once all callers pass sortedActions. Refactor issue: https://github.com/Expensify/App/issues/66381
    sortedActions?: Record<string, ReportAction[]>,
): OptionList {
    const {
        currentUserAccountID,
        currentUserLogin,
        transactionThreadIDs,
        lastActions,
        conciergeReportID,
        maxRecentReports = 500,
        includeP2P = true,
        isSearching = false,
        deferContactsUntilSearch = false,
        locale,
        pendingDeleteMemberAccountIDsByReportID,
        formatPhoneNumber,
        activePolicyID,
        accountIDToName,
    } = options;

    // Use the cache-key locale for translated contact fields.
    const activeLocale = locale ?? IntlStore.getCurrentLocale();
    const translateInActiveLocale: LocalizedTranslate = (path, ...parameters) => translateWithLocale(activeLocale, path, ...parameters);

    // Contacts are expensive to build on large accounts (one option per personal detail). When a screen
    // opts into deferral and is not actively searching, skip building them entirely; the empty state
    // does not display standalone contacts, and typing flips `isSearching` which rebuilds the full set.
    const areContactsDeferred = deferContactsUntilSearch && !isSearching;
    const shouldBuildContacts = includeP2P && !areContactsDeferred;

    // Avoid caching search results, which can contain every report and contact.
    const shouldUseCache = !isSearching;

    const cacheEntryKey = buildFilteredOptionListCacheKey([maxRecentReports, includeP2P, isSearching, deferContactsUntilSearch]);
    const cacheInputs = [
        personalDetails,
        reports,
        reportNames,
        reportAttention,
        reportStatuses,
        privateIsArchivedMap,
        policiesCollection,
        policyTags,
        visibleReportActionsData,
        isTrackIntentUser,
        conciergeReportID,
        rules,
        // Option building translates strings and formats dates, so both the active locale and the
        // date-fns locale are part of the output.
        activeLocale,
        options.dateFnsLocale,
        // Money-request previews format amounts with this function; the provider memoizes it on the
        // currency list and locale, so a new reference signals the formatting inputs changed.
        options.convertToDisplayString,
        // The RAM_ONLY_SORTED_REPORT_ACTIONS derived value produces a new object on every recompute,
        // so its reference signals that the underlying report actions changed.
        sortedActions,
        transactionThreadIDs,
        lastActions,
        currentUserAccountID,
        pendingDeleteMemberAccountIDsByReportID,
        currentUserLogin,
        activePolicyID,
    ];
    const cachedEntry = shouldUseCache ? filteredOptionListCache.get(cacheEntryKey) : undefined;
    if (cachedEntry && cacheInputs.every((value, index) => value === cachedEntry.inputs.at(index))) {
        // Re-inserting refreshes recency so a frequently-hit entry is not evicted by writes to other keys.
        filteredOptionListCache.delete(cacheEntryKey);
        filteredOptionListCache.set(cacheEntryKey, cachedEntry);
        return cloneOptionList(cachedEntry.result);
    }

    // Derived from personalDetails, which is already a cache input, so the map always matches the list the options are built
    // from. A login map handed in separately could arrive a render later and rebuild the whole option list a second time.
    const personalDetailsByLogin = getPersonalDetailsByLogin(personalDetails);

    const reportMapForAccountIDs: Record<number, Report> = {};

    // Step 1: Pre-filter reports to avoid processing thousands
    // Only filter out null/undefined - let shouldReportBeInOptionList handle business logic
    const reportsArray = Object.values(reports ?? {}).filter((report): report is Report => {
        return !!report;
    });

    // Step 2: Select the top N reports by priority (self-DM and default workspace chat, then non-archived, then most recent).
    // In search mode, skip sorting because we return all reports anyway - sorting is unnecessary
    const sortedReports = isSearching
        ? reportsArray
        : optionsOrderBy(reportsArray, (report) => reportSortComparator(report, privateIsArchivedMap, currentUserAccountID, activePolicyID), maxRecentReports).options;

    // Step 3: If search term is present, build report map with ONLY 1:1 DM reports
    // This allows personal details to have valid 1:1 DM reportIDs for proper avatar display
    // Users without 1:1 DMs will have no report mapped, causing getIcons to fall back to personal avatar
    if (isSearching) {
        const allReportsArray = Object.values(reports ?? {});

        // Add ONLY 1:1 DM reports (never add group/policy chats to maintain personal avatars)
        for (const report of allReportsArray) {
            if (!report) {
                continue;
            }

            // Check if this is a 1:1 DM (not a group/policy/room chat)
            const is1on1DM = reportUtilsIsOneOnOneChat(report);

            if (is1on1DM) {
                const accountIDs = getParticipantsAccountIDsForDisplay(report, undefined);
                for (const accountID of accountIDs) {
                    // ALWAYS set 1:1 DMs - prioritize them over policy/group chats
                    // This ensures proper avatar display for personal details
                    reportMapForAccountIDs[accountID] = report;
                }
            }
        }
    }

    // Step 4: Process the limited set of reports (performance optimization)
    const reportOptions: Array<SearchOption<Report>> = [];
    for (const report of sortedReports) {
        const privateIsArchived = privateIsArchivedMap[`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${report.reportID}`];
        const policy = policiesCollection?.[`${ONYXKEYS.COLLECTION.POLICY}${report?.policyID}`];
        const reportPolicyTags = policyTags?.[`${ONYXKEYS.COLLECTION.POLICY_TAGS}${getNonEmptyStringOnyxID(report?.policyID)}`];
        const {reportMapEntry, reportOption} = processReport(
            report,
            personalDetails,
            privateIsArchived,
            policy,
            conciergeReportID,
            options.dateFnsLocale,
            {
                convertToDisplayString: options.convertToDisplayString,
                reportNames,
                reportAttention,
                reportStatuses,
                policyTags: reportPolicyTags,
                visibleReportActionsData,
                isTrackIntentUser,
                sortedActions,
                transactionThreadIDs,
                lastActions,
                currentUserAccountID,
                pendingDeleteMemberAccountIDs: pendingDeleteMemberAccountIDsByReportID?.[report.reportID],
                currentUserLogin,
                accountIDToName,
                personalDetailsByLogin,
            },
            rules,
            formatPhoneNumber,
        );
        if (reportMapEntry) {
            const [accountID, reportValue] = reportMapEntry;

            // Preserve 1:1 DMs from Step 4 - don't overwrite them with non-1:1 reports
            const existing = reportMapForAccountIDs[accountID];
            const existingIs1on1 = existing && reportUtilsIsOneOnOneChat(existing);
            const newIs1on1 = reportUtilsIsOneOnOneChat(reportValue);

            // Only overwrite if: no existing, existing is not 1:1, or both are 1:1 (prefer newer)
            const shouldOverwrite = !existing || !existingIs1on1 || newIs1on1;

            if (shouldOverwrite) {
                reportMapForAccountIDs[accountID] = reportValue;
            }
        }

        if (reportOption) {
            reportOptions.push(reportOption);
        }
    }

    // Build contact shells; display fields are added after filtering.
    const personalDetailsOptions = shouldBuildContacts
        ? buildPersonalDetailsOptions(
              reportMapForAccountIDs,
              {
                  personalDetails,
                  policiesCollection,
                  reportNames,
                  reportAttention,
                  reportStatuses,
                  policyTags,
                  visibleReportActionsData,
                  privateIsArchivedMap,
                  conciergeReportID,
                  currentUserAccountID,
                  dateFnsLocale: options.dateFnsLocale,
                  convertToDisplayString: options.convertToDisplayString,
                  translate: translateInActiveLocale,
                  formatPhoneNumber,
                  accountIDToName,
              },
              rules,
          )
        : [];

    const result: OptionList = {
        reports: reportOptions,
        personalDetails: personalDetailsOptions,
    };

    if (!shouldUseCache) {
        return result;
    }

    // Re-inserting moves the entry to the end of the Map, so eviction below drops the least recently used entry.
    filteredOptionListCache.delete(cacheEntryKey);
    if (filteredOptionListCache.size >= FILTERED_OPTION_LIST_CACHE_MAX_ENTRIES) {
        const oldestEntryKey = filteredOptionListCache.keys().next().value;
        if (oldestEntryKey !== undefined) {
            filteredOptionListCache.delete(oldestEntryKey);
        }
    }
    if (__DEV__) {
        deepFreeze(result);
    }
    filteredOptionListCache.set(cacheEntryKey, {inputs: cacheInputs, result});

    // The caller gets clones because the cached entry must stay pristine (see cloneOptionList).
    return cloneOptionList(result);
}

type CreateOptionFromReportParams = {
    dateFnsLocale: DateFnsLocale | undefined;
    report: Report;
    personalDetails: OnyxEntry<PersonalDetailsList>;
    privateIsArchived: boolean | undefined;
    rules: OnyxCollection<Rule>;
    policy: OnyxEntry<Policy>;
    sortedActions: Record<string, ReportAction[]> | undefined;
    transactionThreadIDs?: Record<string, string | undefined>;
    lastActions: Record<string, ReportAction> | undefined;
    currentUserAccountID: number;
    currentUserLogin?: string;
    conciergeReportID: string | undefined;
    reportNames?: ReportNamesDerivedValue;
    reportAttention?: ReportAttentionDerivedValue;
    reportStatuses?: ReportStatusDerivedValue;
    config?: PreviewConfig;
    policyTags?: OnyxEntry<PolicyTagLists>;
    visibleReportActionsData?: VisibleReportActionsDerivedValue;
    isTrackIntentUser?: boolean;
    convertToDisplayString: CurrencyListActionsContextType['convertToDisplayString'];
    convertToDisplayStringWithoutCurrency: CurrencyListActionsContextType['convertToDisplayStringWithoutCurrency'];
    pendingDeleteMemberAccountIDs: string[] | undefined;
    formatPhoneNumber: LocaleContextProps['formatPhoneNumber'];
    accountIDToName?: Record<string, string>;
    personalDetailsByLogin: PersonalDetailsByLogin | undefined;
};

function createOptionFromReport({
    dateFnsLocale,
    report,
    personalDetails,
    privateIsArchived,
    rules,
    policy,
    sortedActions,
    transactionThreadIDs,
    lastActions,
    currentUserAccountID,
    currentUserLogin,
    conciergeReportID,
    reportNames,
    reportAttention,
    reportStatuses,
    config,
    policyTags,
    visibleReportActionsData = {},
    isTrackIntentUser,
    convertToDisplayString,
    convertToDisplayStringWithoutCurrency,
    pendingDeleteMemberAccountIDs,
    formatPhoneNumber,
    accountIDToName,
    personalDetailsByLogin,
}: CreateOptionFromReportParams) {
    const accountIDs = getParticipantsAccountIDsForDisplay(report, undefined);

    return {
        item: report,
        ...createOption({
            dateFnsLocale,
            convertToDisplayString,
            convertToDisplayStringWithoutCurrency,
            accountIDs,
            personalDetails,
            report,
            privateIsArchived,
            rules,
            policy,
            conciergeReportID,
            config,
            reportNames,
            reportAttention,
            reportStatuses,
            policyTags,
            visibleReportActionsData,
            sortedActions,
            transactionThreadIDs,
            lastActions,
            currentUserAccountID,
            currentUserLogin,
            isTrackIntentUser,
            pendingDeleteMemberAccountIDs,
            formatPhoneNumber,
            accountIDToName,
            personalDetailsByLogin,
        }),
    };
}

/**
 * What personalDetailsComparator reads: the filter/rank subset both halves of PersonalDetailOptionOrShell
 * satisfy, plus the `alternateText` fallback that only PersonalDetailOptionData needs.
 */
type PersonalDetailSortFields = PersonalDetailFilterRankFields & Pick<SearchOptionData, 'alternateText'>;

function orderPersonalDetailsOptions<T extends PersonalDetailSortFields>(options: T[]): T[] {
    // PersonalDetails should be ordered Alphabetically by default - https://github.com/Expensify/App/issues/8220#issuecomment-1104009435
    // Keep this aligned with `getValidOptions` ordering (`optionsOrderBy(..., personalDetailsComparator, ...)`)
    // so upstream and downstream sorting use the same key (text -> alternateText -> login).
    return lodashOrderBy(options, [personalDetailsComparator], 'asc');
}

/**
 * Orders report options without grouping them by kind.
 * Usually used when there is no search value
 */
function orderReportOptions(options: SearchOptionData[]) {
    return lodashOrderBy(options, [sortComparatorReportOptionByArchivedStatus, sortComparatorReportOptionByDate], ['asc', 'desc']);
}

/** Sort personal details using the same text key for shells and hydrated options. */
function personalDetailsComparator(personalDetail: PersonalDetailSortFields) {
    const name = personalDetail.text ?? personalDetail.alternateText ?? personalDetail.login ?? '';
    return name.toLowerCase();
}

/**
 * Sort reports by archived status and last visible action
 */
const recentReportComparator = (option: SearchOptionData) => {
    return `${option.isSelfDM ? 1 : 0}_${option.private_isArchived ? 0 : 1}_${option.lastVisibleActionCreated ?? ''}`;
};

type DecoratedOption<T> = {
    key: number | string;
    option: T;
};

type DecoratedOptionHeap<T> = {
    /** Pushes the option (evicting the worst one if at capacity) and returns whether the heap was already at capacity, i.e. there are more options than the limit. */
    pushAndCheckHasMore: (decoratedOption: DecoratedOption<T>) => boolean;
    getOptionsFromDecoratedHeap: () => T[];
};

function getDecoratedOptionKey<T>(decoratedOption: DecoratedOption<T>) {
    return decoratedOption.key;
}

/**
 * Creates a heap that compares precomputed keys instead of re-running `comparator`
 * on every O(log n) heap comparison.
 */
function createDecoratedOptionHeap<T>(reversed: boolean, limit?: number): DecoratedOptionHeap<T> {
    const heap = reversed ? new MaxHeap<DecoratedOption<T>>(getDecoratedOptionKey) : new MinHeap<DecoratedOption<T>>(getDecoratedOptionKey);

    return {
        pushAndCheckHasMore(decoratedOption) {
            if (limit === undefined || heap.size() < limit) {
                heap.push(decoratedOption);
                return false;
            }

            const peekedValue = heap.peek();
            if (peekedValue === null) {
                return true;
            }

            if (reversed ? decoratedOption.key < peekedValue.key : decoratedOption.key > peekedValue.key) {
                heap.pop();
                heap.push(decoratedOption);
            }

            return true;
        },
        getOptionsFromDecoratedHeap() {
            return [...heap].reverse().map((decoratedOption) => decoratedOption.option);
        },
    };
}

function decorateOption<T>(option: T, comparator: (option: T) => number | string): DecoratedOption<T> {
    return {key: comparator(option), option};
}

/**
 * Sort options by a given comparator and return first sorted options.
 * Function uses a min heap to efficiently get the first sorted options.
 */
function optionsOrderBy<T = SearchOptionData | PersonalDetailOptionData>(
    options: T[],
    comparator: (option: T) => number | string,
    limit?: number,
    filter?: (option: T) => boolean | undefined,
    reversed = false,
): {options: T[]; hasMore: boolean} {
    // With no separators, every option lands in the single default group
    const {options: groupedOptions, hasMore} = optionsOrderAndGroupBy<T>([], options, comparator, limit, filter, reversed);
    return {options: groupedOptions.at(0) ?? [], hasMore};
}

/**
 * Sort options by the same manner as optionsOrderBy -> using heaps.
 * However, this function allows grouping by multiple separators.
 * Result of this function is an array of length of `separators.length + 1`
 * Incoming array of options will be at first tested by separators each separator will test if the option fits - first win, so if an option would fit to more than one separator the order of them decides.
 * All options that does not pass any of separator will be pushed into last returned array.
 */
function optionsOrderAndGroupBy<T = SearchOptionData>(
    separators: Array<(option: T) => boolean | undefined>,
    options: T[],
    comparator: (option: T) => number | string,
    limit?: number,
    filter?: (option: T) => boolean | undefined,
    reversed = false,
): {options: T[][]; hasMore: boolean} {
    let hasMore = false;

    // If limit is 0 or negative, return N+1 empty arrays
    if (limit !== undefined && limit <= 0) {
        return {options: Array.from({length: separators.length + 1}, () => []), hasMore};
    }

    const heaps = Array.from({length: separators.length}, () => createDecoratedOptionHeap<T>(reversed, limit));
    const defaultHeap = createDecoratedOptionHeap<T>(reversed, limit);

    // Process each option
    for (const option of options) {
        // Apply filter first
        if (filter && !filter(option)) {
            continue;
        }

        const decoratedOption = decorateOption(option, comparator);

        // Find which group this option belongs to (first-match-wins)
        let targetHeap: DecoratedOptionHeap<T> | null = null;

        for (let i = 0; i < separators.length; i++) {
            if (separators[i](option)) {
                // eslint-disable-next-line rulesdir/prefer-at
                targetHeap = heaps[i];
                break; // Early exit on first match
            }
        }

        // If no separator matched, use default heap
        if (!targetHeap) {
            targetHeap = defaultHeap;
        }

        // Add to heap with limit logic (each heap has its own limit)
        if (targetHeap.pushAndCheckHasMore(decoratedOption)) {
            hasMore = true;
        }
    }

    // Extract results from each heap and reverse (to get correct order)
    // Always return N+1 arrays (some may be empty)
    const results: T[][] = heaps.map((heap) => heap.getOptionsFromDecoratedHeap());
    results.push(defaultHeap.getOptionsFromDecoratedHeap());

    return {options: results, hasMore};
}

/**
 * Ordering for report options when you have a search value, will order them by kind additionally.
 * @param options - list of options to be sorted
 * @param searchValue - search string
 * @returns a sorted list of options
 */
function orderReportOptionsWithSearch(
    options: SearchOptionData[],
    searchValue: string,
    activePolicyID: OnyxEntry<string>,
    {preferChatRoomsOverThreads = false, preferPolicyExpenseChat = false, preferRecentExpenseReports = false}: OrderReportOptionsConfig = {},
) {
    const orderedByDate = orderReportOptions(options);

    return lodashOrderBy(
        orderedByDate,
        [
            // Sorting by kind:
            (option) => {
                if (option.isPolicyExpenseChat && preferPolicyExpenseChat && option.policyID === activePolicyID) {
                    return 0;
                }

                if (option.isSelfDM) {
                    return -1;
                }
                if (preferRecentExpenseReports && !!option?.lastIOUCreationDate) {
                    return 1;
                }
                if (preferRecentExpenseReports && option.isPolicyExpenseChat) {
                    return 1;
                }
                if (preferChatRoomsOverThreads && option.isThread) {
                    return 4;
                }
                if (!!option.isChatRoom || option.private_isArchived) {
                    return 3;
                }
                if (!option.login) {
                    return 2;
                }
                if (option.login.toLowerCase() !== searchValue?.toLowerCase()) {
                    return 1;
                }

                // When option.login is an exact match with the search value, returning 0 puts it at the top of the option list
                return 0;
            },
            // For Submit Expense flow, prioritize the most recent expense reports and then policy expense chats (without expense requests)
            preferRecentExpenseReports ? (option) => option?.lastIOUCreationDate ?? '' : '',
            preferRecentExpenseReports ? (option) => option?.isPolicyExpenseChat : 0,
        ],
        ['asc', 'desc', 'desc'],
    );
}

function orderWorkspaceOptions(options: SearchOptionData[], activePolicyID: OnyxEntry<string>): SearchOptionData[] {
    return options.sort((a, b) => {
        // Check if `a` is the default workspace
        if (a.isPolicyExpenseChat && a.policyID === activePolicyID) {
            return -1;
        }

        // Check if `b` is the default workspace
        if (b.isPolicyExpenseChat && b.policyID === activePolicyID) {
            return 1;
        }

        return 0;
    });
}

function sortComparatorReportOptionByArchivedStatus(option: SearchOptionData) {
    return option.private_isArchived ? 1 : 0;
}

function sortComparatorReportOptionByDate(options: SearchOptionData) {
    // If there is no date (ie. a personal detail option), the option will be sorted to the bottom
    // (comparing a dateString > '' returns true, and we are sorting descending, so the dateString will come before '')
    return options.lastVisibleActionCreated ?? '';
}

/**
 * Sorts reports and personal details independently.
 */
function orderOptions<T extends SearchOptionData>(options: ReportAndPersonalDetailOptions<T>, activePolicyID: OnyxEntry<string>): ReportAndPersonalDetailOptions<T>;

/**
 * Sorts reports and personal details independently, but prioritizes the search value.
 */
function orderOptions<T extends SearchOptionData>(
    options: ReportAndPersonalDetailOptions<T>,
    activePolicyID: OnyxEntry<string>,
    searchValue: string,
    config?: OrderReportOptionsConfig,
): ReportAndPersonalDetailOptions<T>;
function orderOptions<T extends SearchOptionData>(
    options: ReportAndPersonalDetailOptions<T>,
    activePolicyID: OnyxEntry<string>,
    searchValue?: string,
    config?: OrderReportOptionsConfig,
): ReportAndPersonalDetailOptions<T> {
    let orderedReportOptions: SearchOptionData[];
    if (searchValue) {
        orderedReportOptions = orderReportOptionsWithSearch(options.recentReports, searchValue, activePolicyID, config);
    } else {
        orderedReportOptions = orderReportOptions(options.recentReports);
    }
    const orderedPersonalDetailsOptions = orderPersonalDetailsOptions(options.personalDetails);
    const orderedWorkspaceChats = orderWorkspaceOptions(options?.workspaceChats ?? [], activePolicyID);

    return {
        recentReports: orderedReportOptions,
        personalDetails: orderedPersonalDetailsOptions,
        workspaceChats: orderedWorkspaceChats,
    };
}

function canCreateOptimisticPersonalDetailOption({
    recentReportOptions,
    personalDetailsOptions,
    currentUserOption,
    searchValue,
}: {
    recentReportOptions: SearchOptionData[];
    personalDetailsOptions: SearchOptionData[];
    currentUserOption?: SearchOptionData | null;
    searchValue: string;
}) {
    if (recentReportOptions.length + personalDetailsOptions.length > 0) {
        return false;
    }
    if (!currentUserOption) {
        return true;
    }
    return currentUserOption.login !== addSMSDomainIfPhoneNumber(searchValue ?? '').toLowerCase() && currentUserOption.login !== searchValue?.toLowerCase();
}

/**
 * We create a new user option if the following conditions are satisfied:
 * - There's no matching recent report and personal detail option
 * - The searchValue is a valid email or phone number
 * - If prop shouldAcceptName = true, the searchValue can be also a normal string
 * - The searchValue isn't the current personal detail login
 */
function getUserToInviteOption({
    dateFnsLocale,
    convertToDisplayString,
    searchValue,
    personalDetails,
    searchInputValue,
    loginsToExclude = {},
    selectedOptions = [],
    showChatPreviewLine = false,
    shouldAcceptName = false,
    countryCode = CONST.DEFAULT_COUNTRY_CODE,
    loginList = {},
    currentUserEmail,
    currentUserAccountID,
    visibleReportActionsData = {},
    rules,
    formatPhoneNumber,
}: GetUserToInviteConfig & {visibleReportActionsData?: VisibleReportActionsDerivedValue; dateFnsLocale: DateFnsLocale | undefined; rules: OnyxCollection<Rule>}): SearchOptionData | null {
    if (!searchValue) {
        return null;
    }

    const parsedPhoneNumber = parsePhoneNumber(appendCountryCode(Str.removeSMSDomain(searchValue), countryCode));
    const isCurrentUserLogin = isLoginOfCurrentUser(searchValue, loginList, currentUserEmail);
    const isInSelectedOption = selectedOptions.some((option) => 'login' in option && option.login === searchValue);
    const isValidEmail = Str.isValidEmail(searchValue) && !Str.isDomainEmail(searchValue) && !Str.endsWith(searchValue, CONST.SMS.DOMAIN);
    const isValidPhoneNumber = parsedPhoneNumber.possible && Str.isValidE164Phone(getPhoneNumberWithoutSpecialChars(parsedPhoneNumber.number?.input ?? ''));
    const isInOptionToExclude = loginsToExclude[addSMSDomainIfPhoneNumber(searchValue).toLowerCase()];
    const trimmedSearchInputValue = searchInputValue?.trim();
    const shouldUseSearchInputValue = shouldAcceptName && !!trimmedSearchInputValue && !isValidEmail && !isValidPhoneNumber;
    const displayValue = shouldUseSearchInputValue ? trimmedSearchInputValue : searchValue;

    // Angle brackets are not valid characters for user names
    const hasInvalidCharacters = shouldAcceptName && (searchValue.includes('<') || searchValue.includes('>'));

    if (isCurrentUserLogin || isInSelectedOption || (!isValidEmail && !isValidPhoneNumber && !shouldAcceptName) || isInOptionToExclude || hasInvalidCharacters) {
        return null;
    }

    // Generates an optimistic account ID for new users not yet saved in Onyx
    const optimisticAccountID = generateAccountID(searchValue);
    const personalDetailsExtended = {
        ...personalDetails,
        [optimisticAccountID]: {
            accountID: optimisticAccountID,
            login: searchValue,
            displayName: displayValue,
        },
    };
    const userToInvite = createOption({
        dateFnsLocale,
        convertToDisplayString,
        // Passing convertToDisplayStringWithoutCurrency as undefined is intentional, the invite option has no report, so there is no chat preview to build.
        convertToDisplayStringWithoutCurrency: undefined,
        accountIDs: [optimisticAccountID],
        personalDetails: personalDetailsExtended,
        report: null,
        privateIsArchived: undefined,
        rules,
        // Passing conciergeReportID as undefined is intentional, the invite option is built without a report, so it can never be the Concierge chat.
        conciergeReportID: undefined,
        // Passing pendingDeleteMemberAccountIDs as undefined is intentional, there is no report to build a group chat name from.
        pendingDeleteMemberAccountIDs: undefined,
        // Passing lastActions as undefined is intentional, the invite option has no report, so there is no chat preview to build.
        lastActions: undefined,
        // Passing transactionThreadIDs as undefined is intentional, the invite option has no report, so there is no chat preview to resolve.
        transactionThreadIDs: undefined,
        config: {showChatPreviewLine},
        visibleReportActionsData,
        currentUserAccountID,
        formatPhoneNumber,
        // Passing personalDetailsByLogin as undefined is intentional, the invite option has no report, so it has no subtitle.
        personalDetailsByLogin: undefined,
    });
    userToInvite.isOptimisticAccount = true;
    userToInvite.login = searchValue;

    if (shouldUseSearchInputValue) {
        userToInvite.text = displayValue;
        userToInvite.displayName = displayValue;
        userToInvite.alternateText = displayValue;
    } else {
        userToInvite.text = userToInvite.text || displayValue;
        userToInvite.displayName = userToInvite.displayName || displayValue;
        userToInvite.alternateText = userToInvite.alternateText || displayValue;
    }

    // If user doesn't exist, use a fallback avatar
    userToInvite.icons = [
        {
            source: FallbackAvatar,
            id: optimisticAccountID,
            name: searchValue,
            type: CONST.ICON_TYPE_AVATAR,
        },
    ];

    return userToInvite;
}

function isValidReport(
    option: SearchOption<Report>,
    policy: OnyxEntry<Policy>,
    config: IsValidReportsConfig,
    draftComment: string | undefined,
    chatReport: OnyxEntry<Report>,
    hasGuidesEmails: boolean,
    derivedIsEmptyReport: boolean | undefined,
    derivedRequiresAttention: boolean | undefined,
): boolean {
    const {
        isDefaultRoomsBetaEnabled = false,
        includeMultipleParticipantReports = false,
        includeOwnedWorkspaceChats = false,
        excludeWorkspacesWithoutCreateExpensePermission = false,
        includeThreads = false,
        includeTasks = false,
        includeMoneyRequests = false,
        includeReadOnly = true,
        transactionViolations = {},
        includeSelfDM = false,
        includeInvoiceRooms = false,
        action,
        includeP2P = true,
        includeDomainEmail = false,
        loginsToExclude = {},
        excludeNonAdminWorkspaces,
        isRestrictedToPreferredPolicy,
        preferredPolicyID,
        currentUserAccountID,
        currentUserLogin,
        shouldAlwaysIncludeDM,
        isTimeRequest = false,
        conciergeReportID,
        isOffline,
    } = config;
    const topmostReportId = Navigation.getTopmostReportId();
    const doesReportHaveViolations = !!getViolatingReportIDForRBRInLHN(option.item, transactionViolations, policy);

    const shouldBeInOptionList = shouldReportBeInOptionList({
        report: option.item,
        chatReport,
        currentReportId: topmostReportId,
        isDefaultRoomsBetaEnabled,
        doesReportHaveViolations,
        isInFocusMode: false,
        excludeEmptyChats: false,
        includeSelfDM,
        login: option.login,
        includeDomainEmail,
        isReportArchived: option.private_isArchived,
        hasDraftComment: !!draftComment,
        currentUserLogin,
        currentUserAccountID,
        conciergeReportID,
        hasGuidesEmails,
        derivedIsEmptyReport,
        transactionViolations,
        requiresAttention: derivedRequiresAttention,
        // `requiresAttention` comes from the report attention, which already applies the pending-DEW-approve check with the
        // real metadata, so every caller has to pass `reportAttention` for that check to hold here. The metadata
        // below is only read before the report attention has computed this report.
        pendingExpenseActionMetadata: undefined,
        isOffline,
    });

    if (!shouldBeInOptionList) {
        return false;
    }

    const isThread = option.isThread;
    const isTaskReport = option.isTaskReport;
    const isPolicyExpenseChat = option.isPolicyExpenseChat;
    const isMoneyRequestReport = option.isMoneyRequestReport;
    const isSelfDM = option.isSelfDM;
    const isChatRoom = option.isChatRoom;

    if (excludeNonAdminWorkspaces && !isPolicyAdmin(policy)) {
        return false;
    }

    if (isPolicyExpenseChat && !includeOwnedWorkspaceChats) {
        return false;
    }

    if (isPolicyExpenseChat && excludeWorkspacesWithoutCreateExpensePermission && !canCreateExpensesOnPolicy(policy)) {
        return false;
    }

    if (isPolicyExpenseChat && isRestrictedToPreferredPolicy && option.policyID !== preferredPolicyID) {
        return false;
    }

    // When passing includeP2P false we are trying to hide features from users that are not ready for P2P and limited to expense chats only.
    if (!includeP2P && !isPolicyExpenseChat) {
        return false;
    }

    if (isSelfDM && !includeSelfDM) {
        return false;
    }

    if (isThread && !includeThreads) {
        return false;
    }

    if (isTaskReport && !includeTasks) {
        return false;
    }

    if (isMoneyRequestReport && !includeMoneyRequests) {
        return false;
    }

    // Most option lists keep reports the user cannot write in, so check the flag first to skip the write check for every report in them
    if (!includeReadOnly && !canUserPerformWriteAction(option.item, option.private_isArchived)) {
        return false;
    }

    // Read the participants only after the flag checks above, because most lists leave out threads, tasks and expense reports by default
    const accountIDs = getParticipantsAccountIDsForDisplay(option.item, undefined);
    if ((!accountIDs || accountIDs.length === 0) && !isChatRoom) {
        return false;
    }

    if (option.login === CONST.EMAIL.NOTIFICATIONS) {
        return false;
    }
    const isCurrentUserOwnedPolicyExpenseChatThatCouldShow =
        option.isPolicyExpenseChat && option.ownerAccountID === currentUserAccountID && includeOwnedWorkspaceChats && !option.private_isArchived;

    const shouldShowInvoiceRoom = includeInvoiceRooms && isInvoiceRoom(option.item) && isPolicyAdmin(policy) && !option.private_isArchived && canSendInvoiceFromWorkspace(policy);

    /*
    Exclude the report option if it doesn't meet any of the following conditions:
    - It is not an owned policy expense chat that could be shown
    - Multiple participant reports are not included
    - It doesn't have a login
    - It is not an invoice room that should be shown
    */
    if (!isCurrentUserOwnedPolicyExpenseChatThatCouldShow && !includeMultipleParticipantReports && !option.login && (!option.isDM || !shouldAlwaysIncludeDM) && !shouldShowInvoiceRoom) {
        return false;
    }

    // If we're excluding threads, check the report to see if it has a single participant and if the participant is already selected
    if (!includeThreads && ((!!option.login && loginsToExclude[option.login]) || loginsToExclude[option.reportID])) {
        return false;
    }

    if (action === CONST.IOU.ACTION.CATEGORIZE) {
        if (!policy?.areCategoriesEnabled) {
            return false;
        }
    }

    if (isTimeRequest && isPolicyExpenseChat && !isTimeTrackingEnabled(policy)) {
        return false;
    }

    return true;
}

/**
 * Cache for the chat preview text that `getAlternateText` resolves.
 *
 * `createFilteredOptionList` reuses its whole result while its Onyx inputs are unchanged, but
 * `prepareReportOptionsForDisplay` runs on every call - once per keystroke in Search - and resolves the full preview
 * (`getReportAlternateText`) for every option it keeps. The preview depends only on the report and on the Onyx
 * snapshots guarded below, so it is kept per report and the whole cache is dropped as soon as any of those inputs
 * changes identity.
 */
const alternateTextCache = new Map<string, string | undefined>();
let alternateTextCacheInputs: unknown[] | undefined;

// Bound the LRU cache so a wide result cap cannot grow it without limit.
const ALTERNATE_TEXT_CACHE_MAX_ENTRIES = 500;

// The cached previews belong to the signed-in account, so drop them on sign-out instead of holding them until the
// next call.
registerSessionCleanupCallback(() => {
    alternateTextCache.clear();
    alternateTextCacheInputs = undefined;
});

/** Clears the preview cache. For tests that measure or exercise the resolve path while the guarded inputs keep their identity. */
function clearAlternateTextCache() {
    alternateTextCache.clear();
    alternateTextCacheInputs = undefined;
}

/** Drops every cached preview as soon as any input that feeds `getAlternateText` changes identity. */
function syncAlternateTextCache(inputs: unknown[]) {
    if (alternateTextCacheInputs?.length === inputs.length && inputs.every((input, index) => input === alternateTextCacheInputs?.at(index))) {
        return;
    }

    alternateTextCache.clear();
    alternateTextCacheInputs = inputs;
}

/** Returns the cached preview for the key, resolving and storing it on a miss. */
function getCachedAlternateText(cacheKey: string, resolveAlternateText: () => string | undefined): string | undefined {
    if (alternateTextCache.has(cacheKey)) {
        const cachedAlternateText = alternateTextCache.get(cacheKey);
        // Re-inserting refreshes recency so a frequently-hit entry is not evicted by misses on other keys.
        alternateTextCache.delete(cacheKey);
        alternateTextCache.set(cacheKey, cachedAlternateText);
        return cachedAlternateText;
    }

    const alternateText = resolveAlternateText();

    if (alternateTextCache.size >= ALTERNATE_TEXT_CACHE_MAX_ENTRIES) {
        const oldestEntry = alternateTextCache.keys().next();
        if (!oldestEntry.done) {
            alternateTextCache.delete(oldestEntry.value);
        }
    }
    alternateTextCache.set(cacheKey, alternateText);

    return alternateText;
}

/**
 * Prepares report options for display by enriching them with UI-specific properties and filtering out invalid options.
 *
 * Not every property of the report option can be computed on the initial computing in the OptionListContextProvider. Some of them are based on the context (config) so they are computed here.
 *
 * @param options - Array of report options to prepare
 * @param isOffline - Whether the app is currently offline. Passed in to keep this function pure.
 * @param config - Configuration object specifying display preferences and filtering criteria
 * @returns Array of enriched and filtered report options ready for UI display
 */
// Refactoring this to a params object would touch every call site and is out of scope here.
// eslint-disable-next-line @typescript-eslint/max-params
function prepareReportOptionsForDisplay(
    options: Array<SearchOption<Report>>,
    policiesCollection: OnyxCollection<Policy>,
    isOffline: boolean,
    config: GetValidReportsConfig & {
        translate: LocalizedTranslate;
        convertToDisplayString: CurrencyListActionsContextType['convertToDisplayString'];
        convertToDisplayStringWithoutCurrency: CurrencyListActionsContextType['convertToDisplayStringWithoutCurrency'];
        dateFnsLocale: DateFnsLocale | undefined;
        currentUserAccountID: number;
        currentUserLogin?: string;
        localeCompare?: LocaleContextProps['localeCompare'];
        formatPhoneNumber?: LocaleContextProps['formatPhoneNumber'];
        transactionThreadIDs?: Record<string, string | undefined>;
        lastActions: Record<string, ReportAction> | undefined;
        bankAccountList?: OnyxEntry<BankAccountList>;
    },
    conciergeReportID: string | undefined,
    sortedActions: Record<string, ReportAction[]> | undefined,
    rules: OnyxCollection<Rule>,
    visibleReportActionsData: VisibleReportActionsDerivedValue = EMPTY_VISIBLE_REPORT_ACTIONS,
    reportNames?: ReportNamesDerivedValue,
    reportEmptiness?: ReportEmptinessDerivedValue,
    policyTags?: OnyxCollection<PolicyTagLists>,
    isTrackIntentUser?: boolean,
    accountIDToName?: Record<string, string>,
): Array<SearchOption<Report>> {
    const {
        showChatPreviewLine = false,
        forcePolicyNamePreview = false,
        action,
        selectedOptions = [],
        shouldBoldTitleByDefault = true,
        shouldSeparateWorkspaceChat,
        isPerDiemRequest = false,
        isTimeRequest = false,
        showRBR = true,
        shouldShowGBR = false,
        shouldUnreadBeBold = false,
        personalDetails,
        translate,
        getReportByID,
        convertToDisplayString,
        convertToDisplayStringWithoutCurrency,
        currentUserAccountID,
        currentUserLogin,
        localeCompare,
        formatPhoneNumber,
        transactionThreadIDs,
        lastActions,
        bankAccountList,
        splitAndTrackTransactions,
    } = config;

    const validOptions: Array<SearchOption<Report>> = [];
    const selectedReportKeys = getSelectedReportKeys(selectedOptions);

    const preferRecentExpenseReports = action === CONST.IOU.ACTION.CREATE;

    syncAlternateTextCache([
        getReportByID,
        policiesCollection,
        personalDetails,
        visibleReportActionsData,
        reportNames,
        reportEmptiness,
        policyTags,
        sortedActions,
        transactionThreadIDs,
        lastActions,
        splitAndTrackTransactions,
        rules,
        conciergeReportID,
        isTrackIntentUser,
        currentUserAccountID,
        currentUserLogin,
        config.dateFnsLocale,
        convertToDisplayString,
        convertToDisplayStringWithoutCurrency,
        localeCompare,
        formatPhoneNumber,
        translate,
        bankAccountList,
    ]);

    for (let i = 0; i < options.length; i++) {
        const option = options.at(i);
        if (!option) {
            continue;
        }
        const report = option.item;
        const policy = policiesCollection?.[`${ONYXKEYS.COLLECTION.POLICY}${report.policyID}`];
        const reportPolicyTags = policyTags?.[`${ONYXKEYS.COLLECTION.POLICY_TAGS}${getNonEmptyStringOnyxID(report?.policyID)}`];
        const parentReport = getReportByID(report.parentReportID);
        let invoiceReceiverPolicyID: string | undefined;
        if (report.invoiceReceiver && 'policyID' in report.invoiceReceiver) {
            invoiceReceiverPolicyID = report.invoiceReceiver.policyID;
        }
        if (parentReport?.invoiceReceiver && 'policyID' in parentReport.invoiceReceiver) {
            invoiceReceiverPolicyID = parentReport.invoiceReceiver.policyID;
        }
        const invoiceReceiverPolicy = invoiceReceiverPolicyID ? policiesCollection?.[`${ONYXKEYS.COLLECTION.POLICY}${invoiceReceiverPolicyID}`] : undefined;
        /**
         * By default, generated options does not have the chat preview line enabled.
         * If showChatPreviewLine or forcePolicyNamePreview are true, let's generate and overwrite the alternate text.
         */
        const alternateText = getCachedAlternateText(`${report.reportID}_${showChatPreviewLine ? 1 : 0}_${forcePolicyNamePreview ? 1 : 0}_${option.private_isArchived ? 1 : 0}`, () =>
            getAlternateText(
                option,
                {showChatPreviewLine, forcePolicyNamePreview},
                {
                    report,
                    dateFnsLocale: config.dateFnsLocale,
                    isReportArchived: !!option.private_isArchived,
                    personalDetails,
                    policy,
                    invoiceReceiverPolicy,
                    visibleReportActionsData,
                    translate,
                    convertToDisplayString,
                    convertToDisplayStringWithoutCurrency,
                    reportNames,
                    policyTags: reportPolicyTags,
                    conciergeReportID,
                    transactionThreadIDs,
                    lastActions,
                    isTrackIntentUser,
                    currentUserAccountID,
                    currentUserLogin,
                    localeCompare,
                    formatPhoneNumber,
                    rules,
                    bankAccountList,
                    splitAndTrackTransactions,
                    accountIDToName,
                },
            ),
        );
        const isSelected = isReportSelected(option, selectedReportKeys);

        let isOptionUnread = option.isUnread;
        if (shouldUnreadBeBold) {
            const chatReport = getReportByID(report.chatReportID);
            const oneTransactionThreadReportID =
                report.type === CONST.REPORT.TYPE.IOU || report.type === CONST.REPORT.TYPE.EXPENSE || report.type === CONST.REPORT.TYPE.INVOICE
                    ? getOneTransactionThreadReportID(report, chatReport, sortedActions?.[report.reportID], isOffline)
                    : undefined;
            const oneTransactionThreadReport = oneTransactionThreadReportID ? getReportByID(oneTransactionThreadReportID) : undefined;

            // isUnread() gates on isEmptyReport, so an empty chat is not shown in bold here.
            isOptionUnread = isUnread(report, oneTransactionThreadReport, option.private_isArchived, reportEmptiness?.[report.reportID]);
        }

        let lastIOUCreationDate;
        // Add a field to sort the recent reports by the time of last IOU request for create actions
        if (preferRecentExpenseReports) {
            const reportPreviewAction = sortedActions?.[option.reportID]?.find((reportAction) => isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW));

            if (reportPreviewAction) {
                const iouReportID = getIOUReportIDFromReportActionPreview(reportPreviewAction);
                const iouReportActions = iouReportID ? (sortedActions?.[iouReportID] ?? []) : [];
                const lastIOUAction = iouReportActions.find((iouAction) => iouAction.actionName === CONST.REPORT.ACTIONS.TYPE.IOU);
                if (lastIOUAction) {
                    lastIOUCreationDate = lastIOUAction.lastModified;
                }
            }
        }

        const newReportOption = {
            ...option,
            alternateText,
            isSelected,
            isUnread: isOptionUnread,
            lastIOUCreationDate,
            brickRoadIndicator: showRBR ? option.brickRoadIndicator : null,
        };

        newReportOption.isBold = shouldBoldTitleByDefault || shouldUseBoldText(newReportOption);

        if (newReportOption.brickRoadIndicator === CONST.BRICK_ROAD_INDICATOR_STATUS.INFO) {
            newReportOption.brickRoadIndicator = shouldShowGBR ? CONST.BRICK_ROAD_INDICATOR_STATUS.INFO : null;
        }

        if (shouldSeparateWorkspaceChat && newReportOption.isPolicyExpenseChat && !newReportOption.private_isArchived) {
            newReportOption.text = getPolicyName({report, policy, unavailableTranslation: translate('workspace.common.unavailable')});

            if (report?.policyID) {
                const canSubmitPerDiemExpense = canSubmitPerDiemExpenseFromWorkspace(policy);
                if (!canSubmitPerDiemExpense && isPerDiemRequest) {
                    continue;
                }
                if (isTimeRequest && !isTimeTrackingEnabled(policy)) {
                    continue;
                }
            }
        }

        validOptions.push(newReportOption);
    }

    return validOptions;
}

/** Filters reports and contacts; deferred contacts must be hydrated before rendering. */
function getValidOptions(
    options: OptionList,
    policiesCollection: OnyxCollection<Policy>,
    draftComments: OnyxCollection<string> | undefined,
    loginList: OnyxEntry<Login>,
    currentUserAccountID: number,
    currentUserEmail: string,
    conciergeReportID: string | undefined,
    {
        dateFnsLocale,
        excludeLogins = {},
        excludeFromSuggestionsOnly = {},
        includeSelectedOptions = false,
        includeRecentReports = true,
        recentAttendees,
        selectedOptions = [],
        shouldSeparateSelfDMChat = false,
        shouldSeparateWorkspaceChat = false,
        excludeHidden = false,
        searchString,
        searchInputValue,
        maxElements,
        includeUserToInvite = false,
        maxRecentReportElements = undefined,
        shouldAcceptName = false,
        personalDetails,
        allPolicyTags,
        countryCode = CONST.DEFAULT_COUNTRY_CODE,
        visibleReportActionsData = EMPTY_VISIBLE_REPORT_ACTIONS,
        reportNames,
        reportEmptiness,
        reportAttention,
        sortedActions,
        transactionThreadIDs,
        lastActions,
        bankAccountList,
        currentUserLogin,
        localeCompare,
        isTrackIntentUser,
        isOffline,
        activePolicyID,
        accountIDToName,
        ...config
    }: GetOptionsConfig,
    localize: {translate: LocalizedTranslate; formatPhoneNumber: LocaleContextProps['formatPhoneNumber']},
    rules: OnyxCollection<Rule>,
): OptionsResult {
    // Gather shared configs:
    // Hard exclusions: cannot be selected at all
    const loginsToExclude: Record<string, boolean> = {
        [CONST.EMAIL.NOTIFICATIONS]: true,
        ...excludeLogins,
    };
    const {translate, formatPhoneNumber} = localize;

    // Soft exclusions: hidden from suggestions but can be manually entered (e.g., Guide/AM)
    const loginsToExcludeFromSuggestions: Record<string, boolean> = {
        ...loginsToExclude,
        ...excludeFromSuggestionsOnly,
    };

    const reportIDsToExclude = new Set<string>();

    // If we're including selected options from the search results, we only want to exclude them if the search input is empty
    // This is because on certain pages, we show the selected options at the top when the search input is empty
    // This prevents the issue of seeing the selected option twice if you have them as a recent chat and select them
    if (!includeSelectedOptions) {
        for (const option of selectedOptions) {
            if (option.reportID) {
                reportIDsToExclude.add(option.reportID);
            }
            if (!option.login) {
                continue;
            }
            // Prevent re-inviting already selected users
            loginsToExclude[option.login] = true;
            loginsToExcludeFromSuggestions[option.login] = true;
        }
    }
    const {includeP2P = true, shouldBoldTitleByDefault = true, includeDomainEmail = false, shouldShowGBR = false, ...getValidReportsConfig} = config;

    // Get valid recent reports:
    let recentReportOptions: Array<SearchOption<Report>> = [];
    let workspaceChats: Array<SearchOption<Report>> = [];
    let selfDMChat: SearchOptionData | undefined;
    let hasMore = false;

    const searchTerms = processSearchString(searchString);
    /** TODO: getIsOffline should be removed in the future. Refactor issue: https://github.com/Expensify/App/issues/66407 */
    const isOfflineNetworkState = isOffline ?? getIsOffline();
    if (includeRecentReports) {
        // if maxElements is passed, filter the recent reports by searchString and return only most recent reports (@see recentReportsComparator)

        const isWorkspaceChat = (report: SearchOption<Report>) => shouldSeparateWorkspaceChat && report.isPolicyExpenseChat && !report.private_isArchived;
        const isSelfDMChat = (report: SearchOption<Report>) => shouldSeparateSelfDMChat && report.isSelfDM && !report.private_isArchived;

        const filteringFunction = (report: SearchOption<Report>) => {
            if (excludeHidden) {
                if (report.isThread && report.notificationPreference === CONST.REPORT.NOTIFICATION_PREFERENCE.HIDDEN) {
                    return false;
                }
                if (
                    !report.isThread &&
                    !report.isTaskReport &&
                    report.item?.chatType !== CONST.REPORT.CHAT_TYPE.SELF_DM &&
                    report.item?.chatType !== CONST.REPORT.CHAT_TYPE.POLICY_ADMINS &&
                    report.item?.chatType !== CONST.REPORT.CHAT_TYPE.POLICY_ROOM &&
                    report.item?.chatType !== CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT &&
                    report.item?.chatType !== CONST.REPORT.CHAT_TYPE.GROUP &&
                    !report.private_isArchived
                ) {
                    const participant = report.item?.participants?.[currentUserAccountID];
                    if (participant && isHiddenForCurrentUser(participant.notificationPreference)) {
                        return false;
                    }
                }
            }

            const policy = policiesCollection?.[`${ONYXKEYS.COLLECTION.POLICY}${report.policyID}`];
            if (!doesReportMatchSearchTerms(report, searchTerms, translate)) {
                return false;
            }

            const draftComment = draftComments?.[`${ONYXKEYS.COLLECTION.REPORT_DRAFT_COMMENT}${report.reportID}`];
            const chatReport = getValidReportsConfig.getReportByID(report.item.chatReportID);

            return isValidReport(
                report,
                policy,
                {
                    ...getValidReportsConfig,
                    includeP2P,
                    includeDomainEmail,
                    loginsToExclude: loginsToExcludeFromSuggestions,
                    currentUserAccountID,
                    currentUserLogin: currentUserEmail,
                    conciergeReportID,
                    isOffline: isOfflineNetworkState,
                },
                draftComment,
                chatReport,
                // TODO: Pass guideAccountIDs in Phase B. hasExpensifyGuidesEmails falls back to the personal details store until then. See https://github.com/Expensify/App/issues/66413.
                isDefaultRoom(report.item) ? hasExpensifyGuidesEmails(Object.keys(report.item?.participants ?? {}).map(Number), undefined) : false,
                report.reportID ? reportEmptiness?.[report.reportID] : undefined,
                report.reportID ? reportAttention?.[report.reportID]?.requiresAttention : undefined,
            );
        };

        // Rank the user's default workspace chat first among workspace chats, so the per-group limit keeps it even when it has no recent activity
        const isDefaultWorkspaceChat = (report: SearchOption<Report>) => isWorkspaceChat(report) && isOwnDefaultWorkspaceChat(report, currentUserAccountID, activePolicyID);
        const comparator = activePolicyID ? (report: SearchOption<Report>) => `${isDefaultWorkspaceChat(report) ? 1 : 0}_${recentReportComparator(report)}` : recentReportComparator;

        let selfDMChats: Array<SearchOption<Report>>;
        const groupedOptions = optionsOrderAndGroupBy([isSelfDMChat, isWorkspaceChat], options.reports, comparator, maxElements, filteringFunction);
        [selfDMChats, workspaceChats, recentReportOptions] = groupedOptions.options;

        hasMore = hasMore || groupedOptions.hasMore;

        if (selfDMChats.length > 0) {
            selfDMChat = prepareReportOptionsForDisplay(
                selfDMChats,
                policiesCollection,
                isOfflineNetworkState,
                {
                    ...getValidReportsConfig,
                    dateFnsLocale,
                    selectedOptions,
                    shouldBoldTitleByDefault,
                    shouldSeparateSelfDMChat,
                    shouldSeparateWorkspaceChat,
                    shouldShowGBR,
                    personalDetails,
                    translate,
                    currentUserAccountID,
                    currentUserLogin: currentUserLogin ?? currentUserEmail,
                    localeCompare,
                    formatPhoneNumber,
                    transactionThreadIDs,
                    lastActions,
                    bankAccountList,
                },
                conciergeReportID,
                sortedActions,
                rules,
                visibleReportActionsData,
                reportNames,
                reportEmptiness,
                allPolicyTags,
                isTrackIntentUser,
                accountIDToName,
            ).at(0);
        }

        if (maxRecentReportElements) {
            recentReportOptions = recentReportOptions.splice(0, maxRecentReportElements);
        }
        recentReportOptions = prepareReportOptionsForDisplay(
            recentReportOptions,
            policiesCollection,
            isOfflineNetworkState,
            {
                ...getValidReportsConfig,
                dateFnsLocale,
                selectedOptions,
                shouldBoldTitleByDefault,
                shouldSeparateSelfDMChat,
                shouldSeparateWorkspaceChat,
                shouldShowGBR,
                personalDetails,
                translate,
                currentUserAccountID,
                currentUserLogin: currentUserLogin ?? currentUserEmail,
                localeCompare,
                formatPhoneNumber,
                transactionThreadIDs,
                lastActions,
                bankAccountList,
            },
            conciergeReportID,
            sortedActions,
            rules,
            visibleReportActionsData,
            reportNames,
            reportEmptiness,
            allPolicyTags,
            isTrackIntentUser,
            accountIDToName,
        );

        workspaceChats = prepareReportOptionsForDisplay(
            workspaceChats,
            policiesCollection,
            isOfflineNetworkState,
            {
                ...getValidReportsConfig,
                dateFnsLocale,
                selectedOptions,
                shouldBoldTitleByDefault,
                shouldSeparateSelfDMChat,
                shouldSeparateWorkspaceChat,
                shouldShowGBR,
                personalDetails,
                translate,
                currentUserAccountID,
                currentUserLogin: currentUserLogin ?? currentUserEmail,
                localeCompare,
                formatPhoneNumber,
                transactionThreadIDs,
                lastActions,
                bankAccountList,
            },
            conciergeReportID,
            sortedActions,
            rules,
            visibleReportActionsData,
            reportNames,
            reportEmptiness,
            allPolicyTags,
            isTrackIntentUser,
            accountIDToName,
        );

        if (reportIDsToExclude.size > 0) {
            workspaceChats = workspaceChats.filter((chat) => !chat.reportID || !reportIDsToExclude.has(chat.reportID));
            recentReportOptions = recentReportOptions.filter((report) => !report.reportID || !reportIDsToExclude.has(report.reportID));
        }
    } else if (recentAttendees && recentAttendees?.length > 0) {
        // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- recent attendees are attendee options, not report options, but Options has one list type for both; splitting it changes every consumer of Options
        recentReportOptions = filterReports(recentAttendees as SearchOptionData[], searchTerms, translate) as Array<SearchOption<Report>>;

        // Only cap the recent attendees when there's no active search. During a search we surface every match, since
        // all recent attendees are excluded from "Contacts" and capped-off matches would otherwise vanish from the list.
        if (maxRecentReportElements && searchTerms.length === 0) {
            recentReportOptions = recentReportOptions.slice(0, maxRecentReportElements);
        }

        // Build the exclusion set from the recent attendees actually shown (after filtering and the cap) so that
        // attendees that aren't displayed in "Recent" remain available in "Contacts".
        for (const option of recentReportOptions) {
            const login = option.login ?? option.displayName;
            if (login) {
                loginsToExcludeFromSuggestions[login] = true;
            }
        }
    }

    // Get valid personal details and check if we can find the current user:
    let personalDetailsOptions: HydratedPersonalDetailOption[] = [];
    const currentUserRef = {
        current: undefined as HydratedPersonalDetailOption | undefined,
    };

    if (includeP2P) {
        let personalDetailLoginsToExclude = loginsToExcludeFromSuggestions;
        if (currentUserEmail) {
            personalDetailLoginsToExclude = {
                ...loginsToExcludeFromSuggestions,
                [currentUserEmail]: !config.includeCurrentUser,
            };
        }

        const filteringFunction = (personalDetail: OptionData) => {
            if (
                !personalDetail?.login ||
                !personalDetail.accountID ||
                !!personalDetail?.isOptimisticPersonalDetail ||
                (!includeDomainEmail && Str.isDomainEmail(personalDetail.login)) ||
                // Exclude the account executive (and its legacy "Setup Specialist" login) from the list of personal details as it's a fallback if guide is not assigned
                personalDetail?.login === CONST.ACCOUNT_EXECUTIVE_LOGIN ||
                personalDetail?.login === CONST.ACCOUNT_EXECUTIVE_LEGACY_LOGIN
            ) {
                return false;
            }
            if (personalDetailLoginsToExclude[personalDetail.login]) {
                return false;
            }

            // Keep this pre-filter a superset of filterPersonalDetails().
            if (searchTerms.length > 0 && filterPersonalDetails([personalDetail], searchTerms, currentUserAccountID, translate).length > 0) {
                return true;
            }

            return searchTerms.every((term) =>
                doesPersonalDetailMatchSearchTerm(personalDetail, currentUserAccountID, term, translate, {
                    useLocaleLowerCase: true,
                    transformSearchText: (concatenatedSearchTerms) => deburr(`${concatenatedSearchTerms} ${(personalDetail.text ?? '').toLocaleLowerCase()}`),
                }),
            );
        };

        // when we expect that function return eg. 50 elements and we already found 40 recent reports, we should adjust the max personal details number.
        // Always guarantee a minimum number of personalDetails slots so that workspace members without an existing DM report remain visible.
        const MIN_PERSONAL_DETAILS_SLOTS = 5;
        const maxPersonalDetailsElements = maxElements
            ? Math.max(maxElements - recentReportOptions.length - workspaceChats.length - (!selfDMChat ? 1 : 0), MIN_PERSONAL_DETAILS_SLOTS)
            : undefined;
        const groupedPersonalDetails = optionsOrderBy(options.personalDetails, personalDetailsComparator, maxPersonalDetailsElements, filteringFunction, true);
        // Only the top-N survivors of the heap are hydrated. The shells filtered out above never pay the build cost.
        personalDetailsOptions = groupedPersonalDetails.options.map(hydrateContactOption);

        hasMore = hasMore || groupedPersonalDetails.hasMore;

        const selectedAccountIDs = new Set<number>();
        const selectedLogins = new Set<string>();
        for (const selectedOption of selectedOptions) {
            if (selectedOption.accountID) {
                selectedAccountIDs.add(selectedOption.accountID);
            }
            if (selectedOption.login) {
                selectedLogins.add(selectedOption.login);
            }
        }

        for (const personalDetail of personalDetailsOptions) {
            if (!!currentUserEmail && personalDetail?.login === currentUserEmail) {
                currentUserRef.current = personalDetail;
            }
            personalDetail.isBold = shouldBoldTitleByDefault;
            if (personalDetail.brickRoadIndicator === CONST.BRICK_ROAD_INDICATOR_STATUS.INFO) {
                personalDetail.brickRoadIndicator = shouldShowGBR ? CONST.BRICK_ROAD_INDICATOR_STATUS.INFO : '';
            }
            personalDetail.isSelected =
                (!!personalDetail.accountID && selectedAccountIDs.has(personalDetail.accountID)) || (!!personalDetail.login && selectedLogins.has(personalDetail.login));
        }
    }

    let userToInvite: SearchOptionData | null = null;
    if (includeUserToInvite) {
        userToInvite = filterUserToInvite(
            {currentUserOption: currentUserRef.current, recentReports: recentReportOptions, personalDetails: personalDetailsOptions},
            searchString ?? '',
            loginList,
            currentUserEmail,
            personalDetails,
            countryCode,
            {
                dateFnsLocale,
                convertToDisplayString: config.convertToDisplayString,
                excludeLogins: loginsToExclude,
                shouldAcceptName,
                searchInputValue,
                currentUserAccountID,
            },
            rules,
            formatPhoneNumber,
        );
    }

    return {
        options: {
            personalDetails: personalDetailsOptions,
            recentReports: recentReportOptions,
            currentUserOption: currentUserRef.current,
            userToInvite,
            workspaceChats,
            selfDMChat,
        },
        hasMore,
    };
}

type SearchOptionsConfig = {
    dateFnsLocale: DateFnsLocale | undefined;
    convertToDisplayString: CurrencyListActionsContextType['convertToDisplayString'];
    convertToDisplayStringWithoutCurrency: CurrencyListActionsContextType['convertToDisplayStringWithoutCurrency'];
    options: OptionList;
    draftComments: OnyxCollection<string>;
    isDefaultRoomsBetaEnabled?: boolean;
    isUsedInChatFinder?: boolean;
    includeReadOnly?: boolean;
    searchQuery?: string;
    maxResults?: number;
    includeUserToInvite?: boolean;
    includeRecentReports?: boolean;
    includeCurrentUser?: boolean;
    countryCode?: number;
    shouldShowGBR?: boolean;
    shouldUnreadBeBold?: boolean;
    loginList: OnyxEntry<Login>;
    visibleReportActionsData?: VisibleReportActionsDerivedValue;
    policyCollection: OnyxCollection<Policy>;
    currentUserAccountID: number;
    currentUserEmail: string;
    personalDetails?: OnyxEntry<PersonalDetailsList>;
    reportNames?: ReportNamesDerivedValue;
    reportEmptiness?: ReportEmptinessDerivedValue;
    reportAttention?: ReportAttentionDerivedValue;
    allPolicyTags?: OnyxCollection<PolicyTagLists>;
    sortedActions: Record<string, ReportAction[]> | undefined;
    transactionThreadIDs?: Record<string, string | undefined>;
    lastActions: Record<string, ReportAction> | undefined;
    splitAndTrackTransactions?: Transaction[];
    currentUserLogin?: string;
    localeCompare?: LocaleContextProps['localeCompare'];
    formatPhoneNumber: LocaleContextProps['formatPhoneNumber'];
    conciergeReportID: string | undefined;
    excludeFromSuggestionsOnly?: Record<string, boolean>;
    isTrackIntentUser?: boolean;
    translate: LocalizedTranslate;
    /** @see GetValidReportsConfig['getReportByID'] */
    getReportByID: GetOptionsConfig['getReportByID'];
    rules: OnyxCollection<Rule>;
    accountIDToName?: Record<string, string>;
    bankAccountList?: OnyxEntry<BankAccountList>;
};

/**
 * Build the options for the Search view
 */
function getSearchOptions({
    dateFnsLocale,
    options,
    draftComments,
    isDefaultRoomsBetaEnabled,
    isUsedInChatFinder = true,
    includeReadOnly = true,
    searchQuery = '',
    maxResults,
    includeUserToInvite,
    includeRecentReports = true,
    includeCurrentUser = false,
    countryCode = CONST.DEFAULT_COUNTRY_CODE,
    shouldShowGBR = false,
    shouldUnreadBeBold = false,
    loginList,
    visibleReportActionsData = EMPTY_VISIBLE_REPORT_ACTIONS,
    policyCollection,
    currentUserAccountID,
    currentUserEmail,
    reportNames,
    reportEmptiness,
    reportAttention,
    personalDetails,
    allPolicyTags,
    sortedActions,
    transactionThreadIDs,
    lastActions,
    splitAndTrackTransactions,
    currentUserLogin,
    localeCompare,
    formatPhoneNumber,
    conciergeReportID,
    excludeFromSuggestionsOnly = {},
    isTrackIntentUser,
    translate,
    getReportByID,
    convertToDisplayString,
    convertToDisplayStringWithoutCurrency,
    rules,
    accountIDToName,
    bankAccountList,
}: SearchOptionsConfig): OptionsResult {
    const optionList = getValidOptions(
        options,
        policyCollection,
        draftComments,
        loginList,
        currentUserAccountID,
        currentUserEmail,
        conciergeReportID,
        {
            dateFnsLocale,
            convertToDisplayString,
            convertToDisplayStringWithoutCurrency,
            isDefaultRoomsBetaEnabled,
            includeRecentReports,
            includeMultipleParticipantReports: true,
            showChatPreviewLine: isUsedInChatFinder,
            includeP2P: true,
            includeOwnedWorkspaceChats: true,
            includeThreads: true,
            includeMoneyRequests: true,
            includeTasks: true,
            includeReadOnly,
            includeSelfDM: true,
            shouldBoldTitleByDefault: !isUsedInChatFinder,
            excludeHidden: true,
            maxElements: maxResults,
            includeCurrentUser,
            searchString: searchQuery,
            includeUserToInvite,
            shouldShowGBR,
            shouldUnreadBeBold,
            personalDetails,
            countryCode,
            visibleReportActionsData,
            reportNames,
            reportEmptiness,
            reportAttention,
            allPolicyTags,
            sortedActions,
            transactionThreadIDs,
            lastActions,
            splitAndTrackTransactions,
            currentUserLogin: currentUserLogin ?? currentUserEmail,
            localeCompare,
            excludeFromSuggestionsOnly,
            isTrackIntentUser,
            getReportByID,
            accountIDToName,
            bankAccountList,
        },
        {translate, formatPhoneNumber},
        rules,
    );

    return optionList;
}

/**
 * Build the IOUConfirmation options for showing the payee personalDetail
 */
function getIOUConfirmationOptionsFromPayeePersonalDetail(
    personalDetail: OnyxEntry<PersonalDetails>,
    translate: LocalizedTranslate,
    formatPhoneNumber: LocaleContextProps['formatPhoneNumber'],
    amountText?: string,
): PayeePersonalDetails {
    const login = personalDetail?.login ?? '';
    return {
        text: temporaryGetDisplayNameOrDefault({passedPersonalDetails: personalDetail, defaultValue: formatPhoneNumber(login), translate, formatPhoneNumber}),
        alternateText:
            formatPhoneNumber(login) ||
            temporaryGetDisplayNameOrDefault({passedPersonalDetails: personalDetail, defaultValue: '', shouldFallbackToHidden: false, translate, formatPhoneNumber}),
        icons: [
            {
                source: personalDetail?.avatar ?? FallbackAvatar,
                name: personalDetail?.login ?? '',
                type: CONST.ICON_TYPE_AVATAR,
                id: personalDetail?.accountID,
            },
        ],
        descriptiveText: amountText ?? '',
        login: personalDetail?.login ?? '',
        accountID: personalDetail?.accountID ?? CONST.DEFAULT_NUMBER_ID,
        keyForList: String(personalDetail?.accountID ?? CONST.DEFAULT_NUMBER_ID),
        isInteractive: false,
    };
}

/**
 * Format personalDetails or userToInvite to be shown in the list
 *
 * @param member - personalDetails or userToInvite
 * @param config - keys to overwrite the default values
 */
function formatMemberForList(member: SearchOptionData): MemberForList {
    const accountID = member.accountID;

    return {
        text: member.text || member.displayName || '',
        alternateText: member.alternateText || member.login || '',

        keyForList: member.keyForList || String(accountID ?? CONST.DEFAULT_NUMBER_ID) || '',
        isSelected: member.isSelected ?? false,
        isDisabled: member.isDisabled ?? false,
        accountID,
        login: member.login ?? '',
        icons: member.icons,
        pendingAction: member.pendingAction,
        reportID: member.reportID,
    };
}

/**
 * Helper method that returns the text to be used for the header's message and title (if any)
 */
function getHeaderMessage(
    translate: LocalizedTranslate,
    hasSelectableOptions: boolean,
    hasUserToInvite: boolean,
    searchValue: string,
    countryCode: number,
    hasMatchedParticipant = false,
): string {
    const isValidPhone = parsePhoneNumber(appendCountryCode(searchValue, countryCode)).possible;

    const isValidEmail = Str.isValidEmail(searchValue);

    if (searchValue && CONST.REGEX.DIGITS_AND_PLUS.test(searchValue) && !isValidPhone && !hasSelectableOptions) {
        return translate('messages.errorMessageInvalidPhone');
    }

    // Without a search value, it would be very confusing to see a search validation message.
    // Therefore, this skips the validation when there is no search value.
    if (searchValue && !hasSelectableOptions && !hasUserToInvite) {
        if (/^\d+$/.test(searchValue) && !isValidPhone) {
            return translate('messages.errorMessageInvalidPhone');
        }
        if (/@/.test(searchValue) && !isValidEmail) {
            return translate('messages.errorMessageInvalidEmail');
        }
        if (hasMatchedParticipant && (isValidEmail || isValidPhone)) {
            return '';
        }
        return translate('common.noResultsFound');
    }

    return '';
}

/**
 * Helper method for non-user lists (eg. categories and tags) that returns the text to be used for the header's message and title (if any)
 */
function getHeaderMessageForNonUserList(translate: LocalizedTranslate, hasSelectableOptions: boolean, searchValue: string): string {
    if (searchValue && !hasSelectableOptions) {
        return translate('common.noResultsFound');
    }
    return '';
}

function getNoneOption(searchValue: string, isSelected: boolean, translate: LocalizedTranslate) {
    const noneText = translate('common.none');
    if (!noneText.toLowerCase().includes(searchValue.toLowerCase())) {
        return [];
    }

    return [
        {
            text: noneText,
            keyForList: CONST.SEARCH.NONE_OPTION_KEY,
            isSelected,
            value: '',
        },
    ];
}

type SelectedOptionDetailsParams = {
    privateIsArchivedMap: Record<string, boolean>;
    currentUserAccountID: number;
    allPolicies: OnyxCollection<Policy>;
    translate: LocalizedTranslate;
    convertToDisplayString: CurrencyListActionsContextType['convertToDisplayString'];
    dateFnsLocale: DateFnsLocale | undefined;
    formatPhoneNumber: LocaleContextProps['formatPhoneNumber'];
    // Resolves a single report by ID instead of receiving the whole reports collection, so callers only subscribe to the reports they actually need.
    getReportByID: (reportID: string | undefined) => OnyxEntry<Report>;
    rules: OnyxCollection<Rule>;
    personalDetails: OnyxEntry<PersonalDetailsList>;
    reportNames?: ReportNamesDerivedValue;
    reportAttention?: ReportAttentionDerivedValue;
    reportStatuses?: ReportStatusDerivedValue;
};

/**
 * Returns the selected options to show for the search term.
 * We show the selected participants at the top of the list when there is no search term or maximum number of participants has already been selected
 * However, if there is a search term we remove the selected participants from the top of the list unless they are part of the search results
 * This clears up space on mobile views, where if you create a group with 4+ people you can't see the selected participants and the search results at the same time
 * If you select a new user you don't have a contact for, they won't get returned as part of a recent report or personal details
 * This will add them to the list of options, deduping them if they already exist in the other lists
 */
function getSelectedOptionsForSearchTerm<TOptions extends ReadonlyArray<Participant | SearchOptionData>>(
    searchTerm: string,
    selectedOptions: TOptions,
    listedOptions: SearchOptionData[],
    currentUserAccountID: number,
    translate: LocalizedTranslate,
): TOptions | Array<TOptions[number]> {
    if (searchTerm === '') {
        return selectedOptions;
    }

    const cleanSearchTerm = searchTerm.trim().toLowerCase();
    return selectedOptions.filter((participant) => {
        const accountID = participant.accountID ?? null;
        const isPartOfSearchTerm = doesPersonalDetailMatchSearchTerm(participant, currentUserAccountID, cleanSearchTerm, translate);
        const isListed = listedOptions.some((option) => option.accountID === accountID);
        return isPartOfSearchTerm && !isListed;
    });
}

function getSelectedOptionWithDetails(participant: Participant | SearchOptionData, params: SelectedOptionDetailsParams) {
    const {
        privateIsArchivedMap,
        currentUserAccountID,
        allPolicies,
        translate,
        convertToDisplayString,
        dateFnsLocale,
        formatPhoneNumber,
        getReportByID,
        rules,
        personalDetails,
        reportNames,
        reportAttention,
        reportStatuses,
    } = params;
    const isReportPolicyExpenseChat = participant.isPolicyExpenseChat ?? false;
    if (isReportPolicyExpenseChat) {
        const expenseReport = getReportByID(participant.reportID);
        const privateIsArchived = privateIsArchivedMap[`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${expenseReport?.reportID}`];
        const expenseReportPolicy = allPolicies?.[`${ONYXKEYS.COLLECTION.POLICY}${expenseReport?.policyID}`];
        return getPolicyExpenseReportOption(
            participant,
            privateIsArchived,
            personalDetails,
            expenseReport,
            expenseReportPolicy,
            {translate, dateFnsLocale, convertToDisplayString, formatPhoneNumber},
            currentUserAccountID,
            rules,
            reportNames,
            reportAttention,
            reportStatuses,
        );
    }
    return getParticipantsOption(participant, personalDetails, translate, formatPhoneNumber);
}

/**
 * Handles the logic for displaying selected participants from the search term
 */
// We'll refactor this function to have less parameters in the future (https://github.com/Expensify/App/issues/66415)
// eslint-disable-next-line @typescript-eslint/max-params
function formatSectionsFromSearchTerm(
    searchTerm: string,
    selectedOptions: SearchOptionData[],
    filteredRecentReports: SearchOptionData[],
    filteredPersonalDetails: SearchOptionData[],
    privateIsArchivedMap: Record<string, boolean>,
    currentUserAccountID: number,
    allPolicies: OnyxCollection<Policy>,
    translate: LocalizedTranslate,
    convertToDisplayString: CurrencyListActionsContextType['convertToDisplayString'],
    dateFnsLocale: DateFnsLocale | undefined,
    formatPhoneNumber: LocaleContextProps['formatPhoneNumber'],
    // Resolves a single report by ID instead of receiving the whole reports collection, so callers only subscribe to the reports they actually need.
    getReportByID: (reportID: string | undefined) => OnyxEntry<Report>,
    rules: OnyxCollection<Rule>,
    personalDetails: OnyxEntry<PersonalDetailsList> = {},
    shouldGetOptionDetails = false,
    filteredWorkspaceChats: SearchOptionData[] = [],
    reportNames?: ReportNamesDerivedValue,
    reportAttention?: ReportAttentionDerivedValue,
    reportStatuses?: ReportStatusDerivedValue,
): SectionForSearchTerm {
    const options = getSelectedOptionsForSearchTerm(
        searchTerm,
        selectedOptions,
        [...filteredRecentReports, ...filteredWorkspaceChats, ...filteredPersonalDetails],
        currentUserAccountID,
        translate,
    );
    const detailsParams = {
        privateIsArchivedMap,
        currentUserAccountID,
        allPolicies,
        translate,
        convertToDisplayString,
        dateFnsLocale,
        formatPhoneNumber,
        getReportByID,
        rules,
        personalDetails,
        reportNames,
        reportAttention,
        reportStatuses,
    };
    return {
        section: {
            title: undefined,
            sectionIndex: 0,
            data: shouldGetOptionDetails ? options.map((option) => getSelectedOptionWithDetails(option, detailsParams)) : options,
        },
    };
}

/**
 * Returns the section of selected IOU participants for the search term, each with its option details
 */
function formatSelectedParticipantsFromSearchTerm(searchTerm: string, participants: readonly Participant[], params: SelectedOptionDetailsParams): SectionForSearchTerm {
    const options = getSelectedOptionsForSearchTerm(searchTerm, participants, [], params.currentUserAccountID, params.translate);
    return {
        section: {
            title: undefined,
            sectionIndex: 0,
            data: options.map((participant) => getSelectedOptionWithDetails(participant, params)),
        },
    };
}

/**
 * Remove the personal details for the DMs that are already in the recent reports so that we don't show duplicates.
 */
function filteredPersonalDetailsOfRecentReports<T extends SearchOptionData>(recentReports: SearchOptionData[], personalDetails: T[]): T[] {
    const excludedLogins = new Set(recentReports.map((report) => report.login));
    return personalDetails.filter((personalDetail) => !excludedLogins.has(personalDetail.login));
}

/**
 * Filters options based on the search input value
 */
function filterReports(reports: SearchOptionData[], searchTerms: string[], translate: LocalizedTranslate): SearchOptionData[] {
    const normalizedSearchTerms = searchTerms.map((term) => StringUtils.normalizeForMatch(term));
    // We search eventually for multiple whitespace separated search terms.
    // We start with the search term at the end, and then narrow down those filtered search results with the next search term.
    // We repeat (reduce) this until all search terms have been used:
    const filteredReports = normalizedSearchTerms.reduceRight(
        (items, term) =>
            filterArrayByMatch(items, term, (item) => {
                const values: string[] = [];
                if (item.text) {
                    values.push(StringUtils.normalizeForMatch(item.text));
                    values.push(StringUtils.normalizeForMatch(item.text).replaceAll(/['-]/g, ''));
                }

                if (item.login) {
                    values.push(StringUtils.normalizeForMatch(item.login));
                    values.push(StringUtils.normalizeForMatch(item.login.replace(CONST.EMAIL_SEARCH_REGEX, '')));
                }

                if (item.isThread) {
                    if (item.alternateText) {
                        values.push(StringUtils.normalizeForMatch(item.alternateText));
                    }
                } else if (!!item.isChatRoom || !!item.isPolicyExpenseChat) {
                    if (item.subtitle) {
                        values.push(StringUtils.normalizeForMatch(item.subtitle));
                    }
                }

                // Let the current user find their self DM by the localized "You"/"Me", like their own contact row
                if (item.isSelfDM) {
                    values.push(StringUtils.normalizeForMatch(translate('common.you')));
                    values.push(StringUtils.normalizeForMatch(translate('common.me')));
                }

                return uniqFast(values);
            }),
        // We start from all unfiltered reports:
        reports,
    );

    return filteredReports;
}

/**
 * Whether a report matches every search term. Keep the cheap substring check a superset of filterReports(): that
 * canonical matcher handles apostrophes, hyphens, zero-width characters, diacritics, and emails searched without
 * their dots, and only runs when the cheap check misses. Narrowing the cheap check silently drops matches.
 */
function doesReportMatchSearchTerms(report: SearchOption<Report>, searchTerms: string[], translate: LocalizedTranslate): boolean {
    const normalizeSearchText = (value: string) => deburr(StringUtils.normalizeForMatch(value).toLocaleLowerCase());
    const normalizedSearchTerms = searchTerms.map(normalizeSearchText);
    let searchText = `${report.text ?? ''}${report.login ?? ''}`;
    if (report.isThread) {
        searchText += report.alternateText ?? '';
    } else if (report.isChatRoom) {
        searchText += report.subtitle ?? '';
    } else if (report.isPolicyExpenseChat) {
        searchText += `${report.subtitle ?? ''}${report.item.policyName ?? ''}`;
    } else if (report.item.chatType === CONST.REPORT.CHAT_TYPE.GROUP) {
        const participantsSearchText = report.participantsList?.map((participant) => [participant.displayName, participant.login].filter(Boolean).join(' ')).join(' ') ?? '';
        searchText += participantsSearchText;
    }
    if (report.isSelfDM) {
        searchText += `${translate('common.you')} ${translate('common.me')}`;
    }
    searchText = normalizeSearchText(searchText);

    return normalizedSearchTerms.every((term) => searchText.includes(term)) || filterReports([report], normalizedSearchTerms, translate).length > 0;
}

function filterWorkspaceChats(reports: SearchOptionData[], searchTerms: string[]): SearchOptionData[] {
    const filteredReports = searchTerms.reduceRight(
        (items, term) =>
            filterArrayByMatch(items, term, (item) => {
                const values: string[] = [];
                if (item.text) {
                    values.push(item.text);
                }
                return uniqFast(values);
            }),
        // We start from all unfiltered reports:
        reports,
    );

    return filteredReports;
}

function filterPersonalDetails<T extends SearchOptionData>(personalDetails: T[], searchTerms: string[], currentUserAccountID: number, translate: LocalizedTranslate): T[] {
    return searchTerms.reduceRight(
        (items, term) =>
            filterArrayByMatch(items, term, (item) => {
                const values = getPersonalDetailSearchTerms(item, currentUserAccountID, translate);
                return uniqFast(values);
            }),
        personalDetails,
    );
}

function filterCurrentUserOption<T extends SearchOptionData>(currentUserOption: T | null | undefined, searchTerms: string[], translate: LocalizedTranslate): T | null | undefined {
    return searchTerms.reduceRight<T | null | undefined>((item, term) => {
        if (!item) {
            return null;
        }

        const currentUserOptionSearchText = uniqFast(getCurrentUserSearchTerms(item, translate)).join(' ');
        return isSearchStringMatch(term, currentUserOptionSearchText) ? item : null;
    }, currentUserOption);
}

function filterUserToInvite(
    options: Omit<Options, 'userToInvite'>,
    searchValue: string,
    loginList: OnyxEntry<Login>,
    currentUserEmail: string,
    personalDetails: OnyxEntry<PersonalDetailsList>,
    countryCode: number,
    config: FilterUserToInviteConfig,
    rules: OnyxCollection<Rule>,
    formatPhoneNumber: LocaleContextProps['formatPhoneNumber'],
): SearchOptionData | null {
    const {canInviteUser = true, excludeLogins = {}, currentUserAccountID} = config;
    if (!canInviteUser) {
        return null;
    }

    const canCreateOptimisticDetail = canCreateOptimisticPersonalDetailOption({
        recentReportOptions: options.recentReports,
        personalDetailsOptions: options.personalDetails,
        currentUserOption: options.currentUserOption,
        searchValue,
    });

    if (!canCreateOptimisticDetail) {
        return null;
    }

    const loginsToExclude: Record<string, boolean> = {
        [CONST.EMAIL.NOTIFICATIONS]: true,
        ...excludeLogins,
    };
    return getUserToInviteOption({
        searchValue,
        personalDetails,
        loginsToExclude,
        countryCode,
        loginList,
        currentUserEmail,
        rules,
        ...config,
        currentUserAccountID,
        formatPhoneNumber,
    });
}

function filterSelfDMChat(report: SearchOptionData, searchTerms: string[], translate: LocalizedTranslate): SearchOptionData | undefined {
    return filterReports([report], searchTerms, translate).at(0);
}

function filterOptions<T extends SearchOptionData>(
    options: Options<T>,
    searchInputValue: string,
    countryCode: number,
    loginList: OnyxEntry<Login>,
    currentUserEmail: string,
    currentUserAccountID: number,
    personalDetailsCollection: OnyxEntry<PersonalDetailsList>,
    config: FilterUserToInviteConfig,
    localize: {translate: LocalizedTranslate; formatPhoneNumber: LocaleContextProps['formatPhoneNumber']},
    rules: OnyxCollection<Rule>,
): Options<T> {
    const trimmedSearchInput = searchInputValue.trim();
    const searchInputValueForInvite = config?.searchInputValue ?? trimmedSearchInput;
    const {translate, formatPhoneNumber} = localize;

    const parsedPhoneNumber = parsePhoneNumber(appendCountryCode(Str.removeSMSDomain(trimmedSearchInput), countryCode || CONST.DEFAULT_COUNTRY_CODE));
    const searchValue = parsedPhoneNumber.possible && parsedPhoneNumber.number?.e164 ? parsedPhoneNumber.number.e164 : trimmedSearchInput.toLowerCase();
    const searchTerms = searchValue ? searchValue.split(' ') : [];

    const recentReports = filterReports(options.recentReports, searchTerms, translate);
    const personalDetails = filterPersonalDetails(options.personalDetails, searchTerms, currentUserAccountID, translate);
    const currentUserOption = filterCurrentUserOption(options.currentUserOption, searchTerms, translate);
    const userToInvite = filterUserToInvite(
        {
            recentReports,
            personalDetails,
            currentUserOption,
        },
        searchValue,
        loginList,
        currentUserEmail,
        personalDetailsCollection,
        countryCode,
        {
            ...config,
            searchInputValue: searchInputValueForInvite,
            currentUserAccountID,
        },
        rules,
        formatPhoneNumber,
    );
    const workspaceChats = filterWorkspaceChats(options.workspaceChats ?? [], searchTerms);

    const selfDMChat = options.selfDMChat ? filterSelfDMChat(options.selfDMChat, searchTerms, translate) : undefined;

    return {
        personalDetails,
        recentReports,
        userToInvite,
        currentUserOption,
        workspaceChats,
        selfDMChat,
    };
}

type AllOrderConfigs = OrderReportOptionsConfig & OrderOptionsConfig;
type FilterAndOrderConfig = FilterUserToInviteConfig & AllOrderConfigs;

/**
 * Orders the reports and personal details based on the search input value.
 * Personal details will be filtered out if they are part of the recent reports.
 * Additional configs can be applied.
 */
function combineOrderingOfReportsAndPersonalDetails<T extends SearchOptionData>(
    options: ReportAndPersonalDetailOptions<T>,
    searchInputValue: string,
    activePolicyID: OnyxEntry<string>,
    {maxRecentReportsToShow, sortByReportTypeInSearch, ...orderReportOptionsConfig}: AllOrderConfigs = {},
): ReportAndPersonalDetailOptions<T> {
    // sortByReportTypeInSearch will show the personal details as part of the recent reports
    if (sortByReportTypeInSearch) {
        const personalDetailsWithoutDMs = filteredPersonalDetailsOfRecentReports(options.recentReports, options.personalDetails);
        const reportsAndPersonalDetails = options.recentReports.concat(personalDetailsWithoutDMs);
        return orderOptions({recentReports: reportsAndPersonalDetails, personalDetails: []}, activePolicyID, searchInputValue, orderReportOptionsConfig);
    }

    let orderedReports = orderReportOptionsWithSearch(options.recentReports, searchInputValue, activePolicyID, orderReportOptionsConfig);
    if (typeof maxRecentReportsToShow === 'number') {
        orderedReports = orderedReports.slice(0, maxRecentReportsToShow);
    }

    const personalDetailsWithoutDMs = filteredPersonalDetailsOfRecentReports(orderedReports, options.personalDetails);
    const orderedPersonalDetails = orderPersonalDetailsOptions(personalDetailsWithoutDMs);

    return {
        recentReports: orderedReports,
        personalDetails: orderedPersonalDetails,
    };
}

type FilterAndOrderOptionsParams<T extends SearchOptionData> = {
    options: Options<T>;
    searchInputValue: string;
    countryCode: number;
    loginList: OnyxEntry<Login>;
    currentUserEmail: string;
    currentUserAccountID: number;
    personalDetails: OnyxEntry<PersonalDetailsList>;
    config: FilterAndOrderConfig;
    translate: LocalizedTranslate;
    formatPhoneNumber: LocaleContextProps['formatPhoneNumber'];
    rules: OnyxCollection<Rule>;
    activePolicyID: OnyxEntry<string>;
};

/**
 * Filters and orders the options based on the search input value.
 * Note that personal details that are part of the recent reports will always be shown as part of the recent reports (ie. DMs).
 */
function filterAndOrderOptions<T extends SearchOptionData>({
    options,
    searchInputValue,
    countryCode,
    loginList,
    currentUserEmail,
    currentUserAccountID,
    personalDetails,
    config,
    translate,
    formatPhoneNumber,
    rules,
    activePolicyID,
}: FilterAndOrderOptionsParams<T>): Options<T> {
    let filterResult = options;
    if (searchInputValue.trim().length > 0) {
        filterResult = filterOptions(
            options,
            searchInputValue,
            countryCode,
            loginList,
            currentUserEmail,
            currentUserAccountID,
            personalDetails,
            config,
            {translate, formatPhoneNumber},
            rules,
        );
    }

    const orderedOptions = combineOrderingOfReportsAndPersonalDetails(filterResult, searchInputValue, activePolicyID, config);

    // on staging server, in specific cases (see issue) BE returns duplicated personalDetails entries
    const uniqueLogins = new Set<string>();
    orderedOptions.personalDetails = orderedOptions.personalDetails.filter((detail) => {
        const login = detail.login ?? '';
        if (uniqueLogins.has(login)) {
            return false;
        }
        uniqueLogins.add(login);
        return true;
    });

    return {
        ...filterResult,
        ...orderedOptions,
    };
}

function getEmptyOptions(): OptionsResult {
    return {
        options: {
            recentReports: [],
            personalDetails: [],
            userToInvite: null,
            currentUserOption: null,
        },
        hasMore: false,
    };
}

function shouldUseBoldText(report: SearchOptionData): boolean {
    const notificationPreference = report.notificationPreference ?? getReportNotificationPreference(report);
    return report.isUnread === true && notificationPreference !== CONST.REPORT.NOTIFICATION_PREFERENCE.MUTE && !isHiddenForCurrentUser(notificationPreference);
}

/**
 * Whether the LHN option title is rendered as-is instead of the participant display names.
 */
function shouldUseFullTitleForOption(option: OptionData): boolean {
    return (
        !!option.isChatRoom ||
        !!option.isPolicyExpenseChat ||
        !!option.isTaskReport ||
        reportUtilsIsSupportTicket(option) ||
        !!option.isThread ||
        !!option.isMoneyRequestReport ||
        !!option.isInvoiceReport ||
        !!option.private_isArchived ||
        reportUtilsIsGroupChat(option) ||
        reportUtilsIsSystemChat(option)
    );
}

/**
 * Process a search string into normalized search terms
 * @param searchString - The raw search string to process
 * @returns Array of normalized search terms
 */
function processSearchString(searchString: string | undefined): string[] {
    return deburr(searchString ?? '')
        .toLowerCase()
        .split(' ')
        .filter((term) => term.length > 0);
}

export {
    canCreateOptimisticPersonalDetailOption,
    clearAlternateTextCache,
    clearFilteredOptionListCache,
    combineOrderingOfReportsAndPersonalDetails,
    createOptionFromReport,
    createFilteredOptionList,
    hydrateContactOption,
    createOption,
    doesReportMatchSearchTerms,
    filterAndOrderOptions,
    filterReports,
    filterSelfDMChat,
    filterWorkspaceChats,
    formatMemberForList,
    formatSectionsFromSearchTerm,
    formatSelectedParticipantsFromSearchTerm,
    getAlternateText,
    getEmptyOptions,
    getHeaderMessage,
    getHeaderMessageForNonUserList,
    getIOUConfirmationOptionsFromPayeePersonalDetail,
    getNoneOption,
    getParticipantsOption,
    getPolicyExpenseReportOption,
    getReportDisplayOption,
    getReportOption,
    getSearchOptions,
    getSearchValueForPhoneOrEmail,
    getUserToInviteOption,
    getValidOptions,
    hasEnabledOptions,
    isCurrentUser,
    isDisablingOrDeletingLastEnabledCategory,
    isDisablingOrDeletingLastEnabledTag,
    isMakingLastRequiredTagListOptional,
    isOptionEnabled,
    isPersonalDetailsReady,
    optionsOrderAndGroupBy,
    optionsOrderBy,
    orderOptions,
    orderPersonalDetailsOptions,
    orderWorkspaceOptions,
    recentReportComparator,
    shouldUseBoldText,
    shouldUseFullTitleForOption,
    personalDetailsComparator,
    processSearchString,
};

export type {
    GetOptionsConfig,
    HydratedPersonalDetailOption,
    MemberForList,
    Option,
    OptionList,
    OptionTree,
    Options,
    PersonalDetailOptionOrShell,
    SearchOption,
    SearchOptionData,
} from './types';

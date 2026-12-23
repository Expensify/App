import {useActivePolicyContext} from '@components/ActivePolicyProvider';
import {usePersonalDetails} from '@components/OnyxListItemProvider';
import {getPersonalDetailsByLogin} from '@components/PersonalDetailsByLoginProvider';
import type {SearchFilterCommonProps} from '@components/Search/types';
import InviteMemberListItem from '@components/SelectionList/ListItem/InviteMemberListItem';
import SelectionListWithSections from '@components/SelectionList/SelectionListWithSections';
import type {TextInputOptions} from '@components/SelectionList/types';

import useAccountIDToNameMap from '@hooks/useAccountIDToNameMap';
import {useCurrencyListActions} from '@hooks/useCurrencyList';
import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useDebouncedState from '@hooks/useDebouncedState';
import useFilteredOptions from '@hooks/useFilteredOptions';
import useInitialValue from '@hooks/useInitialValue';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import usePrivateIsArchivedMap from '@hooks/usePrivateIsArchivedMap';
import useReportAttention from '@hooks/useReportAttention';
import useReportEmptiness from '@hooks/useReportEmptiness';
import {useAllReportNames} from '@hooks/useReportNames';
import {useReportStatuses} from '@hooks/useReportStatus';
import useShouldFooterBeInsideList from '@hooks/useShouldFooterBeInsideList';
import useSortedReportActionsData from '@hooks/useSortedReportActionsData';

import {searchInServer} from '@libs/actions/Report';
import {canUseTouchScreen} from '@libs/DeviceCapabilities';
import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';
import {createOptionFromReport, filterAndOrderOptions, getAlternateText, getSearchOptions} from '@libs/OptionsListUtils';
import type {Option, OptionWithKey, SelectionListSections} from '@libs/OptionsListUtils/types';
import type {OptionData} from '@libs/ReportUtils';
import {expensifyLoginsSelector} from '@libs/UserUtils';

import variables from '@styles/variables';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import {isTrackIntentUserSelector} from '@selectors/Onboarding';
import {pendingDeleteMemberAccountIDsByReportIDSelector} from '@selectors/ReportMetaData';
import React, {useEffect} from 'react';

import ListFilterView from './ListFilterViewWrapper';

type InSelectorProps = SearchFilterCommonProps<string[] | undefined>;

const defaultListOptions = {
    recentReports: [],
    personalDetails: [],
    userToInvite: null,
    currentUserOption: null,
    headerMessage: '',
};

function getSelectedOptionData(option: Option & Pick<OptionData, 'reportID'>): OptionData {
    return {
        ...option,
        isSelected: true,
        keyForList: option.keyForList ?? option.reportID,
    };
}

function InSelector({value = [], selectionListTextInputStyle, selectionListStyle, autoFocus, ready = true, footer, onChange}: InSelectorProps) {
    const {translate, dateFnsLocale, formatPhoneNumber} = useLocalize();
    const shouldFooterBeInsideList = useShouldFooterBeInsideList();
    const {convertToDisplayString, convertToDisplayStringWithoutCurrency} = useCurrencyListActions();
    const accountIDToName = useAccountIDToNameMap();
    const personalDetails = usePersonalDetails();
    const [searchTerm, debouncedSearchTerm, setSearchTerm] = useDebouncedState('');
    const {options, isLoading, getReportByID} = useFilteredOptions({
        enabled: ready,
        isSearching: !!debouncedSearchTerm.trim(),
        // The sections below read recentReports and never personalDetails, so contacts would never reach the list.
        includeP2P: false,
    });

    const [reports] = useOnyx(ONYXKEYS.COLLECTION.REPORT);
    const [countryCode = CONST.DEFAULT_COUNTRY_CODE] = useOnyx(ONYXKEYS.COUNTRY_CODE);
    const [loginList] = useOnyx(ONYXKEYS.LOGINS, {
        selector: expensifyLoginsSelector,
    });
    const [allPolicies] = useOnyx(ONYXKEYS.COLLECTION.POLICY);
    const {activePolicyID} = useActivePolicyContext();

    const sortedReportActionsData = useSortedReportActionsData();
    const sortedActions = sortedReportActionsData?.sortedActions;
    const transactionThreadIDs = sortedReportActionsData?.transactionThreadIDs;
    const lastActions = sortedReportActionsData?.lastActions;

    const currentUserPersonalDetails = useCurrentUserPersonalDetails();
    const currentUserAccountID = currentUserPersonalDetails.accountID;
    const currentUserEmail = currentUserPersonalDetails.email ?? '';

    const [isSearchingForReports] = useOnyx(ONYXKEYS.RAM_ONLY_IS_SEARCHING_FOR_REPORTS);
    const reportNames = useAllReportNames();
    const reportEmptiness = useReportEmptiness();
    const reportAttention = useReportAttention();
    const reportStatuses = useReportStatuses();
    const cleanSearchTerm = searchTerm.trim().toLowerCase();
    const [draftComments] = useOnyx(ONYXKEYS.COLLECTION.REPORT_DRAFT_COMMENT);
    const privateIsArchivedMap = usePrivateIsArchivedMap();
    const [policyTags] = useOnyx(ONYXKEYS.COLLECTION.POLICY_TAGS);
    const [conciergeReportID] = useOnyx(ONYXKEYS.CONCIERGE_REPORT_ID);
    const [isTrackIntentUser] = useOnyx(ONYXKEYS.NVP_INTRO_SELECTED, {selector: isTrackIntentUserSelector});
    const [rules] = useOnyx(ONYXKEYS.COLLECTION.RULE);
    const [pendingDeleteMemberAccountIDsByReportID] = useOnyx(ONYXKEYS.COLLECTION.REPORT_METADATA, {selector: pendingDeleteMemberAccountIDsByReportIDSelector});

    const buildReportOption = (id: string, isSelected: boolean): OptionData => {
        const privateIsArchived = privateIsArchivedMap[`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${id}`];
        const reportData = reports?.[`${ONYXKEYS.COLLECTION.REPORT}${id}`];
        const reportPolicy = allPolicies?.[`${ONYXKEYS.COLLECTION.POLICY}${reportData?.policyID}`];
        const report = {
            ...getSelectedOptionData(
                createOptionFromReport({
                    dateFnsLocale,
                    convertToDisplayString,
                    convertToDisplayStringWithoutCurrency,
                    report: {...reportData, reportID: id},
                    personalDetails,
                    privateIsArchived,
                    rules,
                    policy: reportPolicy,
                    sortedActions,
                    transactionThreadIDs,
                    lastActions,
                    currentUserAccountID,
                    currentUserLogin: currentUserEmail,
                    conciergeReportID,
                    reportNames,
                    reportAttention,
                    reportStatuses,
                    isTrackIntentUser,
                    pendingDeleteMemberAccountIDs: pendingDeleteMemberAccountIDsByReportID?.[id],
                    formatPhoneNumber,
                    accountIDToName,
                    // Derived from personalDetails instead of read from the provider's store, which publishes a render later,
                    // so the option always gets a login map that matches the list it's built from. It's derived here, where it's
                    // used, because React Compiler treats the returned map as mutable: computed at the top of the component, its
                    // mutable range would span every buildReportOption call and the hooks in between, dropping memoization.
                    personalDetailsByLogin: getPersonalDetailsByLogin(personalDetails),
                }),
            ),
            isSelected,
        };
        const isReportArchived = !!privateIsArchived;
        const policy = allPolicies?.[`${ONYXKEYS.COLLECTION.POLICY}${reportData?.policyID}`];
        const reportPolicyTags = policyTags?.[`${ONYXKEYS.COLLECTION.POLICY_TAGS}${getNonEmptyStringOnyxID(report?.policyID)}`];
        const alternateText = getAlternateText(
            report,
            {},
            {
                report: reportData,
                dateFnsLocale,
                convertToDisplayString,
                convertToDisplayStringWithoutCurrency,
                isReportArchived,
                personalDetails,
                policy,
                reportNames,
                policyTags: reportPolicyTags,
                lastActions,
                conciergeReportID,
                transactionThreadIDs,
                isTrackIntentUser,
                translate,
                currentUserAccountID,
                rules,
                formatPhoneNumber,
                accountIDToName,
            },
        );
        return {...report, alternateText};
    };

    const selectedOptions: OptionData[] = value.map((id) => buildReportOption(id, true));

    // Snapshot the reports that were already selected when the filter first opened. On a long list these stay
    // pinned to the top so they're easy to find, but items toggled during the current session are NOT re-pinned:
    // they keep their position so selecting doesn't scroll/jump the list.
    const initialValue = useInitialValue(() => value);

    const defaultOptions =
        isLoading || !ready || !options
            ? defaultListOptions
            : getSearchOptions({
                  dateFnsLocale,
                  convertToDisplayString,
                  convertToDisplayStringWithoutCurrency,
                  options,
                  draftComments,
                  // This list never had the beta, it used to pass no betas at all, so it stays off on purpose
                  isDefaultRoomsBetaEnabled: false,
                  isUsedInChatFinder: false,
                  countryCode,
                  loginList,
                  currentUserAccountID,
                  currentUserEmail,
                  personalDetails,
                  policyCollection: allPolicies,
                  sortedActions,
                  lastActions,
                  currentUserLogin: currentUserEmail,
                  conciergeReportID,
                  reportNames,
                  reportEmptiness,
                  reportAttention,
                  isTrackIntentUser,
                  translate,
                  getReportByID,
                  rules,
                  formatPhoneNumber,
                  accountIDToName,
              }).options;

    const chatOptions = filterAndOrderOptions({
        options: defaultOptions,
        searchInputValue: cleanSearchTerm,
        countryCode,
        loginList,
        currentUserEmail,
        currentUserAccountID,
        personalDetails,
        config: {
            dateFnsLocale,
            convertToDisplayString,
            selectedOptions,
            excludeLogins: CONST.EXPENSIFY_EMAILS_OBJECT,
            currentUserAccountID,
        },
        translate,
        formatPhoneNumber,
        rules,
        activePolicyID,
    });

    const sections: SelectionListSections = [];

    if (!isLoading) {
        // Only float the initially-selected reports to the top of a long list. Gate on the *unfiltered* list size so the
        // decision doesn't flip as the user types, and key the pinned section on the snapshot (instead of the live
        // `value`) so items toggled during this session stay put.
        const shouldMoveSelectedToTop = defaultOptions.recentReports.length >= CONST.STANDARD_LIST_ITEM_LIMIT;
        const pinnedReportIDs = shouldMoveSelectedToTop ? initialValue : [];
        const pinnedReportIDSet = new Set(pinnedReportIDs);

        // Keep the pinned reports at the top whether or not a search value is entered, for consistency. When a term is
        // typed, only surface the pinned reports that still match the filtered results.
        const matchedReportIDs = new Set(chatOptions.recentReports.map((report) => report.reportID));
        const visiblePinnedReportIDs = cleanSearchTerm === '' ? pinnedReportIDs : pinnedReportIDs.filter((id) => matchedReportIDs.has(id));
        const pinnedSelectedOptions = visiblePinnedReportIDs.map((id) => buildReportOption(id, value.includes(id)));

        sections.push({
            title: undefined,
            sectionIndex: 0,
            data: pinnedSelectedOptions,
        });

        // Drop the pinned reports from the main section (they already appear in the top section above) and mark the
        // remaining reports selected in place based on the live `value`, so the checkmark toggles without reordering.
        const reportsFiltered = chatOptions.recentReports
            .filter((report) => !pinnedReportIDSet.has(report.reportID))
            .map((report) => (value.includes(report.reportID) ? getSelectedOptionData(report) : report));

        sections.push({
            data: reportsFiltered,
            sectionIndex: 1,
        });
    }
    const noResultsFound = sections.at(0)?.data.length === 0 && sections.at(1)?.data.length === 0;
    const headerMessage = noResultsFound ? translate('common.noResultsFound') : undefined;

    useEffect(() => {
        searchInServer(debouncedSearchTerm.trim());
    }, [debouncedSearchTerm]);

    const handleParticipantSelection = (selectedOption: OptionWithKey) => {
        const optionReportID = selectedOption.reportID;
        if (!optionReportID) {
            return;
        }
        const foundOptionIndex = value.findIndex((reportID) => {
            return reportID && reportID !== '' && selectedOption.reportID === reportID;
        });
        let newValue;
        if (foundOptionIndex < 0) {
            newValue = [...value, optionReportID];
        } else {
            newValue = [...value.slice(0, foundOptionIndex), ...value.slice(foundOptionIndex + 1)];
        }
        onChange(newValue);
    };

    const isLoadingNewOptions = !!isSearchingForReports;
    const shouldShowLoadingPlaceholder = !ready || isLoading || !value || !personalDetails;

    const textInputOptions: TextInputOptions = {
        value: searchTerm,
        label: translate('common.search'),
        onChangeText: setSearchTerm,
        headerMessage,
        style: {
            containerStyle: selectionListTextInputStyle,
        },
        disableAutoFocus: !autoFocus,
    };

    const itemCount = sections.flatMap((section) => section.data).length;
    return (
        <ListFilterView
            itemCount={itemCount}
            itemHeight={variables.optionRowHeight}
            isSearchable
        >
            <SelectionListWithSections
                sections={sections}
                onSelectRow={handleParticipantSelection}
                ListItem={InviteMemberListItem}
                canSelectMultiple
                shouldClearInputOnSelect={false}
                shouldUpdateFocusedIndex
                shouldPreventAutoScrollOnSelect
                shouldPreventDefaultFocusOnSelectRow={!canUseTouchScreen()}
                textInputOptions={textInputOptions}
                isLoadingNewOptions={isLoadingNewOptions}
                shouldShowLoadingPlaceholder={shouldShowLoadingPlaceholder}
                shouldShowTextInput
                style={selectionListStyle}
                footerContent={footer}
                shouldFooterBeInsideList={shouldFooterBeInsideList}
            />
        </ListFilterView>
    );
}

export default InSelector;

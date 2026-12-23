import {useActivePolicyContext} from '@components/ActivePolicyProvider';
import {usePersonalDetails} from '@components/OnyxListItemProvider';
import SelectionList from '@components/SelectionList';
import InviteMemberListItem from '@components/SelectionList/ListItem/InviteMemberListItem';
import Text from '@components/Text';

import useAccountIDToNameMap from '@hooks/useAccountIDToNameMap';
import useAllVisibleReportActions from '@hooks/useAllVisibleReportActions';
import {useCurrencyListActions} from '@hooks/useCurrencyList';
import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useDebouncedState from '@hooks/useDebouncedState';
import useFilteredOptions from '@hooks/useFilteredOptions';
import useLocalize from '@hooks/useLocalize';
import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';
import usePermissions from '@hooks/usePermissions';
import useReportAttention from '@hooks/useReportAttention';
import useReportEmptiness from '@hooks/useReportEmptiness';
import {useAllReportNames} from '@hooks/useReportNames';
import useScreenWrapperTransitionStatus from '@hooks/useScreenWrapperTransitionStatus';
import useSortedReportActionsData from '@hooks/useSortedReportActionsData';
import useThemeStyles from '@hooks/useThemeStyles';

import {getOptimisticChatReport, saveReportDraft, searchInServer} from '@libs/actions/Report';
import {clearUnknownUserDetails, saveUnknownUserDetails} from '@libs/actions/Share';
import Navigation from '@libs/Navigation/Navigation';
import {combineOrderingOfReportsAndPersonalDetails, getHeaderMessage, getSearchOptions, optionsOrderBy, recentReportComparator} from '@libs/OptionsListUtils';
import type {OptionData} from '@libs/ReportUtils';
import StringUtils from '@libs/StringUtils';
import {expensifyLoginsSelector} from '@libs/UserUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import getEmptyArray from '@src/types/utils/getEmptyArray';

import {isTrackIntentUserSelector} from '@selectors/Onboarding';
import React, {useEffect, useState} from 'react';
import {View} from 'react-native';

const defaultListOptions = {
    userToInvite: null,
    recentReports: [],
    personalDetails: [],
    currentUserOption: null,
    categoryOptions: [],
};

function ShareTab() {
    const styles = useThemeStyles();
    const {translate, dateFnsLocale, formatPhoneNumber} = useLocalize();
    const {convertToDisplayString, convertToDisplayStringWithoutCurrency} = useCurrencyListActions();
    const {isOffline} = useNetwork();
    const [textInputValue, debouncedTextInputValue, setTextInputValue] = useDebouncedState('');
    const {isBetaEnabled} = usePermissions();
    const [selectedReportID, setSelectedReportID] = useState<string | number | undefined>();
    const [countryCode = CONST.DEFAULT_COUNTRY_CODE] = useOnyx(ONYXKEYS.COUNTRY_CODE);
    const [loginList] = useOnyx(ONYXKEYS.LOGINS, {selector: expensifyLoginsSelector});
    const [allPolicies] = useOnyx(ONYXKEYS.COLLECTION.POLICY);
    const {activePolicyID} = useActivePolicyContext();
    const [draftComments] = useOnyx(ONYXKEYS.COLLECTION.REPORT_DRAFT_COMMENT);
    const visibleReportActionsData = useAllVisibleReportActions();
    const reportNames = useAllReportNames();
    const reportEmptiness = useReportEmptiness();
    const reportAttention = useReportAttention();
    const sortedReportActionsData = useSortedReportActionsData();
    const sortedActions = sortedReportActionsData?.sortedActions;
    const lastActions = sortedReportActionsData?.lastActions;
    const [conciergeReportID] = useOnyx(ONYXKEYS.CONCIERGE_REPORT_ID);
    const [rules] = useOnyx(ONYXKEYS.COLLECTION.RULE);
    const currentUserPersonalDetails = useCurrentUserPersonalDetails();
    const currentUserAccountID = currentUserPersonalDetails.accountID;
    const currentUserEmail = currentUserPersonalDetails.email ?? '';
    const personalDetails = usePersonalDetails();
    const [isTrackIntentUser] = useOnyx(ONYXKEYS.NVP_INTRO_SELECTED, {selector: isTrackIntentUserSelector});
    const accountIDToName = useAccountIDToNameMap();

    const {didScreenTransitionEnd} = useScreenWrapperTransitionStatus();
    const {
        options: listOptions,
        isLoading,
        getReportByID,
    } = useFilteredOptions({
        enabled: didScreenTransitionEnd,
        isSearching: !!debouncedTextInputValue.trim(),
        includeP2P: true,
    });
    const areOptionsInitialized = !isLoading;
    const [isSearchingForReports] = useOnyx(ONYXKEYS.RAM_ONLY_IS_SEARCHING_FOR_REPORTS);

    const offlineMessage: string = isOffline ? `${translate('common.youAppearToBeOffline')} ${translate('search.resultsAreLimited')}` : '';
    const shouldShowLoadingPlaceholder = !areOptionsInitialized || !didScreenTransitionEnd;

    const searchOptions = areOptionsInitialized
        ? getSearchOptions({
              dateFnsLocale,
              convertToDisplayString,
              convertToDisplayStringWithoutCurrency,
              options: listOptions ?? {reports: [], personalDetails: []},
              draftComments,
              reportNames,
              reportEmptiness,
              reportAttention,
              isDefaultRoomsBetaEnabled: isBetaEnabled(CONST.BETAS.DEFAULT_ROOMS),
              isUsedInChatFinder: false,
              includeReadOnly: false,
              searchQuery: textInputValue,
              maxResults: 20,
              includeUserToInvite: true,
              countryCode,
              loginList,
              visibleReportActionsData,
              currentUserAccountID,
              currentUserEmail,
              policyCollection: allPolicies,
              personalDetails,
              sortedActions,
              lastActions,
              conciergeReportID,
              isTrackIntentUser,
              translate,
              getReportByID,
              rules,
              formatPhoneNumber,
              accountIDToName,
          }).options
        : defaultListOptions;

    let recentReportsOptions: OptionData[];
    if (textInputValue.trim() === '') {
        recentReportsOptions = optionsOrderBy(searchOptions.recentReports, recentReportComparator, 20).options;
    } else {
        const orderedOptions = combineOrderingOfReportsAndPersonalDetails(searchOptions, textInputValue, activePolicyID, {
            sortByReportTypeInSearch: true,
            preferChatRoomsOverThreads: true,
        });

        const reportOptions: OptionData[] = [...orderedOptions.recentReports, ...orderedOptions.personalDetails];
        if (searchOptions.userToInvite) {
            reportOptions.push(searchOptions.userToInvite);
        }
        recentReportsOptions = reportOptions.slice(0, 20);
    }

    const trimmedDebouncedTextInputValue = debouncedTextInputValue.trim();
    useEffect(() => {
        searchInServer(trimmedDebouncedTextInputValue);
    }, [trimmedDebouncedTextInputValue]);

    const styledRecentReports = recentReportsOptions.map((item, index) => ({
        ...item,
        pressableStyle: styles.br2,
        text: StringUtils.lineBreaksToSpaces(item.text),
        wrapperStyle: [styles.pr3, styles.pl3],
        keyForList: `${item.reportID}-${index}`,
        isSelected: item.reportID === selectedReportID,
        canShowSeveralIndicators: true,
    }));

    const header = getHeaderMessage(translate, styledRecentReports.length !== 0, false, textInputValue.trim(), countryCode, false);

    const onSelectRow = (item: OptionData) => {
        let reportID = item?.reportID ?? CONST.DEFAULT_NUMBER_ID;
        const accountID = item?.accountID;
        if (accountID && !reportID) {
            saveUnknownUserDetails(item);
            const optimisticReport = getOptimisticChatReport(accountID, currentUserAccountID);
            reportID = optimisticReport.reportID;

            setSelectedReportID(reportID);
            saveReportDraft(reportID, optimisticReport).then(() => {
                Navigation.navigate(ROUTES.SHARE_DETAILS.getRoute(reportID.toString()));
            });
        } else {
            clearUnknownUserDetails();
            setSelectedReportID(reportID);
            Navigation.navigate(ROUTES.SHARE_DETAILS.getRoute(reportID.toString()));
        }
    };

    const textInputOptions = {
        value: textInputValue,
        label: translate('selectionList.nameEmailOrPhoneNumber'),
        hint: offlineMessage,
        onChangeText: setTextInputValue,
        headerMessage: header,
    };

    const customListHeader =
        textInputValue.trim() === '' ? (
            <View style={[styles.optionsListSectionHeader, styles.justifyContentCenter]}>
                <Text style={[styles.ph5, styles.textLabelSupporting]}>{translate('search.recentChats')}</Text>
            </View>
        ) : undefined;

    return (
        <SelectionList
            data={areOptionsInitialized ? styledRecentReports : getEmptyArray<never>()}
            customListHeaderContent={customListHeader}
            textInputOptions={textInputOptions}
            style={{listStyle: [styles.ph2, styles.pb2, styles.overscrollBehaviorContain]}}
            ListItem={InviteMemberListItem}
            shouldShowLoadingPlaceholder={shouldShowLoadingPlaceholder}
            shouldSingleExecuteRowSelect
            onSelectRow={onSelectRow}
            isLoadingNewOptions={!!isSearchingForReports}
        />
    );
}

export default ShareTab;

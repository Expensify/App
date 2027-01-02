import HeaderWithBackButtonAndTitle from '@components/Header/composed/HeaderWithBackButtonAndTitle';
import ScreenWrapper from '@components/ScreenWrapper';
import SelectionList from '@components/SelectionList';
import UserListItem from '@components/SelectionList/ListItem/UserListItem';

import useDynamicBackPath from '@hooks/useDynamicBackPath';
import useLocalize from '@hooks/useLocalize';
import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';
import useSearchSelector from '@hooks/useSearchSelector';
import useThemeStyles from '@hooks/useThemeStyles';

import {searchInServer} from '@libs/actions/Report';
import {READ_COMMANDS} from '@libs/API/types';
import HttpUtils from '@libs/HttpUtils';
import Navigation from '@libs/Navigation/Navigation';
import {getHeaderMessage} from '@libs/OptionsListUtils';
import type {SearchOptionData} from '@libs/OptionsListUtils';
import {canCreateTaskInReport, canUserPerformWriteAction, isArchivedReport, isCanceledTaskReport} from '@libs/ReportUtils';
import type {OptionData} from '@libs/ReportUtils';

import {setShareDestinationValue} from '@userActions/Task';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import {DYNAMIC_ROUTES} from '@src/ROUTES';
import type {Report, ReportNameValuePairs} from '@src/types/onyx';

import type {OnyxCollection, OnyxEntry} from 'react-native-onyx';

import React, {useEffect, useState} from 'react';
import {View} from 'react-native';

const reportFilter = (reportOptions: SearchOptionData[], reportNameValuePairs: OnyxCollection<ReportNameValuePairs>, getReportByID: (reportID: string | undefined) => OnyxEntry<Report>) =>
    (reportOptions ?? []).reduce((filtered: SearchOptionData[], option) => {
        const report = getReportByID(option.reportID);
        const isReportArchived = isArchivedReport(reportNameValuePairs?.[`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${report?.reportID}`]);
        if (canUserPerformWriteAction(report, isReportArchived) && canCreateTaskInReport(report) && !isCanceledTaskReport(report)) {
            filtered.push(option);
        }
        return filtered;
    }, []);

function DynamicTaskShareDestinationSelectorModal() {
    const [didScreenTransitionEnd, setDidScreenTransitionEnd] = useState(false);
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const {isOffline} = useNetwork();
    const [isSearchingForReports] = useOnyx(ONYXKEYS.RAM_ONLY_IS_SEARCHING_FOR_REPORTS);
    const [countryCode = CONST.DEFAULT_COUNTRY_CODE] = useOnyx(ONYXKEYS.COUNTRY_CODE);

    const backPath = useDynamicBackPath(DYNAMIC_ROUTES.NEW_TASK_SHARE_DESTINATION.path);

    const selectReportHandler = (option: Pick<OptionData, 'reportID'>) => {
        HttpUtils.cancelPendingRequests(READ_COMMANDS.SEARCH_FOR_REPORTS);

        if (!option?.reportID) {
            return;
        }

        setShareDestinationValue(option.reportID);
        Navigation.goBack(backPath);
    };

    const {searchTerm, deferredSearchTerm, debouncedSearchTerm, setSearchTerm, availableOptions, areOptionsInitialized, onListEndReached, getReportByID} = useSearchSelector({
        selectionMode: CONST.SEARCH_SELECTOR.SELECTION_MODE_SINGLE,
        searchContext: CONST.SEARCH_SELECTOR.SEARCH_CONTEXT_SHARE_DESTINATION,
        includeUserToInvite: false,
        excludeLogins: CONST.EXPENSIFY_EMAILS_OBJECT,
        shouldInitialize: didScreenTransitionEnd,
        onSingleSelect: selectReportHandler,
    });

    const [reportNameValuePairs] = useOnyx(ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS);

    const filteredReports = reportFilter(availableOptions.recentReports, reportNameValuePairs, getReportByID);
    const filteredOptions = {
        ...availableOptions,
        recentReports: filteredReports ?? [],
    };

    const data =
        filteredOptions.recentReports && filteredOptions.recentReports.length > 0
            ? filteredOptions.recentReports.map((option) => ({
                  ...option,
                  text: option.text ?? '',
                  alternateText: option.alternateText ?? undefined,
                  keyForList: option.keyForList ?? '',
                  isDisabled: option.isDisabled ?? undefined,
                  login: option.login ?? undefined,
              }))
            : [];

    useEffect(() => {
        searchInServer(debouncedSearchTerm);
    }, [debouncedSearchTerm]);

    const textInputOptions = {
        onChangeText: setSearchTerm,
        value: searchTerm,
        headerMessage: getHeaderMessage(translate, filteredOptions.recentReports && filteredOptions.recentReports.length !== 0, false, searchTerm, countryCode, false),
        label: translate('selectionList.nameEmailOrPhoneNumber'),
        hint: isOffline ? `${translate('common.youAppearToBeOffline')} ${translate('search.resultsAreLimited')}` : '',
    };

    return (
        <ScreenWrapper
            includeSafeAreaPaddingBottom={false}
            testID="DynamicTaskShareDestinationSelectorModal"
            onEntryTransitionEnd={() => setDidScreenTransitionEnd(true)}
        >
            <>
                <HeaderWithBackButtonAndTitle
                    title={translate('common.share')}
                    onBackButtonPress={() => Navigation.goBack(backPath)}
                />
                <View style={[styles.flex1, styles.w100, styles.pRelative]}>
                    <SelectionList
                        ListItem={UserListItem}
                        data={areOptionsInitialized ? data : []}
                        onSelectRow={selectReportHandler}
                        textInputOptions={textInputOptions}
                        searchValueForFocusSync={deferredSearchTerm}
                        shouldShowLoadingPlaceholder={areOptionsInitialized && searchTerm.trim() === '' ? false : !didScreenTransitionEnd}
                        isLoadingNewOptions={!!isSearchingForReports}
                        onEndReached={onListEndReached}
                        shouldSingleExecuteRowSelect
                    />
                </View>
            </>
        </ScreenWrapper>
    );
}

export default DynamicTaskShareDestinationSelectorModal;

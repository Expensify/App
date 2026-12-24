import FullPageNotFoundView from '@components/BlockingViews/FullPageNotFoundView';
import FormAlertWithSubmitButton from '@components/FormAlertWithSubmitButton';
import HeaderWithBackButtonAndTitle from '@components/Header/composed/HeaderWithBackButtonAndTitle';
import ScreenWrapper from '@components/ScreenWrapper';
import InviteMemberListItem from '@components/SelectionList/ListItem/InviteMemberListItem';
import SelectionListWithSections from '@components/SelectionList/SelectionListWithSections';
import type {Section} from '@components/SelectionList/SelectionListWithSections/types';
import type {WithNavigationTransitionEndProps} from '@components/withNavigationTransitionEnd';
import withNavigationTransitionEnd from '@components/withNavigationTransitionEnd';

import useDynamicBackPath from '@hooks/useDynamicBackPath';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import {useAllPersonalDetails, usePersonalDetailsByIDs} from '@hooks/usePersonalDetails';
import usePersonalDetailSearchSelector from '@hooks/usePersonalDetailSearchSelector';
import usePolicy from '@hooks/usePolicy';
import useReportIsArchived from '@hooks/useReportIsArchived';
import useThemeStyles from '@hooks/useThemeStyles';

import {inviteToGroupChat, searchUserInServer} from '@libs/actions/Report';
import {clearUserSearchPhrase, updateUserSearchPhrase} from '@libs/actions/RoomMembersUserSearchPhrase';
import {canUseTouchScreen} from '@libs/DeviceCapabilities';
import getPlatform from '@libs/getPlatform';
import {appendCountryCode} from '@libs/LoginUtils';
import Navigation from '@libs/Navigation/Navigation';
import {getHeaderMessage} from '@libs/PersonalDetailOptionsListUtils';
import type {OptionData} from '@libs/PersonalDetailOptionsListUtils';
import {addSMSDomainIfPhoneNumber, parsePhoneNumber} from '@libs/PhoneNumber';
import {getGroupChatName} from '@libs/ReportNameUtils';
import {canInviteMembersToReport, getParticipantsAccountIDsForDisplay, getPendingDeleteMemberAccountIDs} from '@libs/ReportUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import {DYNAMIC_ROUTES} from '@src/ROUTES';
import {newAccountIDsAndLoginsSelector, personalDetailsLoginsSelector} from '@src/selectors/PersonalDetails';
import {accountIDSelector} from '@src/selectors/Session';
import type {InvitedEmailsToAccountIDs} from '@src/types/onyx';
import getEmptyArray from '@src/types/utils/getEmptyArray';

import {pendingChatMembersSelector} from '@selectors/ReportMetaData';
import React, {useEffect, useState} from 'react';

import type {WithReportOrNotFoundProps} from './inbox/report/withReportOrNotFound';

import withReportOrNotFound from './inbox/report/withReportOrNotFound';

type DynamicReportParticipantsInvitePageProps = WithReportOrNotFoundProps & WithNavigationTransitionEndProps;

type Sections = Array<Section<OptionData>>;

function DynamicReportParticipantsInvitePage({report}: DynamicReportParticipantsInvitePageProps) {
    const styles = useThemeStyles();
    const {translate, formatPhoneNumber} = useLocalize();
    const [countryCode = CONST.DEFAULT_COUNTRY_CODE] = useOnyx(ONYXKEYS.COUNTRY_CODE);
    const [reportMetadata] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_METADATA}${report?.reportID}`, {selector: pendingChatMembersSelector});
    const participantAccountIDs = getParticipantsAccountIDsForDisplay(report, reportMetadata, false, true);
    const [participantLogins = getEmptyArray<string>()] = usePersonalDetailsByIDs(participantAccountIDs, personalDetailsLoginsSelector(participantAccountIDs));
    const pendingDeleteMemberAccountIDs = getPendingDeleteMemberAccountIDs(reportMetadata?.pendingChatMembers);
    const [didScreenTransitionEnd, setDidScreenTransitionEnd] = useState(false);
    const backPath = useDynamicBackPath(DYNAMIC_ROUTES.REPORT_PARTICIPANTS_INVITE.path);
    const [currentUserAccountID] = useOnyx(ONYXKEYS.SESSION, {selector: accountIDSelector});
    const policy = usePolicy(report?.policyID);
    const isReportArchived = useReportIsArchived(report?.reportID);
    const canInviteMembers = canInviteMembersToReport(report, policy, isReportArchived, currentUserAccountID);

    // Any existing participants and Expensify emails should not be eligible for invitation
    const excludedUsers: Record<string, boolean> = {
        ...CONST.EXPENSIFY_EMAILS_OBJECT,
    };
    for (const login of participantLogins) {
        excludedUsers[login] = true;
    }

    const {searchTerm, deferredSearchTerm, debouncedSearchTerm, setSearchTerm, availableOptions, selectedOptions, toggleSelection, areOptionsInitialized} = usePersonalDetailSearchSelector({
        selectionMode: CONST.SEARCH_SELECTOR.SELECTION_MODE_MULTI,
        includeUserToInvite: true,
        excludeLogins: excludedUsers,
        includeRecentReports: true,
        shouldInitialize: didScreenTransitionEnd,
    });

    useEffect(() => {
        updateUserSearchPhrase(debouncedSearchTerm);
        searchUserInServer(debouncedSearchTerm);
    }, [debouncedSearchTerm]);

    const sections: Sections = [];
    if (areOptionsInitialized) {
        // Selected options section
        if (availableOptions.selectedOptions.length > 0) {
            sections.push({
                title: undefined,
                data: availableOptions.selectedOptions,
                sectionIndex: 0,
            });
        }

        // Recent reports section
        if (availableOptions.recentOptions.length > 0) {
            sections.push({
                title: translate('common.recents'),
                data: availableOptions.recentOptions,
                sectionIndex: 1,
            });
        }

        // Contacts section
        if (availableOptions.personalDetails.length > 0) {
            sections.push({
                title: translate('common.contacts'),
                data: availableOptions.personalDetails,
                sectionIndex: 2,
            });
        }

        // User to invite section
        if (availableOptions.userToInvite) {
            sections.push({
                title: undefined,
                data: [availableOptions.userToInvite],
                sectionIndex: 3,
            });
        }
    }

    const handleToggleSelection = (option: OptionData) => {
        toggleSelection(option);
    };

    const reportName = getGroupChatName(formatPhoneNumber, translate, undefined, true, report, pendingDeleteMemberAccountIDs);

    const goBack = () => {
        Navigation.goBack(backPath);
    };

    const invitedEmailsToAccountIDs: InvitedEmailsToAccountIDs = selectedOptions.reduce((acc, curr) => {
        const login = curr.login ?? '';
        const accountID = curr.accountID;
        acc[login] = accountID;
        return acc;
    }, {} as InvitedEmailsToAccountIDs);
    const [newAccountIDsAndLogins] = useAllPersonalDetails(newAccountIDsAndLoginsSelector(invitedEmailsToAccountIDs));

    const inviteUsers = () => {
        if (selectedOptions.length === 0) {
            return;
        }
        inviteToGroupChat(report, invitedEmailsToAccountIDs, newAccountIDsAndLogins?.newAccountIDs ?? [], newAccountIDsAndLogins?.newLogins ?? [], formatPhoneNumber);
        goBack();
    };

    const getHeaderMessageText = () => {
        if (sections.length > 0) {
            return '';
        }
        const processedLogin = deferredSearchTerm.trim().toLowerCase();
        if (CONST.EXPENSIFY_EMAILS_OBJECT[processedLogin]) {
            return translate('messages.errorMessageInvalidEmail');
        }
        if (
            excludedUsers[
                parsePhoneNumber(appendCountryCode(processedLogin, countryCode)).possible ? addSMSDomainIfPhoneNumber(appendCountryCode(processedLogin, countryCode)) : processedLogin
            ]
        ) {
            return translate('messages.userIsAlreadyMember', processedLogin, reportName ?? '');
        }
        return getHeaderMessage(translate, processedLogin, countryCode);
    };

    const footerContent = (
        <FormAlertWithSubmitButton
            sentryLabel={CONST.SENTRY_LABEL.REPORT.PARTICIPANTS_INVITE_SUBMIT_BUTTON}
            isDisabled={!selectedOptions.length}
            buttonText={translate('common.invite')}
            onSubmit={() => {
                clearUserSearchPhrase();
                inviteUsers();
            }}
            containerStyles={[styles.flexReset, styles.flexGrow0, styles.flexShrink0, styles.flexBasisAuto]}
            enabledWhenOffline
        />
    );

    const textInputOptions = {
        label: translate('selectionList.nameEmailOrPhoneNumber'),
        value: searchTerm,
        onChangeText: setSearchTerm,
        headerMessage: getHeaderMessageText(),
    };

    return (
        <ScreenWrapper
            shouldEnableMaxHeight
            testID="DynamicReportParticipantsInvitePage"
            onEntryTransitionEnd={() => setDidScreenTransitionEnd(true)}
        >
            <FullPageNotFoundView
                shouldShow={!canInviteMembers}
                onBackButtonPress={goBack}
            >
                <HeaderWithBackButtonAndTitle
                    title={translate('workspace.invite.members')}
                    subtitle={reportName}
                    onBackButtonPress={goBack}
                />

                <SelectionListWithSections
                    canSelectMultiple
                    sections={sections}
                    onSelectRow={handleToggleSelection}
                    ListItem={InviteMemberListItem}
                    confirmButtonOptions={{
                        onConfirm: inviteUsers,
                        isFooterConfirmEnabled: selectedOptions.length > 0,
                        isFooterConfirmEnterKeyEnabled: getPlatform() !== CONST.PLATFORM.ANDROID,
                    }}
                    shouldShowTextInput
                    textInputOptions={textInputOptions}
                    searchValueForFocusSync={deferredSearchTerm}
                    shouldPreventDefaultFocusOnSelectRow={!canUseTouchScreen()}
                    shouldShowLoadingPlaceholder={!areOptionsInitialized || !didScreenTransitionEnd}
                    footerContent={footerContent}
                />
            </FullPageNotFoundView>
        </ScreenWrapper>
    );
}

export default withNavigationTransitionEnd(withReportOrNotFound()(DynamicReportParticipantsInvitePage));

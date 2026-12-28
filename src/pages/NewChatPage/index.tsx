import Button from '@components/Button';
import MenuItemNavigation from '@components/MenuItem/presets/MenuItemNavigation';
import {usePersonalDetails} from '@components/OnyxListItemProvider';
import ReferralProgramCTA from '@components/ReferralProgramCTA';
import ScreenWrapper from '@components/ScreenWrapper';
import ListSelectionButton from '@components/SelectionList/components/ListSelectionButton';
import BareUserListItem from '@components/SelectionList/ListItem/BareUserListItem';
import SelectionListWithSections from '@components/SelectionList/SelectionListWithSections';
import type {Section} from '@components/SelectionList/SelectionListWithSections/types';
import type {ListItem, SelectionListWithSectionsHandle} from '@components/SelectionList/types';

import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useDismissedReferralBanners from '@hooks/useDismissedReferralBanners';
import useHeaderAreaHeight from '@hooks/useHeaderAreaHeight';
import useIsSupportalSession from '@hooks/useIsSupportalSession';
import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';
import {useGetPersonalDetailsByLogin} from '@hooks/usePersonalDetailByLogin';
import useSearchSelector from '@hooks/useSearchSelector';
import useSingleExecution from '@hooks/useSingleExecution';
import useThemeStyles from '@hooks/useThemeStyles';

import {navigateToAndOpenReport, searchInServer, setGroupDraft} from '@libs/actions/Report';
import {canUseTouchScreen} from '@libs/DeviceCapabilities';
import getIsNarrowLayout from '@libs/getIsNarrowLayout';
import Log from '@libs/Log';
import getFocusedLeafScreenName from '@libs/Navigation/helpers/getFocusedLeafScreenName';
import getTopmostFullScreenRoute from '@libs/Navigation/helpers/getTopmostFullScreenRoute';
import Navigation from '@libs/Navigation/Navigation';
import {getHeaderMessage} from '@libs/OptionsListUtils';
import {doesPersonalDetailMatchSearchTerm} from '@libs/OptionsListUtils/searchMatchUtils';
import type {OptionWithKey} from '@libs/OptionsListUtils/types';
import ReportActionComposeFocusManager from '@libs/ReportActionComposeFocusManager';
import type {OptionData} from '@libs/ReportUtils';
import {expensifyLoginsSelector} from '@libs/UserUtils';

import variables from '@styles/variables';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import SCREENS from '@src/SCREENS';
import type {SelectedParticipant} from '@src/types/onyx/NewGroupChatDraft';
import getEmptyArray from '@src/types/utils/getEmptyArray';
import KeyboardUtils from '@src/utils/keyboard';

import type {Ref} from 'react';

import {useFocusEffect} from '@react-navigation/native';
import {guidedSetupAndTourStatusSelector} from '@selectors/Onboarding';
import reject from 'lodash/reject';
import React, {startTransition, useEffect, useImperativeHandle, useRef, useState} from 'react';
import {Keyboard} from 'react-native';

import AddToGroupButton from './AddToGroupButton';
import useGroupChatDraftParticipantSync from './useGroupChatDraftParticipantSync';

const excludedGroupEmails = new Set<string>(CONST.EXPENSIFY_EMAILS.filter((value) => value !== CONST.EMAIL.CONCIERGE));

function isSameSelectedOption(selectedOption: OptionData, option: ListItem & Partial<OptionData>): boolean {
    if (selectedOption.login || option.login) {
        return selectedOption.login === option.login;
    }
    if (selectedOption.accountID || option.accountID) {
        return selectedOption.accountID === option.accountID;
    }
    return !!selectedOption.reportID && selectedOption.reportID === option.reportID;
}

type NewChatPageRef = {
    focus?: () => void;
};

type NewChatPageProps = {
    ref?: Ref<NewChatPageRef>;
};

function NewChatPage({ref}: NewChatPageProps) {
    const {translate} = useLocalize();
    const {isOffline} = useNetwork();
    const styles = useThemeStyles();
    const personalData = useCurrentUserPersonalDetails();
    const currentUserAccountID = personalData.accountID;
    const currentUserEmail = personalData.email ?? '';
    const headerAreaHeight = useHeaderAreaHeight();
    const [countryCode = CONST.DEFAULT_COUNTRY_CODE] = useOnyx(ONYXKEYS.COUNTRY_CODE);
    const [isSearchingForReports] = useOnyx(ONYXKEYS.RAM_ONLY_IS_SEARCHING_FOR_REPORTS);
    const [introSelected] = useOnyx(ONYXKEYS.NVP_INTRO_SELECTED);
    const [conciergeReportID] = useOnyx(ONYXKEYS.CONCIERGE_REPORT_ID);
    const [conciergeChat] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${conciergeReportID}`);
    const [guidedSetupAndTourStatus] = useOnyx(ONYXKEYS.NVP_ONBOARDING, {selector: guidedSetupAndTourStatusSelector});
    const [loginList] = useOnyx(ONYXKEYS.LOGINS, {selector: expensifyLoginsSelector});
    const selectionListRef = useRef<SelectionListWithSectionsHandle | null>(null);
    const allPersonalDetails = usePersonalDetails();
    const getPersonalDetailsByLogin = useGetPersonalDetailsByLogin();
    const {singleExecution} = useSingleExecution();
    const isSupportalSession = useIsSupportalSession();
    const icons = useMemoizedLazyExpensifyIcons(['UserPlus']);

    const focusTimeoutRef = useRef<NodeJS.Timeout | null>(null);
    const [didScreenTransitionEnd, setDidScreenTransitionEnd] = useState(false);

    useImperativeHandle(ref, () => ({
        focus: selectionListRef.current?.focusTextInput,
    }));

    // Builds the draft participants (selection plus the current user as creator). Empty when the current user isn't loaded yet.
    const buildDraftParticipants = (options: OptionData[]): SelectedParticipant[] => {
        if (!personalData?.login || !personalData?.accountID) {
            return [];
        }
        return [
            ...options.map((option) => ({
                login: option.login,
                accountID: option.accountID ?? CONST.DEFAULT_NUMBER_ID,
            })),
            {
                login: personalData.login,
                accountID: personalData.accountID,
            },
        ];
    };

    // Persist the selection to the group chat draft so an in-progress group survives navigation/reload.
    const updateGroupDraft = (newSelectedOptions: OptionData[]) => {
        const participants = buildDraftParticipants(newSelectedOptions);
        if (!participants.length) {
            return;
        }
        setGroupDraft({participants});
    };

    const {searchTerm, debouncedSearchTerm, setSearchTerm, availableOptions, selectedOptions, setSelectedOptions, areOptionsInitialized, onListEndReached, contactState} = useSearchSelector({
        selectionMode: CONST.SEARCH_SELECTOR.SELECTION_MODE_MULTI,
        searchContext: CONST.SEARCH_SELECTOR.SEARCH_CONTEXT_GENERAL,
        includeUserToInvite: true,
        includeSelfDM: true,
        maxRecentReportsToShow: CONST.IOU.MAX_RECENT_REPORTS_TO_SHOW,
        enablePhoneContacts: true,
        // Keep selected options in place (marked with isSelected) so they stay put when toggled instead of jumping to a separate section.
        shouldKeepSelectedInAvailableOptions: true,
        shouldInitialize: didScreenTransitionEnd,
        onSelectionChange: updateGroupDraft,
        getValidOptionsConfig: {
            includeP2P: true,
            shouldAlwaysIncludeDM: true,
        },
    });

    useGroupChatDraftParticipantSync(areOptionsInitialized, allPersonalDetails, loginList, currentUserEmail, currentUserAccountID, translate, selectedOptions, setSelectedOptions);

    // Keep the latest selection in a ref so fast toggles build on it while the deferred state update catches up.
    const latestSelectedOptionsRef = useRef(selectedOptions);
    useEffect(() => {
        latestSelectedOptionsRef.current = selectedOptions;
    }, [selectedOptions]);

    useFocusEffect(() => {
        focusTimeoutRef.current = setTimeout(() => {
            setDidScreenTransitionEnd(true);
        }, CONST.ANIMATED_TRANSITION);

        return () => focusTimeoutRef.current && clearTimeout(focusTimeoutRef.current);
    });

    useEffect(() => {
        if (!debouncedSearchTerm.length) {
            return;
        }

        searchInServer(debouncedSearchTerm);
    }, [debouncedSearchTerm]);

    const {userToInvite, personalDetails, recentReports} = availableOptions;

    const cleanSearchTerm = debouncedSearchTerm.trim().toLowerCase();
    const headerMessage = getHeaderMessage(
        translate,
        personalDetails.length + recentReports.length !== 0,
        !!userToInvite,
        debouncedSearchTerm.trim(),
        countryCode,
        selectedOptions.some((participant) => doesPersonalDetailMatchSearchTerm(participant, currentUserAccountID, cleanSearchTerm, translate)),
    );

    // Selected rows are marked in place by the hook (isSelected), so the checkmark stays with the row instead of jumping to the top.
    // In group selection mode the self DM stays visible (so the list doesn't shift and jump the scroll position) but is made non-selectable.
    const recentReportsData = selectedOptions.length ? recentReports.map((option) => (option.isSelfDM ? {...option, isDisabled: true} : option)) : recentReports;

    const sections: Array<Section<OptionWithKey>> = [];

    // Existing selected users are already marked in place within Recents/Contacts (and remain reachable in the paginated list),
    // so they don't need a separate row here. A selected non-existing user (an invited contact created from the search term)
    // has no row in recents/contacts and disappears once the search input is cleared, so surface only those in a top section
    // to keep them visible and easy to deselect. The one already shown as the current invite row is excluded to avoid a duplicate.
    const selectedSection = selectedOptions.filter(
        (option) =>
            !!option.isOptimisticAccount &&
            !(userToInvite && option.login === userToInvite.login) &&
            doesPersonalDetailMatchSearchTerm(option, currentUserAccountID, cleanSearchTerm, translate),
    );

    if (selectedSection.length) {
        sections.push({
            title: undefined,
            data: selectedSection,
            sectionIndex: 0,
        });
    }

    sections.push({
        title: translate('common.recents'),
        data: recentReportsData,
        sectionIndex: 1,
    });

    sections.push({
        title: translate('common.contacts'),
        data: personalDetails,
        sectionIndex: 2,
    });

    if (userToInvite) {
        sections.push({
            title: undefined,
            data: [userToInvite],
            sectionIndex: 3,
        });
    }

    /**
     * Removes a selected option from list if already selected. If not already selected add this option to the list.
     */
    const toggleOption = (option: ListItem & Partial<OptionData>) => {
        const currentSelectedOptions = latestSelectedOptionsRef.current;
        const isOptionInList = currentSelectedOptions.some((selectedOption) => isSameSelectedOption(selectedOption, option));
        const shouldRemoveOption = !!option.isSelected && isOptionInList;

        let newSelectedOptions: OptionData[];

        if (shouldRemoveOption) {
            newSelectedOptions = reject(currentSelectedOptions, (selectedOption) => isSameSelectedOption(selectedOption, option));
        } else if (isOptionInList) {
            newSelectedOptions = currentSelectedOptions;
        } else {
            // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion
            newSelectedOptions = [...currentSelectedOptions, {...option, isSelected: true, reportID: option.reportID, keyForList: `${option.keyForList ?? option.reportID}`} as OptionData];
        }

        latestSelectedOptionsRef.current = newSelectedOptions;

        selectionListRef.current?.clearInputAfterSelect();
        if (!canUseTouchScreen()) {
            selectionListRef.current?.focusTextInput();
        }

        // Defer the heavy list re-render so the tapped checkbox paints first.
        startTransition(() => {
            setSelectedOptions(newSelectedOptions);
            updateGroupDraft(newSelectedOptions);
        });
    };

    /**
     * If there are selected options already then it will toggle the option otherwise
     * creates a new 1:1 chat with the option and the current user,
     * or navigates to the existing chat if one with those participants already exists.
     */
    const selectOption = (option?: OptionWithKey) => {
        const latestSelectedOptions = latestSelectedOptionsRef.current;

        // Picking a destination hands composer focus to the main pane. A chat that is already open there mounts no composer to
        // release the Side Panel's claim, so without this the Side Panel wins the refocus that follows the dismiss.
        ReportActionComposeFocusManager.sidePanelComposerRef.current = null;

        // From the Inbox list, open the conversation while the picker closes.
        // Keep the existing stack over an open chat and let touch keyboards dismiss normally.
        if (
            option?.reportID &&
            !latestSelectedOptions.length &&
            !canUseTouchScreen() &&
            getIsNarrowLayout() &&
            getFocusedLeafScreenName(getTopmostFullScreenRoute()?.state) === SCREENS.INBOX
        ) {
            Navigation.dismissModal();
            Navigation.navigate(ROUTES.REPORT_WITH_ID.getRoute(option.reportID));
            return;
        }

        if (option?.isSelfDM) {
            // Keep the self DM inert while a group selection is pending.
            if (latestSelectedOptions.length > 0) {
                return;
            }
            if (!option.reportID) {
                Navigation.dismissModal();
                return;
            }
            Navigation.dismissModalWithReport({reportID: option.reportID});
            return;
        }

        if (latestSelectedOptions.length && option) {
            // Prevent excluded emails from being added to groups
            if (option?.login && excludedGroupEmails.has(option.login)) {
                return;
            }
            toggleOption(option);
            return;
        }

        if (option?.reportID) {
            Navigation.dismissModal({
                afterTransition: () => {
                    Navigation.navigate(ROUTES.REPORT_WITH_ID.getRoute(option?.reportID));
                },
            });
            return;
        }

        let participant: OptionWithKey | undefined;
        if (option?.login) {
            participant = option;
        } else if (latestSelectedOptions.length === 1) {
            participant = latestSelectedOptions.at(0);
        }
        const login = participant?.login;
        if (!login) {
            Log.warn('Tried to create chat with empty login');
            return;
        }
        KeyboardUtils.dismiss().then(() => {
            singleExecution(() =>
                navigateToAndOpenReport({
                    login,
                    personalDetailsByLogin: getPersonalDetailsByLogin(),
                    personalDetails: allPersonalDetails,
                    currentUserAccountID,
                    introSelected,
                    isSelfTourViewed: guidedSetupAndTourStatus?.isSelfTourViewed,
                    hasCompletedGuidedSetupFlow: guidedSetupAndTourStatus?.hasCompletedGuidedSetupFlow,
                    conciergeChat,
                    isSupportalSession,
                }),
            )();
        });
    };

    const getRowActionElement = (item: OptionWithKey) => {
        if (item.isSelfDM) {
            return undefined;
        }

        if (item.isSelected) {
            return (
                <ListSelectionButton
                    role={CONST.ROLE.CHECKBOX}
                    item={item}
                    onSelectRow={toggleOption}
                    disabled={!!item.isDisabled}
                    accessibilityLabel={item.text ? translate('selectionList.userSelected', item.text) : ''}
                    style={styles.ml5}
                    shouldUseOptimisticSelection
                />
            );
        }

        // "Add to group" only makes sense for eligible (login-bearing, non-excluded) users
        if (!item.login || excludedGroupEmails.has(item.login)) {
            return undefined;
        }

        return (
            <AddToGroupButton
                item={item}
                onPress={toggleOption}
            />
        );
    };

    const sectionsWithRowActions = sections.map((section) => ({
        ...section,
        data: section.data.map((option) => ({...option, actionElement: getRowActionElement(option)})),
    }));

    const createGroup = () => {
        const latestSelectedOptions = latestSelectedOptionsRef.current;
        if (latestSelectedOptions.length === 0) {
            return;
        }
        const participants = buildDraftParticipants(latestSelectedOptions);
        if (!participants.length) {
            return;
        }
        setGroupDraft({participants});
        Keyboard.dismiss();
        Navigation.navigate(ROUTES.NEW_CHAT_CONFIRM);
    };
    const {isDismissed} = useDismissedReferralBanners({referralContentType: CONST.REFERRAL_PROGRAM.CONTENT_TYPES.START_CHAT});

    const footerContent = (!isDismissed || selectedOptions.length > 0) && (
        <>
            <ReferralProgramCTA
                referralContentType={CONST.REFERRAL_PROGRAM.CONTENT_TYPES.START_CHAT}
                style={selectedOptions.length ? styles.mb5 : undefined}
            />

            {!!selectedOptions.length && (
                <Button
                    sentryLabel={CONST.SENTRY_LABEL.NEW_CHAT.NEXT_BUTTON}
                    variant={CONST.BUTTON_VARIANT.SUCCESS}
                    size={CONST.BUTTON_SIZE.LARGE}
                    onPress={createGroup}
                >
                    <Button.KeyboardShortcut />
                    <Button.Text>{translate('common.next')}</Button.Text>
                </Button>
            )}
        </>
    );

    // Device contacts can't be imported in bulk on Android, so let the user pick one with the system picker
    const importContactsButton = contactState?.pickContact ? (
        <MenuItemNavigation
            title={translate('contact.importContacts')}
            icon={icons.UserPlus}
            onPress={contactState.pickContact}
            sentryLabel={CONST.SENTRY_LABEL.NEW_CHAT.IMPORT_CONTACTS_ITEM}
        />
    ) : null;

    const textInputOptions = {
        label: translate('selectionList.nameEmailOrPhoneNumber'),
        hint: isOffline ? `${translate('common.youAppearToBeOffline')} ${translate('search.resultsAreLimited')}` : '',
        value: searchTerm,
        onChangeText: setSearchTerm,
        headerMessage,
        disableAutoFocus: true,
        shouldInterceptSwipe: true,
    };

    return (
        <ScreenWrapper
            enableEdgeToEdgeBottomSafeAreaPadding
            includePaddingTop={false}
            shouldEnablePickerAvoiding={false}
            disableOfflineIndicatorSafeAreaPadding
            shouldShowOfflineIndicator={false}
            keyboardVerticalOffset={headerAreaHeight + variables.tabSelectorButtonHeight + variables.tabSelectorButtonPadding}
            // Disable the focus trap of this page to activate the parent focus trap in `NewChatSelectorPage`.
            focusTrapSettings={{active: false}}
            testID="NewChatPage"
        >
            <SelectionListWithSections<OptionWithKey>
                ref={selectionListRef}
                ListItem={BareUserListItem}
                sections={areOptionsInitialized ? sectionsWithRowActions : getEmptyArray<Section<OptionWithKey>>()}
                onSelectRow={selectOption}
                shouldShowTextInput
                textInputOptions={textInputOptions}
                customListHeaderContent={importContactsButton}
                canSelectMultiple
                shouldPreventAutoScrollOnSelect
                shouldClearInputOnSelect={false}
                shouldUpdateFocusedIndex
                shouldSingleExecuteRowSelect
                confirmButtonOptions={{
                    onConfirm: () => (latestSelectedOptionsRef.current.length > 0 ? createGroup() : selectOption()),
                    onConfirmFocusedOption: (option) => (latestSelectedOptionsRef.current.length > 0 ? createGroup() : selectOption(option)),
                    isFooterConfirmEnabled: selectedOptions.length > 0,
                }}
                footerContent={footerContent}
                shouldShowLoadingPlaceholder={!areOptionsInitialized}
                shouldPreventDefaultFocusOnSelectRow={!canUseTouchScreen()}
                isLoadingNewOptions={!!isSearchingForReports}
                onEndReached={onListEndReached}
                onEndReachedThreshold={0.75}
                disableMaintainingScrollPosition
                addBottomSafeAreaPadding
            />
        </ScreenWrapper>
    );
}

export default NewChatPage;

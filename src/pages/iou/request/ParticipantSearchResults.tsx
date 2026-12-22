import EmptySelectionListContent from '@components/EmptySelectionListContent';
import MenuItemNavigation from '@components/MenuItem/presets/MenuItemNavigation';
import {usePersonalDetails} from '@components/OnyxListItemProvider';
import ScreenWrapperStatusContext from '@components/ScreenWrapper/ScreenWrapperStatusContext';
import SelectionListWithSections from '@components/SelectionList/SelectionListWithSections';
import type {Section, SelectionListWithSectionsHandle} from '@components/SelectionList/SelectionListWithSections/types';

import useContactPermissionModal from '@hooks/useContactPermissionModal';
import {useCurrencyListActions} from '@hooks/useCurrencyList';
import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useDismissedReferralBanners from '@hooks/useDismissedReferralBanners';
import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';
import usePreferredPolicy from '@hooks/usePreferredPolicy';
import usePrivateIsArchivedMap from '@hooks/usePrivateIsArchivedMap';
import useReportAttributes from '@hooks/useReportAttributes';
import useScreenWrapperTransitionStatus from '@hooks/useScreenWrapperTransitionStatus';
import useSearchSelector from '@hooks/useSearchSelector';
import useSelectedExpenseReports from '@hooks/useSelectedExpenseReports';
import useUserToInviteReports from '@hooks/useUserToInviteReports';

import {canUseTouchScreen} from '@libs/DeviceCapabilities';
import goToSettings from '@libs/goToSettings';
import {isMovingTransactionFromTrackExpense} from '@libs/IOUUtils';
import isTeachersUnitePolicyID from '@libs/isTeachersUnitePolicyID';
import Navigation from '@libs/Navigation/Navigation';
import {formatSelectedParticipantsFromSearchTerm, getHeaderMessage, getParticipantsOption, getPolicyExpenseReportOption, isCurrentUser} from '@libs/OptionsListUtils';
import type {Option} from '@libs/OptionsListUtils';
import {doesPersonalDetailMatchSearchTerm} from '@libs/OptionsListUtils/searchMatchUtils';
import type {OptionWithKey} from '@libs/OptionsListUtils/types';
import {getActiveAdminWorkspaces, isGroupPolicy as isGroupPolicyUtil} from '@libs/PolicyUtils';
import type {OptionData} from '@libs/ReportUtils';
import {getReportOrDraftReport, isInvoiceRoom} from '@libs/ReportUtils';
import {shouldRestrictUserBillableActions} from '@libs/SubscriptionUtils';
import {expensifyLoginsSelector} from '@libs/UserUtils';

import {getInvoicePrimaryWorkspace} from '@userActions/Policy/Policy';
import {searchUserInServer} from '@userActions/Report';

import type {IOUAction, IOUType} from '@src/CONST';
import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type {Policy} from '@src/types/onyx';
import type {Participant} from '@src/types/onyx/IOU';
import {isEmptyObject} from '@src/types/utils/EmptyObject';

import type {Ref} from 'react';
import type {OnyxEntry} from 'react-native-onyx';

import lodashPick from 'lodash/pick';
import React, {useContext, useEffect} from 'react';
import Onyx from 'react-native-onyx';
import {RESULTS} from 'react-native-permissions';

import ImportContactButton from './ImportContactButton';
import ParticipantPickerListItem from './ParticipantPickerListItem';
import ParticipantSelectorFooter from './ParticipantSelectorFooter';

const sanitizedSelectedParticipant = (option: Option | OptionData, iouType: IOUType) => ({
    ...lodashPick(option, 'accountID', 'login', 'isPolicyExpenseChat', 'reportID', 'searchText', 'policyID', 'isSelfDM', 'text', 'phoneNumber', 'displayName'),
    // A report-less Contacts option carries an empty-string reportID. Normalize it to undefined so downstream
    // readers that rely on `!== undefined`/`??` (e.g. initiallySelectedReportID guard, useParticipantSubmission ref)
    // don't treat the empty string as a real reportID, which would produce a spurious checkmark and an invalid route.
    reportID: option.reportID ? option.reportID : undefined,
    selected: true,
    iouType,
});

type ParticipantSearchResultsProps = {
    /** The type of IOU report */
    iouType: IOUType;

    /** The IOU action (create, submit, share, categorize, etc.) */
    action: IOUAction;

    participants: Participant[] | typeof CONST.EMPTY_ARRAY;
    isWorkspacesOnly: boolean;

    /** Whether owned workspace chats should be left out of the list */
    shouldExcludeWorkspaces?: boolean;

    /** Whether this is a per diem expense request */
    isPerDiemRequest: boolean;

    /** Whether this is a time expense request */
    isTimeRequest: boolean;

    /** Whether the platform is native (iOS/Android) */
    isNative: boolean;

    isTransactionFromCreditCardImport: boolean;

    /** Whether to exclude P2P recipients (and the invite-by-email option) from the list. Used for negative amounts, which P2P chats don't support. */
    shouldExcludeP2P?: boolean;

    /** Forwarded ref for the SelectionList — used by the parent's useImperativeHandle */
    selectionListRef: Ref<SelectionListWithSectionsHandle | null>;

    textInputAutoFocus: boolean;

    /** Setter to toggle textInputAutoFocus from the contact permission flow */
    setTextInputAutoFocus: (value: boolean) => void;

    /** Callback to propagate selected participants to the parent flow. selectedPolicy is the chosen workspace's policy. */
    onParticipantsAdded: (value: Participant[], selectedPolicy?: OnyxEntry<Policy>) => void;

    /** Callback to advance the parent flow */
    onFinish: (value?: string, participants?: Participant[]) => void;

    /** Report ID of a pre-selected participant whose selection state can't be derived from the participants array (e.g. self DM with accountID 0) */
    initiallySelectedReportID?: string;

    /** Account ID used to identify a P2P destination when its optimistic report is not present in the picker data. */
    initiallySelectedParticipantAccountID?: number;

    /** Whether to find the participant matching initiallySelectedReportID and move it to the top of the list */
    shouldMoveSelectedToTop?: boolean;

    /**
     * Called before committing a participant/workspace selection.
     * Return true to block the selection (e.g. manual/odometer distance into a commuter-exclusion workspace).
     */
    shouldBlockParticipantSelection?: (policyID?: string) => boolean;

    /** Whether the import contacts prompt may be shown when the picker opens */
    shouldShowContactImportPrompt?: boolean;

    /** Whether to hold off focusing the search input, e.g. while the share flow is still checking the shared file */
    shouldDeferTextInputAutoFocus?: boolean;
};

function ParticipantSearchResults({
    iouType,
    action,
    participants,
    isWorkspacesOnly,
    shouldExcludeWorkspaces = false,
    isPerDiemRequest,
    isTimeRequest,
    isNative,
    isTransactionFromCreditCardImport,
    shouldExcludeP2P = false,
    selectionListRef,
    textInputAutoFocus,
    setTextInputAutoFocus,
    onParticipantsAdded,
    onFinish,
    initiallySelectedReportID,
    initiallySelectedParticipantAccountID,
    shouldMoveSelectedToTop = false,
    shouldBlockParticipantSelection,
    shouldShowContactImportPrompt = true,
    shouldDeferTextInputAutoFocus = false,
}: ParticipantSearchResultsProps) {
    const getParticipantOptionKey = (option: Partial<Participant>) => option.reportID ?? option.accountID?.toString() ?? option.login ?? option.phoneNumber ?? '';
    const isIOUSplit = iouType === CONST.IOU.TYPE.SPLIT;
    const isCategorizeOrShareAction = action === CONST.IOU.ACTION.CATEGORIZE || action === CONST.IOU.ACTION.SHARE;
    const isAllowedToSplit =
        iouType !== CONST.IOU.TYPE.PAY &&
        iouType !== CONST.IOU.TYPE.TRACK &&
        iouType !== CONST.IOU.TYPE.INVOICE &&
        action !== CONST.IOU.ACTION.SHARE &&
        action !== CONST.IOU.ACTION.SUBMIT &&
        action !== CONST.IOU.ACTION.CATEGORIZE;
    const icons = useMemoizedLazyExpensifyIcons(['UserPlus']);
    const {translate, dateFnsLocale, formatPhoneNumber} = useLocalize();
    const {convertToDisplayString} = useCurrencyListActions();
    const {isOffline} = useNetwork();
    const personalDetails = usePersonalDetails();
    const {didScreenTransitionEnd} = useScreenWrapperTransitionStatus();
    const [isSearchingForUsers] = useOnyx(ONYXKEYS.RAM_ONLY_IS_SEARCHING_FOR_USERS);
    const [countryCode = CONST.DEFAULT_COUNTRY_CODE] = useOnyx(ONYXKEYS.COUNTRY_CODE);
    const [loginList] = useOnyx(ONYXKEYS.LOGINS, {selector: expensifyLoginsSelector});
    const currentUserPersonalDetails = useCurrentUserPersonalDetails();
    const currentUserEmail = currentUserPersonalDetails.email ?? '';
    const currentUserAccountID = currentUserPersonalDetails.accountID;
    const currentUserLogin = currentUserPersonalDetails.login;
    const reportAttributesDerived = useReportAttributes();
    const privateIsArchivedMap = usePrivateIsArchivedMap();

    // When the surrounding ScreenWrapper runs in edge-to-edge mode,
    // it does not apply bottom safe area padding itself, so the fixed footer must consume it. Otherwise the footer
    // (referral banner / Next button) renders behind the system navigation bar.
    const screenWrapperStatusContext = useContext(ScreenWrapperStatusContext);
    const addBottomSafeAreaPadding = !(screenWrapperStatusContext?.isSafeAreaBottomPaddingApplied ?? false);

    // Policy data, owned here and used for getValidOptionsConfig and the billing gate in addParticipant
    const [activePolicyID] = useOnyx(ONYXKEYS.NVP_ACTIVE_POLICY_ID);
    const [allPolicies] = useOnyx(ONYXKEYS.COLLECTION.POLICY);
    const [rules] = useOnyx(ONYXKEYS.COLLECTION.RULE);
    const getReportByID = useSelectedExpenseReports(participants);
    const policy = allPolicies?.[`${ONYXKEYS.COLLECTION.POLICY}${activePolicyID}`];
    const {isRestrictedToPreferredPolicy, preferredPolicyID} = usePreferredPolicy();

    const {isDismissed: isDismissedReferralBanner} = useDismissedReferralBanners({referralContentType: CONST.REFERRAL_PROGRAM.CONTENT_TYPES.SUBMIT_EXPENSE});

    const isGroupPolicy = isGroupPolicyUtil(policy);
    const activeAdminWorkspaces = getActiveAdminWorkspaces(allPolicies, currentUserLogin);
    const canUseWorkspaceChats = iouType === CONST.IOU.TYPE.SUBMIT || iouType === CONST.IOU.TYPE.CREATE || iouType === CONST.IOU.TYPE.SPLIT || iouType === CONST.IOU.TYPE.TRACK;
    const includeOwnedWorkspaceChats = !shouldExcludeWorkspaces && canUseWorkspaceChats;

    const getValidOptionsConfig = {
        selectedOptions: participants,
        excludeLogins: CONST.EXPENSIFY_EMAILS_OBJECT,
        includeOwnedWorkspaceChats,
        excludeWorkspacesWithoutCreateExpensePermission: canUseWorkspaceChats,
        excludeNonAdminWorkspaces: action === CONST.IOU.ACTION.SHARE,
        includeP2P: !isCategorizeOrShareAction && !isPerDiemRequest && !isTimeRequest && !isTransactionFromCreditCardImport && !shouldExcludeP2P,
        includeInvoiceRooms: iouType === CONST.IOU.TYPE.INVOICE,
        action,
        shouldSeparateSelfDMChat: iouType !== CONST.IOU.TYPE.INVOICE,
        shouldSeparateWorkspaceChat: true,
        includeSelfDM: !isMovingTransactionFromTrackExpense(action) && iouType !== CONST.IOU.TYPE.INVOICE,
        isPerDiemRequest,
        isTimeRequest,
        showRBR: false,
        preferPolicyExpenseChat: isGroupPolicy,
        preferRecentExpenseReports: action === CONST.IOU.ACTION.CREATE,
        isRestrictedToPreferredPolicy,
        preferredPolicyID,
        // Only boost the default workspace chat when workspace chats can be shown, so it doesn't take a slot in the recent-reports limit
        activePolicyID: includeOwnedWorkspaceChats ? activePolicyID : undefined,
    };

    /**
     * Adds a single participant to the expense
     */
    const addSingleParticipant = (option: Participant & Option) => {
        const newParticipants: Participant[] = [sanitizedSelectedParticipant(option, iouType)];

        if (iouType === CONST.IOU.TYPE.INVOICE) {
            const policyID = option.item && isInvoiceRoom(option.item) ? option.policyID : getInvoicePrimaryWorkspace(policy, activeAdminWorkspaces)?.id;
            newParticipants.push({
                policyID,
                isSender: true,
                selected: false,
                iouType,
            });
        }

        // Resolve the chosen workspace's policy and pass it up so the confirmation step can reset the rate and category
        // without subscribing to every policy. allPolicies is already loaded on this screen, so this adds no new subscription.
        const selectedPolicy = option.policyID ? allPolicies?.[`${ONYXKEYS.COLLECTION.POLICY}${option.policyID}`] : undefined;
        onParticipantsAdded(newParticipants, selectedPolicy);

        if (!option.isSelfDM) {
            onFinish(undefined, newParticipants);
        }
    };

    const offlineMessage: string = isOffline ? `${translate('common.youAppearToBeOffline')} ${translate('search.resultsAreLimited')}` : '';

    const handleSelectionChange = (options: Array<Participant | OptionData>) => {
        if (!isIOUSplit) {
            return;
        }
        const sanitizedParticipants: Participant[] = options.map((option) => sanitizedSelectedParticipant(option, iouType));
        onParticipantsAdded(sanitizedParticipants);
    };

    const {searchTerm, debouncedSearchTerm, setSearchTerm, availableOptions, selectedOptions, toggleSelection, areOptionsInitialized, onListEndReached, contactState} =
        useSearchSelector<Participant>({
            selectionMode: isIOUSplit ? CONST.SEARCH_SELECTOR.SELECTION_MODE_MULTI : CONST.SEARCH_SELECTOR.SELECTION_MODE_SINGLE,
            searchContext: CONST.SEARCH_SELECTOR.SEARCH_CONTEXT_GENERAL,
            includeUserToInvite: !isCategorizeOrShareAction && !isPerDiemRequest && !isTimeRequest && !isTransactionFromCreditCardImport && !shouldExcludeP2P,
            excludeLogins: CONST.EXPENSIFY_EMAILS_OBJECT,
            includeRecentReports: true,
            maxRecentReportsToShow: CONST.IOU.MAX_RECENT_REPORTS_TO_SHOW,
            getValidOptionsConfig,
            shouldInitialize: didScreenTransitionEnd,
            enablePhoneContacts: isNative,
            initialSelected: participants,
            onSelectionChange: handleSelectionChange,
            onSingleSelect: (option: Participant | OptionData) => {
                if (isIOUSplit) {
                    return;
                }
                addSingleParticipant(option);
            },
        });

    const cleanSearchTerm = debouncedSearchTerm.trim().toLowerCase();

    const {userToInviteExpenseReport} = useUserToInviteReports(availableOptions?.userToInvite);
    const userToInviteExpenseReportPolicy = allPolicies?.[`${ONYXKEYS.COLLECTION.POLICY}${userToInviteExpenseReport?.policyID}`];

    useEffect(() => {
        searchUserInServer(debouncedSearchTerm.trim());
    }, [debouncedSearchTerm]);

    const hasListOptions = (availableOptions.personalDetails?.length ?? 0) + (availableOptions.recentReports?.length ?? 0) + (availableOptions.workspaceChats?.length ?? 0) > 0;
    const hasAvailableOptions = hasListOptions || !isEmptyObject(availableOptions.selfDMChat);

    const inputHelperText = getHeaderMessage(
        translate,
        hasAvailableOptions,
        !!availableOptions?.userToInvite,
        debouncedSearchTerm.trim(),
        countryCode,
        participants.some((participant) => doesPersonalDetailMatchSearchTerm(participant, currentUserAccountID, cleanSearchTerm, translate)),
    );

    const showImportContacts =
        isNative &&
        !isCategorizeOrShareAction &&
        !(contactState?.permissionStatus === RESULTS.GRANTED || contactState?.permissionStatus === RESULTS.LIMITED) &&
        inputHelperText === translate('common.noResultsFound');

    /**
     * Returns the sections needed for the OptionsSelector
     * @returns {Array}
     */
    const sections: Array<Section<OptionWithKey>> = [];
    let header = '';
    if (areOptionsInitialized && didScreenTransitionEnd) {
        const selectedParticipantKeys = new Set(participants.map((participant) => getParticipantOptionKey(participant)).filter(Boolean));
        const formatResults = formatSelectedParticipantsFromSearchTerm(searchTerm, participants, {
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
            reportAttributesDerived,
        });
        sections.push({...formatResults.section, sectionIndex: 0});

        const workspaceChats = (availableOptions.workspaceChats ?? []).filter(
            (option) => !selectedParticipantKeys.has(getParticipantOptionKey(option)) && !isTeachersUnitePolicyID(option.policyID),
        );
        if (workspaceChats.length > 0) {
            sections.push({
                title: translate('workspace.common.workspace'),
                data: workspaceChats,
                sectionIndex: 1,
            });
        }

        // The self-DM is never a valid destination for the workspaces-only picker (e.g. "Submit to my employer"), so keep it out.
        if (!isWorkspacesOnly && availableOptions.selfDMChat) {
            sections.push({
                title: translate('workspace.invoices.paymentMethods.personal'),
                data: availableOptions.selfDMChat ? [availableOptions.selfDMChat] : [],
                sectionIndex: 2,
            });
        }

        if (!isWorkspacesOnly) {
            const shouldFilterRecentReportsToWorkspaceOnly = isPerDiemRequest || isTimeRequest;
            const recentReports = shouldFilterRecentReportsToWorkspaceOnly ? availableOptions.recentReports.filter((report) => report.isPolicyExpenseChat) : availableOptions.recentReports;
            if (recentReports.length > 0) {
                sections.push({
                    title: translate('common.recents'),
                    data: recentReports.filter((option) => !selectedParticipantKeys.has(getParticipantOptionKey(option))),
                    sectionIndex: 3,
                });
            }

            if (availableOptions.personalDetails.length > 0 && !isPerDiemRequest && !isTimeRequest) {
                sections.push({
                    title: translate('common.contacts'),
                    data: availableOptions.personalDetails.filter((option) => !selectedParticipantKeys.has(getParticipantOptionKey(option))),
                    sectionIndex: 4,
                });
            }
        }

        if (
            !isWorkspacesOnly &&
            availableOptions.userToInvite &&
            !isCurrentUser(
                {
                    ...availableOptions.userToInvite,
                    accountID: availableOptions.userToInvite?.accountID ?? CONST.DEFAULT_NUMBER_ID,
                    status: availableOptions.userToInvite?.status ?? undefined,
                },
                loginList,
                currentUserEmail,
            ) &&
            !isPerDiemRequest &&
            !isTimeRequest
        ) {
            sections.push({
                title: undefined,
                data: [availableOptions.userToInvite].map((participant) => {
                    const isPolicyExpenseChat = participant?.isPolicyExpenseChat ?? false;
                    const privateIsArchived = privateIsArchivedMap[`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${userToInviteExpenseReport?.reportID}`];
                    return isPolicyExpenseChat
                        ? getPolicyExpenseReportOption(
                              participant,
                              privateIsArchived,
                              personalDetails,
                              userToInviteExpenseReport,
                              userToInviteExpenseReportPolicy,
                              {translate, dateFnsLocale, convertToDisplayString, formatPhoneNumber},
                              currentUserAccountID,
                              rules,
                              reportAttributesDerived,
                          )
                        : getParticipantsOption(participant, personalDetails, translate, formatPhoneNumber);
                }),
                sectionIndex: 5,
            });
        }

        const initiallySelectedKey = initiallySelectedReportID;
        // Chat rooms, group chats and workspace chats carry accountID 0, so only a real account ID can identify a person
        const selectedParticipantAccountID =
            initiallySelectedParticipantAccountID && initiallySelectedParticipantAccountID !== CONST.DEFAULT_NUMBER_ID ? initiallySelectedParticipantAccountID : undefined;
        const isSelectedItem = (item: Partial<Participant>) =>
            String(getParticipantOptionKey(item)) === initiallySelectedKey || (selectedParticipantAccountID !== undefined && item.accountID === selectedParticipantAccountID);
        if (initiallySelectedKey !== undefined || selectedParticipantAccountID !== undefined) {
            if (shouldMoveSelectedToTop && debouncedSearchTerm.trim() === '') {
                const selectedEntry = sections.flatMap((section) => section.data.map((item, index) => ({item, section, index}))).find((entry) => isSelectedItem(entry.item));
                if (selectedEntry) {
                    selectedEntry.section.data.splice(selectedEntry.index, 1);
                    const firstSection = sections.at(0);
                    if (firstSection) {
                        firstSection.data = [{...selectedEntry.item, isSelected: true}, ...firstSection.data];
                    }
                }
            } else {
                for (const section of sections) {
                    section.data = section.data.map((item) => ({
                        ...item,
                        isSelected: isSelectedItem(item),
                        canShowSeveralIndicators: true,
                    }));
                }
            }
        }

        if (!showImportContacts) {
            header = inputHelperText ?? '';
        }
    }

    /**
     * Removes a selected option from list if already selected. If not already selected add this option to the list.
     * @param option
     */
    const addParticipantToSelection = (option: Participant) => {
        toggleSelection(option);
    };

    // Right now you can't split a request with a workspace and other additional participants
    // This is getting properly fixed in https://github.com/Expensify/App/issues/27508, but as a stop-gap to prevent
    // the app from crashing on native when you try to do this, we'll going to hide the button if you have a workspace and other participants
    const hasPolicyExpenseChatParticipant = selectedOptions.some((participant) => participant.isPolicyExpenseChat);
    const shouldShowSplitBillErrorMessage = selectedOptions.length > 1 && hasPolicyExpenseChatParticipant;

    const confirmSelection = () => {
        if (shouldShowSplitBillErrorMessage || !selectedOptions.length) {
            return;
        }

        onFinish(CONST.IOU.TYPE.SPLIT);
    };

    const confirmFocusedOption = (option: Participant) => {
        if (shouldShowSplitBillErrorMessage) {
            return;
        }

        if (!selectedOptions.length) {
            addSingleParticipant(option);
            return;
        }

        onFinish(CONST.IOU.TYPE.SPLIT);
    };

    const shouldShowLoadingPlaceholder = !areOptionsInitialized || !didScreenTransitionEnd;

    let optionLength = 0;
    if (areOptionsInitialized) {
        for (const section of sections) {
            optionLength += section.data.length;
        }
    }

    const shouldShowListEmptyContent = optionLength === 0 && !shouldShowLoadingPlaceholder;

    const footerContent =
        isDismissedReferralBanner && !shouldShowSplitBillErrorMessage && !selectedOptions.length ? undefined : (
            <ParticipantSelectorFooter
                iouType={iouType}
                isCategorizeOrShareAction={isCategorizeOrShareAction}
                selectedOptionsLength={selectedOptions.length}
                shouldShowSplitBillErrorMessage={shouldShowSplitBillErrorMessage}
                shouldShowListEmptyContent={shouldShowListEmptyContent}
                isDismissedReferralBanner={isDismissedReferralBanner}
                onConfirmSelection={confirmSelection}
                onNewWorkspace={() => onFinish()}
            />
        );

    const addParticipant = async (option: Participant) => {
        const optionPolicyID = option.policyID ?? (option.reportID ? getReportOrDraftReport({reportID: option.reportID})?.policyID : undefined);
        if (shouldBlockParticipantSelection?.(optionPolicyID)) {
            return;
        }

        const optionPolicy = optionPolicyID ? allPolicies?.[`${ONYXKEYS.COLLECTION.POLICY}${optionPolicyID}`] : undefined;
        if (option.isPolicyExpenseChat && optionPolicyID && optionPolicy) {
            const [userBillingGracePeriodEnds, ownerBillingGracePeriodEnd, amountOwed] = await Onyx.multiGet([
                ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_USER_BILLING_GRACE_PERIOD_END,
                ONYXKEYS.NVP_PRIVATE_OWNER_BILLING_GRACE_PERIOD_END,
                ONYXKEYS.NVP_PRIVATE_AMOUNT_OWED,
            ]);
            if (shouldRestrictUserBillableActions(optionPolicy, ownerBillingGracePeriodEnd, userBillingGracePeriodEnds, amountOwed, currentUserAccountID)) {
                Navigation.navigate(ROUTES.RESTRICTED_ACTION.getRoute(optionPolicyID));
                return;
            }
        }

        if (isIOUSplit) {
            addParticipantToSelection(option);
            return;
        }

        addSingleParticipant(option);
    };

    // Android picks contacts with the system picker. Elsewhere, importing needs the contact permission, which is granted in the app's settings.
    const importContacts = contactState?.pickContact ?? goToSettings;
    const shouldShowImportContactsButton = contactState?.showImportUI ?? showImportContacts;
    const importContactsButtonComponent = shouldShowImportContactsButton ? (
        <MenuItemNavigation
            title={translate('contact.importContacts')}
            icon={icons.UserPlus}
            onPress={importContacts}
            sentryLabel={CONST.SENTRY_LABEL.MONEY_REQUEST.PARTICIPANTS_IMPORT_CONTACTS_ITEM}
        />
    ) : null;

    const ClickableImportContactTextComponent =
        !searchTerm.length && !isSearchingForUsers ? (
            <ImportContactButton
                showImportContacts={contactState?.showImportUI ?? showImportContacts}
                inputHelperText={translate('contact.importContactsTitle')}
                isInSearch={false}
                onPress={importContacts}
            />
        ) : undefined;

    const EmptySelectionListContentWithPermission = (
        <>
            {ClickableImportContactTextComponent}
            <EmptySelectionListContent contentType={iouType} />
        </>
    );

    const textInputOptions = {
        value: searchTerm,
        label: translate('selectionList.nameEmailOrPhoneNumber'),
        hint: offlineMessage,
        onChangeText: setSearchTerm,
        disableAutoFocus: !textInputAutoFocus || shouldDeferTextInputAutoFocus,
        headerMessage: header,
    };

    useContactPermissionModal({
        onGrant: contactState?.importContacts ?? (() => {}),
        onDeny: contactState?.setContactPermissionState ?? (() => {}),
        onFocusTextInput: () => {
            setTextInputAutoFocus(true);
        },
        isEnabled: shouldShowContactImportPrompt,
    });

    return (
        <SelectionListWithSections
            confirmButtonOptions={{
                onConfirm: confirmSelection,
                onConfirmFocusedOption: confirmFocusedOption,
                isFooterConfirmEnabled: selectedOptions.length > 0 || isCategorizeOrShareAction,
                // Pass the footer Next button's disabled state so Enter falls back to the list when split-bill disables Next;
                // otherwise Enter can't toggle off the conflicting row.
                isDisabled: shouldShowSplitBillErrorMessage,
            }}
            sections={sections}
            ListItem={ParticipantPickerListItem}
            textInputOptions={textInputOptions}
            shouldPreventDefaultFocusOnSelectRow={!canUseTouchScreen()}
            onSelectRow={addParticipant}
            shouldSingleExecuteRowSelect
            customListHeaderContent={importContactsButtonComponent}
            customHeaderContent={
                <ImportContactButton
                    showImportContacts={contactState?.showImportUI ?? showImportContacts}
                    inputHelperText={inputHelperText}
                    isInSearch
                    onPress={importContacts}
                />
            }
            footerContent={footerContent}
            addBottomSafeAreaPadding={addBottomSafeAreaPadding}
            listEmptyContent={EmptySelectionListContentWithPermission}
            shouldShowLoadingPlaceholder={shouldShowLoadingPlaceholder}
            shouldShowTextInput
            canSelectMultiple={isIOUSplit && isAllowedToSplit}
            isLoadingNewOptions={!!isSearchingForUsers}
            shouldShowListEmptyContent={shouldShowListEmptyContent}
            ref={selectionListRef}
            onEndReached={onListEndReached}
            onEndReachedThreshold={0.75}
        />
    );
}

export default ParticipantSearchResults;

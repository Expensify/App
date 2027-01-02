import AvatarTooltip from '@components/Avatar/tooltips/AvatarTooltip';
import {AvatarTooltipsProvider} from '@components/Avatar/tooltips/AvatarTooltipContext';
import UserAvatar from '@components/Avatar/UserAvatar';
import Button from '@components/Button';
import EmptySelectionListContent from '@components/EmptySelectionListContent';
import FormHelpMessage from '@components/FormHelpMessage';
import {PressableWithoutFeedback} from '@components/Pressable';
import InviteMemberListItem from '@components/SelectionList/ListItem/InviteMemberListItem';
import type {ListItemProps} from '@components/SelectionList/ListItem/types';
import ListItemComposed from '@components/SelectionList/ListItemComposed';
import SelectionListWithSections from '@components/SelectionList/SelectionListWithSections';
import type {Section} from '@components/SelectionList/SelectionListWithSections/types';
import Text from '@components/Text';

import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';
import {usePersonalDetailsByLogins} from '@hooks/usePersonalDetailByLogin';
import usePersonalDetailSearchSelector from '@hooks/usePersonalDetailSearchSelector';
import useScreenWrapperTransitionStatus from '@hooks/useScreenWrapperTransitionStatus';
import useThemeStyles from '@hooks/useThemeStyles';

import {searchUserInServer} from '@libs/actions/Report';
import {isNameOnlyAttendee} from '@libs/AttendeeUtils';
import {canUseTouchScreen} from '@libs/DeviceCapabilities';
import {createNameOnlyAttendeeOption, getFilteredRecentAttendees, getHeaderMessage} from '@libs/PersonalDetailOptionsListUtils';
import type {OptionData} from '@libs/PersonalDetailOptionsListUtils';
import {generateAccountID} from '@libs/UserUtils';

import type {IOUType} from '@src/CONST';
import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Attendee} from '@src/types/onyx/IOU';
import getEmptyArray from '@src/types/utils/getEmptyArray';

import type {ValueOf} from 'type-fest';

import {SafeString} from 'expensify-common';
import React, {useEffect, useState} from 'react';
import {View} from 'react-native';

type MoneyRequestAttendeesSelectorProps = {
    /** Callback to request parent modal to go to next step, which should be split */
    onFinish: (value?: string) => void | Promise<void>;

    /** Callback to add participants in MoneyRequestModal */
    onAttendeesAdded: (value: Attendee[]) => void;

    /** Selected participants from MoneyRequestModal with login */
    attendees?: Attendee[];

    /** The type of IOU report, i.e. split, request, send, track */
    iouType: IOUType;

    /** Empty selection shows no error until the user tries to save */
    shouldDeferEmptySelectionError?: boolean;

    /** Label of the search input. Defaults to "Name, email, or phone number" */
    searchInputLabel?: string;

    /** Text of the button that confirms the selection. Defaults to "Save" */
    confirmButtonText?: string;

    /** Size of the button that confirms the selection. Defaults to large, as in the footer of a full page */
    confirmButtonSize?: ValueOf<typeof CONST.BUTTON_SIZE>;
};

function MoneyRequestAttendeeListItem(props: ListItemProps<OptionData>) {
    const styles = useThemeStyles();
    const {item} = props;
    if (!item.isNameOnlyAttendee) {
        return <InviteMemberListItem {...props} />;
    }

    return (
        <ListItemComposed
            {...props}
            shouldShowTooltip={props.showTooltip}
        >
            <ListItemComposed.Row testID="MoneyRequestNameOnlyAttendeeRow">
                <View style={[styles.flexRow, styles.alignItemsCenter, styles.flex1]}>
                    <AvatarTooltipsProvider isEnabled={!!props.showTooltip}>
                        <AvatarTooltip
                            avatar={item.icons?.[0]}
                            style={styles.mr3}
                        >
                            <UserAvatar
                                source={item.icons?.[0]?.source}
                                accountID={item.accountID}
                                containerStyles={styles.actionAvatar}
                            />
                        </AvatarTooltip>
                    </AvatarTooltipsProvider>
                    <ListItemComposed.TextColumn style={styles.optionRow}>
                        <ListItemComposed.Title
                            text={item.text}
                            numberOfLines={props.titleNumberOfLines ?? 1}
                        />
                    </ListItemComposed.TextColumn>
                </View>
                <ListItemComposed.SelectionButton
                    testID="MoneyRequestNameOnlyAttendeeSelectionButton"
                    item={item}
                    onPress={props.onSelectionButtonPress ?? props.onSelectRow}
                    canSelectMultiple={props.canSelectMultiple}
                />
            </ListItemComposed.Row>
        </ListItemComposed>
    );
}

function MoneyRequestAttendeeSelector({
    attendees = [],
    onFinish,
    onAttendeesAdded,
    iouType,
    shouldDeferEmptySelectionError = false,
    searchInputLabel,
    confirmButtonText,
    confirmButtonSize = CONST.BUTTON_SIZE.LARGE,
}: MoneyRequestAttendeesSelectorProps) {
    const {translate} = useLocalize();
    const styles = useThemeStyles();
    const {isOffline} = useNetwork();
    const icons = useMemoizedLazyExpensifyIcons(['FallbackAvatar']);
    const {didScreenTransitionEnd} = useScreenWrapperTransitionStatus();
    const [countryCode = CONST.DEFAULT_COUNTRY_CODE] = useOnyx(ONYXKEYS.COUNTRY_CODE);
    const [recentAttendees] = useOnyx(ONYXKEYS.NVP_RECENT_ATTENDEES);
    const [isSearchingForUsers] = useOnyx(ONYXKEYS.RAM_ONLY_IS_SEARCHING_FOR_USERS);
    const [hasAttemptedSave, setHasAttemptedSave] = useState(false);
    const offlineMessage: string = isOffline ? `${translate('common.youAppearToBeOffline')} ${translate('search.resultsAreLimited')}` : '';
    const currentUserPersonalDetails = useCurrentUserPersonalDetails();
    const currentUserEmail = currentUserPersonalDetails.email ?? '';
    const recentAttendeeLogins = getFilteredRecentAttendees(attendees, recentAttendees ?? [], currentUserEmail);
    const attendeesPersonalDetails = usePersonalDetailsByLogins(attendees.filter((attendee) => !isNameOnlyAttendee(attendee)).map((attendee) => attendee.email));

    // Build the initial selection. Attendees that aren't in the personal details list (name-only or unknown emails) get a stable dummy
    // accountID derived from their login (generateAccountID is deterministic), so they can be tracked by accountID like everyone else.
    const initialSelectedOptions = attendees.map((attendee) => {
        if (isNameOnlyAttendee(attendee)) {
            const externalOption = createNameOnlyAttendeeOption(attendee.displayName, attendee.avatarUrl);
            return {attendee, login: externalOption.login ?? '', accountID: externalOption.accountID, externalOption};
        }
        const login = attendee.email ?? '';
        const personalDetail = attendeesPersonalDetails[login];
        const accountID = personalDetail?.accountID ?? generateAccountID(login);
        return {attendee, login, personalDetail, accountID};
    });

    const initialSelected = new Set(initialSelectedOptions.map((option) => String(option.accountID)));

    // Seed optimistic options for attendees that don't exist in the personal details list so they survive a round-trip through the hook
    const initialExtraOptions: OptionData[] = initialSelectedOptions
        .filter((option) => !option.personalDetail)
        .map((option) =>
            option.externalOption
                ? {...option.externalOption, isSelected: true}
                : {
                      text: option.attendee.displayName || option.login,
                      alternateText: option.login || option.attendee.displayName,
                      login: option.login,
                      accountID: option.accountID,
                      keyForList: option.login,
                      isSelected: true,
                      icons: [
                          {
                              source: option.attendee.avatarUrl || icons.FallbackAvatar,
                              name: option.login,
                              type: CONST.ICON_TYPE_AVATAR,
                              id: option.accountID,
                          },
                      ],
                  },
        );

    const {searchTerm, debouncedSearchTerm, setSearchTerm, availableOptions, selectedOptions, toggleSelection, selectOptions, areOptionsInitialized} = usePersonalDetailSearchSelector({
        selectionMode: CONST.SEARCH_SELECTOR.SELECTION_MODE_MULTI,
        includeUserToInvite: true,
        excludeLogins: CONST.EXPENSIFY_EMAILS_OBJECT,
        includeRecentReports: false,
        includeCurrentUser: true,
        recentAttendees: recentAttendeeLogins,
        shouldAllowNameOnlyOptions: true,
        initialSelected,
        initialExtraOptions,
        shouldInitialize: didScreenTransitionEnd,
        maxRecentReportsToShow: 5,
        // Propagate the selection to the parent directly from the selection event (the hook passes the new selected options)
        onSelectionChange: (_selectedAccountIDs, newSelectedOptions) => {
            const newAttendees: Attendee[] = newSelectedOptions.map((option) => {
                const iconSource = option.icons?.[0]?.source;
                const icon = typeof iconSource === 'function' ? '' : SafeString(iconSource);
                return {
                    email: option.isNameOnlyAttendee ? '' : (option.login ?? ''),
                    // Use || to fall back for name-only attendees
                    displayName: option.text || option.login || '',
                    avatarUrl: icon,
                };
            });
            onAttendeesAdded(newAttendees);
        },
    });

    useEffect(() => {
        searchUserInServer(debouncedSearchTerm.trim());
    }, [debouncedSearchTerm]);

    const shouldShowErrorMessage = areOptionsInitialized && selectedOptions.length < 1 && (!shouldDeferEmptySelectionError || hasAttemptedSave);

    const confirmSelection = () => {
        if (!selectedOptions.length) {
            if (shouldDeferEmptySelectionError) {
                setHasAttemptedSave(true);
            }
            return;
        }

        onFinish(CONST.IOU.TYPE.SUBMIT);
    };

    const confirmFocusedOption = () => {
        onFinish(CONST.IOU.TYPE.SUBMIT);
    };

    const shouldShowLoadingPlaceholder = !areOptionsInitialized || !didScreenTransitionEnd;

    const getFooterContent = () => {
        if (!shouldShowErrorMessage && !selectedOptions.length && !shouldDeferEmptySelectionError) {
            return;
        }

        return (
            <>
                {shouldShowErrorMessage && (
                    <FormHelpMessage
                        style={[styles.ph1, styles.mb2]}
                        isError
                        message={translate('iou.error.atLeastOneAttendee')}
                    />
                )}
                <Button
                    variant={CONST.BUTTON_VARIANT.SUCCESS}
                    onPress={confirmSelection}
                    size={confirmButtonSize}
                    isDisabled={shouldShowErrorMessage}
                    sentryLabel={CONST.SENTRY_LABEL.MONEY_REQUEST.ATTENDEES_SAVE_BUTTON}
                >
                    <Button.KeyboardShortcut />
                    <Button.Text>{confirmButtonText ?? translate('common.save')}</Button.Text>
                </Button>
            </>
        );
    };
    const footerContent = getFooterContent();

    let sections: Array<Section<OptionData>>;
    let header: string;
    if (!areOptionsInitialized || !didScreenTransitionEnd) {
        sections = [];
        header = '';
    } else {
        const newSections: Array<Section<OptionData>> = [];
        // The options come from the debounced search term, so the sections have to follow it too. Using the live term
        // regroups the old results before the new ones arrive and briefly shows the empty state.
        const cleanSearchTerm = debouncedSearchTerm.trim().toLowerCase();

        const isSearching = debouncedSearchTerm.trim().length > 0;
        const selectedContacts = availableOptions.selectedOptions.filter((option) => !option.isNameOnlyAttendee);
        const recentContacts = availableOptions.recentOptions.filter((option) => !option.isNameOnlyAttendee);
        const externalOptions = [...availableOptions.selectedOptions, ...availableOptions.recentOptions].filter((option) => option.isNameOnlyAttendee);
        if (availableOptions.userToInvite?.isNameOnlyAttendee) {
            externalOptions.push(availableOptions.userToInvite);
        }

        if (!isSearching && availableOptions.selectedOptions.length > 0) {
            newSections.push({
                data: availableOptions.selectedOptions,
                sectionIndex: 0,
            });
        }

        if (!isSearching && availableOptions.recentOptions.length > 0) {
            newSections.push({
                title: translate('common.recents'),
                data: availableOptions.recentOptions,
                sectionIndex: 1,
            });
        }

        const contacts = isSearching ? [...selectedContacts, ...recentContacts, ...availableOptions.personalDetails] : availableOptions.personalDetails;
        if (contacts.length > 0) {
            newSections.push({
                title: translate('common.contacts'),
                data: contacts,
                sectionIndex: 2,
            });
        }

        // A comma-separated search offers its names one by one, so the options for the search text as a whole are left out
        if (availableOptions.commaSeparatedOptions.length > 0) {
            newSections.push({
                customHeader: (
                    <PressableWithoutFeedback
                        style={[styles.ph5, styles.pv3]}
                        onPress={() => {
                            selectOptions(availableOptions.commaSeparatedOptions);
                            setSearchTerm('');
                        }}
                        accessibilityRole={CONST.ROLE.BUTTON}
                        accessibilityLabel={translate('workspace.people.selectAll')}
                        sentryLabel={CONST.SENTRY_LABEL.MONEY_REQUEST.ATTENDEES_SELECT_ALL}
                    >
                        <Text style={styles.link}>{translate('workspace.people.selectAll')}</Text>
                    </PressableWithoutFeedback>
                ),
                data: availableOptions.commaSeparatedOptions,
                sectionIndex: 3,
            });
        } else {
            if (isSearching && externalOptions.length > 0) {
                newSections.push({
                    title: translate('common.external'),
                    data: externalOptions,
                    sectionIndex: 3,
                });
            }

            if (availableOptions.userToInvite && !availableOptions.userToInvite.isNameOnlyAttendee) {
                newSections.push({
                    title: undefined,
                    data: [availableOptions.userToInvite],
                    sectionIndex: 4,
                });
            }
        }

        header = newSections.length > 0 ? '' : getHeaderMessage(translate, cleanSearchTerm, countryCode);
        sections = newSections;
    }

    const optionLength = !areOptionsInitialized ? 0 : sections.reduce((acc, section) => acc + (section.data?.length ?? 0), 0);

    const shouldShowListEmptyContent = optionLength === 0 && !shouldShowLoadingPlaceholder;

    const textInputOptions = {
        label: searchInputLabel ?? translate('selectionList.nameEmailOrPhoneNumber'),
        hint: offlineMessage,
        value: searchTerm,
        onChangeText: setSearchTerm,
        headerMessage: header,
        disableAutoCorrect: true,
    };

    return (
        <SelectionListWithSections
            sections={areOptionsInitialized ? sections : getEmptyArray<Section<OptionData>>()}
            ListItem={MoneyRequestAttendeeListItem}
            onSelectRow={toggleSelection}
            textInputOptions={textInputOptions}
            confirmButtonOptions={{
                onConfirm: confirmSelection,
                onConfirmFocusedOption: confirmFocusedOption,
                isFooterConfirmEnabled: selectedOptions.length > 0,
            }}
            footerContent={footerContent}
            isLoadingNewOptions={!!isSearchingForUsers}
            shouldShowLoadingPlaceholder={shouldShowLoadingPlaceholder}
            shouldShowListEmptyContent={shouldShowListEmptyContent}
            listEmptyContent={<EmptySelectionListContent contentType={iouType} />}
            shouldPreventDefaultFocusOnSelectRow={!canUseTouchScreen()}
            shouldSingleExecuteRowSelect
            shouldClearInputOnSelect={availableOptions.commaSeparatedOptions.length === 0}
            shouldShowTextInput
            canSelectMultiple
        />
    );
}

export default MoneyRequestAttendeeSelector;

import UserAvatar from '@components/Avatar/UserAvatar';
import Badge from '@components/Badge';
import {useDelegateNoAccessActions, useDelegateNoAccessState} from '@components/DelegateNoAccessModalProvider';
import HeaderCentralPane from '@components/Header/composed/HeaderCentralPane';
import Icon from '@components/Icon';
import type {LocaleContextProps} from '@components/LocaleContextProvider';
import {useLockedAccountActions, useLockedAccountState} from '@components/LockedAccountModalProvider';
import MenuItem from '@components/MenuItem';
import {useMenuItemConfig, useMenuItemInteraction} from '@components/MenuItem/MenuItemContext';
import MenuItemSectionRoot from '@components/MenuItem/presets/MenuItemSectionRoot';
import {ModalActions} from '@components/Modal/Global/ModalContext';
import OfflineWithFeedback from '@components/OfflineWithFeedback';
import PopoverMenu from '@components/PopoverMenu';
import type {PopoverMenuItem} from '@components/PopoverMenu';
import ScreenWrapper from '@components/ScreenWrapper';
import ScrollView from '@components/ScrollView';
import SearchBar from '@components/SearchBar';
import Section from '@components/Section';
import Text from '@components/Text';
import TextLink from '@components/TextLink';

import useConfirmModal from '@hooks/useConfirmModal';
import useDocumentTitle from '@hooks/useDocumentTitle';
import useIsAgentAccount from '@hooks/useIsAgentAccount';
import {useMemoizedLazyExpensifyIcons, useMemoizedLazyIllustrations} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import usePersonalDetailsByLogin from '@hooks/usePersonalDetailsByLogin';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useSearchResults from '@hooks/useSearchResults';
import useStyleUtils from '@hooks/useStyleUtils';
import useSwitchToDelegator from '@hooks/useSwitchToDelegator';
import useThemeStyles from '@hooks/useThemeStyles';

import {clearDelegateErrorsByField, openSecuritySettingsPage, removeDelegate, removeDelegator, removeSelfAsDelegate} from '@libs/actions/Delegate';
import {getLatestError} from '@libs/ErrorUtils';
import getButtonState from '@libs/getButtonState';
import getClickedTargetLocation from '@libs/getClickedTargetLocation';
import Navigation from '@libs/Navigation/Navigation';
import sortAlphabetically from '@libs/sortAlphabetically';
import tokenizedSearch from '@libs/tokenizedSearch';
import {getDefaultAvatarURL} from '@libs/UserAvatarUtils';

import type {AnchorPosition} from '@styles/index';
import colors from '@styles/theme/colors';
import variables from '@styles/variables';

import {close as modalClose} from '@userActions/Modal';
import {callIfAuthenticated} from '@userActions/Session';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type {PersonalDetails} from '@src/types/onyx';
import type Account from '@src/types/onyx/Account';
import type {Delegate, DelegateRole} from '@src/types/onyx/Account';
import {isEmptyObject} from '@src/types/utils/EmptyObject';

import type {ComponentRef, ReactNode} from 'react';

import {authTokenTypeSelector, emailSelector} from '@selectors/Session';
import debounce from 'lodash/debounce';
import React, {useEffect, useLayoutEffect, useRef, useState} from 'react';
import {Dimensions, View} from 'react-native';
import Onyx from 'react-native-onyx';

const accountDelegationSelector = (accountValue: Account | undefined) => ({
    delegatedAccess: accountValue?.delegatedAccess,
    validated: accountValue?.validated,
});

type SearchableCopilot = Delegate & {
    sortKey: string;
    type: 'delegate' | 'delegator';
};

const filterCopilot = (copilot: SearchableCopilot, searchInput: string) => tokenizedSearch([copilot], searchInput, (option) => [option.sortKey, option.email]).length > 0;

/**
 * Resolves the title and description a copilot row shows for one account.
 * A name-less SMS account resolves to the formatted number, which is what the formatted email already holds,
 * so the resolved title is compared to it to keep the row from printing the same number twice.
 */
function getCopilotRowText(displayName: string | undefined, email: string, formatPhoneNumber: LocaleContextProps['formatPhoneNumber']) {
    const formattedEmail = formatPhoneNumber(email);
    const titleText = formatPhoneNumber(displayName ?? email);

    return {titleText, descriptionText: titleText === formattedEmail ? '' : formattedEmail};
}

type CopilotMoreIconProps = {
    /** Whether the row's actions menu is open */
    isSelected: boolean;
};

/** The three dots at the end of a copilot row. They turn green while the row's actions menu is open, so the user can see which account the menu is for */
function CopilotMoreIcon({isSelected}: CopilotMoreIconProps) {
    const styles = useThemeStyles();
    const StyleUtils = useStyleUtils();
    const icons = useMemoizedLazyExpensifyIcons(['ThreeDots']);
    const {isDisabled, isInteractive} = useMenuItemConfig();
    const {isHovered, isPressed} = useMenuItemInteraction();

    return (
        <View style={[styles.menuItemTrailingIcon, isDisabled && styles.cursorDisabled]}>
            <Icon
                src={icons.ThreeDots}
                fill={StyleUtils.getIconFillColor({buttonState: getButtonState({isActive: isHovered, isPressed, isComplete: isSelected, isDisabled, isInteractive})})}
                width={variables.iconSizeNormal}
                height={variables.iconSizeNormal}
            />
        </View>
    );
}

type CopilotRowContentProps = {
    /** Login of the account the row shows */
    email: string;

    /** Personal details of the account, undefined until they load, so the row falls back to the login and the default avatar */
    personalDetail: PersonalDetails | undefined;

    /** Access level the copilot has, shown as a badge next to the name */
    role: DelegateRole | undefined;

    /** Trailing elements of the row, such as the button that opens its actions menu */
    children?: ReactNode;
};

/** The content of a copilot row: the account's avatar, its name with the copilot's role, and its login */
function CopilotRowContent({email, personalDetail, role, children}: CopilotRowContentProps) {
    const styles = useThemeStyles();
    const {translate, formatPhoneNumber} = useLocalize();
    const icons = useMemoizedLazyExpensifyIcons(['FallbackAvatar']);
    const {titleText, descriptionText} = getCopilotRowText(personalDetail?.displayName, email, formatPhoneNumber);

    return (
        <MenuItem.Row>
            <MenuItem.Leading>
                <UserAvatar
                    source={personalDetail?.avatar ?? (personalDetail ? getDefaultAvatarURL({accountID: personalDetail.accountID, accountEmail: email}) : undefined)}
                    accountID={personalDetail?.accountID ?? CONST.DEFAULT_NUMBER_ID}
                    fallbackIcon={icons.FallbackAvatar}
                />
            </MenuItem.Leading>
            <MenuItem.Content>
                <View style={[styles.flexRow, styles.alignItemsCenter, styles.flexShrink1]}>
                    <MenuItem.Title>{titleText}</MenuItem.Title>
                    {!!role && (
                        <Badge
                            text={translate('delegate.role', role)}
                            isCondensed
                            badgeStyles={[styles.copilotRoleBadge, styles.flexShrink0]}
                        />
                    )}
                </View>
                {!!descriptionText && <MenuItem.Description numberOfLines={1}>{descriptionText}</MenuItem.Description>}
            </MenuItem.Content>
            {!!children && <MenuItem.Trailing>{children}</MenuItem.Trailing>}
        </MenuItem.Row>
    );
}

function CopilotPage() {
    const icons = useMemoizedLazyExpensifyIcons(['ArrowCircleClockwise', 'CircleSlash', 'Pencil', 'UserPlus']);
    const illustrations = useMemoizedLazyIllustrations(['Copilots']);
    const styles = useThemeStyles();
    const {localeCompare, translate, formatPhoneNumber} = useLocalize();
    const {shouldUseNarrowLayout} = useResponsiveLayout();
    useDocumentTitle(translate('delegate.copilot'));
    const personalDetailsByLogin = usePersonalDetailsByLogin();
    const [account] = useOnyx(ONYXKEYS.ACCOUNT, {selector: accountDelegationSelector});
    const isAgentAccount = useIsAgentAccount();
    const actingDelegateEmail = account?.delegatedAccess?.delegate?.toLowerCase();
    const [sessionEmail] = useOnyx(ONYXKEYS.SESSION, {selector: emailSelector});
    const [session] = useOnyx(ONYXKEYS.SESSION, {selector: authTokenTypeSelector});
    const isUserValidated = account?.validated;
    const delegateButtonRef = useRef<ComponentRef<typeof View> | null>(null);
    const delegateRowRefs = useRef(new Map<string, ComponentRef<typeof View>>());
    const delegatorRowRefs = useRef(new Map<string, ComponentRef<typeof View>>());
    const switchToDelegator = useSwitchToDelegator();

    const [shouldShowDelegatePopoverMenu, setShouldShowDelegatePopoverMenu] = useState(false);
    const [selectedDelegate, setSelectedDelegate] = useState<Delegate | undefined>();
    const [selectedEmail, setSelectedEmail] = useState<string | undefined>();
    const [shouldShowDelegatorPopoverMenu, setShouldShowDelegatorPopoverMenu] = useState(false);
    const [selectedDelegator, setSelectedDelegator] = useState<Delegate | undefined>();

    const {showConfirmModal} = useConfirmModal();
    const showRemoveCopilotModal = () => {
        return showConfirmModal({
            title: translate('delegate.removeCopilot'),
            prompt: translate('delegate.removeCopilotConfirmation'),
            confirmText: translate('delegate.removeCopilot'),
            cancelText: translate('common.cancel'),
            shouldShowCancelButton: true,
            buttonVariant: CONST.BUTTON_VARIANT.DANGER,
        });
    };

    const showRemoveDelegatorModal = (delegatorEmail: string) => {
        const personalDetail = personalDetailsByLogin[delegatorEmail.toLowerCase()];
        const delegatorName = formatPhoneNumber(personalDetail?.displayName ?? delegatorEmail);

        return showConfirmModal({
            title: translate('delegate.removeCopilotAccessTitle'),
            prompt: translate('delegate.removeCopilotAccessConfirmation', delegatorName),
            confirmText: translate('delegate.removeCopilotAccessConfirm'),
            cancelText: translate('common.cancel'),
            shouldShowCancelButton: true,
            buttonVariant: CONST.BUTTON_VARIANT.DANGER,
        });
    };

    const errorFields = account?.delegatedAccess?.errorFields ?? {};

    const [anchorPosition, setAnchorPosition] = useState<AnchorPosition>({
        horizontal: 0,
        vertical: 0,
    });

    const {isAccountLocked} = useLockedAccountState();
    const {showLockedAccountModal} = useLockedAccountActions();
    const {isActingAsDelegate} = useDelegateNoAccessState();
    const {showDelegateNoAccessModal} = useDelegateNoAccessActions();
    const delegates = account?.delegatedAccess?.delegates ?? [];
    const delegators = account?.delegatedAccess?.delegators ?? [];

    const setMenuPosition = () => {
        if (!delegateButtonRef.current) {
            return;
        }

        const position = getClickedTargetLocation(delegateButtonRef.current);
        setAnchorPosition({
            horizontal: position.right,
            vertical: position.y + position.height,
        });
    };

    /** Keeps each mounted row's pressable in `rowRefs`, so a pressed row can anchor its popover. React Native Web ignores ref cleanups and passes `null` on detach, so `null` removes the entry. */
    const updateRowRef = (rowRefs: Map<string, ComponentRef<typeof View>>, email: string, element: ComponentRef<typeof View> | null) => {
        if (element) {
            rowRefs.set(email, element);
            return;
        }
        rowRefs.delete(email);
    };

    const showPopoverMenu = (delegate: Delegate) => {
        delegateButtonRef.current = delegateRowRefs.current.get(delegate.email) ?? null;
        setMenuPosition();
        setShouldShowDelegatePopoverMenu(true);
        setSelectedDelegate(delegate);
        setSelectedEmail(delegate.email);
    };

    useLayoutEffect(() => {
        const popoverPositionListener = Dimensions.addEventListener('change', () => {
            debounce(setMenuPosition, CONST.TIMING.RESIZE_DEBOUNCE_TIME)();
        });

        return () => {
            if (!popoverPositionListener) {
                return;
            }
            popoverPositionListener.remove();
        };
    }, [setMenuPosition]);

    const showDelegatorPopoverMenu = (delegator: Delegate) => {
        delegateButtonRef.current = delegatorRowRefs.current.get(delegator.email) ?? null;
        setMenuPosition();
        setShouldShowDelegatorPopoverMenu(true);
        setSelectedDelegator(delegator);
        setSelectedEmail(delegator.email);
    };

    const sortedDelegates = sortAlphabetically(
        delegates
            .filter((delegateItem) => !delegateItem.optimisticAccountID)
            .map((delegateItem) => ({
                ...delegateItem,
                sortKey: formatPhoneNumber(personalDetailsByLogin[delegateItem.email.toLowerCase()]?.displayName ?? delegateItem.email),
            })),
        'sortKey',
        localeCompare,
    );
    const sortedDelegators = sortAlphabetically(
        delegators.map((delegator) => ({
            ...delegator,
            sortKey: formatPhoneNumber(personalDetailsByLogin[delegator.email.toLowerCase()]?.displayName ?? delegator.email),
        })),
        'sortKey',
        localeCompare,
    );
    const searchableCopilots: SearchableCopilot[] = [
        ...sortedDelegators.map((delegator) => ({
            ...delegator,
            type: 'delegator' as const,
        })),
        ...sortedDelegates.map((delegateItem) => ({
            ...delegateItem,
            type: 'delegate' as const,
        })),
    ];
    const [searchInput, setSearchInput, filteredCopilots] = useSearchResults(searchableCopilots, filterCopilot);
    const filteredDelegators = filteredCopilots.filter((copilot) => copilot.type === 'delegator');
    const filteredDelegates = filteredCopilots.filter((copilot) => copilot.type === 'delegate');
    const shouldShowSearchInput = searchableCopilots.length >= CONST.STANDARD_LIST_ITEM_LIMIT;
    const hasDelegators = filteredDelegators.length > 0;
    const hasDelegates = filteredDelegates.length > 0;

    // The rows check sign-in on press instead of during render, since opening their menu reads the anchor ref
    const delegateRows = filteredDelegates.map(({email, role, pendingAction, pendingFields}) => {
        const personalDetail = personalDetailsByLogin[email.toLowerCase()];
        const addDelegateError = getLatestError(errorFields?.addDelegate?.[email]);
        const removeDelegateError = getLatestError(errorFields?.removeDelegate?.[email]);
        const updateDelegateRoleError = getLatestError(errorFields?.updateDelegateRole?.[email]);
        const error = getLatestError({...addDelegateError, ...removeDelegateError, ...updateDelegateRoleError});
        const isOwnerRow = isAgentAccount === true && !!actingDelegateEmail && email.toLowerCase() === actingDelegateEmail;
        const isPendingDelete = pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE;

        const onPress = () => {
            if (isEmptyObject(pendingAction)) {
                showPopoverMenu({email, role});
                return;
            }
            if (!role) {
                Navigation.navigate(ROUTES.SETTINGS_DELEGATE_ROLE.getRoute(email));
                return;
            }
            if (pendingFields?.role && !pendingFields?.email) {
                Navigation.navigate(ROUTES.SETTINGS_UPDATE_DELEGATE_ROLE.getRoute(email, role));
                return;
            }

            Navigation.navigate(ROUTES.SETTINGS_DELEGATE_CONFIRM.getRoute(email, role));
        };

        const rowContent = (
            <CopilotRowContent
                email={email}
                personalDetail={personalDetail}
                role={role}
            >
                {!isOwnerRow && !isPendingDelete && <CopilotMoreIcon isSelected={selectedEmail === email} />}
            </CopilotRowContent>
        );

        return (
            <OfflineWithFeedback
                key={email}
                pendingAction={pendingAction}
                onClose={() => {
                    clearDelegateErrorsByField({email, fieldName: 'addDelegate', delegatedAccess: account?.delegatedAccess});
                    clearDelegateErrorsByField({email, fieldName: 'removeDelegate', delegatedAccess: account?.delegatedAccess});
                    clearDelegateErrorsByField({email, fieldName: 'updateDelegateRole', delegatedAccess: account?.delegatedAccess});
                }}
                errors={error}
                shouldForceOpacity={!!pendingAction}
            >
                {isOwnerRow ? (
                    <MenuItemSectionRoot
                        ref={(element) => updateRowRef(delegateRowRefs.current, email, element)}
                        sentryLabel={CONST.SENTRY_LABEL.SETTINGS_SECURITY.DELEGATE_ITEM}
                    >
                        {rowContent}
                    </MenuItemSectionRoot>
                ) : (
                    <MenuItemSectionRoot
                        ref={(element) => updateRowRef(delegateRowRefs.current, email, element)}
                        sentryLabel={CONST.SENTRY_LABEL.SETTINGS_SECURITY.DELEGATE_ITEM}
                        onPress={() => callIfAuthenticated(onPress, session)()}
                        isDisabled={isPendingDelete}
                    >
                        {rowContent}
                    </MenuItemSectionRoot>
                )}
            </OfflineWithFeedback>
        );
    });

    const delegatorRows = filteredDelegators.map(({email, role, pendingAction}) => {
        const personalDetail = personalDetailsByLogin[email.toLowerCase()];
        const connectError = getLatestError(errorFields?.connect?.[email]);
        const removeDelegatorError = getLatestError(errorFields?.removeDelegator?.[email]);
        const error = getLatestError({...connectError, ...removeDelegatorError});
        const isCurrentUser = email === sessionEmail;
        const isPending = !!pendingAction;

        return (
            <OfflineWithFeedback
                key={email}
                pendingAction={pendingAction}
                onClose={() => {
                    clearDelegateErrorsByField({email, fieldName: 'connect', delegatedAccess: account?.delegatedAccess});
                    clearDelegateErrorsByField({email, fieldName: 'removeDelegator', delegatedAccess: account?.delegatedAccess});
                }}
                errors={error}
                shouldForceOpacity={!!pendingAction}
            >
                <MenuItemSectionRoot
                    ref={(element) => updateRowRef(delegatorRowRefs.current, email, element)}
                    sentryLabel={CONST.SENTRY_LABEL.SETTINGS_SECURITY.DELEGATOR_ITEM}
                    onPress={() => callIfAuthenticated(showDelegatorPopoverMenu, session)({email, role})}
                    isDisabled={isPending || isCurrentUser}
                >
                    <CopilotRowContent
                        email={email}
                        personalDetail={personalDetail}
                        role={role}
                    >
                        {!isCurrentUser && <CopilotMoreIcon isSelected={selectedEmail === email} />}
                    </CopilotRowContent>
                </MenuItemSectionRoot>
            </OfflineWithFeedback>
        );
    });

    const delegatePopoverMenuItems: PopoverMenuItem[] = [
        {
            text: translate('delegate.changeAccessLevel'),
            icon: icons.Pencil,
            sentryLabel: CONST.SENTRY_LABEL.SETTINGS_SECURITY.DELEGATE_CHANGE_ACCESS,
            onPress: () => {
                if (isActingAsDelegate) {
                    modalClose(() => showDelegateNoAccessModal());
                    return;
                }
                if (isAccountLocked) {
                    modalClose(() => showLockedAccountModal());
                    return;
                }
                Navigation.navigate(ROUTES.SETTINGS_UPDATE_DELEGATE_ROLE.getRoute(selectedDelegate?.email ?? '', selectedDelegate?.role ?? ''));
                setShouldShowDelegatePopoverMenu(false);
                setSelectedDelegate(undefined);
                setSelectedEmail(undefined);
            },
        },
        {
            text: translate('delegate.removeCopilot'),
            icon: icons.CircleSlash,
            sentryLabel: CONST.SENTRY_LABEL.SETTINGS_SECURITY.DELEGATE_REMOVE,
            onPress: () => {
                if (selectedDelegate?.email !== account?.delegatedAccess?.delegate && isActingAsDelegate) {
                    modalClose(() => showDelegateNoAccessModal());
                    return;
                }
                if (isAccountLocked) {
                    modalClose(() => showLockedAccountModal());
                    return;
                }
                modalClose(async () => {
                    setShouldShowDelegatePopoverMenu(false);
                    setSelectedEmail(undefined);
                    const result = await showRemoveCopilotModal();
                    if (result.action === ModalActions.CLOSE) {
                        setSelectedDelegate(undefined);
                    } else {
                        if (selectedDelegate?.email !== account?.delegatedAccess?.delegate && isActingAsDelegate) {
                            showDelegateNoAccessModal();
                            return;
                        }
                        if (selectedDelegate?.email === account?.delegatedAccess?.delegate && isActingAsDelegate) {
                            const [stashedCredentials = CONST.EMPTY_OBJECT, stashedSession] = await Onyx.multiGet([ONYXKEYS.STASHED_CREDENTIALS, ONYXKEYS.STASHED_SESSION]);
                            removeSelfAsDelegate({
                                delegatorEmail: sessionEmail ?? '',
                                delegateEmail: selectedDelegate?.email ?? '',
                                stashedCredentials,
                                stashedSession,
                            });
                        } else {
                            removeDelegate({email: selectedDelegate?.email ?? '', delegatedAccess: account?.delegatedAccess});
                        }
                        setSelectedDelegate(undefined);
                    }
                });
            },
        },
    ];

    const delegatorPopoverMenuItems: PopoverMenuItem[] = [
        {
            text: translate('delegate.switch'),
            icon: icons.ArrowCircleClockwise,
            sentryLabel: CONST.SENTRY_LABEL.ACCOUNT_SWITCHER.SHOW_ACCOUNTS,
            onPress: () => {
                setShouldShowDelegatorPopoverMenu(false);
                setSelectedDelegator(undefined);
                setSelectedEmail(undefined);
                switchToDelegator(selectedDelegator?.email ?? '');
            },
        },
        {
            text: translate('delegate.removeCopilotAccess'),
            icon: icons.CircleSlash,
            sentryLabel: CONST.SENTRY_LABEL.SETTINGS_SECURITY.DELEGATOR_REMOVE,
            onPress: () => {
                modalClose(() => {
                    setShouldShowDelegatorPopoverMenu(false);
                    setSelectedEmail(undefined);
                    showRemoveDelegatorModal(selectedDelegator?.email ?? '').then((result) => {
                        if (result.action === ModalActions.CLOSE) {
                            setSelectedDelegator(undefined);
                        } else {
                            removeDelegator({email: selectedDelegator?.email ?? '', delegatedAccess: account?.delegatedAccess});
                            setSelectedDelegator(undefined);
                        }
                    });
                });
            },
        },
    ];

    useEffect(() => {
        openSecuritySettingsPage();
    }, []);

    return (
        <ScreenWrapper
            testID="CopilotPage"
            includeSafeAreaPaddingBottom={false}
            shouldEnablePickerAvoiding={false}
            shouldShowOfflineIndicatorInWideScreen
        >
            {({safeAreaPaddingBottomStyle}) => (
                <>
                    <HeaderCentralPane
                        title={translate('delegate.copilot')}
                        shouldDisplaySearchRouter
                    />
                    <ScrollView contentContainerStyle={styles.pt3}>
                        <View style={[styles.flex1, shouldUseNarrowLayout ? styles.workspaceSectionMobile : styles.workspaceSection, safeAreaPaddingBottomStyle]}>
                            <Section
                                title={translate('delegate.copilotDelegatedAccess')}
                                renderSubtitle={() => (
                                    <Text style={[styles.textNormal, styles.colorMuted, styles.mt2]}>
                                        {translate('delegate.copilotDelegatedAccessDescription')}{' '}
                                        <TextLink
                                            sentryLabel={CONST.SENTRY_LABEL.SETTINGS_SECURITY.COPILOT_LEARN_MORE_LINK}
                                            href={CONST.COPILOT_HELP_URL}
                                            accessibilityLabel={translate('delegate.learnMoreAboutDelegatedAccess')}
                                        >
                                            {translate('common.learnMore')}
                                        </TextLink>
                                        .
                                    </Text>
                                )}
                                isCentralPane
                                subtitleMuted
                                illustration={illustrations.Copilots}
                                illustrationContainerStyle={styles.cardSectionIllustrationContainer}
                                illustrationStyle={styles.copilotsIllustration}
                                illustrationBackgroundColor={colors.blue700}
                                titleStyles={styles.accountSettingsSectionTitle}
                                childrenStyles={styles.pt5}
                            >
                                {shouldShowSearchInput && (
                                    <SearchBar
                                        label={translate('workspace.people.findMember')}
                                        inputValue={searchInput}
                                        onChangeText={setSearchInput}
                                        shouldShowEmptyState={filteredCopilots.length === 0 && searchInput.length > 0}
                                        shouldShowIcon={false}
                                        style={styles.mh0}
                                    />
                                )}
                                {hasDelegators && (
                                    <>
                                        <Text style={[styles.textLabelSupporting, styles.pv1]}>{translate('delegate.youCanAccessTheseAccounts')}</Text>
                                        {delegatorRows}
                                    </>
                                )}
                                {hasDelegates && (
                                    <>
                                        <Text style={[styles.textLabelSupporting, styles.pv1, hasDelegators && styles.mt5]}>{translate('delegate.membersCanAccessYourAccount')}</Text>
                                        {delegateRows}
                                    </>
                                )}
                                {isAgentAccount === false ? (
                                    <MenuItemSectionRoot
                                        sentryLabel={CONST.SENTRY_LABEL.SETTINGS_SECURITY.ADD_COPILOT}
                                        onPress={() => {
                                            if (isActingAsDelegate) {
                                                modalClose(() => showDelegateNoAccessModal());
                                                return;
                                            }
                                            if (!isUserValidated) {
                                                Navigation.navigate(ROUTES.SETTINGS_DELEGATE_VERIFY_ACCOUNT);
                                                return;
                                            }
                                            if (isAccountLocked) {
                                                showLockedAccountModal();
                                                return;
                                            }
                                            Navigation.navigate(ROUTES.SETTINGS_ADD_DELEGATE);
                                        }}
                                    >
                                        <MenuItem.Row>
                                            <MenuItem.Icon src={icons.UserPlus} />
                                            <MenuItem.Content>
                                                <MenuItem.Title>{translate('delegate.addCopilot')}</MenuItem.Title>
                                            </MenuItem.Content>
                                            <MenuItem.Trailing>
                                                <MenuItem.Chevron />
                                            </MenuItem.Trailing>
                                        </MenuItem.Row>
                                    </MenuItemSectionRoot>
                                ) : null}
                            </Section>
                            <PopoverMenu
                                isVisible={shouldShowDelegatePopoverMenu}
                                anchorRef={delegateButtonRef}
                                anchorPosition={anchorPosition}
                                anchorAlignment={{
                                    horizontal: CONST.MODAL.ANCHOR_ORIGIN_HORIZONTAL.RIGHT,
                                    vertical: CONST.MODAL.ANCHOR_ORIGIN_VERTICAL.TOP,
                                }}
                                menuItems={delegatePopoverMenuItems}
                                enableEdgeToEdgeBottomSafeAreaPadding
                                onClose={() => {
                                    setShouldShowDelegatePopoverMenu(false);
                                    setSelectedEmail(undefined);
                                }}
                            />
                            <PopoverMenu
                                isVisible={shouldShowDelegatorPopoverMenu}
                                anchorRef={delegateButtonRef}
                                anchorPosition={anchorPosition}
                                anchorAlignment={{
                                    horizontal: CONST.MODAL.ANCHOR_ORIGIN_HORIZONTAL.RIGHT,
                                    vertical: CONST.MODAL.ANCHOR_ORIGIN_VERTICAL.TOP,
                                }}
                                menuItems={delegatorPopoverMenuItems}
                                enableEdgeToEdgeBottomSafeAreaPadding
                                onClose={() => {
                                    setShouldShowDelegatorPopoverMenu(false);
                                    setSelectedEmail(undefined);
                                }}
                            />
                        </View>
                    </ScrollView>
                </>
            )}
        </ScreenWrapper>
    );
}

export default CopilotPage;

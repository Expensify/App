import useConfirmModal from '@hooks/useConfirmModal';
import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';
import {usePersonalDetailsByLogins} from '@hooks/usePersonalDetailByLogin';
import usePopoverPosition from '@hooks/usePopoverPosition';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useSearchResults from '@hooks/useSearchResults';
import useThemeStyles from '@hooks/useThemeStyles';
import useWindowDimensions from '@hooks/useWindowDimensions';

import {clearDelegatorErrors, connect, disconnect} from '@libs/actions/Delegate';
import {getLatestError} from '@libs/ErrorUtils';
import {getGpsPoints, stopGpsTrip} from '@libs/GPSDraftDetailsUtils';
import showConfirmModalAfterMoreMenuDismiss from '@libs/showConfirmModalAfterMoreMenuDismiss';
import sortAlphabetically from '@libs/sortAlphabetically';
import tokenizedSearch from '@libs/tokenizedSearch';

import type {AnchorPosition} from '@styles/index';
import variables from '@styles/variables';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import {isTrackingSelector} from '@src/selectors/GPSDraftDetails';
import type {GpsDraftDetails, PersonalDetails} from '@src/types/onyx';
import type {Errors} from '@src/types/onyx/OnyxCommon';
import type {WithRequiredSentryLabel} from '@src/types/utils/SentryLabel';

import type {ComponentRef} from 'react';
import type {OnyxEntry} from 'react-native-onyx';

import {canSwitchAccountsSelector, delegatesSelector} from '@selectors/Account';
import {Str} from 'expensify-common';
import React, {useLayoutEffect, useRef, useState} from 'react';
import {View} from 'react-native';
import Onyx from 'react-native-onyx';

import type {PopoverMenuItem} from './PopoverMenu';

import Button from './Button';
import {ModalActions} from './Modal/Global/ModalContext';
import useNavigationBarWidth from './Navigation/FlatNavigationBar/useNavigationBarWidth';
import PopoverMenu from './PopoverMenu';
import {useProductTrainingContext} from './ProductTrainingContext';
import Tooltip from './Tooltip';
import EducationalTooltip from './Tooltip/EducationalTooltip';

type AccountSwitcherButtonProps = {
    /** Whether the screen is focused. Used to hide the product training tooltip */
    isScreenFocused: boolean;
};

type AccountSwitcherMenuItem = PopoverMenuItem & {
    /** The account's unformatted login with the SMS domain stripped, so search still matches typed digits or the bare login even though `description` is reformatted for readability via formatPhoneNumber. */
    rawLogin: string;
};

const filterMenuItem = (item: AccountSwitcherMenuItem, searchInput: string) =>
    tokenizedSearch([item], searchInput, (option) => [option.text, option.description ?? '', option.rawLogin]).length > 0;

// PopoverMenu spreads every field it doesn't explicitly destructure onto the rendered MenuItem, so rawLogin (search-only,
// never rendered) has to be stripped before an item is handed to it, or it leaks through as an unrecognized prop.
const stripRawLogin = ({rawLogin: _rawLogin, ...item}: AccountSwitcherMenuItem): PopoverMenuItem => item;

/** The "Switch" button and its delegator menu. Renders nothing for accounts that have no other account to switch to. */
function AccountSwitcherButton({isScreenFocused}: AccountSwitcherButtonProps) {
    const currentUserPersonalDetails = useCurrentUserPersonalDetails();
    const icons = useMemoizedLazyExpensifyIcons(['CaretUpDown']);
    const styles = useThemeStyles();
    const {localeCompare, translate, formatPhoneNumber} = useLocalize();
    const {isOffline} = useNetwork();
    const {shouldUseNarrowLayout, isInLandscapeMode} = useResponsiveLayout();
    const [delegatedAccess] = useOnyx(ONYXKEYS.ACCOUNT, {selector: delegatesSelector});
    const [canSwitchAccounts = false] = useOnyx(ONYXKEYS.ACCOUNT, {selector: canSwitchAccountsSelector});
    const [isLoadingApp] = useOnyx(ONYXKEYS.IS_LOADING_APP);
    const [hasLoadedApp] = useOnyx(ONYXKEYS.HAS_LOADED_APP);

    const delegate = delegatedAccess?.delegate;
    const delegators = delegatedAccess?.delegators ?? [];
    const personalDetailsByLogin = usePersonalDetailsByLogins([delegate, ...delegators.map((delegator) => delegator.email)]);

    const buttonRef = useRef<ComponentRef<typeof View>>(null);
    const {windowHeight, windowWidth} = useWindowDimensions();
    const {calculatePopoverPosition} = usePopoverPosition();

    const [shouldShowDelegatorMenu, setShouldShowDelegatorMenu] = useState(false);
    // Measured from the Switch button so the menu opens directly below it, rather than a fixed position.
    const [popoverPosition, setPopoverPosition] = useState<AnchorPosition>();
    const navigationBarWidth = useNavigationBarWidth();

    const isActingAsDelegate = !!delegate;

    // Switching accounts resets ONYXKEYS.ACCOUNT until OpenApp reloads it, which would otherwise make the button
    // disappear briefly for the length of the reload.
    const isAccountSwitchInFlight = !!isLoadingApp && !!hasLoadedApp;
    const [wasAbleToSwitchAccounts, setWasAbleToSwitchAccounts] = useState(canSwitchAccounts);
    if (!isAccountSwitchInFlight && wasAbleToSwitchAccounts !== canSwitchAccounts) {
        setWasAbleToSwitchAccounts(canSwitchAccounts);
    }
    const isWaitingForAccountData = !canSwitchAccounts && isAccountSwitchInFlight && wasAbleToSwitchAccounts;

    // Covers the gap between selecting an account and OpenApp starting, before isAccountSwitchInFlight turns on.
    const [isSwitchRequestPending, setIsSwitchRequestPending] = useState(false);

    const {shouldShowProductTrainingTooltip, renderProductTrainingTooltip, hideProductTrainingTooltip} = useProductTrainingContext(
        CONST.PRODUCT_TRAINING_TOOLTIP_NAMES.ACCOUNT_SWITCHER,
        isScreenFocused && canSwitchAccounts,
    );

    const {showConfirmModal} = useConfirmModal();

    const showOfflineModal = () => {
        showConfirmModal({
            title: translate('common.youAppearToBeOffline'),
            prompt: translate('common.offlinePrompt'),
            confirmText: translate('common.buttonConfirm'),
            shouldShowCancelButton: false,
        });
    };

    const startSwitch = (switchAccount: () => ReturnType<typeof connect | typeof disconnect>) => {
        const switchPromise = switchAccount();
        if (!switchPromise) {
            return;
        }
        setIsSwitchRequestPending(true);
        switchPromise.finally(() => setIsSwitchRequestPending(false));
    };

    const showGpsInProgressModal = async (gpsDraftDetails: OnyxEntry<GpsDraftDetails>, switchAccount: () => ReturnType<typeof connect | typeof disconnect>) => {
        const result = await showConfirmModalAfterMoreMenuDismiss(showConfirmModal, {
            title: translate('gps.switchAccountWarningTripInProgress.title'),
            prompt: translate('gps.switchAccountWarningTripInProgress.prompt'),
            confirmText: translate('gps.switchAccountWarningTripInProgress.confirm'),
            cancelText: translate('common.cancel'),
        });

        if (result.action !== ModalActions.CONFIRM) {
            return;
        }

        await stopGpsTrip(false, getGpsPoints(gpsDraftDetails), true);

        startSwitch(switchAccount);
    };

    // Anchor the menu to the bottom-left of the Switch button so it opens directly below it.
    const measureDelegatorMenuPosition = () =>
        calculatePopoverPosition(buttonRef, {
            horizontal: CONST.MODAL.ANCHOR_ORIGIN_HORIZONTAL.LEFT,
            vertical: CONST.MODAL.ANCHOR_ORIGIN_VERTICAL.TOP,
        });

    // Keep the menu anchored to the button if the window is resized while it is open.
    useLayoutEffect(() => {
        if (!shouldShowDelegatorMenu) {
            return;
        }
        measureDelegatorMenuPosition().then(setPopoverPosition);
    }, [shouldShowDelegatorMenu, windowWidth, windowHeight, measureDelegatorMenuPosition]);

    const createBaseMenuItem = (
        personalDetails: PersonalDetails | undefined,
        errors: Errors | undefined,
        additionalProps: Partial<Omit<PopoverMenuItem, 'icon' | 'iconType'>> & WithRequiredSentryLabel,
    ): AccountSwitcherMenuItem => {
        const error = Object.values(errors ?? {}).at(0) ?? '';
        return {
            text: formatPhoneNumber(personalDetails?.displayName ?? personalDetails?.login ?? ''),
            description: formatPhoneNumber(personalDetails?.login ?? ''),
            rawLogin: Str.removeSMSDomain(personalDetails?.login ?? ''),
            avatarID: personalDetails?.accountID ?? CONST.DEFAULT_NUMBER_ID,
            icon: personalDetails?.avatar ?? '',
            iconType: CONST.ICON_TYPE_AVATAR,
            outerWrapperStyle: shouldUseNarrowLayout ? {} : styles.accountSwitcherPopover,
            shouldIgnoreCompactStyle: true,
            numberOfLinesDescription: 1,
            errorText: error ?? '',
            shouldShowRedDotIndicator: !!error,
            errorTextStyle: styles.mt2,
            ...additionalProps,
        };
    };

    const currentUserMenuItem = createBaseMenuItem(currentUserPersonalDetails, undefined, {isSelected: true, sentryLabel: CONST.SENTRY_LABEL.ACCOUNT_SWITCHER.ACCOUNT_MENU.CURRENT_ACCOUNT});
    const delegatorMenuItems: AccountSwitcherMenuItem[] = sortAlphabetically(
        delegators
            .filter(({email}) => email !== currentUserPersonalDetails.login)
            .map(({email, role}) => {
                const errorFields = delegatedAccess?.errorFields ?? {};
                const error = getLatestError(errorFields?.connect?.[email]);
                const personalDetails = personalDetailsByLogin[email];
                return createBaseMenuItem(personalDetails, error, {
                    badgeText: translate('delegate.role', role),
                    sentryLabel: CONST.SENTRY_LABEL.ACCOUNT_SWITCHER.ACCOUNT_MENU.SWITCH_TO_DELEGATOR,
                    shouldPassMenuHidden: true,
                    onSelected: async (menuHidden?: Promise<void>) => {
                        if (isOffline) {
                            await menuHidden;
                            showOfflineModal();
                            return;
                        }
                        const [credentials, session, activePolicyID, gpsDraftDetails] = await Onyx.multiGet([
                            ONYXKEYS.CREDENTIALS,
                            ONYXKEYS.SESSION,
                            ONYXKEYS.NVP_ACTIVE_POLICY_ID,
                            ONYXKEYS.GPS_DRAFT_DETAILS,
                        ]);
                        const isTrackingGPS = isTrackingSelector(gpsDraftDetails);
                        if (isTrackingGPS) {
                            await menuHidden;
                            await showGpsInProgressModal(gpsDraftDetails, () => connect({email, delegatedAccess, credentials, session, activePolicyID}));
                            return;
                        }
                        startSwitch(() => connect({email, delegatedAccess, credentials, session, activePolicyID}));
                    },
                });
            }),
        'text',
        localeCompare,
    );
    const allMenuItems = [currentUserMenuItem, ...delegatorMenuItems];
    const [searchInput, setSearchInput, filteredMenuItems] = useSearchResults(allMenuItems, filterMenuItem);
    const shouldShowSearchInput = !isActingAsDelegate && delegators.length >= CONST.STANDARD_LIST_ITEM_LIMIT;

    const menuItems = (): PopoverMenuItem[] => {
        if (isActingAsDelegate) {
            // Avoid duplicating the current user in the list when switching accounts
            if (delegate === currentUserPersonalDetails.login) {
                return [currentUserMenuItem].map(stripRawLogin);
            }

            const error = getLatestError(delegatedAccess?.errorFields?.disconnect);

            return [
                createBaseMenuItem(personalDetailsByLogin[delegate], error, {
                    sentryLabel: CONST.SENTRY_LABEL.ACCOUNT_SWITCHER.ACCOUNT_MENU.SWITCH_BACK,
                    shouldPassMenuHidden: true,
                    onSelected: async (menuHidden?: Promise<void>) => {
                        if (isOffline) {
                            await menuHidden;
                            showOfflineModal();
                            return;
                        }

                        const [stashedCredentials = CONST.EMPTY_OBJECT, stashedSession, gpsDraftDetails] = await Onyx.multiGet([
                            ONYXKEYS.STASHED_CREDENTIALS,
                            ONYXKEYS.STASHED_SESSION,
                            ONYXKEYS.GPS_DRAFT_DETAILS,
                        ]);
                        const isTrackingGPS = isTrackingSelector(gpsDraftDetails);
                        if (isTrackingGPS) {
                            await menuHidden;
                            await showGpsInProgressModal(gpsDraftDetails, () => disconnect({stashedCredentials, stashedSession}));
                            return;
                        }

                        startSwitch(() => disconnect({stashedCredentials, stashedSession}));
                    },
                }),
                currentUserMenuItem,
            ].map(stripRawLogin);
        }

        return (shouldShowSearchInput ? filteredMenuItems : allMenuItems).map(stripRawLogin);
    };

    const hideDelegatorMenu = () => {
        setShouldShowDelegatorMenu(false);
        setSearchInput('');
        clearDelegatorErrors({delegatedAccess});
    };

    const onPressSwitcher = () => {
        hideProductTrainingTooltip();
        if (shouldShowDelegatorMenu) {
            hideDelegatorMenu();
            return;
        }
        // Measure the button before opening so the menu renders at the right spot on the first frame.
        measureDelegatorMenuPosition().then((position) => {
            setPopoverPosition(position);
            setShouldShowDelegatorMenu(true);
        });
    };

    // Right alignment only makes sense while the button is the trailing item of a row, which is the landscape phone
    // header. A narrow portrait header stacks and centers the button, so right-aligning there grows the tooltip
    // leftward off the screen, and the wide layout puts the button in the top bar.
    const isButtonTrailingItemOfRow = shouldUseNarrowLayout && isInLandscapeMode;

    const TooltipToRender = shouldShowProductTrainingTooltip ? EducationalTooltip : Tooltip;
    let tooltipProps;
    if (shouldShowProductTrainingTooltip) {
        tooltipProps = {
            shouldRender: shouldShowProductTrainingTooltip,
            renderTooltipContent: renderProductTrainingTooltip,
            anchorAlignment: {
                horizontal: isButtonTrailingItemOfRow ? CONST.MODAL.ANCHOR_ORIGIN_HORIZONTAL.RIGHT : CONST.MODAL.ANCHOR_ORIGIN_HORIZONTAL.CENTER,
                vertical: CONST.MODAL.ANCHOR_ORIGIN_VERTICAL.TOP,
            },
            shiftVertical: variables.accountSwitcherTooltipShiftVertical,
            shiftHorizontal: isButtonTrailingItemOfRow ? variables.accountSwitcherTooltipShiftHorizontal : 0,
            computeHorizontalShiftForNative: true,
            wrapperStyle: styles.productTrainingTooltipWrapper,
            onTooltipPress: onPressSwitcher,
            shouldHideOnNavigate: false,
            shouldHideOnScroll: shouldUseNarrowLayout,
        };
    } else {
        tooltipProps = {
            text: translate('delegate.copilotAccess'),
            shouldRender: canSwitchAccounts || isWaitingForAccountData,
        };
    }

    if (!canSwitchAccounts && !isWaitingForAccountData) {
        return null;
    }

    return (
        <>
            <TooltipToRender {...tooltipProps}>
                {/* View wrapper forwards the hover events Tooltip injects; Button doesn't pass them to its underlying pressable, so the tooltip wouldn't show without it */}
                <View>
                    <Button
                        size={CONST.BUTTON_SIZE.SMALL}
                        ref={buttonRef}
                        onPress={onPressSwitcher}
                        isDisabled={isWaitingForAccountData || isSwitchRequestPending}
                        stayNormalOnDisable
                        sentryLabel={CONST.SENTRY_LABEL.ACCOUNT_SWITCHER.SHOW_ACCOUNTS}
                    >
                        <Button.Text>{translate('delegate.switch')}</Button.Text>
                        <Button.Icon src={icons.CaretUpDown} />
                    </Button>
                </View>
            </TooltipToRender>
            <PopoverMenu
                isVisible={shouldShowDelegatorMenu}
                onClose={hideDelegatorMenu}
                onItemSelected={hideDelegatorMenu}
                anchorRef={buttonRef}
                anchorPosition={popoverPosition ?? {...CONST.POPOVER_ACCOUNT_SWITCHER_POSITION, horizontal: CONST.POPOVER_ACCOUNT_SWITCHER_POSITION.horizontal + navigationBarWidth}}
                anchorAlignment={{
                    horizontal: CONST.MODAL.ANCHOR_ORIGIN_HORIZONTAL.LEFT,
                    vertical: CONST.MODAL.ANCHOR_ORIGIN_VERTICAL.TOP,
                }}
                menuItems={menuItems()}
                headerText={translate('delegate.switchAccount')}
                searchInputOptions={
                    shouldShowSearchInput
                        ? {
                              label: translate('workspace.people.findMember'),
                              value: searchInput,
                              onChangeText: setSearchInput,
                              shouldShowEmptyState: filteredMenuItems.length === 0 && searchInput.length > 0,
                              style: styles.mb2,
                          }
                        : undefined
                }
                containerStyles={[{maxHeight: windowHeight / 2}, styles.mw100, shouldUseNarrowLayout ? {} : styles.accountSwitcherPopover]}
                headerStyles={styles.pv2}
                innerContainerStyle={styles.pb0}
                shouldUseScrollView
                shouldUpdateFocusedIndex={false}
                enableEdgeToEdgeBottomSafeAreaPadding
                shouldShowRadioButton
            />
        </>
    );
}

export default AccountSwitcherButton;

import Badge from '@components/Badge';
import ConnectionStatusBadge from '@components/ConnectionStatusBadge';
import ConnectionStatusMessage from '@components/ConnectionStatusMessage';
import Icon from '@components/Icon';
import MenuItem from '@components/MenuItem';
import {useMenuItemConfig, useMenuItemInteraction} from '@components/MenuItem/MenuItemContext';
import OfflineWithFeedback from '@components/OfflineWithFeedback';
import PlaidCardFeedIcon from '@components/PlaidCardFeedIcon';
import type {PopoverMenuItem} from '@components/PopoverMenu';
import PressableWithFeedback from '@components/Pressable/PressableWithFeedback';
import type RenderHTML from '@components/RenderHTML';
import Text from '@components/Text';
import ThreeDotsMenu from '@components/ThreeDotsMenu';

import useLayoutSpacing from '@hooks/useLayoutSpacing';
import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useStyleUtils from '@hooks/useStyleUtils';
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';

import {openExternalLink} from '@libs/actions/Link';
import {getBankAccountState, hasBankAccountAllowDebit, isBankAccountPartiallySetup} from '@libs/BankAccountUtils';
import getButtonState from '@libs/getButtonState';
import Log from '@libs/Log';
import createDynamicRoute from '@libs/Navigation/helpers/dynamicRoutesUtils/createDynamicRoute';
import Navigation from '@libs/Navigation/Navigation';

import variables from '@styles/variables';

import {clearAddPaymentMethodError, clearDeletePaymentMethodError} from '@userActions/PaymentMethods';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import {DYNAMIC_ROUTES} from '@src/ROUTES';
import type {Route} from '@src/ROUTES';
import type {BankIcon} from '@src/types/onyx/Bank';
import type {Errors} from '@src/types/onyx/OnyxCommon';
import type PaymentMethod from '@src/types/onyx/PaymentMethod';
import {isEmptyObject} from '@src/types/utils/EmptyObject';
import type IconAsset from '@src/types/utils/IconAsset';

import type {ComponentProps} from 'react';
import type {GestureResponderEvent, StyleProp, ViewStyle} from 'react-native';
import type {ValueOf} from 'type-fest';

import React, {useRef} from 'react';
import {View} from 'react-native';

import GlobalReimbursementsEnabledIcon from './GlobalReimbursementsEnabledIcon';
import PendingDigitalWalletApprovalRow from './PendingDigitalWalletApprovalRow';
import WalletPromptRow from './WalletPromptRow';
import WiseMoreInfoNeededRow from './WiseMoreInfoNeededRow';
import WiseSetupInProgressRow from './WiseSetupInProgressRow';

type ConnectionStatusDetails = {
    statusText: string;
    statusTone?: 'default' | 'success' | 'danger';
    statusBadgeTone?: 'default' | 'success' | 'danger';
    tooltipText?: string;
    message?: string;
    actionText?: string;
    onActionPress?: () => void;
    isActionDisabled?: boolean;
    onLinkPress?: ComponentProps<typeof RenderHTML>['onLinkPress'];
};

type PaymentMethodItem = PaymentMethod & {
    key?: string;
    title?: string;
    description: string;
    onPress?: (e: GestureResponderEvent | KeyboardEvent | undefined) => void;

    /** Renders the row as a link to this route on web, so it can be opened in a new tab */
    linkRoute?: Route;

    isGroupedCardDomain?: boolean;
    canDismissError?: boolean;
    disabled?: boolean;
    shouldShowRightIcon?: boolean;
    shouldShowThreeDotsMenu?: boolean;
    interactive?: boolean;
    brickRoadIndicator?: ValueOf<typeof CONST.BRICK_ROAD_INDICATOR_STATUS>;
    errors?: Errors;
    iconRight?: IconAsset;
    isMethodActive?: boolean;
    isInactive?: boolean;
    cardID?: number;
    plaidUrl?: string;
    onThreeDotsMenuPress?: (e: GestureResponderEvent | KeyboardEvent | undefined) => void;
    isCardFrozen?: boolean;
    /** Whether the personal bank account is missing required personal info (name, address, phone) */
    isMissingPersonalInfo?: boolean;
    connectionStatus?: ConnectionStatusDetails;
    shouldShowErrorMessages?: boolean;
    /** Whether to show the "Add details" CTA row below a virtual Expensify Card when personal details are missing */
    shouldShowMissingPersonalDetailsAction?: boolean;

    /** ID of the Expensify Card awaiting a wallet addition approval, which shows the "Review" CTA row */
    digitalWalletApprovalCardID?: number;

    /** Wallet the addition was requested from, used to name it in the "Review" CTA row */
    digitalWalletProvider?: ValueOf<typeof CONST.EXPENSIFY_CARD.WALLET_PROVIDER>;

    /** The bank account Wise asked for more info on, which shows the "More information needed" row */
    wiseMoreInfoNeeded?: {
        bankAccountID: number;
    };

    /** The bank account's Wise onboarding that is in progress, which shows the in-progress row */
    wiseSetupInProgress?: {
        bankAccountID: number;

        /** Whether Wise is reviewing the onboarding with nothing for the admin to do, so the row says it is in review */
        isInReview: boolean;

        /** Whether the onboarding is already with Wise, so the row links to the status page instead of the intro */
        isOnboardingSubmitted: boolean;
    };

    /** Whether the bank account is set up for global reimbursements, which shows a globe next to its name */
    isGlobalReimbursementsEnabled?: boolean;
} & BankIcon;

type PaymentMethodListItemProps = {
    item: PaymentMethodItem;

    /** Whether to show the default badge for this payment method */
    shouldShowDefaultBadge: boolean;

    threeDotsMenuItems?: PopoverMenuItem[];
    onThreeDotsMenuPress?: (e: GestureResponderEvent | KeyboardEvent | undefined) => void;
    listItemStyle?: StyleProp<ViewStyle>;
};

function dismissError(item: PaymentMethodItem) {
    if (item.cardID) {
        clearDeletePaymentMethodError(ONYXKEYS.CARD_LIST, item.cardID);
        return;
    }

    const hasErrors = !isEmptyObject(item.errors);
    const isBankAccount = item.accountType === CONST.PAYMENT_METHODS.PERSONAL_BANK_ACCOUNT;
    const paymentList = isBankAccount ? ONYXKEYS.BANK_ACCOUNT_LIST : ONYXKEYS.FUND_LIST;
    const paymentID = isBankAccount ? item.accountData?.bankAccountID : item.accountData?.fundID;

    if (!paymentID) {
        Log.info('Unable to clear payment method error: ', undefined, item);
        return;
    }

    if (item.pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE || hasErrors) {
        clearDeletePaymentMethodError(paymentList, paymentID);
        if (!isBankAccount) {
            clearDeletePaymentMethodError(ONYXKEYS.FUND_LIST, paymentID);
        }
    } else {
        clearAddPaymentMethodError(paymentList, paymentID);
        if (!isBankAccount) {
            clearAddPaymentMethodError(ONYXKEYS.FUND_LIST, paymentID);
        }
    }
}

function isAccountInSetupState(account: PaymentMethodItem) {
    return isBankAccountPartiallySetup(getBankAccountState(account.accountData));
}

function isBusinessBankAccountLocked(account: PaymentMethodItem) {
    return getBankAccountState(account.accountData) === CONST.BANK_ACCOUNT.STATE.LOCKED && hasBankAccountAllowDebit(account.accountData);
}

function isAccountNeedingAction(account: PaymentMethodItem) {
    return isAccountInSetupState(account) || !!account.isMissingPersonalInfo;
}

type PaymentMethodRightIconProps = {
    src: IconAsset;

    /** Whether the payment method is the active one, which tints the icon */
    isComplete?: boolean;
};

/** A trailing icon other than the chevron, tinted by the row's state */
function PaymentMethodRightIcon({src, isComplete}: PaymentMethodRightIconProps) {
    const styles = useThemeStyles();
    const StyleUtils = useStyleUtils();
    const {isDisabled, isInteractive} = useMenuItemConfig();
    const {isHovered, isPressed} = useMenuItemInteraction();

    return (
        <View style={[styles.menuItemTrailingIcon, isDisabled && styles.cursorDisabled]}>
            <Icon
                src={src}
                fill={StyleUtils.getIconFillColor({buttonState: getButtonState({isActive: isHovered, isPressed, isComplete, isDisabled, isInteractive})})}
                width={variables.iconSizeNormal}
                height={variables.iconSizeNormal}
            />
        </View>
    );
}

/** The bank or card logo: a Plaid institution logo when the method has one, the bank icon otherwise */
function PaymentMethodIcon({item}: {item: PaymentMethodItem}) {
    const styles = useThemeStyles();
    const {isHovered} = useMenuItemInteraction();

    return (
        <View style={[styles.popoverMenuIcon, item.iconStyles]}>
            {item.plaidUrl ? (
                <PlaidCardFeedIcon plaidUrl={item.plaidUrl} />
            ) : (
                <Icon
                    src={item.icon}
                    width={item.iconWidth ?? item.iconSize}
                    height={item.iconHeight ?? item.iconSize}
                    fill={typeof item.iconFill === 'function' ? item.iconFill(isHovered) : item.iconFill}
                />
            )}
        </View>
    );
}

function PaymentMethodListItem({item, shouldShowDefaultBadge, threeDotsMenuItems, listItemStyle}: PaymentMethodListItemProps) {
    const icons = useMemoizedLazyExpensifyIcons(['ArrowRight', 'DotIndicator', 'FreezeCard', 'QuestionMark']);
    const theme = useTheme();
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const {cardPaddingHorizontal, cardPaddingLeft} = useLayoutSpacing();

    const threeDotsMenuRef = useRef<{hidePopoverMenu: () => void; isPopupMenuVisible: boolean; onThreeDotsPress: () => void}>(null);
    const isInLockedState = isBusinessBankAccountLocked(item);
    const showThreeDotsMenu = item.shouldShowThreeDotsMenu !== false && !!threeDotsMenuItems && !isInLockedState;
    const isNeedingAction = isAccountNeedingAction(item);
    const digitalWalletApprovalCardID = item.digitalWalletApprovalCardID;
    const connectionStatus = item.connectionStatus;
    const hasStatusMessages = !!connectionStatus || !!item.wiseMoreInfoNeeded || !!item.wiseSetupInProgress;

    // Check if this is a Chase personal bank account connected via Plaid
    const isChaseAccountConnectedViaPlaid =
        item.accountType === CONST.PAYMENT_METHODS.PERSONAL_BANK_ACCOUNT &&
        item.accountData?.additionalData?.bankName?.toLowerCase() === CONST.BANK_NAMES.CHASE &&
        !!(item.accountData?.additionalData?.plaidAccountID ?? item.accountData?.plaidAccountID);

    const handleRowPress = (e: GestureResponderEvent | KeyboardEvent | undefined) => {
        if (isInLockedState) {
            if (item.onThreeDotsMenuPress) {
                item.onThreeDotsMenuPress(e);
            } else {
                item.onPress?.(e);
            }
            return;
        }

        if (isNeedingAction || !showThreeDotsMenu || (item.cardID && item.onThreeDotsMenuPress)) {
            item.onPress?.(e);
        } else if (threeDotsMenuRef.current) {
            threeDotsMenuRef.current.onThreeDotsPress();
        }
    };

    let badgeText: string | undefined;
    if (connectionStatus) {
        badgeText = shouldShowDefaultBadge ? translate('paymentMethodList.defaultPaymentMethod') : undefined;
    } else if (isInLockedState) {
        badgeText = translate('common.locked');
    } else if (isNeedingAction) {
        badgeText = translate('common.review');
    } else if (shouldShowDefaultBadge) {
        badgeText = translate('paymentMethodList.defaultPaymentMethod');
    }

    let badgeIcon: IconAsset | undefined;
    if (!item.connectionStatus && isInLockedState) {
        badgeIcon = icons.DotIndicator;
    }

    // Card state pills (below title, next to description)
    let descriptionAddon;
    if (isNeedingAction && shouldShowDefaultBadge) {
        descriptionAddon = (
            <Badge
                text={translate('paymentMethodList.defaultPaymentMethod')}
                isCondensed
                badgeStyles={[styles.ml0]}
            />
        );
    } else if (item.isCardFrozen) {
        descriptionAddon = (
            <Badge
                text={translate('cardPage.frozen')}
                icon={icons.FreezeCard}
                isCondensed
                badgeStyles={[styles.ml0]}
                iconStyles={[styles.mr1]}
            />
        );
    } else if (item.connectionStatus) {
        descriptionAddon = (
            <ConnectionStatusBadge
                text={item.connectionStatus.statusText}
                tone={item.connectionStatus.statusBadgeTone ?? item.connectionStatus.statusTone}
                tooltipText={item.connectionStatus.tooltipText}
            />
        );
    } else if (item.isInactive) {
        descriptionAddon = (
            <Badge
                text={translate('walletPage.cardInactive')}
                isCondensed
                badgeStyles={[styles.ml0]}
            />
        );
    } else {
        descriptionAddon = undefined;
    }

    const rightComponent = showThreeDotsMenu ? (
        <View style={styles.alignSelfCenter}>
            <ThreeDotsMenu
                sentryLabel={CONST.SENTRY_LABEL.PAYMENT_METHOD_LIST_ITEM.THREE_DOTS_MENU}
                shouldSelfPosition
                onIconPress={item.onThreeDotsMenuPress ?? item.onPress}
                menuItems={threeDotsMenuItems}
                anchorAlignment={{horizontal: CONST.MODAL.ANCHOR_ORIGIN_HORIZONTAL.RIGHT, vertical: CONST.MODAL.ANCHOR_ORIGIN_VERTICAL.TOP}}
                shouldOverlay
                isNested
                threeDotsMenuRef={threeDotsMenuRef}
                disabled={item.disabled}
            />
        </View>
    ) : undefined;
    const isInteractive = item.interactive ?? true;
    const brickRoadIndicator = connectionStatus?.message ? undefined : item.brickRoadIndicator;
    const iconRight = isNeedingAction ? undefined : item.iconRight;
    const shouldShowRightIcon = !showThreeDotsMenu && !!item.shouldShowRightIcon;
    const rowProps = {
        onPress: isInteractive ? handleRowPress : undefined,
        linkRoute: item.linkRoute,
        sentryLabel: CONST.SENTRY_LABEL.PAYMENT_METHOD_LIST_ITEM.ROW,
        isDisabled: item.disabled,
        style: [styles.paymentMethod, listItemStyle],
    };
    const row = (
        <MenuItem.Row>
            <MenuItem.Leading>
                <PaymentMethodIcon item={item} />
            </MenuItem.Leading>
            <MenuItem.Content>
                {!!item.title && (
                    <View style={[styles.flexRow, styles.alignItemsCenter, styles.mw100]}>
                        <MenuItem.Title forwardedFSClass={CONST.FULLSTORY.CLASS.MASK}>{item.title}</MenuItem.Title>
                        {!!item.isGlobalReimbursementsEnabled && <GlobalReimbursementsEnabledIcon onPress={handleRowPress} />}
                    </View>
                )}
                {(!!item.description || !!descriptionAddon) && (
                    <View style={[styles.flexRow, styles.alignItemsCenter]}>
                        {descriptionAddon}
                        {!!item.description && (
                            <Text style={[styles.flex1, !!descriptionAddon && styles.ml2]}>
                                <MenuItem.Description forwardedFSClass={CONST.FULLSTORY.CLASS.MASK}>{item.description}</MenuItem.Description>
                            </Text>
                        )}
                    </View>
                )}
            </MenuItem.Content>
            <MenuItem.Trailing>
                {!!badgeText && (
                    <Badge
                        text={badgeText}
                        icon={badgeIcon}
                        badgeStyles={styles.ml0}
                        success={connectionStatus ? undefined : isNeedingAction || undefined}
                        error={connectionStatus ? undefined : isInLockedState}
                    />
                )}
                {!!brickRoadIndicator && <MenuItem.BrickRoadIndicator status={brickRoadIndicator} />}
                {/* An arrow, or no icon at all, is the chevron. Any other icon, like the three dots of a row without a menu, is tinted by the row's state */}
                {shouldShowRightIcon &&
                    (!iconRight || iconRight === icons.ArrowRight ? (
                        <MenuItem.Chevron />
                    ) : (
                        <PaymentMethodRightIcon
                            src={iconRight}
                            isComplete={item.isMethodActive}
                        />
                    ))}
                {rightComponent}
            </MenuItem.Trailing>
        </MenuItem.Row>
    );

    const bankAccountLabel = `${item.title ?? ''}, ${item.description}`;
    const actionAccessibilityLabel = connectionStatus?.actionText ? `${connectionStatus.actionText} ${bankAccountLabel}` : undefined;

    return (
        <OfflineWithFeedback
            onClose={item.canDismissError ? () => dismissError(item) : undefined}
            pendingAction={item.pendingAction}
            errors={item.errors}
            errorRowStyles={styles.paymentMethodErrorRow}
            shouldShowErrorMessages={!!item.errors && (item.shouldShowErrorMessages ?? true)}
        >
            {hasStatusMessages ? (
                <MenuItem.SharedBackground>
                    <MenuItem.SharedBackgroundRoot {...rowProps}>{row}</MenuItem.SharedBackgroundRoot>
                    {!!connectionStatus?.message && (
                        <View style={styles.mb2}>
                            <ConnectionStatusMessage
                                message={connectionStatus.message}
                                actionText={connectionStatus.actionText}
                                actionAccessibilityLabel={actionAccessibilityLabel}
                                onActionPress={connectionStatus.onActionPress}
                                actionSentryLabel={CONST.SENTRY_LABEL.PAYMENT_METHOD_LIST_ITEM.CONNECTION_STATUS_ACTION}
                                isActionDisabled={connectionStatus.isActionDisabled}
                                statusTone={connectionStatus.statusTone}
                                onLinkPress={connectionStatus.onLinkPress}
                            />
                        </View>
                    )}
                    {!!item.wiseMoreInfoNeeded && (
                        <View style={styles.mb2}>
                            <WiseMoreInfoNeededRow bankAccountID={item.wiseMoreInfoNeeded.bankAccountID} />
                        </View>
                    )}
                    {!!item.wiseSetupInProgress && (
                        <View style={styles.mb2}>
                            <WiseSetupInProgressRow
                                bankAccountID={item.wiseSetupInProgress.bankAccountID}
                                isInReview={item.wiseSetupInProgress.isInReview}
                                isOnboardingSubmitted={item.wiseSetupInProgress.isOnboardingSubmitted}
                                bankAccountLabel={bankAccountLabel}
                            />
                        </View>
                    )}
                </MenuItem.SharedBackground>
            ) : (
                <MenuItem.Root {...rowProps}>{row}</MenuItem.Root>
            )}
            {!!item.shouldShowMissingPersonalDetailsAction && !!item.cardID && (
                <WalletPromptRow
                    message={translate('walletPage.addVirtualCardPersonalDetails.subtitle')}
                    shouldShowSuccessMessage={false}
                    buttonText={translate('walletPage.addVirtualCardPersonalDetails.cta')}
                    onButtonPress={() => Navigation.navigate(createDynamicRoute(DYNAMIC_ROUTES.MISSING_PERSONAL_DETAILS.getRoute(String(item.cardID))))}
                    buttonSentryLabel={CONST.SENTRY_LABEL.SETTINGS_WALLET.MISSING_PERSONAL_DETAILS_ADD}
                    style={[styles.pv3, cardPaddingHorizontal]}
                />
            )}
            {!!digitalWalletApprovalCardID && (
                <PendingDigitalWalletApprovalRow
                    cardID={digitalWalletApprovalCardID}
                    walletProvider={item.digitalWalletProvider}
                    style={[styles.pv3, cardPaddingHorizontal]}
                />
            )}
            {isChaseAccountConnectedViaPlaid && (
                <View style={[styles.pb3, cardPaddingLeft]}>
                    <PressableWithFeedback
                        onPress={() => openExternalLink(CONST.CHASE_ACCOUNT_NUMBER_HELP_URL)}
                        style={[styles.flexRow, styles.alignItemsCenter, styles.alignSelfStart]}
                        accessibilityLabel={translate('walletPage.chaseAccountNumberDifferent')}
                        role={CONST.ROLE.LINK}
                        sentryLabel={CONST.SENTRY_LABEL.PAYMENT_METHOD_LIST_ITEM.CHASE_ACCOUNT_HELP}
                    >
                        <Icon
                            src={icons.QuestionMark}
                            height={variables.iconSizeSmall}
                            width={variables.iconSizeSmall}
                            fill={theme.textSupporting}
                            additionalStyles={[styles.mr1]}
                        />
                        <Text style={[styles.mutedNormalTextLabel, styles.label]}>{translate('walletPage.chaseAccountNumberDifferent')}</Text>
                    </PressableWithFeedback>
                </View>
            )}
        </OfflineWithFeedback>
    );
}

export type {PaymentMethodItem};
export default PaymentMethodListItem;

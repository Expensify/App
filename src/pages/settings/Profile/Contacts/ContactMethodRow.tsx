/**
 * One contact method on the Contact methods page. A validated one shows what it's used for and a menu to make it the
 * default, use it for alerts, or remove it. An unvalidated one opens its details page, where the user verifies it.
 */
import Badge from '@components/Badge';
import {useDelegateNoAccessActions, useDelegateNoAccessState} from '@components/DelegateNoAccessModalProvider';
import Icon from '@components/Icon';
import {useLockedAccountActions, useLockedAccountState} from '@components/LockedAccountModalProvider';
import MenuItem from '@components/MenuItem';
import OfflineWithFeedback from '@components/OfflineWithFeedback';
import {useSession} from '@components/OnyxListItemProvider';
import type {PopoverMenuItem} from '@components/PopoverMenu';
import RenderHTML from '@components/RenderHTML';
import ThreeDotsMenu from '@components/ThreeDotsMenu';

import useConfirmRemoveContactMethod from '@hooks/useConfirmRemoveContactMethod';
import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';
import useUserSecurityGroup from '@hooks/useUserSecurityGroup';

import {deleteContactMethod, dismissContactMethodError, setContactMethodWhatsAppPreference} from '@libs/actions/User';
import {getLatestErrorField} from '@libs/ErrorUtils';
import createDynamicRoute from '@libs/Navigation/helpers/dynamicRoutesUtils/createDynamicRoute';
import Navigation from '@libs/Navigation/Navigation';
import Parser from '@libs/Parser';
import {isSMSSupportedPhoneNumber} from '@libs/PhoneNumber';
import {expensifyLoginsSelector} from '@libs/UserUtils';
import type {ContactMethodListOption} from '@libs/UserUtils';

import FontUtils from '@styles/utils/FontUtils';

import {close} from '@userActions/Modal';
import {callIfAuthenticated} from '@userActions/Session';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES, {DYNAMIC_ROUTES} from '@src/ROUTES';
import type {Errors} from '@src/types/onyx/OnyxCommon';

import {Str} from 'expensify-common';
import React from 'react';
import {View} from 'react-native';

// The menu's actions can fail after the user is back on the list, and a verified row has no details page to show the error on
const ROW_ACTION_ERROR_FIELDS = ['defaultLogin', 'alertLogin', 'deletedLogin'] as const;
const PLAIN_PHONE_ERROR_FIELDS_WITHOUT_WHATSAPP = ['defaultLogin', 'alertLogin', 'deletedLogin', 'whatsAppPreference'] as const;
const WHATSAPP_ROW_ERROR_FIELDS = ['whatsAppPreference'] as const;

type ContactMethodRowContentProps = {
    title: string;
    description: string;
    isDefault: boolean;
    isAlert: boolean;
    isWhatsApp: boolean;

    /** Whether the description's links can be pressed, which they can't inside a row that is pressable itself */
    shouldShowDescriptionLinks: boolean;
};

function ContactMethodRowContent({title, description, isDefault, isAlert, isWhatsApp, shouldShowDescriptionLinks}: ContactMethodRowContentProps) {
    const styles = useThemeStyles();
    const theme = useTheme();
    const {translate} = useLocalize();
    const icons = useMemoizedLazyExpensifyIcons(['WhatsApp']);

    return (
        <MenuItem.Content>
            <View style={[styles.flexRow, styles.alignItemsCenter, styles.gap2]}>
                {isWhatsApp && (
                    <Icon
                        src={icons.WhatsApp}
                        fill={theme.icon}
                        size={CONST.ICON_SIZE.SMALL}
                    />
                )}
                <MenuItem.Title
                    style={FontUtils.fontFamily.platform.EXP_NEUE}
                    forwardedFSClass={isWhatsApp ? undefined : CONST.FULLSTORY.CLASS.MASK}
                >
                    {title}
                </MenuItem.Title>
                {isDefault && (
                    <Badge
                        text={translate('common.default')}
                        isCondensed
                        badgeStyles={[styles.ml0, styles.flexShrink0]}
                    />
                )}
                {isAlert && (
                    <Badge
                        text={translate('contacts.alerts')}
                        isCondensed
                        badgeStyles={[styles.ml0, styles.flexShrink0]}
                    />
                )}
            </View>
            {!!description && shouldShowDescriptionLinks && <RenderHTML html={`<muted-text-label>${description}</muted-text-label>`} />}
            {!!description && !shouldShowDescriptionLinks && <MenuItem.Description>{Parser.htmlToText(description)}</MenuItem.Description>}
        </MenuItem.Content>
    );
}

type ContactMethodRowProps = {
    contactMethod: ContactMethodListOption;

    /** The screen the contact methods page goes back to, kept when a menu action reopens the page */
    backTo: string;
};

function ContactMethodRow({contactMethod, backTo}: ContactMethodRowProps) {
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const icons = useMemoizedLazyExpensifyIcons(['Bell', 'Star', 'Trashcan']);
    const session = useSession();
    const [loginList] = useOnyx(ONYXKEYS.LOGINS, {selector: expensifyLoginsSelector});
    const {securityGroup} = useUserSecurityGroup();
    const {isActingAsDelegate} = useDelegateNoAccessState();
    const {showDelegateNoAccessModal} = useDelegateNoAccessActions();
    const {isAccountLocked} = useLockedAccountState();
    const {showLockedAccountModal} = useLockedAccountActions();
    const confirmRemoveContactMethod = useConfirmRemoveContactMethod();

    const {partnerUserID, menuItemTitle, description, indicator, pendingAction, isDefault, isAlert, isValidated, isWhatsApp = false, hasWhatsAppRow = false} = contactMethod;
    const isPhone = Str.isSMSLogin(partnerUserID);
    const isSMSSupportedPhone = isPhone && isSMSSupportedPhoneNumber(partnerUserID);

    const openDetails = () => Navigation.navigate(createDynamicRoute(DYNAMIC_ROUTES.CONTACT_METHOD_DETAILS.getRoute(partnerUserID)));

    if (!isValidated) {
        return (
            <OfflineWithFeedback pendingAction={pendingAction}>
                <MenuItem.Root
                    sentryLabel={CONST.SENTRY_LABEL.SETTINGS_PROFILE.CONTACT_METHOD_ROW}
                    onPress={callIfAuthenticated(openDetails, session)}
                    isDisabled={!!pendingAction}
                >
                    <MenuItem.Row>
                        <ContactMethodRowContent
                            title={menuItemTitle}
                            description={description}
                            isDefault={isDefault}
                            isAlert={isAlert}
                            isWhatsApp={false}
                            shouldShowDescriptionLinks={false}
                        />
                        <MenuItem.Trailing>
                            {!!indicator && <MenuItem.BrickRoadIndicator status={indicator} />}
                            <MenuItem.Chevron />
                        </MenuItem.Trailing>
                    </MenuItem.Row>
                </MenuItem.Root>
            </OfflineWithFeedback>
        );
    }

    const setAsDefault = () => {
        if (isActingAsDelegate) {
            showDelegateNoAccessModal();
            return;
        }
        if (isAccountLocked) {
            showLockedAccountModal();
            return;
        }
        Navigation.navigate(ROUTES.SETTINGS_CONTACT_METHOD_SET_DEFAULT_CONFIRM.getRoute(partnerUserID, backTo));
    };

    const setAsAlertContactMethod = () => {
        if (isActingAsDelegate) {
            showDelegateNoAccessModal();
            return;
        }
        if (isAccountLocked) {
            showLockedAccountModal();
            return;
        }
        Navigation.navigate(createDynamicRoute(DYNAMIC_ROUTES.USE_CONTACT_METHOD_FOR_ALERTS.getRoute(partnerUserID, isWhatsApp)));
    };

    const remove = async () => {
        if (isActingAsDelegate) {
            showDelegateNoAccessModal();
            return;
        }
        if (!(await confirmRemoveContactMethod())) {
            return;
        }
        if (isWhatsApp) {
            const login = loginList?.[partnerUserID];
            // A phone that gets its alerts by SMS keeps them when only WhatsApp is disconnected
            const shouldClearAlertLogin = isAlert && !!login?.isAlertLogin;
            setContactMethodWhatsAppPreference(partnerUserID, false, shouldClearAlertLogin, !!login?.isWhatsAppAlert);
            return;
        }
        deleteContactMethod(partnerUserID, loginList ?? {});
    };

    let errorFields: readonly string[] = ROW_ACTION_ERROR_FIELDS;
    if (isWhatsApp) {
        errorFields = WHATSAPP_ROW_ERROR_FIELDS;
    } else if (isPhone && !hasWhatsAppRow) {
        errorFields = PLAIN_PHONE_ERROR_FIELDS_WITHOUT_WHATSAPP;
    }
    const rowActionErrors: Errors = {};
    for (const field of errorFields) {
        Object.assign(rowActionErrors, getLatestErrorField(loginList?.[partnerUserID], field));
    }

    const isRestrictedPrimaryLogin = !!securityGroup?.enableRestrictedPrimaryLogin;
    const canUseForAlerts = !isAlert && (isWhatsApp || !isPhone || isSMSSupportedPhone);

    const menuItems: PopoverMenuItem[] = [];
    if (!isWhatsApp && !isDefault && !isRestrictedPrimaryLogin) {
        menuItems.push({
            icon: icons.Star,
            text: translate('contacts.setAsDefault'),
            sentryLabel: CONST.SENTRY_LABEL.SETTINGS_PROFILE.CONTACT_METHOD_MENU_SET_AS_DEFAULT,
            onSelected: setAsDefault,
        });
    }
    if (canUseForAlerts) {
        menuItems.push({
            icon: icons.Bell,
            text: translate('contacts.useForAlerts'),
            sentryLabel: CONST.SENTRY_LABEL.SETTINGS_PROFILE.CONTACT_METHOD_MENU_USE_FOR_ALERTS,
            onSelected: setAsAlertContactMethod,
        });
    }
    if (!isDefault) {
        menuItems.push({
            icon: icons.Trashcan,
            text: translate('common.remove'),
            sentryLabel: CONST.SENTRY_LABEL.SETTINGS_PROFILE.CONTACT_METHOD_MENU_REMOVE,
            onSelected: () => close(remove),
        });
    }

    // A queued alert or WhatsApp change greys the row out like the other pending changes, so no second change starts from stale data
    const rowPendingAction = pendingAction ?? loginList?.[partnerUserID]?.pendingFields?.alertLogin;

    return (
        <OfflineWithFeedback
            pendingAction={rowPendingAction}
            errors={rowActionErrors}
            errorRowStyles={[styles.ph5, styles.mtn2]}
            onClose={() => dismissContactMethodError(partnerUserID, errorFields)}
        >
            {/* The row has no press action, so it stays out of the accessibility tree and the menu button stays reachable */}
            <MenuItem.Root shouldBeAccessible={false}>
                <MenuItem.Row>
                    <ContactMethodRowContent
                        title={menuItemTitle}
                        description={description}
                        isDefault={isDefault}
                        isAlert={isAlert}
                        isWhatsApp={isWhatsApp}
                        shouldShowDescriptionLinks
                    />
                    <MenuItem.Trailing>
                        {!!indicator && <MenuItem.BrickRoadIndicator status={indicator} />}
                        {menuItems.length > 0 && (
                            <ThreeDotsMenu
                                shouldSelfPosition
                                sentryLabel={CONST.SENTRY_LABEL.SETTINGS_PROFILE.CONTACT_METHOD_MENU}
                                menuItems={menuItems}
                                disabled={!!rowPendingAction}
                                anchorAlignment={{
                                    horizontal: CONST.MODAL.ANCHOR_ORIGIN_HORIZONTAL.RIGHT,
                                    vertical: CONST.MODAL.ANCHOR_ORIGIN_VERTICAL.TOP,
                                }}
                            />
                        )}
                    </MenuItem.Trailing>
                </MenuItem.Row>
                {isDefault && isRestrictedPrimaryLogin && <MenuItem.HelpText message={translate('contacts.yourDefaultContactMethodRestrictedSwitch')} />}
            </MenuItem.Root>
        </OfflineWithFeedback>
    );
}

export default ContactMethodRow;

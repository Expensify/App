import Button from '@components/Button';
import {useDelegateNoAccessActions, useDelegateNoAccessState} from '@components/DelegateNoAccessModalProvider';
import FixedFooter from '@components/FixedFooter';
import HeaderWithBackButtonAndTitle from '@components/Header/composed/HeaderWithBackButtonAndTitle';
import {useLockedAccountActions, useLockedAccountState} from '@components/LockedAccountModalProvider';
import MenuItem from '@components/MenuItem';
import OfflineWithFeedback from '@components/OfflineWithFeedback';
import RenderHTML from '@components/RenderHTML';
import ScreenWrapper from '@components/ScreenWrapper';
import ScrollView from '@components/ScrollView';

import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import usePermissions from '@hooks/usePermissions';
import useThemeStyles from '@hooks/useThemeStyles';

import createDynamicRoute from '@libs/Navigation/helpers/dynamicRoutesUtils/createDynamicRoute';
import Navigation from '@libs/Navigation/Navigation';
import {expensifyLoginsSelector, getContactMethodsOptions, getIntegrationServerLoginCopy, getLoginKey, integrationServerLoginsSelector} from '@libs/UserUtils';

import FontUtils from '@styles/utils/FontUtils';

import {callIfAuthenticated} from '@userActions/Session';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import {DYNAMIC_ROUTES} from '@src/ROUTES';

import {isUserValidatedSelector} from '@selectors/Account';
import React from 'react';
import {View} from 'react-native';

import ContactMethodList from './ContactMethodList';
import ContactMethodSectionTitle from './ContactMethodSectionTitle';

function DynamicContactMethodsPage() {
    const styles = useThemeStyles();
    const {translate, formatPhoneNumber} = useLocalize();
    const [loginList] = useOnyx(ONYXKEYS.LOGINS, {selector: expensifyLoginsSelector});
    const [integrationServerLogins] = useOnyx(ONYXKEYS.LOGINS, {selector: integrationServerLoginsSelector});
    const [session] = useOnyx(ONYXKEYS.SESSION);

    const {isActingAsDelegate} = useDelegateNoAccessState();
    const {showDelegateNoAccessModal} = useDelegateNoAccessActions();
    const [isUserValidated] = useOnyx(ONYXKEYS.ACCOUNT, {selector: isUserValidatedSelector});
    const {isAccountLocked} = useLockedAccountState();
    const {showLockedAccountModal} = useLockedAccountActions();
    const {isBetaEnabled} = usePermissions();
    const isAlertContactMethodEnabled = isBetaEnabled(CONST.BETAS.SMS_CARD_ALERTS);

    const options = isAlertContactMethodEnabled ? [] : getContactMethodsOptions(translate, formatPhoneNumber, loginList, session?.email);

    const addNewContactMethod = () => {
        if (isActingAsDelegate) {
            showDelegateNoAccessModal();
            return;
        }
        if (isAccountLocked) {
            showLockedAccountModal();
            return;
        }

        if (!isUserValidated) {
            Navigation.navigate(createDynamicRoute(DYNAMIC_ROUTES.VERIFY_ACCOUNT.path));
            return;
        }
        Navigation.navigate(createDynamicRoute(DYNAMIC_ROUTES.NEW_CONTACT_METHOD_CONFIRM_VALIDATE_CODE.path));
    };

    return (
        <ScreenWrapper
            shouldEnableKeyboardAvoidingView={false}
            testID="DynamicContactMethodsPage"
        >
            <HeaderWithBackButtonAndTitle title={translate('contacts.contactMethods')} />
            <ScrollView contentContainerStyle={styles.flexGrow1}>
                <View style={[styles.ph5, styles.mv3, styles.flexRow, styles.flexWrap]}>
                    <RenderHTML
                        html={
                            isAlertContactMethodEnabled
                                ? `${translate('contacts.helpText', {email: CONST.EMAIL.RECEIPTS})} ${translate('contacts.helpTextWhatsAppAddition')}`
                                : translate('contacts.helpText', {email: CONST.EMAIL.RECEIPTS})
                        }
                    />
                </View>
                {isAlertContactMethodEnabled && <ContactMethodList />}
                {options.map(
                    (option) =>
                        !!option && (
                            <OfflineWithFeedback
                                pendingAction={option.pendingAction}
                                key={option.partnerUserID}
                            >
                                <MenuItem.Root
                                    sentryLabel={CONST.SENTRY_LABEL.SETTINGS_PROFILE.CONTACT_METHOD_ROW}
                                    onPress={callIfAuthenticated(
                                        () => Navigation.navigate(createDynamicRoute(DYNAMIC_ROUTES.CONTACT_METHOD_DETAILS.getRoute(option.partnerUserID))),
                                        session,
                                    )}
                                    isDisabled={!!option.pendingAction}
                                >
                                    <MenuItem.Row>
                                        <MenuItem.Content>
                                            <MenuItem.Title style={FontUtils.fontFamily.platform.EXP_NEUE}>{option.menuItemTitle}</MenuItem.Title>
                                            {!!option.description && <MenuItem.Description>{option.description}</MenuItem.Description>}
                                        </MenuItem.Content>
                                        <MenuItem.Trailing>
                                            {!!option.indicator && <MenuItem.BrickRoadIndicator status={option.indicator} />}
                                            <MenuItem.Chevron />
                                        </MenuItem.Trailing>
                                    </MenuItem.Row>
                                </MenuItem.Root>
                            </OfflineWithFeedback>
                        ),
                )}
                {!!integrationServerLogins && integrationServerLogins.length > 0 && (
                    <>
                        <View style={styles.dividerLine} />
                        {isAlertContactMethodEnabled && <ContactMethodSectionTitle>{translate('contacts.integrationServerLogin.title')}</ContactMethodSectionTitle>}
                    </>
                )}
                {integrationServerLogins?.map((login) => {
                    const {title, description} = getIntegrationServerLoginCopy(login, translate);
                    return (
                        <OfflineWithFeedback
                            pendingAction={login.pendingAction}
                            key={getLoginKey(login)}
                        >
                            <MenuItem.Root
                                onPress={() => Navigation.navigate(createDynamicRoute(DYNAMIC_ROUTES.CONTACT_METHOD_DETAILS.getRoute(login.partnerUserID)))}
                                isDisabled={!!login.pendingAction}
                                sentryLabel={CONST.SENTRY_LABEL.SETTINGS_PROFILE.INTEGRATION_SERVER_LOGIN}
                                accessibilityLabel={[title, login.partnerUserID, description].join(', ')}
                            >
                                <MenuItem.Row>
                                    {isAlertContactMethodEnabled ? (
                                        <MenuItem.Content>
                                            <MenuItem.Title style={FontUtils.fontFamily.platform.EXP_NEUE}>{login.partnerUserID}</MenuItem.Title>
                                            <MenuItem.Description>{description}</MenuItem.Description>
                                        </MenuItem.Content>
                                    ) : (
                                        <MenuItem.Content>
                                            <MenuItem.Label>{title}</MenuItem.Label>
                                            <MenuItem.FieldValue>{login.partnerUserID}</MenuItem.FieldValue>
                                            <MenuItem.Description>{description}</MenuItem.Description>
                                        </MenuItem.Content>
                                    )}
                                    <MenuItem.Trailing>
                                        {!!login.errorFields?.revoke && <MenuItem.BrickRoadIndicator status={CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR} />}
                                        <MenuItem.Chevron />
                                    </MenuItem.Trailing>
                                </MenuItem.Row>
                            </MenuItem.Root>
                        </OfflineWithFeedback>
                    );
                })}
                <FixedFooter style={[styles.mtAuto, styles.pt5]}>
                    <Button
                        sentryLabel={CONST.SENTRY_LABEL.SETTINGS_PROFILE.NEW_CONTACT_METHOD}
                        size={CONST.BUTTON_SIZE.LARGE}
                        variant={CONST.BUTTON_VARIANT.SUCCESS}
                        onPress={addNewContactMethod}
                    >
                        <Button.KeyboardShortcut />
                        <Button.Text>{translate('contacts.newContactMethod')}</Button.Text>
                    </Button>
                </FixedFooter>
            </ScrollView>
        </ScreenWrapper>
    );
}

export default DynamicContactMethodsPage;

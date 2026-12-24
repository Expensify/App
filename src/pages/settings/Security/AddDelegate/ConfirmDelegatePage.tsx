import UserAvatar from '@components/Avatar/UserAvatar';
import Button from '@components/Button';
import ButtonDisabledWhenOffline from '@components/Button/composed/ButtonDisabledWhenOffline';
import DelegateNoAccessWrapper from '@components/DelegateNoAccessWrapper';
import FormHelpMessage from '@components/FormHelpMessage';
import HeaderPageLayout from '@components/HeaderPageLayout';
import MenuItem from '@components/MenuItem';
import MenuItemField from '@components/MenuItem/presets/MenuItemField';
import Text from '@components/Text';

import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import usePersonalDetailByLogin from '@hooks/usePersonalDetailByLogin';
import useThemeStyles from '@hooks/useThemeStyles';

import AccountUtils from '@libs/AccountUtils';
import Navigation from '@libs/Navigation/Navigation';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import type {SettingsNavigatorParamList} from '@libs/Navigation/types';

import CONST from '@src/CONST';
import ROUTES from '@src/ROUTES';
import type SCREENS from '@src/SCREENS';

import React from 'react';
import {View} from 'react-native';

type ConfirmDelegatePageProps = PlatformStackScreenProps<SettingsNavigatorParamList, typeof SCREENS.SETTINGS.DELEGATE.DELEGATE_CONFIRM>;

function ConfirmDelegatePage({route}: ConfirmDelegatePageProps) {
    const icons = useMemoizedLazyExpensifyIcons(['FallbackAvatar']);
    const {translate, formatPhoneNumber} = useLocalize();

    const styles = useThemeStyles();
    const login = route.params.login;
    const roleParam = route.params.role;

    const personalDetails = usePersonalDetailByLogin(login);
    // Resolve the role after the last hook so React Compiler can cache the dependent JSX.
    const role = AccountUtils.getDelegateRole(roleParam);
    const avatarIcon = personalDetails?.avatar ?? icons.FallbackAvatar;
    const formattedLogin = formatPhoneNumber(login ?? '');
    // An account that never set a name carries its login in `displayName`, which for SMS is the full
    // `@expensify.sms` string. Format the resolved value so the title matches the description below it.
    const displayName = formatPhoneNumber(personalDetails?.displayName ?? login ?? '');

    const submitButton = (
        <ButtonDisabledWhenOffline
            sentryLabel={CONST.SENTRY_LABEL.SETTINGS_SECURITY.ADD_COPILOT_CONFIRM}
            variant={CONST.BUTTON_VARIANT.SUCCESS}
            size={CONST.BUTTON_SIZE.LARGE}
            style={styles.mt6}
            onPress={() => {
                Navigation.navigate(ROUTES.SETTINGS_DELEGATE_CONFIRM_VALIDATE_CODE.getRoute(login, roleParam));
            }}
        >
            <Button.KeyboardShortcut />
            <Button.Text>{translate('delegate.addCopilot')}</Button.Text>
        </ButtonDisabledWhenOffline>
    );

    return (
        <HeaderPageLayout
            onBackButtonPress={() => Navigation.goBack(ROUTES.SETTINGS_DELEGATE_ROLE.getRoute(login, roleParam))}
            title={translate('delegate.addCopilot')}
            testID="ConfirmDelegatePage"
            footer={submitButton}
            childrenContainerStyles={[styles.pt3, styles.gap6]}
            keyboardShouldPersistTaps="handled"
            shouldShowOfflineIndicatorInWideScreen
        >
            <DelegateNoAccessWrapper accessDeniedVariants={[CONST.DELEGATE.DENIED_ACCESS_VARIANTS.DELEGATE]}>
                <Text style={styles.ph5}>{translate('delegate.confirmCopilot')}</Text>
                <MenuItem.Root>
                    <MenuItem.Row>
                        <MenuItem.Leading>
                            <UserAvatar
                                source={avatarIcon}
                                accountID={personalDetails?.accountID ?? CONST.DEFAULT_NUMBER_ID}
                            />
                        </MenuItem.Leading>
                        <MenuItem.Content>
                            <MenuItem.Title>{displayName}</MenuItem.Title>
                            <MenuItem.Description>{formattedLogin}</MenuItem.Description>
                        </MenuItem.Content>
                    </MenuItem.Row>
                </MenuItem.Root>
                <View>
                    <MenuItemField
                        sentryLabel={CONST.SENTRY_LABEL.SETTINGS_SECURITY.ADD_COPILOT_ACCESS_LEVEL}
                        name={translate('delegate.accessLevel')}
                        value={translate('delegate.role', role)}
                        onPress={() => Navigation.navigate(ROUTES.SETTINGS_DELEGATE_ROLE.getRoute(login, roleParam, ROUTES.SETTINGS_DELEGATE_CONFIRM.getRoute(login, roleParam)))}
                        linkRoute={ROUTES.SETTINGS_DELEGATE_ROLE.getRoute(login, roleParam, ROUTES.SETTINGS_DELEGATE_CONFIRM.getRoute(login, roleParam))}
                    />
                    <FormHelpMessage
                        isError={false}
                        shouldShowRedDotIndicator={false}
                        message={translate('delegate.roleDescription', role)}
                        style={[styles.mt0, styles.ph5]}
                    />
                </View>
            </DelegateNoAccessWrapper>
        </HeaderPageLayout>
    );
}

export default ConfirmDelegatePage;

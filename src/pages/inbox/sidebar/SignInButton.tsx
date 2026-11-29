import Button from '@components/Button';
import PressableWithoutFeedback from '@components/Pressable/PressableWithoutFeedback';

import useLocalize from '@hooks/useLocalize';
import useThemeStyles from '@hooks/useThemeStyles';

import {signOutAndRedirectToSignIn} from '@userActions/Session';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import React from 'react';
import {View} from 'react-native';
import Onyx from 'react-native-onyx';

function SignInButton() {
    const styles = useThemeStyles();
    const {translate} = useLocalize();

    return (
        <PressableWithoutFeedback
            accessibilityLabel={translate('sidebarScreen.buttonMySettings')}
            role={CONST.ROLE.BUTTON}
            onPress={async () => {
                signOutAndRedirectToSignIn(await Onyx.get(ONYXKEYS.SESSION), undefined);
            }}
            sentryLabel={CONST.SENTRY_LABEL.SIDEBAR.SIGN_IN_BUTTON}
        >
            <View style={[styles.signInButtonAvatar, styles.ph2]}>
                <Button
                    sentryLabel={CONST.SENTRY_LABEL.SIDEBAR.SIGN_IN_BUTTON}
                    variant={CONST.BUTTON_VARIANT.SUCCESS}
                    onPress={async () => {
                        signOutAndRedirectToSignIn(await Onyx.get(ONYXKEYS.SESSION), undefined);
                    }}
                >
                    <Button.Text>{translate('common.signIn')}</Button.Text>
                </Button>
            </View>
        </PressableWithoutFeedback>
    );
}

export default SignInButton;

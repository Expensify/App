import FullPageNotFoundView from '@components/BlockingViews/FullPageNotFoundView';
import ExpensifyWordmark from '@components/ExpensifyWordmark';
import Icon from '@components/Icon';
import Text from '@components/Text';
import TextLink from '@components/TextLink';

import {useMemoizedLazyIllustrations} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';

import {signInWithValidateCode} from '@libs/actions/Session';
import Navigation from '@libs/Navigation/Navigation';
import {isValidValidateCode} from '@libs/ValidationUtils';

import variables from '@styles/variables';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import {authTokenSelector} from '@src/selectors/Session';

import React from 'react';
import {View} from 'react-native';
import Onyx from 'react-native-onyx';

type ValidateCodeModalProps = {
    /** Code to display. */
    code: string;
    /** The ID of the account to which the code belongs. */
    accountID: number;
};

function ValidateCodeModal({code, accountID}: ValidateCodeModalProps) {
    const theme = useTheme();
    const styles = useThemeStyles();
    const illustrations = useMemoizedLazyIllustrations(['ValidateCode']);
    const [authToken] = useOnyx(ONYXKEYS.SESSION, {selector: authTokenSelector});
    const signInHere = async () => {
        const [session, preferredLocale] = await Onyx.multiGet([ONYXKEYS.SESSION, ONYXKEYS.NVP_PREFERRED_LOCALE]);
        signInWithValidateCode(accountID, code, preferredLocale, session);
    };
    const {translate} = useLocalize();
    const {shouldUseNarrowLayout} = useResponsiveLayout();
    const isValidCode = isValidValidateCode(code);

    return (
        <FullPageNotFoundView
            testID="validate-code-not-found"
            shouldShow={!isValidCode}
            shouldForceFullScreen={!isValidCode}
            shouldShowBackButton={shouldUseNarrowLayout}
            onLinkPress={() => {
                Navigation.goBack();
            }}
        >
            <View
                style={styles.deeplinkWrapperContainer}
                testID="validate-code"
            >
                <View style={styles.deeplinkWrapperMessage}>
                    <View style={styles.mb2}>
                        <Icon
                            width={variables.modalTopIconWidth}
                            height={variables.modalTopIconHeight}
                            src={illustrations.ValidateCode}
                        />
                    </View>
                    <Text style={[styles.textHeadline, styles.textAlignCenter]}>{translate('validateCodeModal.title')}</Text>
                    <View style={[styles.mt2, styles.mb2]}>
                        <Text style={styles.textAlignCenter}>
                            {translate('validateCodeModal.description')}
                            {!authToken && (
                                <>
                                    {translate('validateCodeModal.or')}{' '}
                                    <TextLink
                                        onPress={signInHere}
                                        sentryLabel={CONST.SENTRY_LABEL.VALIDATE_CODE_MODAL.SIGN_IN_HERE_LINK}
                                    >
                                        {translate('validateCodeModal.signInHere')}
                                    </TextLink>
                                </>
                            )}
                            .
                        </Text>
                    </View>
                    <View style={styles.mt6}>
                        <Text
                            style={styles.validateCodeDigits}
                            fsClass={CONST.FULLSTORY.CLASS.MASK}
                        >
                            {code}
                        </Text>
                    </View>
                    <View style={[styles.mt6]}>
                        <Text style={styles.textAlignCenter}>{translate('validateCodeModal.doNotShare')}</Text>
                    </View>
                </View>
                <View style={styles.deeplinkWrapperFooter}>
                    <Icon
                        width={variables.modalWordmarkWidth}
                        height={variables.modalWordmarkHeight}
                        fill={theme.success}
                        src={ExpensifyWordmark}
                    />
                </View>
            </View>
        </FullPageNotFoundView>
    );
}

export default ValidateCodeModal;

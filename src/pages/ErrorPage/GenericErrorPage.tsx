import Button from '@components/Button';
import HorizontalSafeArea from '@components/HorizontalSafeArea';
import Icon from '@components/Icon';
import ImageSVG from '@components/ImageSVG';
import SafeAreaConsumer from '@components/SafeAreaConsumer';
import Text from '@components/Text';
import TextLink from '@components/TextLink';

import useIsAuthenticated from '@hooks/useIsAuthenticated';
import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import usePageRefresh from '@hooks/usePageRefresh';
import useStyleUtils from '@hooks/useStyleUtils';
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';

import isChunkLoadError from '@libs/isChunkLoadError';

import variables from '@styles/variables';

import {signOutAndRedirectToSignIn} from '@userActions/Session';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import React from 'react';
import {View} from 'react-native';
import Onyx from 'react-native-onyx';

import ErrorBodyText from './ErrorBodyText';

function GenericErrorPage({error}: {error?: Error}) {
    const theme = useTheme();
    const styles = useThemeStyles();
    const StyleUtils = useStyleUtils();
    const isAuthenticated = useIsAuthenticated();
    const {translate} = useLocalize();
    const chunkLoadError = isChunkLoadError(error);
    const refreshPage = usePageRefresh();
    const icons = useMemoizedLazyExpensifyIcons(['ExpensifyWordmark', 'Bug']);

    return (
        <HorizontalSafeArea>
            <SafeAreaConsumer>
                {({paddingBottom}) => (
                    <View style={[styles.flex1, styles.pt10, styles.ph5, StyleUtils.getErrorPageContainerStyle(Number(paddingBottom))]}>
                        <View style={[styles.flex1, styles.alignItemsCenter, styles.justifyContentCenter]}>
                            <View>
                                <View style={styles.mb5}>
                                    <Icon
                                        src={icons.Bug}
                                        height={variables.componentSizeNormal}
                                        width={variables.componentSizeNormal}
                                        fill={theme.iconSuccessFill}
                                    />
                                </View>
                                <View style={styles.mb5}>
                                    <Text
                                        accessibilityRole={CONST.ROLE.HEADER}
                                        style={[styles.textHeadline]}
                                    >
                                        {translate('genericErrorPage.title')}
                                    </Text>
                                </View>
                                <View style={styles.mb5}>
                                    <ErrorBodyText />
                                    <Text>
                                        {`${translate('genericErrorPage.body.helpTextConcierge')} `}
                                        <TextLink
                                            sentryLabel={CONST.SENTRY_LABEL.ERROR_PAGE.CONCIERGE_EMAIL_LINK}
                                            href={`mailto:${CONST.EMAIL.CONCIERGE}`}
                                            style={[styles.link]}
                                        >
                                            {CONST.EMAIL.CONCIERGE}
                                        </TextLink>
                                    </Text>
                                </View>
                                <View style={[styles.flexRow]}>
                                    <View style={[styles.flex1, styles.flexRow]}>
                                        <Button
                                            sentryLabel={CONST.SENTRY_LABEL.ERROR_PAGE.REFRESH}
                                            variant={CONST.BUTTON_VARIANT.SUCCESS}
                                            style={styles.mr3}
                                            onPress={() => refreshPage(chunkLoadError)}
                                        >
                                            <Button.Text>{translate('genericErrorPage.refresh')}</Button.Text>
                                        </Button>
                                        {isAuthenticated && (
                                            <Button
                                                sentryLabel={CONST.SENTRY_LABEL.ERROR_PAGE.SIGN_OUT}
                                                onPress={async () => {
                                                    const [session, credentials, stashedSession, stashedCredentials] = await Onyx.multiGet([
                                                        ONYXKEYS.SESSION,
                                                        ONYXKEYS.CREDENTIALS,
                                                        ONYXKEYS.STASHED_SESSION,
                                                        ONYXKEYS.STASHED_CREDENTIALS,
                                                    ]);
                                                    signOutAndRedirectToSignIn(session, credentials, stashedSession, stashedCredentials);
                                                    refreshPage();
                                                }}
                                            >
                                                <Button.Text>{translate('initialSettingsPage.signOut')}</Button.Text>
                                            </Button>
                                        )}
                                    </View>
                                </View>
                            </View>
                        </View>
                        <View>
                            <View style={[styles.flex1, styles.flexRow, styles.justifyContentCenter]}>
                                <ImageSVG
                                    contentFit="contain"
                                    src={icons.ExpensifyWordmark}
                                    height={30}
                                    width={80}
                                    fill={theme.text}
                                />
                            </View>
                        </View>
                    </View>
                )}
            </SafeAreaConsumer>
        </HorizontalSafeArea>
    );
}

export default GenericErrorPage;

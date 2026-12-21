import useIsInSidePanel from '@hooks/useIsInSidePanel';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useSplitNavigatorSidebarWidth from '@hooks/useSplitNavigatorSidebarWidth';
import useThemeStyles from '@hooks/useThemeStyles';
import useWindowDimensions from '@hooks/useWindowDimensions';

import variables from '@styles/variables';

import {signOutAndRedirectToSignIn} from '@userActions/Session';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import SCREENS from '@src/SCREENS';

import React from 'react';
import {View} from 'react-native';
import Onyx from 'react-native-onyx';

import AvatarWithDisplayName from './AvatarWithDisplayName';
import Button from './Button';
import ExpensifyWordmark from './ExpensifyWordmark';
import Text from './Text';

type AnonymousReportFooterProps = {
    reportID: string | undefined;
};

function AnonymousReportFooter({reportID}: AnonymousReportFooterProps) {
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const isInSidePanel = useIsInSidePanel();
    const {shouldUseNarrowLayout} = useResponsiveLayout();
    const {windowWidth} = useWindowDimensions();
    const [report] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`);
    // The report sits beside the Inbox LHN, which the user may have dragged off its default width.
    const {width: inboxSidebarWidth} = useSplitNavigatorSidebarWidth(SCREENS.INBOX);
    const isSmallSizeLayout = windowWidth - (shouldUseNarrowLayout ? 0 : inboxSidebarWidth) < variables.anonymousReportFooterBreakpoint || isInSidePanel;

    return (
        <View style={[styles.anonymousRoomFooter, styles.anonymousRoomFooterFlexDirection(isSmallSizeLayout)]}>
            <View style={[styles.flexRow, styles.flexShrink1]}>
                <AvatarWithDisplayName
                    report={report}
                    isAnonymous
                    shouldEnableDetailPageNavigation
                />
            </View>
            <View style={[styles.flexRow, styles.alignItemsCenter, styles.anonymousRoomFooterWordmarkAndLogoContainer(isSmallSizeLayout)]}>
                <View style={[isSmallSizeLayout ? styles.mr1 : styles.mr4, styles.flexShrink1]}>
                    <View style={[isSmallSizeLayout ? styles.alignItemsStart : styles.alignItemsEnd]}>
                        <ExpensifyWordmark style={styles.anonymousRoomFooterLogo} />
                    </View>
                    <Text style={styles.anonymousRoomFooterLogoTaglineText}>{translate('anonymousReportFooter.logoTagline')}</Text>
                </View>
                <View style={[styles.anonymousRoomFooterSignInButton]}>
                    <Button
                        sentryLabel={CONST.SENTRY_LABEL.ANONYMOUS_REPORT_FOOTER.SIGN_IN_BUTTON}
                        variant={CONST.BUTTON_VARIANT.SUCCESS}
                        onPress={async () => {
                            signOutAndRedirectToSignIn(await Onyx.get(ONYXKEYS.SESSION));
                        }}
                    >
                        <Button.Text>{translate('common.signIn')}</Button.Text>
                    </Button>
                </View>
            </View>
        </View>
    );
}

export default AnonymousReportFooter;

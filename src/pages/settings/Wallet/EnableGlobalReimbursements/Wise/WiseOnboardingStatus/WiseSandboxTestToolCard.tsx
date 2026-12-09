/**
 * Lets Expensify and Applause testers make the Wise sandbox act on the onboarding. Never shown on production.
 */
import Badge from '@components/Badge';
import Text from '@components/Text';

import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useEnvironment from '@hooks/useEnvironment';
import useLocalize from '@hooks/useLocalize';
import useThemeStyles from '@hooks/useThemeStyles';

import isWiseSimulationTester from '@libs/isWiseSimulationTester';

import type {ReactNode} from 'react';

import React from 'react';
import {View} from 'react-native';

type WiseSandboxTestToolCardProps = {
    children: ReactNode;
};

function WiseSandboxTestToolCard({children}: WiseSandboxTestToolCardProps) {
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const {isProduction} = useEnvironment();
    const {login: currentUserLogin} = useCurrentUserPersonalDetails();

    if (isProduction || !isWiseSimulationTester(currentUserLogin)) {
        return null;
    }

    return (
        <View style={[styles.borderedContentCard, styles.p4, styles.mh5, styles.mb4]}>
            <View style={[styles.flexRow, styles.alignItemsCenter, styles.justifyContentBetween]}>
                <Text style={styles.textStrong}>{translate('walletPage.wiseOnboarding.sandbox.title')}</Text>
                <Badge
                    text={translate('walletPage.wiseOnboarding.sandbox.testTool')}
                    isCondensed
                />
            </View>
            <Text style={[styles.textLabelSupporting, styles.mt1]}>{translate('walletPage.wiseOnboarding.sandbox.description')}</Text>
            <View style={[styles.flexRow, styles.flexWrap, styles.gap2, styles.mt3]}>{children}</View>
        </View>
    );
}

export default WiseSandboxTestToolCard;

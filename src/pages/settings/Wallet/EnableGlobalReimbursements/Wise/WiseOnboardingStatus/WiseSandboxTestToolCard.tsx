/**
 * Lets Expensify and Applause testers make the Wise sandbox act on the onboarding. Never shown on production.
 */
import Badge from '@components/Badge';
import ErrorMessageRow from '@components/ErrorMessageRow';
import Text from '@components/Text';

import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useEnvironment from '@hooks/useEnvironment';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import useThemeStyles from '@hooks/useThemeStyles';

import isWiseSimulationTester from '@libs/isWiseSimulationTester';

import {clearWiseOnboardingSimulationError} from '@userActions/Wise';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import type {ReactNode} from 'react';

import React from 'react';
import {View} from 'react-native';

type WiseSandboxTestToolCardProps = {
    bankAccountID: number;
    children: ReactNode;
};

function WiseSandboxTestToolCard({bankAccountID, children}: WiseSandboxTestToolCardProps) {
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const {isProduction} = useEnvironment();
    const {login: currentUserLogin} = useCurrentUserPersonalDetails();
    const [simulationErrors] = useOnyx(ONYXKEYS.BANK_ACCOUNT_LIST, {selector: (bankAccountList) => bankAccountList?.[bankAccountID]?.errorFields?.[CONST.WISE.SIMULATION_ERROR_FIELD]});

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
            <ErrorMessageRow
                errors={simulationErrors}
                errorRowStyles={styles.mt3}
                onDismiss={() => clearWiseOnboardingSimulationError(bankAccountID)}
            />
        </View>
    );
}

export default WiseSandboxTestToolCard;

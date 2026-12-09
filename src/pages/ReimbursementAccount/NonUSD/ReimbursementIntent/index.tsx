import Icon from '@components/Icon';
import InteractiveStepWrapper from '@components/InteractiveStepWrapper';
import MenuItem from '@components/MenuItem';
import ScrollView from '@components/ScrollView';
import Text from '@components/Text';

import {useMemoizedLazyIllustrations} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useThemeStyles from '@hooks/useThemeStyles';

import Navigation from '@libs/Navigation/Navigation';

import type NonUSDPageProps from '@pages/ReimbursementAccount/NonUSD/types';

import variables from '@styles/variables';

import CONST from '@src/CONST';
import ROUTES from '@src/ROUTES';
import type IconAsset from '@src/types/utils/IconAsset';
import type {SentryLabel} from '@src/types/utils/SentryLabel';

import React from 'react';

type IntentOptionProps = {
    /** Illustration shown at the start of the row */
    illustration: IconAsset;

    title: string;

    description: string;

    onPress?: () => void;

    sentryLabel: SentryLabel;
};

function IntentOption({illustration, title, description, onPress, sentryLabel}: IntentOptionProps) {
    const styles = useThemeStyles();

    return (
        <MenuItem.Root
            onPress={onPress}
            style={styles.purposeMenuItem}
            sentryLabel={sentryLabel}
        >
            <MenuItem.Row>
                <MenuItem.Leading>
                    <Icon
                        src={illustration}
                        width={variables.menuIconSize}
                        height={variables.menuIconSize}
                        additionalStyles={[styles.ml3, styles.mr2]}
                    />
                </MenuItem.Leading>
                <MenuItem.Content>
                    <MenuItem.Title>{title}</MenuItem.Title>
                    <MenuItem.Description>{description}</MenuItem.Description>
                </MenuItem.Content>
                <MenuItem.Trailing>
                    <MenuItem.Chevron />
                </MenuItem.Trailing>
            </MenuItem.Row>
        </MenuItem.Root>
    );
}

/**
 * Lets an AUD workspace choose between setting up its account to pay through Expensify,
 * or to pay outside of Expensify with ABA files.
 */
function ReimbursementIntent({onSubmit, onBackButtonPress, policyID, backTo}: NonUSDPageProps) {
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const illustrations = useMemoizedLazyIllustrations(['HandCard', 'Report']);

    return (
        <InteractiveStepWrapper
            wrapperID="ReimbursementIntent"
            handleBackButtonPress={onBackButtonPress}
            headerTitle={translate('bankAccount.addBankAccount')}
        >
            <ScrollView contentContainerStyle={styles.mh5}>
                <Text style={styles.textHeadlineLineHeightXXL}>{translate('reimbursementIntentStep.title')}</Text>
                <Text style={[styles.textSupporting, styles.mt1, styles.mb6]}>{translate('reimbursementIntentStep.subtitle')}</Text>
                <IntentOption
                    illustration={illustrations.HandCard}
                    title={translate('reimbursementIntentStep.payViaExpensify')}
                    description={translate('reimbursementIntentStep.payViaExpensifyDescription')}
                    onPress={onSubmit}
                    sentryLabel={CONST.SENTRY_LABEL.REIMBURSEMENT_ACCOUNT.REIMBURSEMENT_INTENT_PAY_VIA_EXPENSIFY}
                />
                <IntentOption
                    illustration={illustrations.Report}
                    title={translate('reimbursementIntentStep.payViaABAFile')}
                    description={translate('reimbursementIntentStep.payViaABAFileDescription')}
                    onPress={() => Navigation.navigate(ROUTES.BANK_ACCOUNT_ABA_WITHDRAWAL_SETUP.getRoute({policyID, backTo}))}
                    sentryLabel={CONST.SENTRY_LABEL.REIMBURSEMENT_ACCOUNT.REIMBURSEMENT_INTENT_PAY_VIA_ABA_FILE}
                />
            </ScrollView>
        </InteractiveStepWrapper>
    );
}

export default ReimbursementIntent;

import Button from '@components/Button';
import FixedFooter from '@components/FixedFooter';
import {ModalActions} from '@components/Modal/Global/ModalContext';
import ScrollView from '@components/ScrollView';
import WorkspaceEmptyStateSection from '@components/WorkspaceEmptyStateSection';

import useConfirmModal from '@hooks/useConfirmModal';
import {useMemoizedLazyIllustrations} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import usePermissions from '@hooks/usePermissions';
import usePolicyData from '@hooks/usePolicyData';
import useThemeStyles from '@hooks/useThemeStyles';

import {enablePolicyTaxes} from '@libs/actions/Policy/Policy';
import Navigation from '@libs/Navigation/Navigation';
import {hasAccountingConnections} from '@libs/PolicyUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';

import React from 'react';
import {View} from 'react-native';

type RuleTaxesDisabledEmptyStateProps = {
    /** ID of the policy the rule belongs to */
    policyID: string;
};

/** The taxes counterpart of {@link RuleCategoriesDisabledEmptyState}, so a rule picker explains a disabled feature
 * rather than showing an empty list. */
function RuleTaxesDisabledEmptyState({policyID}: RuleTaxesDisabledEmptyStateProps) {
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const {isBetaEnabledOrUnknown} = usePermissions();
    const isVendorMatchingBetaEnabled = isBetaEnabledOrUnknown(CONST.BETAS.VENDOR_MATCHING);
    const illustrations = useMemoizedLazyIllustrations(['Coins']);
    const policyData = usePolicyData(policyID);
    const [governmentMileageRates] = useOnyx(ONYXKEYS.GOVERNMENT_MILEAGE_RATES);
    const {showConfirmModal} = useConfirmModal();
    const isConnectedToAccounting = hasAccountingConnections(policyData.policy);

    const enableTaxes = async () => {
        // Accounting owns Taxes while a connection is active, same as the Taxes toggle on More features.
        if (isConnectedToAccounting) {
            const {action} = await showConfirmModal({
                title: translate('workspace.moreFeatures.connectionsWarningModal.featureEnabledTitle'),
                prompt: translate('workspace.moreFeatures.connectionsWarningModal.featureEnabledText'),
                confirmText: translate('workspace.moreFeatures.connectionsWarningModal.manageSettings'),
                cancelText: translate('common.cancel'),
            });
            if (action !== ModalActions.CONFIRM) {
                return;
            }
            Navigation.navigate(ROUTES.WORKSPACE_CONNECTIONS.getRoute(policyID, undefined, undefined, undefined, undefined, CONST.TAB.CONNECTIONS.ACCOUNTING));
            return;
        }

        enablePolicyTaxes(policyID, true, isVendorMatchingBetaEnabled, {policy: policyData.policy, governmentMileageRates, policyData}, false);
    };

    return (
        <View style={[styles.flex1]}>
            <ScrollView contentContainerStyle={[styles.flexGrow1, styles.justifyContentCenter, styles.alignItemsCenter]}>
                <WorkspaceEmptyStateSection
                    shouldStyleAsCard={false}
                    icon={illustrations.Coins}
                    title={translate('workspace.rules.taxesDisabledEmptyState.title')}
                    subtitle={translate('workspace.rules.taxesDisabledEmptyState.subtitle')}
                />
            </ScrollView>
            <FixedFooter style={[styles.pt5]}>
                <Button
                    sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.RULES.ENABLE_TAXES}
                    variant={CONST.BUTTON_VARIANT.SUCCESS}
                    size={CONST.BUTTON_SIZE.LARGE}
                    style={[styles.w100]}
                    onPress={enableTaxes}
                >
                    <Button.KeyboardShortcut />
                    <Button.Text>{translate('workspace.rules.taxesDisabledEmptyState.cta')}</Button.Text>
                </Button>
            </FixedFooter>
        </View>
    );
}

export default RuleTaxesDisabledEmptyState;

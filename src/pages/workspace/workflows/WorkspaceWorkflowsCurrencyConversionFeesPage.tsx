import HeaderWithBackButtonAndTitle from '@components/Header/composed/HeaderWithBackButtonAndTitle';
import OfflineWithFeedback from '@components/OfflineWithFeedback';
import ScreenWrapper from '@components/ScreenWrapper';
import SelectionList from '@components/SelectionList';
import SingleSelectListItem from '@components/SelectionList/ListItem/SingleSelectListItem';
import Text from '@components/Text';
import TextLink from '@components/TextLink';

import useCanConfigureCurrencyConversionFees from '@hooks/useCanConfigureCurrencyConversionFees';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import usePermissions from '@hooks/usePermissions';
import useThemeStyles from '@hooks/useThemeStyles';

import {canUseMismatchedCurrencyPolicyBankAccount, getPolicyBankAccountCurrency} from '@libs/BankAccountUtils';
import {getLatestErrorField} from '@libs/ErrorUtils';
import Navigation from '@libs/Navigation/Navigation';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import type {WorkspaceSplitNavigatorParamList} from '@libs/Navigation/types';

import AccessOrNotFoundWrapper from '@pages/workspace/AccessOrNotFoundWrapper';
import withPolicy from '@pages/workspace/withPolicy';
import type {WithPolicyOnyxProps} from '@pages/workspace/withPolicy';

import {clearPolicyErrorField, setWorkspaceCurrencyConversionFeesPreference} from '@userActions/Policy/Policy';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type SCREENS from '@src/SCREENS';

import React, {useState} from 'react';

type CurrencyConversionFeesPreferenceKey = typeof CONST.POLICY.GLOBAL_REIMBURSEMENT_FX_PREFERENCE.COMPANY | typeof CONST.POLICY.GLOBAL_REIMBURSEMENT_FX_PREFERENCE.EMPLOYEE;

type WorkspaceWorkflowsCurrencyConversionFeesPageProps = WithPolicyOnyxProps &
    PlatformStackScreenProps<WorkspaceSplitNavigatorParamList, typeof SCREENS.WORKSPACE.WORKFLOWS_CURRENCY_CONVERSION_FEES>;

type CurrencyConversionFeesItem = {
    text: string;
    keyForList: CurrencyConversionFeesPreferenceKey;
    isSelected: boolean;
    isDisabled?: boolean;
    alternateText?: string;
};

function WorkspaceWorkflowsCurrencyConversionFeesPage({policy, route}: WorkspaceWorkflowsCurrencyConversionFeesPageProps) {
    const {translate} = useLocalize();
    const styles = useThemeStyles();
    const canConfigureCurrencyConversionFees = useCanConfigureCurrencyConversionFees(policy);
    const {isBetaEnabled} = usePermissions();
    const [bankAccountList] = useOnyx(ONYXKEYS.BANK_ACCOUNT_LIST);
    const isEmployeePaysDisabled =
        canUseMismatchedCurrencyPolicyBankAccount(policy?.achAccount, isBetaEnabled(CONST.BETAS.MISMATCHED_REIMBURSEMENT_CURRENCY), true, bankAccountList) &&
        getPolicyBankAccountCurrency(policy?.achAccount, bankAccountList) !== policy?.outputCurrency;

    const selectedPreference = policy?.globalReimbursementFXPreferCompany
        ? CONST.POLICY.GLOBAL_REIMBURSEMENT_FX_PREFERENCE.COMPANY
        : CONST.POLICY.GLOBAL_REIMBURSEMENT_FX_PREFERENCE.EMPLOYEE;

    const [draftPreference, setDraftPreference] = useState<CurrencyConversionFeesPreferenceKey>();
    const currentPreference = draftPreference ?? selectedPreference;

    const items: CurrencyConversionFeesItem[] = [
        {
            text: translate('workflowsCurrencyConversionFeesPage.companyPays'),
            keyForList: CONST.POLICY.GLOBAL_REIMBURSEMENT_FX_PREFERENCE.COMPANY,
            isSelected: currentPreference === CONST.POLICY.GLOBAL_REIMBURSEMENT_FX_PREFERENCE.COMPANY,
        },
        {
            text: translate('workflowsCurrencyConversionFeesPage.employeePays'),
            keyForList: CONST.POLICY.GLOBAL_REIMBURSEMENT_FX_PREFERENCE.EMPLOYEE,
            isSelected: currentPreference === CONST.POLICY.GLOBAL_REIMBURSEMENT_FX_PREFERENCE.EMPLOYEE,
            isDisabled: isEmployeePaysDisabled,
            alternateText: isEmployeePaysDisabled ? translate('workflowsCurrencyConversionFeesPage.employeePaysDisabledDescription') : undefined,
        },
    ];

    const onSelectPreference = (item: CurrencyConversionFeesItem) => {
        setDraftPreference(item.keyForList);
    };

    const saveCurrencyConversionFeesPreference = () => {
        const shouldPreferCompany = currentPreference === CONST.POLICY.GLOBAL_REIMBURSEMENT_FX_PREFERENCE.COMPANY;
        if (!!policy?.id && shouldPreferCompany !== !!policy.globalReimbursementFXPreferCompany) {
            setWorkspaceCurrencyConversionFeesPreference(policy.id, shouldPreferCompany, policy.globalReimbursementFXPreferCompany);
        }

        Navigation.goBack();
    };

    const confirmButtonOptions = {
        showButton: true,
        text: translate('common.save'),
        onConfirm: saveCurrencyConversionFeesPreference,
        isDisabled: currentPreference === selectedPreference,
    };

    const listHeaderContent = (
        <Text style={[styles.mh5, styles.mv3, styles.textLabelSupportingNormal]}>
            {translate('workflowsCurrencyConversionFeesPage.subtitle')}{' '}
            <TextLink
                sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.WORKFLOWS.CURRENCY_CONVERSION_FEES_LEARN_MORE_LINK}
                style={[styles.textLabel, styles.link]}
                href={CONST.ENABLE_GLOBAL_REIMBURSEMENT_HELP_URL}
            >
                {translate('common.learnMore')}
            </TextLink>
        </Text>
    );

    return (
        <AccessOrNotFoundWrapper
            accessVariants={[CONST.POLICY.ACCESS_VARIANTS.PAID]}
            policyID={route.params.policyID}
            featureName={CONST.POLICY.MORE_FEATURES.ARE_WORKFLOWS_ENABLED}
            policyFeature={CONST.POLICY.POLICY_FEATURE.WORKFLOWS_PAYMENTS}
            policyFeatureAccess={CONST.POLICY.POLICY_FEATURE_ACCESS.WRITE}
            shouldBeBlocked={!canConfigureCurrencyConversionFees}
        >
            <ScreenWrapper
                enableEdgeToEdgeBottomSafeAreaPadding
                testID="WorkspaceWorkflowsCurrencyConversionFeesPage"
            >
                <HeaderWithBackButtonAndTitle title={translate('workflowsCurrencyConversionFeesPage.title')} />
                <OfflineWithFeedback
                    pendingAction={policy?.pendingFields?.globalReimbursementFXPreferCompany}
                    errors={getLatestErrorField(policy ?? {}, CONST.POLICY.COLLECTION_KEYS.GLOBAL_REIMBURSEMENT_FX_PREFER_COMPANY)}
                    onClose={() => clearPolicyErrorField(policy?.id, CONST.POLICY.COLLECTION_KEYS.GLOBAL_REIMBURSEMENT_FX_PREFER_COMPANY)}
                    style={styles.flex1}
                    contentContainerStyle={styles.flex1}
                >
                    <SelectionList
                        ListItem={SingleSelectListItem}
                        data={items}
                        onSelectRow={onSelectPreference}
                        initiallyFocusedItemKey={selectedPreference}
                        customListHeaderContent={listHeaderContent}
                        confirmButtonOptions={confirmButtonOptions}
                        addBottomSafeAreaPadding
                    />
                </OfflineWithFeedback>
            </ScreenWrapper>
        </AccessOrNotFoundWrapper>
    );
}

WorkspaceWorkflowsCurrencyConversionFeesPage.displayName = 'WorkspaceWorkflowsCurrencyConversionFeesPage';

export default withPolicy(WorkspaceWorkflowsCurrencyConversionFeesPage);

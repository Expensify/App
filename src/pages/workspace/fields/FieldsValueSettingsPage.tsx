import HeaderWithBackButtonAndTitle from '@components/Header/composed/HeaderWithBackButtonAndTitle';
import MenuItemAction from '@components/MenuItem/presets/MenuItemAction';
import MenuItemField from '@components/MenuItem/presets/MenuItemField';
import {ModalActions} from '@components/Modal/Global/ModalContext';
import ScreenWrapper from '@components/ScreenWrapper';
import Switch from '@components/Switch';
import Text from '@components/Text';

import useConfirmModal from '@hooks/useConfirmModal';
import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import usePolicyFeatureWriteAccess from '@hooks/usePolicyFeatureWriteAccess';
import usePrevious from '@hooks/usePrevious';
import useThemeStyles from '@hooks/useThemeStyles';

import {deleteReportFieldsListValue, removeReportFieldListValue, setReportFieldsListValueEnabled, updateReportFieldListValueEnabled} from '@libs/actions/Policy/ReportField';
import Navigation from '@libs/Navigation/Navigation';
import type {PolicyFeature} from '@libs/PolicyUtils';
import {getReportFieldKey} from '@libs/ReportUtils';
import {isReportFieldImportedFromIntegration, isReportFieldTargetValid} from '@libs/WorkspaceReportFieldUtils';

import NotFoundPage from '@pages/ErrorPage/NotFoundPage';
import AccessOrNotFoundWrapper from '@pages/workspace/AccessOrNotFoundWrapper';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type {Route as Routes} from '@src/ROUTES';
import type {Policy} from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';
import type {ValueOf} from 'type-fest';

import React from 'react';
import {View} from 'react-native';

import useReportFieldDraftDiscardGuard from './useReportFieldDraftDiscardGuard';

type FieldsValueSettingsPageProps = {
    policy: OnyxEntry<Policy>;
    policyID: string;
    valueIndex: number;
    reportFieldID?: string;
    isInvoicePage: boolean;
    featureName: ValueOf<typeof CONST.POLICY.MORE_FEATURES>;
    policyFeature: PolicyFeature;
    getEditValueRoute: (isInvoiceRoute: boolean, policyID: string, valueIndex: number) => Routes;
    testID: string;
};

function FieldsValueSettingsPage({policy, policyID, valueIndex, reportFieldID, isInvoicePage, featureName, policyFeature, getEditValueRoute, testID}: FieldsValueSettingsPageProps) {
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const icons = useMemoizedLazyExpensifyIcons(['Trashcan']);
    const {showConfirmModal} = useConfirmModal();
    const [formDraft] = useOnyx(ONYXKEYS.FORMS.WORKSPACE_REPORT_FIELDS_FORM_DRAFT);
    const {canWrite, withReadOnlyFallback} = usePolicyFeatureWriteAccess(policy, policyFeature);
    const isCreatingField = !reportFieldID;
    const backToRoute = isCreatingField ? (isInvoicePage ? ROUTES.WORKSPACE_INVOICE_FIELDS_LIST_VALUES : ROUTES.WORKSPACE_REPORT_FIELDS_LIST_VALUES).getRoute(policyID) : undefined;

    useReportFieldDraftDiscardGuard(policyID, isInvoicePage, isCreatingField);

    let reportFieldValue: string;
    let reportFieldDisabledValue: boolean;
    if (reportFieldID) {
        const reportFieldKey = getReportFieldKey(reportFieldID);
        reportFieldValue = Object.values(policy?.fieldList?.[reportFieldKey]?.values ?? {})?.at(valueIndex) ?? '';
        reportFieldDisabledValue = Object.values(policy?.fieldList?.[reportFieldKey]?.disabledOptions ?? {})?.at(valueIndex) ?? false;
    } else {
        reportFieldValue = formDraft?.listValues?.[valueIndex] ?? '';
        reportFieldDisabledValue = formDraft?.disabledListValues?.[valueIndex] ?? false;
    }
    const [currentValueName, currentValueDisabled] = [reportFieldValue, reportFieldDisabledValue];

    const reportField = reportFieldID ? policy?.fieldList?.[getReportFieldKey(reportFieldID)] : undefined;
    const isImportedReportField = isReportFieldImportedFromIntegration(reportField, policy);
    const oldValueName = usePrevious(currentValueName);
    const expectedTarget = isInvoicePage ? CONST.REPORT_FIELD_TARGETS.INVOICE : CONST.REPORT_FIELD_TARGETS.EXPENSE;
    const isReportFieldInvalid = !!reportFieldID && (!reportField || !isReportFieldTargetValid(reportField, expectedTarget));
    const shouldUseInvoiceRoutes = isInvoicePage;

    if (isReportFieldInvalid || (!currentValueName && !oldValueName)) {
        return <NotFoundPage />;
    }

    const deleteListValueAndHideModal = () => {
        if (reportFieldID) {
            removeReportFieldListValue({policy, reportFieldID, valueIndexes: [valueIndex]});
        } else {
            deleteReportFieldsListValue({
                valueIndexes: [valueIndex],
                listValues: formDraft?.listValues ?? [],
                disabledListValues: formDraft?.disabledListValues ?? [],
            });
        }
        Navigation.goBack(backToRoute);
    };

    const showDeleteModal = () => {
        showConfirmModal({
            buttonVariant: CONST.BUTTON_VARIANT.DANGER,
            title: translate('workspace.reportFields.deleteValue'),
            prompt: translate('workspace.reportFields.deleteValuePrompt'),
            confirmText: translate('common.delete'),
            cancelText: translate('common.cancel'),
        }).then((result) => {
            if (result.action !== ModalActions.CONFIRM) {
                return;
            }

            deleteListValueAndHideModal();
        });
    };

    const updateListValueEnabled = (value: boolean) => {
        if (reportFieldID) {
            updateReportFieldListValueEnabled({policy, reportFieldID, valueIndexes: [Number(valueIndex)], enabled: value});
            return;
        }

        setReportFieldsListValueEnabled({
            valueIndexes: [valueIndex],
            enabled: value,
            disabledListValues: formDraft?.disabledListValues ?? [],
        });
    };

    const navigateToEditValue = () => {
        Navigation.navigate(getEditValueRoute(shouldUseInvoiceRoutes, policyID, valueIndex));
    };

    return (
        <AccessOrNotFoundWrapper
            accessVariants={[CONST.POLICY.ACCESS_VARIANTS.ADMIN, CONST.POLICY.ACCESS_VARIANTS.PAID]}
            policyID={policyID}
            featureName={featureName}
            policyFeature={policyFeature}
        >
            <ScreenWrapper
                enableEdgeToEdgeBottomSafeAreaPadding
                style={styles.defaultModalContainer}
                testID={testID}
            >
                <HeaderWithBackButtonAndTitle
                    title={currentValueName ?? oldValueName}
                    onBackButtonPress={() => Navigation.goBack(backToRoute)}
                />
                <View style={styles.flexGrow1}>
                    <View style={[styles.mt2, styles.mh5]}>
                        <View style={[styles.flexRow, styles.mb5, styles.mr2, styles.alignItemsCenter, styles.justifyContentBetween]}>
                            <Text
                                accessible={false}
                                aria-hidden
                            >
                                {translate('workspace.reportFields.enableValue')}
                            </Text>
                            <Switch
                                isOn={!currentValueDisabled}
                                accessibilityLabel={translate('workspace.reportFields.enableValue')}
                                sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.REPORT_FIELDS.VALUE_SETTINGS_ENABLE_SWITCH}
                                onToggle={updateListValueEnabled}
                                disabled={!canWrite}
                                disabledAction={withReadOnlyFallback()}
                                showLockIcon={!canWrite}
                            />
                        </View>
                    </View>
                    <MenuItemField
                        sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.REPORT_FIELDS.VALUE_SETTINGS_VALUE}
                        name={translate('common.value')}
                        value={currentValueName ?? oldValueName}
                        onPress={canWrite && !reportFieldID ? navigateToEditValue : undefined}
                    />
                    {canWrite && !isImportedReportField && (
                        <MenuItemAction
                            sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.REPORT_FIELDS.VALUE_SETTINGS_DELETE}
                            icon={icons.Trashcan}
                            title={translate('common.delete')}
                            onPress={showDeleteModal}
                        />
                    )}
                </View>
            </ScreenWrapper>
        </AccessOrNotFoundWrapper>
    );
}

export default FieldsValueSettingsPage;

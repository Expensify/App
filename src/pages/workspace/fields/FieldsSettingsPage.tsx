import HeaderWithBackButtonAndTitle from '@components/Header/composed/HeaderWithBackButtonAndTitle';
import MenuItemAction from '@components/MenuItem/presets/MenuItemAction';
import MenuItemField from '@components/MenuItem/presets/MenuItemField';
import {ModalActions} from '@components/Modal/Global/ModalContext';
import ScreenWrapper from '@components/ScreenWrapper';

import useConfirmModal from '@hooks/useConfirmModal';
import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import usePolicyFeatureWriteAccess from '@hooks/usePolicyFeatureWriteAccess';
import useReviewWorkspaceSettingsTaskCompletion from '@hooks/useReviewWorkspaceSettingsTaskCompletion';
import useThemeStyles from '@hooks/useThemeStyles';

import Navigation from '@libs/Navigation/Navigation';
import type {PolicyFeature} from '@libs/PolicyUtils';
import {getReportFieldKey, hasEnabledListValue, isFailedReportFieldAdd} from '@libs/ReportUtils';
import {getReportFieldInitialValue, getReportFieldTypeTranslationKey, isReportFieldImportedFromIntegration, isReportFieldTargetValid} from '@libs/WorkspaceReportFieldUtils';

import NotFoundPage from '@pages/ErrorPage/NotFoundPage';
import AccessOrNotFoundWrapper from '@pages/workspace/AccessOrNotFoundWrapper';

import {deleteReportFields} from '@userActions/Policy/ReportField';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Route as Routes} from '@src/ROUTES';
import type {Policy} from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';
import type {ValueOf} from 'type-fest';

import {Str} from 'expensify-common';
import React from 'react';
import {View} from 'react-native';
import Onyx from 'react-native-onyx';

type FieldsSettingsPageProps = {
    policy: OnyxEntry<Policy>;
    policyID: string;
    reportFieldID: string;
    featureName: ValueOf<typeof CONST.POLICY.MORE_FEATURES>;
    policyFeature: PolicyFeature;
    expectedTarget?: ValueOf<typeof CONST.REPORT_FIELD_TARGETS>;
    getListValuesRoute: (policyID: string, reportFieldID: string) => Routes;
    getInitialValueRoute: (policyID: string, reportFieldID: string) => Routes;
    deleteTitleKey?: 'workspace.reportFields.delete' | 'workspace.invoiceFields.delete';
    deletePromptKey?: 'workspace.reportFields.deleteConfirmation' | 'workspace.invoiceFields.deleteConfirmation';
    testID: string;
};

function FieldsSettingsPage({
    policy,
    policyID,
    reportFieldID,
    featureName,
    policyFeature,
    expectedTarget,
    getListValuesRoute,
    getInitialValueRoute,
    deleteTitleKey = 'workspace.reportFields.delete',
    deletePromptKey = 'workspace.reportFields.deleteConfirmation',
    testID,
}: FieldsSettingsPageProps) {
    const styles = useThemeStyles();
    const {translate, localeCompare} = useLocalize();
    const icons = useMemoizedLazyExpensifyIcons(['Trashcan']);
    const {showConfirmModal} = useConfirmModal();
    const {canWrite} = usePolicyFeatureWriteAccess(policy, policyFeature);
    const getReviewWorkspaceSettingsTaskCompletion = useReviewWorkspaceSettingsTaskCompletion();

    const reportFieldKey = getReportFieldKey(reportFieldID);
    const reportField = policy?.fieldList?.[reportFieldKey] ?? null;

    if (!reportField || isFailedReportFieldAdd(reportField) || !isReportFieldTargetValid(reportField, expectedTarget)) {
        return <NotFoundPage />;
    }

    const isImportedReportField = isReportFieldImportedFromIntegration(reportField, policy);

    const isDateFieldType = reportField.type === CONST.REPORT_FIELD_TYPES.DATE;
    const isListFieldType = reportField.type === CONST.REPORT_FIELD_TYPES.LIST;
    const isListFieldEmpty = isListFieldType && !hasEnabledListValue(reportField);
    const listValues = Object.values(policy?.fieldList?.[reportFieldKey]?.values ?? {})?.sort(localeCompare);

    const deleteReportFieldAndHideModal = async () => {
        // Only an expense list field's deletion updates the report snapshots, so skip the read for text and invoice fields.
        const reports =
            isListFieldType && expectedTarget === CONST.REPORT_FIELD_TARGETS.EXPENSE
                ? // eslint-disable-next-line rulesdir/no-onyx-get-snapshot-key -- Workspace settings never render inside a Search scope; deletion updates live report snapshots.
                  await Onyx.get(ONYXKEYS.COLLECTION.REPORT)
                : undefined;
        deleteReportFields({policy, reports, reportFieldsToUpdate: [reportFieldKey], reviewWorkspaceSettingsTaskData: getReviewWorkspaceSettingsTaskCompletion()});
        Navigation.goBack();
    };

    const showDeleteModal = () => {
        showConfirmModal({
            buttonVariant: CONST.BUTTON_VARIANT.DANGER,
            title: translate(deleteTitleKey),
            prompt: translate(deletePromptKey),
            confirmText: translate('common.delete'),
            cancelText: translate('common.cancel'),
        }).then((result) => {
            if (result.action !== ModalActions.CONFIRM) {
                return;
            }

            deleteReportFieldAndHideModal();
        });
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
                style={[styles.defaultModalContainer]}
                testID={testID}
            >
                <HeaderWithBackButtonAndTitle title={reportField.name} />
                <View style={styles.flexGrow1}>
                    <MenuItemField
                        value={reportField.name}
                        name={translate('common.name')}
                    />
                    <MenuItemField
                        value={Str.recapitalize(translate(getReportFieldTypeTranslationKey(reportField.type)))}
                        name={translate('common.type')}
                    />
                    {isListFieldType && (
                        <MenuItemField
                            sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.REPORT_FIELDS.SETTINGS_LIST_VALUES}
                            name={translate('workspace.reportFields.listValues')}
                            onPress={canWrite ? () => Navigation.navigate(getListValuesRoute(policyID, reportFieldID)) : undefined}
                            linkRoute={getListValuesRoute(policyID, reportFieldID)}
                            value={listValues.join(', ')}
                            numberOfLinesValue={5}
                        />
                    )}
                    {!isListFieldEmpty && (
                        <MenuItemField
                            sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.REPORT_FIELDS.SETTINGS_INITIAL_VALUE}
                            value={getReportFieldInitialValue(reportField, translate)}
                            name={translate('common.initialValue')}
                            onPress={canWrite && !isDateFieldType ? () => Navigation.navigate(getInitialValueRoute(policyID, reportFieldID)) : undefined}
                            linkRoute={getInitialValueRoute(policyID, reportFieldID)}
                        />
                    )}
                    {canWrite && !isImportedReportField && (
                        <View style={styles.flexGrow1}>
                            <MenuItemAction
                                sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.REPORT_FIELDS.SETTINGS_DELETE}
                                icon={icons.Trashcan}
                                title={translate('common.delete')}
                                onPress={showDeleteModal}
                            />
                        </View>
                    )}
                </View>
            </ScreenWrapper>
        </AccessOrNotFoundWrapper>
    );
}

export default FieldsSettingsPage;

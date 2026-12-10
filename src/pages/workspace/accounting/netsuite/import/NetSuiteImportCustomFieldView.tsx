import ConnectionLayout from '@components/ConnectionLayout';
import MenuItemAction from '@components/MenuItem/presets/MenuItemAction';
import MenuItemField from '@components/MenuItem/presets/MenuItemField';
import {ModalActions} from '@components/Modal/Global/ModalContext';
import OfflineWithFeedback from '@components/OfflineWithFeedback';

import useConfirmModal from '@hooks/useConfirmModal';
import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useThemeStyles from '@hooks/useThemeStyles';

import {updateNetSuiteCustomLists, updateNetSuiteCustomSegments} from '@libs/actions/connections/NetSuiteCommands';
import {clearNetSuiteErrorField, clearNetSuitePendingField, removeNetSuiteCustomFieldByIndex} from '@libs/actions/Policy/Policy';
import {getLatestErrorField} from '@libs/ErrorUtils';
import Navigation from '@libs/Navigation/Navigation';
import {getNameFromNetSuiteCustomField, isNetSuiteCustomFieldPropertyEditable} from '@libs/NetSuiteUtils';
import {settingsPendingAction} from '@libs/PolicyUtils';

import withPolicyConnections from '@pages/workspace/withPolicyConnections';
import type {WithPolicyConnectionsProps} from '@pages/workspace/withPolicyConnections';

import CONST from '@src/CONST';
import ROUTES from '@src/ROUTES';
import INPUT_IDS from '@src/types/form/NetSuiteCustomFieldForm';
import type {NetSuiteCustomList, NetSuiteCustomSegment} from '@src/types/onyx/Policy';

import type {ValueOf} from 'type-fest';

import React from 'react';

type ImportCustomFieldsKeys = ValueOf<typeof CONST.NETSUITE_CONFIG.IMPORT_CUSTOM_FIELDS>;

type NetSuiteImportCustomFieldViewProps = WithPolicyConnectionsProps & {
    route: {
        params: {
            /** Whether the record is of type custom segment or list */
            importCustomField: ImportCustomFieldsKeys;

            valueIndex: number;
        };
    };
};

const ROW_SENTRY_LABELS = {
    [INPUT_IDS.LIST_NAME]: CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.NETSUITE.CUSTOM_FIELD_VIEW_ROW.LIST_NAME,
    [INPUT_IDS.TRANSACTION_FIELD_ID]: CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.NETSUITE.CUSTOM_FIELD_VIEW_ROW.TRANSACTION_FIELD_ID,
    [INPUT_IDS.SEGMENT_NAME]: CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.NETSUITE.CUSTOM_FIELD_VIEW_ROW.SEGMENT_NAME,
    [INPUT_IDS.INTERNAL_ID]: CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.NETSUITE.CUSTOM_FIELD_VIEW_ROW.INTERNAL_ID,
    [INPUT_IDS.SCRIPT_ID]: CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.NETSUITE.CUSTOM_FIELD_VIEW_ROW.SCRIPT_ID,
    [INPUT_IDS.MAPPING]: CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.NETSUITE.CUSTOM_FIELD_VIEW_ROW.MAPPING,
};

const CUSTOM_LIST_FIELDS = [INPUT_IDS.LIST_NAME, INPUT_IDS.TRANSACTION_FIELD_ID, INPUT_IDS.MAPPING];

const IMPORT_TYPES = [CONST.INTEGRATION_ENTITY_MAP_TYPES.NETSUITE_DEFAULT, CONST.INTEGRATION_ENTITY_MAP_TYPES.TAG, CONST.INTEGRATION_ENTITY_MAP_TYPES.REPORT_FIELD];

function NetSuiteImportCustomFieldView({
    policy,
    route: {
        params: {importCustomField, valueIndex},
    },
}: NetSuiteImportCustomFieldViewProps) {
    const policyID = policy?.id;
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const {showConfirmModal} = useConfirmModal();

    const config = policy?.connections?.netsuite?.options?.config;
    const allRecords = config?.syncOptions?.[importCustomField] ?? [];
    const icons = useMemoizedLazyExpensifyIcons(['Trashcan']);

    const customSegments = config?.syncOptions?.customSegments ?? [];
    const customLists = config?.syncOptions?.customLists ?? [];
    const customSegment: NetSuiteCustomSegment | undefined = importCustomField === CONST.NETSUITE_CONFIG.IMPORT_CUSTOM_FIELDS.CUSTOM_SEGMENTS ? customSegments[valueIndex] : undefined;
    const customList: NetSuiteCustomList | undefined = importCustomField === CONST.NETSUITE_CONFIG.IMPORT_CUSTOM_FIELDS.CUSTOM_LISTS ? customLists[valueIndex] : undefined;
    const customField = customSegment ?? customList;

    const removeRecord = () => {
        if (!policyID) {
            return;
        }
        // We allow multiple custom list records with the same internalID. Hence it is safe to remove by index.
        if (customSegment) {
            updateNetSuiteCustomSegments(
                policyID,
                customSegments.filter((_, index) => index !== Number(valueIndex)),
                customSegments,
                `${importCustomField}_${valueIndex}`,
                CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE,
            );
        } else if (customList) {
            updateNetSuiteCustomLists(
                policyID,
                customLists.filter((_, index) => index !== Number(valueIndex)),
                customLists,
                `${importCustomField}_${valueIndex}`,
                CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE,
            );
        }
        Navigation.goBack(ROUTES.POLICY_ACCOUNTING_NETSUITE_IMPORT_CUSTOM_FIELD_MAPPING.getRoute(policyID, importCustomField));
    };

    const getMappingLabel = (mapping: string) => {
        const upperCaseMapping = mapping.toUpperCase();
        const importType = IMPORT_TYPES.find((type) => type === upperCaseMapping);
        // A mapping with no import type label is shown as saved
        return importType ? translate(`workspace.netsuite.import.importTypes.${importType}.label`) : mapping;
    };

    const renderField = (record: NetSuiteCustomList | NetSuiteCustomSegment, fieldName: keyof typeof ROW_SENTRY_LABELS, name: string, value: string) => {
        const isEditable = !config?.pendingFields?.[importCustomField] && isNetSuiteCustomFieldPropertyEditable(record, fieldName);
        return (
            <MenuItemField
                sentryLabel={ROW_SENTRY_LABELS[fieldName]}
                key={fieldName}
                name={name}
                value={value}
                onPress={
                    isEditable
                        ? () => Navigation.navigate(ROUTES.POLICY_ACCOUNTING_NETSUITE_IMPORT_CUSTOM_FIELD_EDIT.getRoute(policyID, importCustomField, valueIndex, fieldName))
                        : undefined
                }
            />
        );
    };

    return (
        <ConnectionLayout
            displayName="NetSuiteImportCustomFieldView"
            headerTitleAlreadyTranslated={customField ? getNameFromNetSuiteCustomField(customField) : ''}
            accessVariants={[CONST.POLICY.ACCESS_VARIANTS.ADMIN, CONST.POLICY.ACCESS_VARIANTS.CONTROL]}
            policyID={policyID}
            featureName={CONST.POLICY.MORE_FEATURES.ARE_CONNECTIONS_ENABLED}
            contentContainerStyle={[styles.pb2, styles.flex1]}
            titleStyle={styles.ph5}
            connectionName={CONST.POLICY.CONNECTIONS.NAME.NETSUITE}
            shouldBeBlocked={!customField}
            onBackButtonPress={() => Navigation.goBack(ROUTES.POLICY_ACCOUNTING_NETSUITE_IMPORT_CUSTOM_FIELD_MAPPING.getRoute(policyID, importCustomField))}
        >
            {!!customField && (
                <OfflineWithFeedback
                    errors={getLatestErrorField(config ?? {}, `${importCustomField}_${valueIndex}`)}
                    errorRowStyles={[styles.ph5, styles.pv3]}
                    pendingAction={settingsPendingAction([`${importCustomField}_${valueIndex}`], config?.pendingFields)}
                    onClose={() => {
                        if (!policyID) {
                            return;
                        }
                        clearNetSuiteErrorField(policyID, `${importCustomField}_${valueIndex}`);
                        const pendingAction = settingsPendingAction([`${importCustomField}_${valueIndex}`], config?.pendingFields);
                        if (pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD) {
                            removeNetSuiteCustomFieldByIndex(allRecords, policyID, importCustomField, valueIndex);
                            Navigation.goBack();
                        }
                        clearNetSuitePendingField(policyID, `${importCustomField}_${valueIndex}`);
                    }}
                >
                    {!!customSegment &&
                        CONST.NETSUITE_CONFIG.CUSTOM_SEGMENT_FIELDS.map((fieldName) =>
                            renderField(
                                customSegment,
                                fieldName,
                                translate(`workspace.netsuite.import.importCustomFields.customSegments.fields.${fieldName}`),
                                fieldName === INPUT_IDS.MAPPING ? getMappingLabel(customSegment.mapping) : customSegment[fieldName],
                            ),
                        )}
                    {!!customList &&
                        CUSTOM_LIST_FIELDS.map((fieldName) =>
                            renderField(
                                customList,
                                fieldName,
                                translate(`workspace.netsuite.import.importCustomFields.customLists.fields.${fieldName}`),
                                fieldName === INPUT_IDS.MAPPING ? getMappingLabel(customList.mapping) : customList[fieldName],
                            ),
                        )}
                    <MenuItemAction
                        sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.NETSUITE.REMOVE_CUSTOM_FIELD}
                        icon={icons.Trashcan}
                        title={translate('common.remove')}
                        isDisabled={!!config?.pendingFields?.[importCustomField]}
                        onPress={() => {
                            showConfirmModal({
                                title: translate(`workspace.netsuite.import.importCustomFields.${importCustomField}.removeTitle`),
                                prompt: translate(`workspace.netsuite.import.importCustomFields.${importCustomField}.removePrompt`),
                                confirmText: translate('common.remove'),
                                cancelText: translate('common.cancel'),
                                buttonVariant: CONST.BUTTON_VARIANT.DANGER,
                            }).then((result) => {
                                if (result.action !== ModalActions.CONFIRM) {
                                    return;
                                }
                                removeRecord();
                            });
                        }}
                    />
                </OfflineWithFeedback>
            )}
        </ConnectionLayout>
    );
}

export default withPolicyConnections(NetSuiteImportCustomFieldView);

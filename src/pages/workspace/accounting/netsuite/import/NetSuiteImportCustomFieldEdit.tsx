import Button from '@components/Button';
import ConnectionLayout from '@components/ConnectionLayout';
import FixedFooter from '@components/FixedFooter';
import FormProvider from '@components/Form/FormProvider';
import InputWrapper from '@components/Form/InputWrapper';
import type {FormInputErrors, FormOnyxValues} from '@components/Form/types';
import TextInput from '@components/TextInput';

import useAccountingSelectionDraft from '@hooks/useAccountingSelectionDraft';
import useAutoFocusInput from '@hooks/useAutoFocusInput';
import useLocalize from '@hooks/useLocalize';
import useThemeStyles from '@hooks/useThemeStyles';

import {updateNetSuiteCustomLists, updateNetSuiteCustomSegments} from '@libs/actions/connections/NetSuiteCommands';
import {addErrorMessage} from '@libs/ErrorUtils';
import {translatePlainTextOrKey} from '@libs/Localize';
import Navigation from '@libs/Navigation/Navigation';
import {getNetSuiteCustomFieldUpdate, isNetSuiteCustomFieldPropertyEditable} from '@libs/NetSuiteUtils';
import {settingsPendingAction} from '@libs/PolicyUtils';

import withPolicyConnections from '@pages/workspace/withPolicyConnections';
import type {WithPolicyConnectionsProps} from '@pages/workspace/withPolicyConnections';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type {NetSuiteCustomList, NetSuiteCustomSegment} from '@src/types/onyx/Policy';

import type {ValueOf} from 'type-fest';

import React from 'react';

import NetSuiteCustomFieldMappingPicker from './NetSuiteImportCustomFieldNew/NetSuiteCustomFieldMappingPicker';

type CustomField = NetSuiteCustomList | NetSuiteCustomSegment;
type ImportCustomFieldsKeys = ValueOf<typeof CONST.NETSUITE_CONFIG.IMPORT_CUSTOM_FIELDS>;

/** Every custom field property and form value is a string, so the route's field name can read any of them */
type CustomFieldValues = Partial<Record<string, string>>;

type NetSuiteImportCustomFieldViewProps = WithPolicyConnectionsProps & {
    route: {
        params: {
            /** Whether the record is of type custom segment or list */
            importCustomField: ImportCustomFieldsKeys;

            valueIndex: number;
            fieldName: string;
            policyID: string;
        };
    };
};

function NetSuiteImportCustomFieldEdit({
    policy,
    route: {
        params: {importCustomField, valueIndex, fieldName, policyID},
    },
}: NetSuiteImportCustomFieldViewProps) {
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const {inputCallbackRef} = useAutoFocusInput();

    const config = policy?.connections?.netsuite?.options?.config;
    const allRecords = config?.syncOptions?.[importCustomField] ?? [];

    const customField: CustomField | undefined = allRecords[valueIndex];
    const customFieldValues: CustomFieldValues | undefined = customField;
    const fieldValue = customFieldValues?.[fieldName] ?? '';

    // The field name comes from the route, so it may have no label; show the path then, as translate() does in production
    const fieldLabelPath = `workspace.netsuite.import.importCustomFields.${importCustomField}.fields.${fieldName}`;
    const fieldLabel = translatePlainTextOrKey(fieldLabelPath, translate);

    const updateRecord = (formValues: Partial<FormOnyxValues<typeof ONYXKEYS.FORMS.NETSUITE_CUSTOM_FIELD_FORM>>) => {
        const formFieldValues: CustomFieldValues = formValues;
        const newValue = formFieldValues[fieldName];

        if (customField) {
            const update = getNetSuiteCustomFieldUpdate(fieldName, newValue);
            if (importCustomField === CONST.NETSUITE_CONFIG.IMPORT_CUSTOM_FIELDS.CUSTOM_SEGMENTS) {
                const customSegments = config?.syncOptions?.customSegments ?? [];
                updateNetSuiteCustomSegments(
                    policyID,
                    customSegments.map((segment, index) => (update && index === Number(valueIndex) ? {...segment, ...update} : segment)),
                    customSegments,
                    `${importCustomField}_${valueIndex}`,
                    CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                );
            } else {
                const customLists = config?.syncOptions?.customLists ?? [];
                updateNetSuiteCustomLists(
                    policyID,
                    customLists.map((list, index) => (update && index === Number(valueIndex) ? {...list, ...update} : list)),
                    customLists,
                    `${importCustomField}_${valueIndex}`,
                    CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                );
            }
        }

        Navigation.goBack(ROUTES.POLICY_ACCOUNTING_NETSUITE_IMPORT_CUSTOM_FIELD_VIEW.getRoute(policyID, importCustomField, valueIndex));
    };

    const validate = (formValues: FormOnyxValues<typeof ONYXKEYS.FORMS.NETSUITE_CUSTOM_FIELD_FORM>) => {
        const errors: FormInputErrors<typeof ONYXKEYS.FORMS.NETSUITE_CUSTOM_FIELD_FORM> = {};

        const formFieldValues: CustomFieldValues = formValues;
        const value = formFieldValues[fieldName];
        if (!value) {
            addErrorMessage(errors, fieldName, translate('workspace.netsuite.import.importCustomFields.requiredFieldError', fieldLabel));
        } else if (
            policy?.connections?.netsuite?.options?.config?.syncOptions?.customSegments?.find(
                (customSegment: CustomFieldValues) => customSegment?.[fieldName]?.toLowerCase() === value.toLowerCase(),
            )
        ) {
            addErrorMessage(errors, fieldName, translate('workspace.netsuite.import.importCustomFields.customSegments.errors.uniqueFieldError', fieldLabel));
        }

        return errors;
    };

    const renderForm = !!customField && (
        <FormProvider
            formID={ONYXKEYS.FORMS.NETSUITE_CUSTOM_FIELD_FORM}
            style={[styles.flexGrow1, styles.ph5]}
            validate={validate}
            onSubmit={updateRecord}
            submitButtonText={translate('common.save')}
            shouldValidateOnBlur
            shouldValidateOnChange
            isSubmitDisabled={!!settingsPendingAction([`${importCustomField}_${valueIndex}`], config?.pendingFields)}
            shouldHideFixErrorsAlert
        >
            <InputWrapper
                InputComponent={TextInput}
                inputID={fieldName}
                label={fieldLabel}
                aria-label={fieldLabel}
                role={CONST.ROLE.PRESENTATION}
                spellCheck={false}
                defaultValue={fieldValue ?? ''}
                ref={inputCallbackRef}
            />
        </FormProvider>
    );

    const mappingOptions =
        customField && fieldName === 'mapping'
            ? [CONST.INTEGRATION_ENTITY_MAP_TYPES.TAG, CONST.INTEGRATION_ENTITY_MAP_TYPES.REPORT_FIELD].map((value) => ({value, keyForList: value, isSelected: value === fieldValue}))
            : [];
    const isMappingSubmitPending = !!settingsPendingAction([`${importCustomField}_${valueIndex}`], config?.pendingFields);
    const mappingDraft = useAccountingSelectionDraft(mappingOptions, ({value}) => {
        if (!customField || isMappingSubmitPending || !isNetSuiteCustomFieldPropertyEditable(customField, fieldName)) {
            return false;
        }
        updateRecord({[fieldName]: value});
    });
    const renderSelection = !!customField && (
        <>
            <NetSuiteCustomFieldMappingPicker
                onInputChange={(value) => {
                    const option = mappingOptions.find((row) => row.value === value);
                    if (option) {
                        mappingDraft.selectRow(option);
                    }
                }}
                value={mappingDraft.data.find((row) => row.isSelected)?.value ?? fieldValue}
            />
            <FixedFooter>
                <Button
                    sentryLabel={CONST.SENTRY_LABEL.SELECTION_LIST.CONFIRM_BUTTON}
                    variant={CONST.BUTTON_VARIANT.SUCCESS}
                    size="large"
                    onPress={mappingDraft.confirmButtonOptions.onConfirm}
                    isDisabled={mappingDraft.confirmButtonOptions.isDisabled || isMappingSubmitPending}
                >
                    <Button.KeyboardShortcut enterKeyEventListenerPriority={1} />
                    <Button.Text>{translate('common.save')}</Button.Text>
                </Button>
            </FixedFooter>
        </>
    );

    const renderMap: Record<string, React.JSX.Element> = {
        mapping: renderSelection,
    };

    return (
        <ConnectionLayout
            displayName="NetSuiteImportCustomFieldEdit"
            headerTitleAlreadyTranslated={fieldLabel}
            accessVariants={[CONST.POLICY.ACCESS_VARIANTS.ADMIN, CONST.POLICY.ACCESS_VARIANTS.CONTROL]}
            policyID={policyID}
            featureName={CONST.POLICY.MORE_FEATURES.ARE_CONNECTIONS_ENABLED}
            contentContainerStyle={[styles.pb2, styles.flex1]}
            titleStyle={styles.ph5}
            connectionName={CONST.POLICY.CONNECTIONS.NAME.NETSUITE}
            shouldBeBlocked={!customField || !isNetSuiteCustomFieldPropertyEditable(customField, fieldName)}
            shouldUseScrollView={false}
        >
            {renderMap[fieldName] || renderForm}
        </ConnectionLayout>
    );
}

export default withPolicyConnections(NetSuiteImportCustomFieldEdit);

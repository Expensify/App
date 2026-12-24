import FormProvider from '@components/Form/FormProvider';
import InputWrapper from '@components/Form/InputWrapper';
import type {FormInputErrors, FormOnyxValues} from '@components/Form/types';
import Text from '@components/Text';
import TextInput from '@components/TextInput';

import useAutoFocusInput from '@hooks/useAutoFocusInput';
import useLocalize from '@hooks/useLocalize';
import useThemeStyles from '@hooks/useThemeStyles';

import {addErrorMessage} from '@libs/ErrorUtils';
import {findVendorByName} from '@libs/PolicyUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import INPUT_IDS from '@src/types/form/WorkspaceVendorForm';
import type {PolicyVendors} from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

import React from 'react';
import {Keyboard} from 'react-native';

type VendorFormProps = {
    policyVendors: OnyxEntry<PolicyVendors>;
    integrationName: string;
    onSubmit: (values: FormOnyxValues<typeof ONYXKEYS.FORMS.WORKSPACE_VENDOR_FORM>) => void;

    /** Whether to add bottom safe area padding to the form. Should be false when the parent wrapper already handles it. */
    addBottomSafeAreaPadding?: boolean;
};

function VendorForm({onSubmit, policyVendors, integrationName, addBottomSafeAreaPadding = true}: VendorFormProps) {
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const {inputCallbackRef} = useAutoFocusInput();

    const validate = (values: FormOnyxValues<typeof ONYXKEYS.FORMS.WORKSPACE_VENDOR_FORM>) => {
        const errors: FormInputErrors<typeof ONYXKEYS.FORMS.WORKSPACE_VENDOR_FORM> = {};
        const trimmedName = values.vendorName?.trim() ?? '';

        if (!trimmedName) {
            addErrorMessage(errors, 'vendorName', translate('workspace.vendors.vendorNameRequiredError'));
        } else if (findVendorByName(policyVendors, trimmedName)) {
            addErrorMessage(errors, 'vendorName', translate('workspace.vendors.existingVendorError'));
        }

        return errors;
    };

    const submit = (values: FormOnyxValues<typeof ONYXKEYS.FORMS.WORKSPACE_VENDOR_FORM>) => {
        Keyboard.dismiss();
        onSubmit(values);
    };

    return (
        <FormProvider
            formID={ONYXKEYS.FORMS.WORKSPACE_VENDOR_FORM}
            onSubmit={submit}
            submitButtonText={translate('common.save')}
            validate={validate}
            style={[styles.mh5, styles.flex1]}
            enabledWhenOffline
            shouldHideFixErrorsAlert
            addBottomSafeAreaPadding={addBottomSafeAreaPadding}
        >
            <InputWrapper
                ref={inputCallbackRef}
                InputComponent={TextInput}
                label={translate('common.name')}
                accessibilityLabel={translate('common.name')}
                inputID={INPUT_IDS.VENDOR_NAME}
                role={CONST.ROLE.PRESENTATION}
            />
            <Text style={[styles.textLabelSupporting, styles.mt2]}>{translate('workspace.vendors.qboCreateHelperText', integrationName)}</Text>
        </FormProvider>
    );
}

export default VendorForm;

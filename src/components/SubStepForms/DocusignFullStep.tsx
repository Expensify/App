import Button from '@components/Button';
import FormProvider from '@components/Form/FormProvider';
import InputWrapper from '@components/Form/InputWrapper';
import type {FormInputErrors, FormOnyxKeys, FormOnyxValues, FormRef} from '@components/Form/types';
import InteractiveStepWrapper from '@components/InteractiveStepWrapper';
import Text from '@components/Text';
import UploadFile from '@components/UploadFile';

import useEnvironment from '@hooks/useEnvironment';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import useThemeStyles from '@hooks/useThemeStyles';

import mapCurrencyToCountry from '@libs/mapCurrencyToCountry';
import {hasOwnKey} from '@libs/ObjectUtils';
import {getFieldRequiredErrors} from '@libs/ValidationUtils';

import {clearErrorFields, clearErrors, setDraftValues, setErrorFields} from '@userActions/FormActions';
import {openLink} from '@userActions/Link';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {OnyxFormValuesMapping} from '@src/ONYXKEYS';
import type {FileObject} from '@src/types/utils/Attachment';

import {authTokenTypeSelector} from '@selectors/Session';
import React, {useRef, useState} from 'react';

type DocusignFullStepProps<TFormID extends keyof OnyxFormValuesMapping> = {
    /** Default value for file upload input */
    defaultValue: FileObject[];

    formID: TFormID;
    inputID: FormOnyxKeys<TFormID>;

    /** Indicates that action is being processed */
    isLoading: boolean;

    onBackButtonPress: () => void;

    /** Handles submit button press */
    onSubmit: () => void;

    /** Currency of related account */
    currency: string;

    stepNames?: readonly string[];

    /** Index of currently active step in header */
    startStepIndex: number;
};

type DocusignFullStepPropsWidened = Omit<DocusignFullStepProps<keyof OnyxFormValuesMapping>, never>;

/**
 * Non-generic implementation so OXC's React Compiler can memoize the component.
 * OXC bails on type params inside components ("Unsupported declaration type for hoisting").
 */
function DocusignFullStepImpl({defaultValue, formID, inputID, isLoading, onBackButtonPress, onSubmit, currency, startStepIndex, stepNames}: DocusignFullStepPropsWidened) {
    const {translate} = useLocalize();
    const styles = useThemeStyles();
    const {environmentURL} = useEnvironment();
    const [session] = useOnyx(ONYXKEYS.SESSION, {selector: authTokenTypeSelector});

    const formRef = useRef<FormRef | null>(null);

    const [uploadedFiles, setUploadedFiles] = useState<FileObject[]>(defaultValue);

    const validate = (values: FormOnyxValues<keyof OnyxFormValuesMapping>): FormInputErrors<keyof OnyxFormValuesMapping> => {
        return getFieldRequiredErrors(values, [inputID], translate);
    };

    const handleSelectFile = (files: FileObject[]) => {
        setDraftValues(formID, {[inputID]: [...uploadedFiles, ...files]});
        setUploadedFiles((prev) => [...prev, ...files]);
    };

    const handleRemoveFile = (fileName: string) => {
        const newUploadedFiles = uploadedFiles.filter((file) => file.name !== fileName);
        setDraftValues(formID, {[inputID]: newUploadedFiles});
        setUploadedFiles(newUploadedFiles);
    };

    const setUploadError = (error: string) => {
        if (!error) {
            clearErrorFields(formID);
            return;
        }

        formRef.current?.resetFormFieldError(inputID as string);
        clearErrors(formID);
        setErrorFields(formID, {[inputID]: {onUpload: error}});
    };

    const country = mapCurrencyToCountry(currency ?? '');

    const handleBackButtonPress = () => {
        clearErrors(formID);
        onBackButtonPress();
    };

    return (
        <InteractiveStepWrapper
            wrapperID="DocusignFullStep"
            handleBackButtonPress={handleBackButtonPress}
            headerTitle={translate('docusignStep.subheader')}
            stepNames={stepNames}
            startStepIndex={startStepIndex}
        >
            <FormProvider
                ref={formRef}
                formID={formID}
                submitButtonText={translate('common.submit')}
                onSubmit={onSubmit}
                validate={validate}
                style={[styles.mh5, styles.flexGrow1]}
                submitButtonStyles={[styles.mb0]}
                enabledWhenOffline={false}
                isLoading={isLoading}
            >
                {(country === CONST.COUNTRY.CA || country === CONST.COUNTRY.US) && (
                    <Text style={[styles.textHeadlineLineHeightXXL, styles.mb10]}>{translate('docusignStep.pleaseComplete')}</Text>
                )}
                {country === CONST.COUNTRY.AU && (
                    <>
                        <Text style={[styles.textHeadlineLineHeightXXL, styles.mb3]}>{translate('docusignStep.pleaseCompleteTheBusinessAccount')}</Text>
                        <Text style={[styles.textSupporting, styles.mb10]}>{translate('docusignStep.pleaseCompleteTheDirect')}</Text>
                    </>
                )}
                <Button
                    sentryLabel={CONST.SENTRY_LABEL.DOCUSIGN_FULL_STEP.OPEN_DOCUSIGN}
                    variant={CONST.BUTTON_VARIANT.SUCCESS}
                    size={CONST.BUTTON_SIZE.LARGE}
                    style={[styles.w100, styles.mb15]}
                    onPress={() => {
                        if (!hasOwnKey(CONST.DOCUSIGN_POWERFORM_LINK, country)) {
                            return;
                        }
                        openLink(CONST.DOCUSIGN_POWERFORM_LINK[country], environmentURL, false, session);
                    }}
                >
                    <Button.Text>{translate('docusignStep.takeMeTo')}</Button.Text>
                </Button>
                {(country === CONST.COUNTRY.CA || country === CONST.COUNTRY.US) && (
                    <Text style={[styles.textHeadlineLineHeightXXL, styles.mb5]}>{translate('docusignStep.uploadAdditional')}</Text>
                )}
                {country === CONST.COUNTRY.AU && <Text style={[styles.textHeadlineLineHeightXXL, styles.mb5]}>{translate('docusignStep.pleaseUploadTheDirect')}</Text>}
                <Text style={[styles.textHeadlineH2, styles.colorMuted, styles.mb10]}>{translate('docusignStep.pleaseUpload')}</Text>
                <InputWrapper
                    InputComponent={UploadFile}
                    buttonText={translate('common.chooseFile')}
                    uploadedFiles={uploadedFiles}
                    onUpload={(files) => {
                        handleSelectFile(files);
                    }}
                    onRemove={(fileName) => {
                        handleRemoveFile(fileName);
                    }}
                    acceptedFileTypes={[...CONST.CORPAY_DOCUMENT.ALLOWED_FILE_TYPES]}
                    value={uploadedFiles}
                    inputID={inputID as string}
                    setError={(error) => {
                        setUploadError(error);
                    }}
                    fileLimit={1}
                    maxFileSize={CONST.CORPAY_DOCUMENT.MAX_FILE_SIZE}
                />
            </FormProvider>
        </InteractiveStepWrapper>
    );
}

function DocusignFullStep<TFormID extends keyof OnyxFormValuesMapping>(props: DocusignFullStepProps<TFormID>) {
    return <DocusignFullStepImpl {...(props as unknown as DocusignFullStepPropsWidened)} />;
}

export default DocusignFullStep;

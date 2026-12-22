import AutoGrowHeightInputContainer from '@components/AutoGrowHeightInputContainer';
import FormProvider from '@components/Form/FormProvider';
import InputWrapper from '@components/Form/InputWrapper';
import type {FormOnyxValues} from '@components/Form/types';
import HeaderWithBackButtonAndTitle from '@components/Header/composed/HeaderWithBackButtonAndTitle';
import RenderHTML from '@components/RenderHTML';
import ScreenWrapper from '@components/ScreenWrapper';
import ScrollView from '@components/ScrollView';
import Text from '@components/Text';
import TextInput from '@components/TextInput';
import type {BaseTextInputRef} from '@components/TextInput/BaseTextInput/types';

import useAccountIDToNameMap from '@hooks/useAccountIDToNameMap';
import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useDynamicBackPath from '@hooks/useDynamicBackPath';
import useLocalize from '@hooks/useLocalize';
import useReportIDToNameMap from '@hooks/useReportIDToNameMap';
import useReportIsArchived from '@hooks/useReportIsArchived';
import useThemeStyles from '@hooks/useThemeStyles';

import Navigation from '@libs/Navigation/Navigation';
import Parser from '@libs/Parser';
import {canEditReportDescription, getReportDescription} from '@libs/ReportUtils';
import updateMultilineInputRange from '@libs/updateMultilineInputRange';

import {updateDescription} from '@userActions/Report';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import {DYNAMIC_ROUTES} from '@src/ROUTES';
import INPUT_IDS from '@src/types/form/ReportDescriptionForm';
import type * as OnyxTypes from '@src/types/onyx';
import type {Errors} from '@src/types/onyx/OnyxCommon';

import type {OnyxEntry} from 'react-native-onyx';

import {useFocusEffect} from '@react-navigation/native';
import React, {useCallback, useRef, useState} from 'react';

type RoomDescriptionPageProps = {
    /** Policy for the current report */
    policy: OnyxEntry<OnyxTypes.Policy>;

    report: OnyxTypes.Report;
};

function RoomDescriptionPage({report, policy}: RoomDescriptionPageProps) {
    const backPath = useDynamicBackPath(DYNAMIC_ROUTES.REPORT_DESCRIPTION.path);
    const styles = useThemeStyles();
    const reportIDToName = useReportIDToNameMap();
    const accountIDToName = useAccountIDToNameMap();
    const [description, setDescription] = useState(() => Parser.htmlToMarkdown(getReportDescription(report), {reportIDToName, accountIDToName}));
    const reportDescriptionInputRef = useRef<BaseTextInputRef | null>(null);
    const focusTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const {translate} = useLocalize();
    const reportIsArchived = useReportIsArchived(report?.reportID);
    const {accountID: currentUserAccountID} = useCurrentUserPersonalDetails();
    const handleReportDescriptionChange = (value: string) => {
        setDescription(value);
    };

    const goBack = () => {
        Navigation.setNavigationActionToMicrotaskQueue(() => Navigation.goBack(backPath));
    };

    const submitForm = () => {
        const newValue = description.trim();

        updateDescription(report, newValue, currentUserAccountID, reportIDToName, accountIDToName);
        goBack();
    };

    const validate = (values: FormOnyxValues<typeof ONYXKEYS.FORMS.REPORT_DESCRIPTION_FORM>): Errors => {
        const errors: Errors = {};
        const descriptionLength = values[INPUT_IDS.REPORT_DESCRIPTION].trim().length;
        if (descriptionLength > CONST.REPORT_DESCRIPTION.MAX_LENGTH) {
            errors.reportDescription = translate('common.error.characterLimitExceedCounter', descriptionLength, CONST.REPORT_DESCRIPTION.MAX_LENGTH);
        }

        return errors;
    };

    useFocusEffect(
        useCallback(() => {
            focusTimeoutRef.current = setTimeout(() => {
                reportDescriptionInputRef.current?.focus();
                return () => {
                    if (!focusTimeoutRef.current) {
                        return;
                    }
                    clearTimeout(focusTimeoutRef.current);
                };
            }, CONST.ANIMATED_TRANSITION);
        }, []),
    );

    const canEdit = canEditReportDescription(report, policy, reportIsArchived);
    return (
        <ScreenWrapper
            shouldEnableMaxHeight
            includeSafeAreaPaddingBottom
            testID="RoomDescriptionPage"
        >
            <HeaderWithBackButtonAndTitle
                title={translate('reportDescriptionPage.roomDescription')}
                onBackButtonPress={goBack}
            />
            {canEdit && (
                <FormProvider
                    shouldConstrainWebContentHeight
                    submitFlexEnabled={false}
                    style={[styles.flexGrow1, styles.ph5]}
                    formID={ONYXKEYS.FORMS.REPORT_DESCRIPTION_FORM}
                    onSubmit={submitForm}
                    validate={validate}
                    submitButtonText={translate('common.save')}
                    enabledWhenOffline
                    shouldHideFixErrorsAlert
                >
                    <Text style={[styles.mb5]}>{translate('reportDescriptionPage.explainerText')}</Text>
                    <AutoGrowHeightInputContainer
                        shouldKeepMinimumHeight
                        style={[styles.mb6]}
                    >
                        {(maxAutoGrowHeight) => (
                            <InputWrapper
                                InputComponent={TextInput}
                                inputID={INPUT_IDS.REPORT_DESCRIPTION}
                                label={translate('reportDescriptionPage.roomDescription')}
                                accessibilityLabel={translate('reportDescriptionPage.roomDescription')}
                                role={CONST.ROLE.PRESENTATION}
                                autoGrowHeight
                                shouldSubmitForm
                                maxAutoGrowHeight={maxAutoGrowHeight}
                                ref={(el: BaseTextInputRef | null): void => {
                                    if (!el) {
                                        return;
                                    }
                                    if (!reportDescriptionInputRef.current) {
                                        updateMultilineInputRange(el, false);
                                    }
                                    reportDescriptionInputRef.current = el;
                                }}
                                value={description}
                                onChangeText={handleReportDescriptionChange}
                                autoCapitalize="none"
                                type="markdown"
                            />
                        )}
                    </AutoGrowHeightInputContainer>
                </FormProvider>
            )}
            {!canEdit && (
                <ScrollView style={[styles.flexGrow1, styles.ph5, styles.mb5]}>
                    <RenderHTML html={Parser.replace(description)} />
                </ScrollView>
            )}
        </ScreenWrapper>
    );
}

export default RoomDescriptionPage;

import AutoGrowHeightInputContainer from '@components/AutoGrowHeightInputContainer';
import FormProvider from '@components/Form/FormProvider';
import InputWrapper from '@components/Form/InputWrapper';
import type {FormOnyxValues} from '@components/Form/types';
import HeaderWithBackButtonAndTitle from '@components/Header/composed/HeaderWithBackButtonAndTitle';
import ScreenWrapper from '@components/ScreenWrapper';
import TextInput from '@components/TextInput';

import useAutoFocusInput from '@hooks/useAutoFocusInput';
import useLocalize from '@hooks/useLocalize';
import {useReportName} from '@hooks/useReportAttributes';
import useThemeStyles from '@hooks/useThemeStyles';

import createDynamicRoute from '@libs/Navigation/helpers/dynamicRoutesUtils/createDynamicRoute';
import Navigation from '@libs/Navigation/Navigation';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import type {NewChatNavigatorParamList} from '@libs/Navigation/types';
import {getReportName} from '@libs/ReportNameUtils';
import StringUtils from '@libs/StringUtils';

import {updateChatName} from '@userActions/Report';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES, {DYNAMIC_ROUTES} from '@src/ROUTES';
import type SCREENS from '@src/SCREENS';
import INPUT_IDS from '@src/types/form/NewChatNameForm';
import type {Report} from '@src/types/onyx';
import type {Errors} from '@src/types/onyx/OnyxCommon';

import React from 'react';

type TripChatNameEditPageProps = Partial<PlatformStackScreenProps<NewChatNavigatorParamList, typeof SCREENS.NEW_CHAT.NEW_CHAT_EDIT_NAME>> & {
    report: Report;
};

function TripChatNameEditPage({report}: TripChatNameEditPageProps) {
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const {inputCallbackRef} = useAutoFocusInput(true);

    const reportID = report?.reportID;
    const derivedReportName = useReportName(reportID);
    const currentChatName = getReportName(report, derivedReportName);

    const validate = (values: FormOnyxValues<typeof ONYXKEYS.FORMS.NEW_CHAT_NAME_FORM>): Errors => {
        const errors: Errors = {};
        const name = values[INPUT_IDS.NEW_CHAT_NAME] ?? '';
        // Uses the spread syntax to count the number of Unicode code points instead of the number of UTF-16 code units.
        const nameLength = [...name.trim()].length;
        if (nameLength > CONST.REPORT_NAME_LIMIT) {
            errors.newChatName = translate('common.error.characterLimitExceedCounter', nameLength, CONST.REPORT_NAME_LIMIT);
        }

        if (StringUtils.isEmptyString(values[INPUT_IDS.NEW_CHAT_NAME] ?? '')) {
            errors.newChatName = translate('common.error.fieldRequired');
        }

        return errors;
    };

    const editName = (values: FormOnyxValues<typeof ONYXKEYS.FORMS.NEW_CHAT_NAME_FORM>) => {
        if (values[INPUT_IDS.NEW_CHAT_NAME] !== currentChatName) {
            updateChatName(reportID, report.reportName, values[INPUT_IDS.NEW_CHAT_NAME] ?? '', CONST.REPORT.CHAT_TYPE.TRIP_ROOM);
        }

        return Navigation.setNavigationActionToMicrotaskQueue(() => Navigation.goBack(createDynamicRoute(DYNAMIC_ROUTES.REPORT_DETAILS.path, ROUTES.REPORT_WITH_ID.getRoute(reportID))));
    };

    return (
        <ScreenWrapper
            includeSafeAreaPaddingBottom
            style={[styles.defaultModalContainer]}
            testID="TripChatNameEditPage"
            shouldEnableMaxHeight
        >
            <HeaderWithBackButtonAndTitle
                title={translate('newRoomPage.roomName')}
                onBackButtonPress={() => Navigation.goBack(createDynamicRoute(DYNAMIC_ROUTES.REPORT_DETAILS.path, ROUTES.REPORT_WITH_ID.getRoute(reportID)))}
            />
            <FormProvider
                shouldConstrainWebContentHeight
                submitFlexEnabled={false}
                formID={ONYXKEYS.FORMS.NEW_CHAT_NAME_FORM}
                onSubmit={(values) => editName({...values, [INPUT_IDS.NEW_CHAT_NAME]: StringUtils.lineBreaksToSpaces(values[INPUT_IDS.NEW_CHAT_NAME])})}
                submitButtonText={translate('common.save')}
                validate={(values) => validate({...values, [INPUT_IDS.NEW_CHAT_NAME]: StringUtils.lineBreaksToSpaces(values[INPUT_IDS.NEW_CHAT_NAME])})}
                style={[styles.mh5, styles.flex1]}
                enabledWhenOffline
                shouldHideFixErrorsAlert
            >
                <AutoGrowHeightInputContainer shouldKeepMinimumHeight>
                    {(maxAutoGrowHeight) => (
                        <InputWrapper
                            InputComponent={TextInput}
                            defaultValue={currentChatName}
                            label={translate('common.name')}
                            accessibilityLabel={translate('common.name')}
                            inputID={INPUT_IDS.NEW_CHAT_NAME}
                            role={CONST.ROLE.PRESENTATION}
                            ref={inputCallbackRef}
                            maxAutoGrowHeight={maxAutoGrowHeight}
                            autoGrowSingleLine
                        />
                    )}
                </AutoGrowHeightInputContainer>
            </FormProvider>
        </ScreenWrapper>
    );
}

export default TripChatNameEditPage;

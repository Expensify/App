/** Inline title editor using the standalone field editor's validation and rename action. */
import TextInput from '@components/TextInput';
import type {BaseTextInputRef} from '@components/TextInput/BaseTextInput/types';

import useLocalize from '@hooks/useLocalize';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useThemeStyles from '@hooks/useThemeStyles';

import type {FieldList} from '@libs/Formula';
import getPlatform from '@libs/getPlatform';
import type {PlatformStackNavigationProp} from '@libs/Navigation/PlatformStackNavigation/types';
import TransitionTracker from '@libs/Navigation/TransitionTracker';
import type {ReportDetailsNavigatorParamList} from '@libs/Navigation/types';
import StringUtils from '@libs/StringUtils';
import validateReportFieldText from '@libs/validateReportFieldText';

import {updateReportName} from '@userActions/Report';

import CONST from '@src/CONST';
import type SCREENS from '@src/SCREENS';
import type {Report} from '@src/types/onyx';

import type {RouteProp} from '@react-navigation/native';

import {useIsFocused, useNavigation, useRoute} from '@react-navigation/native';
import React, {useEffect, useRef, useState} from 'react';
import {View} from 'react-native';

type ReportDetailsTitleInputProps = {
    report: Report;
    reportName: string;
    fieldName: string;
    fieldList?: FieldList;
};

function ReportDetailsTitleInput({report, reportName, fieldName, fieldList}: ReportDetailsTitleInputProps) {
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const {shouldUseNarrowLayout} = useResponsiveLayout();
    const route = useRoute<RouteProp<ReportDetailsNavigatorParamList, typeof SCREENS.REPORT_DETAILS.DYNAMIC_ROOT>>();
    const navigation = useNavigation<PlatformStackNavigationProp<ReportDetailsNavigatorParamList>>();
    const isFocused = useIsFocused();
    const inputRef = useRef<BaseTextInputRef | null>(null);
    const [draft, setDraft] = useState<string>();
    const [validationError, setValidationError] = useState('');
    const shouldFocusTitle = route.params?.shouldFocusTitle === 'true';

    useEffect(() => {
        if (!shouldFocusTitle || !isFocused) {
            return;
        }
        if (getPlatform(true) !== CONST.PLATFORM.WEB || shouldUseNarrowLayout) {
            navigation.setParams({shouldFocusTitle: undefined});
            return;
        }
        const task = TransitionTracker.runAfterTransitions({
            callback: () => {
                inputRef.current?.focus();
                navigation.setParams({shouldFocusTitle: undefined});
            },
        });
        return () => task.cancel();
    }, [shouldFocusTitle, isFocused, shouldUseNarrowLayout, navigation]);

    const saveTitle = () => {
        if (draft === undefined) {
            return;
        }
        const value = StringUtils.lineBreaksToSpaces(draft);
        const error = validateReportFieldText(value, fieldName, true, fieldList);
        if (error) {
            setValidationError(translate(error));
            return;
        }
        setValidationError('');
        setDraft(undefined);
        if (value.trim() === reportName.trim()) {
            return;
        }
        updateReportName(report.reportID, value, report.reportName ?? '', true);
    };

    return (
        <View style={[styles.ph5, styles.pv3]}>
            <TextInput
                ref={inputRef}
                sentryLabel={CONST.SENTRY_LABEL.REPORT_DETAILS.TITLE}
                label={translate('task.title')}
                accessibilityLabel={translate('task.title')}
                value={draft ?? reportName}
                onChangeText={setDraft}
                errorText={validationError}
                onBlur={saveTitle}
                onSubmitEditing={() => inputRef.current?.blur()}
            />
        </View>
    );
}

export default ReportDetailsTitleInput;

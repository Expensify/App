import ActivityIndicator from '@components/ActivityIndicator';
import HeaderWithBackButtonAndTitle from '@components/Header/composed/HeaderWithBackButtonAndTitle';
import ScreenWrapper from '@components/ScreenWrapper';
import Text from '@components/Text';

import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import useThemeStyles from '@hooks/useThemeStyles';

import {setDraftValues} from '@libs/actions/FormActions';
import Navigation from '@libs/Navigation/Navigation';

import AccessOrNotFoundWrapper from '@pages/workspace/AccessOrNotFoundWrapper';
import ReportFieldsInitialListValuePicker from '@pages/workspace/reports/InitialListValueSelector/ReportFieldsInitialListValuePicker';

import CONST from '@src/CONST';
import type {TranslationPaths} from '@src/languages/types';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Route} from '@src/ROUTES';
import INPUT_IDS from '@src/types/form/WorkspaceReportFieldForm';

import type {ValueOf} from 'type-fest';

import React, {useEffect} from 'react';
import {View} from 'react-native';

import useReportFieldDraftDiscardGuard from './useReportFieldDraftDiscardGuard';

type FieldsInitialListValuePageProps = {
    policyID: string;
    featureName: ValueOf<typeof CONST.POLICY.MORE_FEATURES>;
    backPath: Route;
    subtitleKey: TranslationPaths;
    testID: string;
};

function FieldsInitialListValuePage({policyID, featureName, backPath, subtitleKey, testID}: FieldsInitialListValuePageProps) {
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const [formDraft] = useOnyx(ONYXKEYS.FORMS.WORKSPACE_REPORT_FIELDS_FORM_DRAFT);

    useReportFieldDraftDiscardGuard(policyID, featureName === CONST.POLICY.MORE_FEATURES.ARE_INVOICE_FIELDS_ENABLED);

    const currentValue = formDraft?.[INPUT_IDS.INITIAL_VALUE] ?? '';
    const availableListValuesLength = (formDraft?.[INPUT_IDS.DISABLED_LIST_VALUES] ?? []).filter((disabledListValue) => !disabledListValue).length;
    const shouldRedirectToCreatePage = availableListValuesLength === 0;

    useEffect(() => {
        if (!shouldRedirectToCreatePage) {
            return;
        }
        Navigation.goBack(backPath);
    }, [backPath, shouldRedirectToCreatePage]);

    const selectValue = (value: string) => {
        setDraftValues(ONYXKEYS.FORMS.WORKSPACE_REPORT_FIELDS_FORM, {
            [INPUT_IDS.INITIAL_VALUE]: currentValue === value ? '' : value,
        });
        Navigation.goBack(backPath);
    };

    return (
        <AccessOrNotFoundWrapper
            accessVariants={[CONST.POLICY.ACCESS_VARIANTS.ADMIN, CONST.POLICY.ACCESS_VARIANTS.PAID]}
            policyID={policyID}
            featureName={featureName}
        >
            <ScreenWrapper
                style={styles.pb0}
                enableEdgeToEdgeBottomSafeAreaPadding
                testID={testID}
            >
                <HeaderWithBackButtonAndTitle
                    title={translate('common.initialValue')}
                    onBackButtonPress={() => Navigation.goBack(backPath)}
                />
                {shouldRedirectToCreatePage ? (
                    <View style={[styles.flex1, styles.fullScreenLoading]}>
                        <ActivityIndicator
                            size="large"
                            extraLoadingContext={{context: testID}}
                        />
                    </View>
                ) : (
                    <>
                        <View style={[styles.ph5, styles.pb4]}>
                            <Text style={[styles.sidebarLinkText, styles.optionAlternateText]}>{translate(subtitleKey)}</Text>
                        </View>
                        <ReportFieldsInitialListValuePicker
                            listValues={formDraft?.[INPUT_IDS.LIST_VALUES] ?? []}
                            disabledOptions={formDraft?.[INPUT_IDS.DISABLED_LIST_VALUES] ?? []}
                            value={currentValue}
                            onValueChange={selectValue}
                        />
                    </>
                )}
            </ScreenWrapper>
        </AccessOrNotFoundWrapper>
    );
}

export default FieldsInitialListValuePage;

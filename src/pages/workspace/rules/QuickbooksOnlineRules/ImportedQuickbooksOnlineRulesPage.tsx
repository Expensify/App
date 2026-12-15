/** The review step of the QuickBooks Online rules import: what the file holds, what will carry over, and how fields map */
import ActivityIndicator from '@components/ActivityIndicator';
import FullPageErrorView from '@components/BlockingViews/FullPageErrorView';
import FullPageOfflineBlockingView from '@components/BlockingViews/FullPageOfflineBlockingView';
import Button from '@components/Button';
import FixedFooter from '@components/FixedFooter';
import HeaderWithBackButtonAndTitle from '@components/Header/composed/HeaderWithBackButtonAndTitle';
import MenuItemField from '@components/MenuItem/presets/MenuItemField';
import ScreenWrapper from '@components/ScreenWrapper';
import ScrollView from '@components/ScrollView';
import Text from '@components/Text';

import useCloseImportPage from '@hooks/useCloseImportPage';
import useConfirmModal from '@hooks/useConfirmModal';
import useImportSpreadsheetConfirmModal from '@hooks/useImportSpreadsheetConfirmModal';
import useIsFocusedRef from '@hooks/useIsFocusedRef';
import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useThemeStyles from '@hooks/useThemeStyles';

import {getImportFailedFinalModal} from '@libs/actions/ImportSpreadsheet';
import {importMerchantRules} from '@libs/actions/Policy/Rules';
import Navigation from '@libs/Navigation/Navigation';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import type {SettingsNavigatorParamList} from '@libs/Navigation/types';
import {buildQuickbooksOnlineRulesImportRequest} from '@libs/QuickbooksOnlineRulesImportUtils';
import type {QuickbooksOnlineRulesImportResult} from '@libs/QuickbooksOnlineRulesImportUtils';

import NotFoundPage from '@pages/ErrorPage/NotFoundPage';
import AccessOrNotFoundWrapper from '@pages/workspace/AccessOrNotFoundWrapper';
import goBackToImportedMerchantRules from '@pages/workspace/rules/goBackToImportedMerchantRules';

import CONST from '@src/CONST';
import ROUTES from '@src/ROUTES';
import type SCREENS from '@src/SCREENS';

import type {ValueOf} from 'type-fest';

import React, {useState} from 'react';
import {View} from 'react-native';

import QuickbooksOnlineRulesImportCount from './QuickbooksOnlineRulesImportCount';
import QuickbooksOnlineRulesImportSummary from './QuickbooksOnlineRulesImportSummary';
import useQuickbooksOnlineRulesImport from './useQuickbooksOnlineRulesImport';

type ImportedQuickbooksOnlineRulesPageProps = PlatformStackScreenProps<SettingsNavigatorParamList, typeof SCREENS.WORKSPACE.RULES_QUICKBOOKS_ONLINE_IMPORTED>;

const {DIMENSION} = CONST.QUICKBOOKS_ONLINE_RULES_IMPORT;

function ImportedQuickbooksOnlineRulesPage({route}: ImportedQuickbooksOnlineRulesPageProps) {
    const {policyID} = route.params;
    const {translate} = useLocalize();
    const styles = useThemeStyles();
    const icons = useMemoizedLazyExpensifyIcons(['Checkmark', 'Exclamation']);
    const {
        hasRulesFile,
        isQuickbooksOnlineUnavailable,
        result: convertedResult,
        outputs,
        isOffline,
        canMatchPayeesToVendors,
        hasFailedToLoad,
        retryFailedReads,
    } = useQuickbooksOnlineRulesImport(policyID);

    // The imported rules land in Onyx while the summary is still open, and converting again would count them as duplicates, so the page keeps the
    // conversion it sent.
    const [importingResult, setImportingResult] = useState<QuickbooksOnlineRulesImportResult>();
    const {setIsClosing} = useCloseImportPage();
    const {showConfirmModal} = useConfirmModal();
    const showImportSpreadsheetConfirmModal = useImportSpreadsheetConfirmModal();
    const isFocusedRef = useIsFocusedRef();

    if (!hasRulesFile || isQuickbooksOnlineUnavailable) {
        return <NotFoundPage />;
    }

    const result = importingResult ?? convertedResult;
    const hasRulesToSend = !!result && result.rules.length > 0;

    // A field the file doesn't set isn't shown, since the data its mapping comes from may not have been read
    const {setsCategory, setsPayee, setsMemo, setsDimension} = outputs;
    const hasFieldsToMap = setsCategory || setsPayee || setsMemo || Object.values(setsDimension).some(Boolean);

    const getDimensionMappingText = (dimension: ValueOf<typeof DIMENSION>) => {
        const mapping = result?.dimensionMappings[dimension];
        if (mapping?.type === 'tag') {
            return translate('workspace.rules.quickbooksOnlineRulesImport.tagListTag', {tagListName: mapping.tagListName});
        }
        return mapping?.type === 'reportField' ? translate('workspace.common.reportFields') : translate('workspace.accounting.notImported');
    };

    const closeImport = () => {
        setIsClosing(true);
        goBackToImportedMerchantRules(policyID);
    };

    const importRules = async () => {
        if (!result) {
            return;
        }
        setImportingResult(result);

        // The page can unmount before the response arrives, and the uploaded file must be cleared with it once the rules are sent
        setIsClosing(true);

        // When every rule already exists or can't be imported, there is nothing to send, and the summary says so
        const isSuccessful = !hasRulesToSend || (await importMerchantRules(policyID, buildQuickbooksOnlineRulesImportRequest(result.rules)));
        if (!isSuccessful) {
            setIsClosing(false);
            await showImportSpreadsheetConfirmModal(getImportFailedFinalModal(), {shouldHandleNavigationBack: false});
            setImportingResult(undefined);
            return;
        }

        // The admin may have left the page while the request was in flight, and the summary belongs to this page
        if (!isFocusedRef.current) {
            setImportingResult(undefined);
            return;
        }
        await showConfirmModal({
            title: translate('spreadsheet.importSuccessfulTitle'),
            prompt: <QuickbooksOnlineRulesImportSummary result={result} />,
            confirmText: translate('common.buttonConfirm'),
            shouldShowCancelButton: false,
            shouldHandleNavigationBack: false,
        });
        closeImport();
    };

    return (
        <AccessOrNotFoundWrapper
            policyID={policyID}
            accessVariants={[CONST.POLICY.ACCESS_VARIANTS.ADMIN, CONST.POLICY.ACCESS_VARIANTS.PAID, CONST.POLICY.ACCESS_VARIANTS.CONTROL]}
            featureName={CONST.POLICY.MORE_FEATURES.ARE_RULES_ENABLED}
            policyFeature={CONST.POLICY.POLICY_FEATURE.RULES}
            policyFeatureAccess={CONST.POLICY.POLICY_FEATURE_ACCESS.WRITE}
        >
            <ScreenWrapper
                testID="ImportedQuickbooksOnlineRulesPage"
                enableEdgeToEdgeBottomSafeAreaPadding
                shouldShowOfflineIndicatorInWideScreen
            >
                <HeaderWithBackButtonAndTitle
                    title={translate('workspace.rules.quickbooksOnlineRulesImport.title')}
                    onBackButtonPress={() => Navigation.goBack(ROUTES.RULES_QUICKBOOKS_ONLINE_IMPORT_UPLOAD.getRoute(policyID))}
                />
                <FullPageErrorView
                    shouldShow={!result && hasFailedToLoad}
                    title={translate('errorPage.title', {isBreakLine: false})}
                    subtitle={translate('errorPage.subtitle')}
                    buttonTranslationKey="common.tryAgain"
                    onButtonPress={retryFailedReads}
                >
                    {result ? (
                        <ScrollView contentContainerStyle={[styles.flexGrow1, styles.pb5]}>
                            <View style={[styles.ph5, styles.gap5]}>
                                <Text>{translate('workspace.rules.quickbooksOnlineRulesImport.rulesFound', {count: result.fileRuleCount})}</Text>
                                <QuickbooksOnlineRulesImportCount
                                    icon={icons.Checkmark}
                                    text={translate('workspace.rules.quickbooksOnlineRulesImport.rulesToImport', {count: result.importedRuleCount})}
                                />
                                {result.overridingRuleCount > 0 && (
                                    <QuickbooksOnlineRulesImportCount
                                        icon={icons.Exclamation}
                                        text={translate('workspace.rules.quickbooksOnlineRulesImport.rulesWillOverrideExisting', {count: result.overridingRuleCount})}
                                    />
                                )}
                                {result.skippedRuleCount > 0 && (
                                    <QuickbooksOnlineRulesImportCount
                                        icon={icons.Exclamation}
                                        text={translate('workspace.rules.quickbooksOnlineRulesImport.rulesNotImportable', {count: result.skippedRuleCount})}
                                    />
                                )}
                                {result.duplicateRuleCount > 0 && (
                                    <QuickbooksOnlineRulesImportCount
                                        icon={icons.Checkmark}
                                        text={translate('workspace.rules.quickbooksOnlineRulesImport.rulesAlreadyInWorkspace', {count: result.duplicateRuleCount})}
                                    />
                                )}
                                {hasFieldsToMap && (
                                    <>
                                        <View style={styles.sectionDividerLine} />
                                        <Text variant="labelStrong">{translate('workspace.rules.quickbooksOnlineRulesImport.fieldMappingTitle')}</Text>
                                    </>
                                )}
                            </View>
                            {setsCategory && (
                                <MenuItemField
                                    name={translate('common.category')}
                                    value={translate('workspace.common.categories')}
                                />
                            )}
                            {setsPayee && (
                                <MenuItemField
                                    name={translate('workspace.rules.quickbooksOnlineRulesImport.payee')}
                                    value={canMatchPayeesToVendors ? translate('common.vendor') : translate('workspace.accounting.notImported')}
                                />
                            )}
                            {setsMemo && (
                                <MenuItemField
                                    name={translate('workspace.rules.quickbooksOnlineRulesImport.memo')}
                                    value={translate('common.description')}
                                />
                            )}
                            {setsDimension[DIMENSION.CLASS] && (
                                <MenuItemField
                                    name={translate('workspace.rules.quickbooksOnlineRulesImport.class')}
                                    value={getDimensionMappingText(DIMENSION.CLASS)}
                                />
                            )}
                            {setsDimension[DIMENSION.CUSTOMER] && (
                                <MenuItemField
                                    name={translate('workspace.rules.quickbooksOnlineRulesImport.customer')}
                                    value={getDimensionMappingText(DIMENSION.CUSTOMER)}
                                />
                            )}
                            {setsDimension[DIMENSION.LOCATION] && (
                                <MenuItemField
                                    name={translate('workspace.rules.quickbooksOnlineRulesImport.location')}
                                    value={getDimensionMappingText(DIMENSION.LOCATION)}
                                />
                            )}
                        </ScrollView>
                    ) : (
                        // Offline, the data the counts need can't arrive until the connection is back
                        <FullPageOfflineBlockingView addBottomSafeAreaPadding={false}>
                            <View style={[styles.flex1, styles.justifyContentCenter, styles.alignItemsCenter]}>
                                <ActivityIndicator size={CONST.ACTIVITY_INDICATOR_SIZE.LARGE} />
                            </View>
                        </FullPageOfflineBlockingView>
                    )}
                </FullPageErrorView>
                <FixedFooter addBottomSafeAreaPadding>
                    <Button
                        sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.RULES.QUICKBOOKS_ONLINE_RULES_IMPORT}
                        variant={CONST.BUTTON_VARIANT.SUCCESS}
                        size={CONST.BUTTON_SIZE.LARGE}
                        onPress={importRules}
                        // A second tap before the import starts would send every rule again
                        shouldShowLoadingImmediatelyOnPress
                        isLoading={!!importingResult}
                        // Sending rules needs the server, while an import with nothing to send only shows its summary
                        isDisabled={!result || (isOffline && hasRulesToSend)}
                    >
                        <Button.KeyboardShortcut />
                        <Button.Text>{translate('common.import')}</Button.Text>
                    </Button>
                </FixedFooter>
            </ScreenWrapper>
        </AccessOrNotFoundWrapper>
    );
}

export default ImportedQuickbooksOnlineRulesPage;

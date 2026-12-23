import ConfirmationPageDefault from '@components/ConfirmationPage/composed/ConfirmationPageDefault';
import HeaderWithBackButtonAndTitle from '@components/Header/composed/HeaderWithBackButtonAndTitle';
import {ModalActions} from '@components/Modal/Global/ModalContext';
import ScreenWrapper from '@components/ScreenWrapper';
import SingleSelectWithAvatarListItem from '@components/SelectionList/ListItem/SingleSelectWithAvatarListItem';
import type {SelectorType} from '@components/SelectionScreen';
import SelectionScreen from '@components/SelectionScreen';

import useConfirmModal from '@hooks/useConfirmModal';
import useDynamicBackPath from '@hooks/useDynamicBackPath';
import {useMemoizedLazyExpensifyIcons, useMemoizedLazyIllustrations} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import useThemeStyles from '@hooks/useThemeStyles';

import {getAccountingIntegrationDisplayName} from '@libs/AccountingUtils';
import {exportToIntegration, markAsManuallyExported} from '@libs/actions/Report';
import Navigation from '@libs/Navigation/Navigation';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import type {ReportDetailsNavigatorParamList} from '@libs/Navigation/types';
import {canBeExported as canBeExportedUtil, getIntegrationIcon, isExported as isExportedUtil} from '@libs/ReportUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import {DYNAMIC_ROUTES} from '@src/ROUTES';
import type SCREENS from '@src/SCREENS';

import type {ValueOf} from 'type-fest';

import React from 'react';
import Onyx from 'react-native-onyx';

type DynamicReportDetailsExportPageProps = PlatformStackScreenProps<ReportDetailsNavigatorParamList, typeof SCREENS.REPORT_DETAILS.DYNAMIC_EXPORT>;

type ExportType = ValueOf<typeof CONST.REPORT.EXPORT_OPTIONS>;

type ExportSelectorType = SelectorType<ExportType>;

function DynamicReportDetailsExportPage({route}: DynamicReportDetailsExportPageProps) {
    const connectionName = route?.params?.connectionName;
    const reportID = route.params.reportID;
    const navigateBackFromExportPath = useDynamicBackPath(DYNAMIC_ROUTES.REPORT_DETAILS_EXPORT.path);
    const [report] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`);
    const [reportActions] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`);
    const policyID = report?.policyID;
    const [policy] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`);

    const {translate} = useLocalize();
    const {showConfirmModal} = useConfirmModal();
    const styles = useThemeStyles();
    const lazyIllustrations = useMemoizedLazyIllustrations(['LaptopWithSecondScreenAndHourglass']);
    const expensifyIcons = useMemoizedLazyExpensifyIcons([
        'XeroSquare',
        'QBOSquare',
        'IntuitSquare',
        'NetSuiteSquare',
        'IntacctSquare',
        'QBDSquare',
        'CertiniaSquare',
        'RilletSquare',
        'DualEntrySquare',
        'CampfireSquare',
        'DigitsSquare',
        'ZohoBooksSquare',
        'BusinessCentralSquare',
        'OdooSquare',
        'CountSquare',
        'GustoSquare',
    ]);

    const iconToDisplay = getIntegrationIcon(connectionName, expensifyIcons, policy);
    const canBeExported = canBeExportedUtil(report);
    const isExported = isExportedUtil(reportActions, report);
    const connectionNameFriendly = getAccountingIntegrationDisplayName(policy, connectionName, translate);

    const confirmExport = async (type: ExportType) => {
        if (type === CONST.REPORT.EXPORT_OPTIONS.EXPORT_TO_INTEGRATION) {
            exportToIntegration(reportID, connectionName, policy);
        } else if (type === CONST.REPORT.EXPORT_OPTIONS.MARK_AS_EXPORTED) {
            // `report` can come from a Search snapshot, so read the live export state the failure data restores
            // eslint-disable-next-line rulesdir/no-onyx-get-snapshot-key -- replaces the module-level Onyx.connect markAsManuallyExported used for its rollback, which always read live data
            const liveReport = await Onyx.get(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`);
            markAsManuallyExported([{reportID, isExportedToIntegration: liveReport?.isExportedToIntegration}], connectionName, policy);
        }
        Navigation.dismissModal();
    };

    const showExportAgainModal = async (type: ExportType) => {
        const result = await showConfirmModal({
            title: translate('workspace.exportAgainModal.title'),
            prompt: translate('workspace.exportAgainModal.description', {reportName: report?.reportName ?? '', connectionName, connectionNameFriendly}),
            confirmText: translate('workspace.exportAgainModal.confirmText'),
            cancelText: translate('workspace.exportAgainModal.cancelText'),
        });
        if (result.action === ModalActions.CONFIRM) {
            confirmExport(type);
        }
    };

    const exportSelectorOptions: ExportSelectorType[] = [
        {
            value: CONST.REPORT.EXPORT_OPTIONS.EXPORT_TO_INTEGRATION,
            text: translate('workspace.common.exportIntegrationSelected', {connectionName, connectionNameFriendly}),
            icons: [
                {
                    source: iconToDisplay ?? '',
                    type: CONST.ICON_TYPE_AVATAR,
                },
            ],
            isDisabled: !canBeExported,
            keyForList: CONST.REPORT.EXPORT_OPTIONS.EXPORT_TO_INTEGRATION,
        },
        {
            value: CONST.REPORT.EXPORT_OPTIONS.MARK_AS_EXPORTED,
            text: translate('workspace.common.markAsEntered'),
            icons: [
                {
                    source: iconToDisplay ?? '',
                    type: CONST.ICON_TYPE_AVATAR,
                },
            ],
            isDisabled: !canBeExported,
            keyForList: CONST.REPORT.EXPORT_OPTIONS.MARK_AS_EXPORTED,
        },
    ];

    if (!canBeExported) {
        return (
            <ScreenWrapper testID="DynamicReportDetailsExportPage">
                <HeaderWithBackButtonAndTitle
                    title={translate('common.export')}
                    onBackButtonPress={() => Navigation.goBack(navigateBackFromExportPath)}
                />
                <ConfirmationPageDefault
                    illustration={lazyIllustrations.LaptopWithSecondScreenAndHourglass}
                    heading={translate('workspace.export.notReadyHeading')}
                    description={translate('workspace.export.notReadyDescription')}
                    buttonText={translate('common.buttonConfirm')}
                    buttonSentryLabel={CONST.SENTRY_LABEL.REPORT_DETAILS.EXPORT_NOT_READY_CONFIRM}
                    onButtonPress={() => Navigation.goBack()}
                    illustrationStyle={{width: 233, height: 162}}
                    containerStyle={styles.flex1}
                />
            </ScreenWrapper>
        );
    }

    return (
        <SelectionScreen<ExportType>
            policyID={policyID}
            accessVariants={[CONST.POLICY.ACCESS_VARIANTS.ADMIN, CONST.POLICY.ACCESS_VARIANTS.PAID]}
            featureName={CONST.POLICY.MORE_FEATURES.ARE_CONNECTIONS_ENABLED}
            displayName="DynamicReportDetailsExportPage"
            data={exportSelectorOptions}
            ListItem={SingleSelectWithAvatarListItem}
            shouldBeBlocked={false}
            onBackButtonPress={() => Navigation.goBack(navigateBackFromExportPath)}
            title="common.export"
            connectionName={connectionName}
            onSelectRow={({value}) => {
                // Only the real "Export to integration" option can push the report into the external accounting
                // company again, so it is the only one that should warn about re-exporting. "Mark as exported"
                // just logs a per-report exported marker through MarkAsExported and never sends anything to e.g.
                // QuickBooks Online, so warning about it there is wrong and blocks re-marking exported reports.
                if (isExported && value === CONST.REPORT.EXPORT_OPTIONS.EXPORT_TO_INTEGRATION) {
                    showExportAgainModal(value);
                } else {
                    confirmExport(value);
                }
            }}
        />
    );
}

export default DynamicReportDetailsExportPage;
export type {ExportType};

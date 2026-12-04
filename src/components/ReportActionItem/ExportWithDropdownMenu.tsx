import ButtonWithDropdownMenu from '@components/ButtonWithDropdownMenu';
import type {DropdownOption, ReportExportType} from '@components/ButtonWithDropdownMenu/types';
import {ModalActions} from '@components/Modal/Global/ModalContext';

import useConfirmModal from '@hooks/useConfirmModal';
import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useThemeStyles from '@hooks/useThemeStyles';

import {getAccountingIntegrationDisplayName} from '@libs/AccountingUtils';
import {savePreferredExportMethod as savePreferredExportMethodUtils} from '@libs/actions/Policy/Policy';
import {exportToIntegration, markAsManuallyExported} from '@libs/actions/Report';
import {canBeExported as canBeExportedUtils, getIntegrationIcon, isExported as isExportedUtils} from '@libs/ReportUtils';

import variables from '@styles/variables';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Report, ReportActions} from '@src/types/onyx';
import type {ConnectionName} from '@src/types/onyx/Policy';
import type AnchorAlignment from '@src/types/utils/AnchorAlignment';
import type {WithRequiredSentryLabel} from '@src/types/utils/SentryLabel';

import type {StyleProp, ViewStyle} from 'react-native';
import type {OnyxEntry} from 'react-native-onyx';

import React from 'react';
import {StyleSheet} from 'react-native';
import Onyx from 'react-native-onyx';

type ExportWithDropdownMenuProps = WithRequiredSentryLabel & {
    report: OnyxEntry<Report>;

    reportActions: OnyxEntry<ReportActions>;

    connectionName: ConnectionName;

    dropdownAnchorAlignment?: AnchorAlignment;

    wrapperStyle?: StyleProp<ViewStyle>;
};

function ExportWithDropdownMenu({
    report,
    reportActions,
    connectionName,
    dropdownAnchorAlignment = {
        horizontal: CONST.MODAL.ANCHOR_ORIGIN_HORIZONTAL.RIGHT,
        vertical: CONST.MODAL.ANCHOR_ORIGIN_VERTICAL.TOP,
    },
    wrapperStyle,
    sentryLabel,
}: ExportWithDropdownMenuProps) {
    const reportID = report?.reportID;
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const {shouldUseNarrowLayout} = useResponsiveLayout();
    const {showConfirmModal} = useConfirmModal();
    const [exportMethods] = useOnyx(ONYXKEYS.LAST_EXPORT_METHOD);
    const [policy] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY}${report?.policyID}`);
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
    const canBeExported = canBeExportedUtils(report);
    const isExported = isExportedUtils(reportActions, report);
    const flattenedWrapperStyle = StyleSheet.flatten([styles.flex1, wrapperStyle]);
    const connectionNameFriendly = getAccountingIntegrationDisplayName(policy, connectionName, translate);

    const optionTemplate = {
        icon: iconToDisplay,
        disabled: !canBeExported,
        displayInDefaultIconColor: true,
        iconWidth: variables.iconSizeMenuItem,
        iconHeight: variables.iconSizeMenuItem,
        additionalIconStyles: styles.integrationIcon,
    };
    const dropdownOptions: Array<DropdownOption<ReportExportType>> = [
        {
            value: CONST.REPORT.EXPORT_OPTIONS.EXPORT_TO_INTEGRATION,
            sentryLabel: CONST.SENTRY_LABEL.REPORT_PREVIEW.EXPORT_MENU.EXPORT_TO_INTEGRATION,
            text: translate('workspace.common.exportIntegrationSelected', {
                connectionName,
                connectionNameFriendly,
            }),
            ...optionTemplate,
        },
        {
            value: CONST.REPORT.EXPORT_OPTIONS.MARK_AS_EXPORTED,
            sentryLabel: CONST.SENTRY_LABEL.REPORT_PREVIEW.EXPORT_MENU.MARK_AS_EXPORTED,
            text: translate('workspace.common.markAsEntered'),
            ...optionTemplate,
        },
    ];
    const exportMethod = report?.policyID ? exportMethods?.[report.policyID] : null;
    // The split button tracks selection by index, so saving a preference must not reorder its options.
    const defaultSelectedIndex = Math.max(
        0,
        dropdownOptions.findIndex(({value}) => value === exportMethod),
    );

    const handleExport = (exportType: ReportExportType) => {
        if (!reportID) {
            return;
        }
        if (exportType === CONST.REPORT.EXPORT_OPTIONS.EXPORT_TO_INTEGRATION) {
            exportToIntegration(reportID, connectionName, policy);
        } else if (exportType === CONST.REPORT.EXPORT_OPTIONS.MARK_AS_EXPORTED) {
            // `report` can come from a Search snapshot, so read the live export state the failure data restores
            // eslint-disable-next-line rulesdir/no-onyx-get-snapshot-key -- replaces the module-level Onyx.connect markAsManuallyExported used for its rollback, which always read live data
            Onyx.get(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`).then((liveReport) => {
                markAsManuallyExported([{reportID, isExportedToIntegration: liveReport?.isExportedToIntegration}], connectionName, policy);
            });
        }
    };

    const savePreferredExportMethod = (value: ReportExportType) => {
        if (!report?.policyID) {
            return;
        }
        savePreferredExportMethodUtils(report?.policyID, value);
    };

    return (
        <ButtonWithDropdownMenu<ReportExportType>
            variant={CONST.BUTTON_VARIANT.SUCCESS}
            pressOnEnter
            shouldAlwaysShowDropdownMenu
            anchorAlignment={dropdownAnchorAlignment}
            onPress={(_, value) => {
                // Only the real "Export to integration" option can push the report into the external accounting
                // company again, so it is the only one that should warn about re-exporting. "Mark as exported"
                // just logs a per-report exported marker through MarkAsExported and never sends anything to e.g.
                // QuickBooks Online, so warning about it there is wrong and blocks re-marking exported reports.
                if (isExported && value === CONST.REPORT.EXPORT_OPTIONS.EXPORT_TO_INTEGRATION) {
                    showConfirmModal({
                        title: translate('workspace.exportAgainModal.title'),
                        prompt: translate('workspace.exportAgainModal.description', {connectionName, connectionNameFriendly, reportName: report?.reportName ?? ''}),
                        confirmText: translate('workspace.exportAgainModal.confirmText'),
                        cancelText: translate('workspace.exportAgainModal.cancelText'),
                    }).then(({action}) => {
                        if (action !== ModalActions.CONFIRM) {
                            return;
                        }
                        handleExport(value);
                    });
                    return;
                }
                handleExport(value);
            }}
            onOptionSelected={({value}) => savePreferredExportMethod(value)}
            options={dropdownOptions}
            defaultSelectedIndex={defaultSelectedIndex}
            style={[shouldUseNarrowLayout && styles.flexGrow1]}
            wrapperStyle={flattenedWrapperStyle}
            size={CONST.BUTTON_SIZE.MEDIUM}
            sentryLabel={sentryLabel}
        />
    );
}

export default ExportWithDropdownMenu;

/**
 * The Wise sandbox test tool: shows testers where a sandbox payment is and lets them play Wise's part from there. Never shown on production.
 */
import ActivityIndicator from '@components/ActivityIndicator';
import Badge from '@components/Badge';
import Button from '@components/Button';
import ErrorMessageRow from '@components/ErrorMessageRow';
import Icon from '@components/Icon';
import MenuItem from '@components/MenuItem';
import Text from '@components/Text';
import {isLatestWiseDepositFailureReasonKnown, isLatestWiseReceiptAvailable} from '@components/WisePaymentSummary/utils/getPaidWisePaymentAmounts';

import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';

import {clearReportFieldKeyErrors} from '@userActions/Report';
import {simulateWiseEvent} from '@userActions/Wise';

import CONST from '@src/CONST';
import type {TranslationPaths} from '@src/languages/types';
import ONYXKEYS from '@src/ONYXKEYS';
import type {ReportMetadata} from '@src/types/onyx';
import type {SentryLabel} from '@src/types/utils/SentryLabel';

import type {OnyxEntry} from 'react-native-onyx';
import type {ValueOf} from 'type-fest';

import React from 'react';
import {View} from 'react-native';

type WiseSandboxPanelProps = {
    reportID: string;

    /** Wise's raw transfer state of the report's sandbox payment */
    transferState: string;
};

type WiseSandboxEventRowProps = {
    reportID: string;
    event: ValueOf<typeof CONST.WISE.SIMULATION_EVENT>;
    title: string;
    description: string;
    sentryLabel: SentryLabel;

    /** What the payment has to go through before Wise accepts the event, shown instead of the description while the row is locked */
    lockedReason?: string;

    /** Whether Wise already did what the row asks for */
    isDone?: boolean;
};

const {TRANSFER_STATE, SIMULATION_EVENT} = CONST.WISE;

const PAYMENT_STEPS: Array<{states: string[]; title: TranslationPaths; description: TranslationPaths}> = [
    {
        states: [TRANSFER_STATE.INCOMING_PAYMENT_WAITING, TRANSFER_STATE.INCOMING_PAYMENT_INITIATED],
        title: 'iou.wiseSandboxPanel.paidStep',
        description: 'iou.wiseSandboxPanel.paidStepDescription',
    },
    {states: [TRANSFER_STATE.PROCESSING, TRANSFER_STATE.FUNDS_CONVERTED], title: 'iou.wiseSandboxPanel.processingStep', description: 'iou.wiseSandboxPanel.processingStepDescription'},
    {states: [TRANSFER_STATE.OUTGOING_PAYMENT_SENT], title: 'iou.wiseSandboxPanel.sentStep', description: 'iou.wiseSandboxPanel.sentStepDescription'},
];

const pendingWiseSimulationSelector = (reportMetadata: OnyxEntry<ReportMetadata>) => reportMetadata?.pendingWiseSimulation;

function WiseSandboxEventRow({reportID, event, title, description, sentryLabel, lockedReason, isDone}: WiseSandboxEventRowProps) {
    const [pendingEvent] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_METADATA}${reportID}`, {selector: pendingWiseSimulationSelector});

    return (
        <MenuItem.Root
            onPress={lockedReason ? undefined : () => simulateWiseEvent(reportID, event)}
            sentryLabel={sentryLabel}
            isDisabled={!!lockedReason || !!pendingEvent || isDone}
        >
            <MenuItem.Row>
                <MenuItem.Content>
                    <MenuItem.Title>{title}</MenuItem.Title>
                    <MenuItem.Description>{lockedReason ?? description}</MenuItem.Description>
                </MenuItem.Content>
                {pendingEvent === event && (
                    <MenuItem.Trailing>
                        <ActivityIndicator />
                    </MenuItem.Trailing>
                )}
            </MenuItem.Row>
        </MenuItem.Root>
    );
}

function WiseSandboxPanel({reportID, transferState}: WiseSandboxPanelProps) {
    const styles = useThemeStyles();
    const theme = useTheme();
    const {translate} = useLocalize();
    const icons = useMemoizedLazyExpensifyIcons(['Checkmark']);
    const [simulationErrors] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`, {selector: (report) => report?.errorFields?.[CONST.WISE.SIMULATION_ERROR_FIELD]});
    const [pendingEvent] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_METADATA}${reportID}`, {selector: pendingWiseSimulationSelector});
    const [wasSent] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`, {selector: isLatestWiseReceiptAvailable});
    const [isFailureReasonKnown] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`, {selector: isLatestWiseDepositFailureReasonKnown});
    const currentStepIndex = PAYMENT_STEPS.findIndex((step) => step.states.includes(transferState));
    // Wise can bounce a transfer it never sent, so off the happy path only the receipt says the money left
    const offPathStepCount = wasSent ? PAYMENT_STEPS.length : PAYMENT_STEPS.length - 1;
    const passedStepCount = currentStepIndex === -1 ? offPathStepCount : currentStepIndex;
    const isWaiting = currentStepIndex === 0;

    const testToolBadge = (
        <Badge
            text={translate('iou.wiseSandboxPanel.testTool')}
            isCondensed
        />
    );
    const directDebitFailedRow = (
        <WiseSandboxEventRow
            reportID={reportID}
            event={SIMULATION_EVENT.DIRECT_DEBIT_FAILED}
            title={translate('iou.wiseSandboxPanel.directDebitFailed')}
            description={translate('iou.wiseSandboxPanel.directDebitFailedDescription')}
            sentryLabel={CONST.SENTRY_LABEL.WISE_SANDBOX_PANEL.DIRECT_DEBIT_FAILED}
            lockedReason={isWaiting ? undefined : translate('iou.wiseSandboxPanel.beforeProcessing')}
        />
    );
    const simulationErrorRow = (
        <ErrorMessageRow
            errors={simulationErrors}
            errorRowStyles={[styles.ph5, styles.pv2]}
            onDismiss={() => clearReportFieldKeyErrors(reportID, CONST.WISE.SIMULATION_ERROR_FIELD)}
        />
    );
    const makeItFailLabel = <Text style={[styles.textMicroSupporting, styles.ph5, styles.pt3, styles.pb1]}>{translate('iou.wiseSandboxPanel.makeItFail')}</Text>;

    if (isWaiting) {
        return (
            <View style={styles.pv2}>
                <View style={[styles.flexRow, styles.alignItemsCenter, styles.justifyContentBetween, styles.ph5, styles.pv2]}>
                    <Text>
                        {translate('iou.wiseSandboxPanel.paymentIs')} <Text style={styles.textStrong}>{translate('iou.wiseSandboxPanel.paidStep')}</Text>
                    </Text>
                    {testToolBadge}
                </View>
                {simulationErrorRow}
                <WiseSandboxEventRow
                    reportID={reportID}
                    event={SIMULATION_EVENT.PROCESSING}
                    title={translate('iou.wiseSandboxPanel.startProcessing')}
                    description={translate('iou.wiseSandboxPanel.startProcessingDescription')}
                    sentryLabel={CONST.SENTRY_LABEL.WISE_SANDBOX_PANEL.START_PROCESSING}
                />
                <WiseSandboxEventRow
                    reportID={reportID}
                    event={SIMULATION_EVENT.DIRECT_DEBIT_SETTLED}
                    title={translate('iou.wiseSandboxPanel.directDebitSettled')}
                    description={translate('iou.wiseSandboxPanel.directDebitSettledDescription')}
                    sentryLabel={CONST.SENTRY_LABEL.WISE_SANDBOX_PANEL.DIRECT_DEBIT_SETTLED}
                />
                <View style={[styles.sectionDividerLine, styles.mv2]} />
                {makeItFailLabel}
                {directDebitFailedRow}
            </View>
        );
    }

    const isBouncedBack = transferState === TRANSFER_STATE.BOUNCED_BACK;

    return (
        <View style={styles.pv2}>
            <View style={[styles.ph5, styles.pv2]}>
                <View style={[styles.flexRow, styles.alignItemsCenter, styles.justifyContentBetween]}>
                    <Text style={styles.textStrong}>{translate('iou.wiseSandboxPanel.title')}</Text>
                    {testToolBadge}
                </View>
                <Text style={[styles.textLabelSupporting, styles.mt1]}>{translate('iou.wiseSandboxPanel.description')}</Text>
            </View>
            {simulationErrorRow}
            <View style={[styles.sectionDividerLine, styles.mv2]} />
            {PAYMENT_STEPS.map((step, index) => {
                const canMarkSent = index === PAYMENT_STEPS.length - 1 && transferState === TRANSFER_STATE.FUNDS_CONVERTED;
                return (
                    <MenuItem.Root
                        key={step.title}
                        isDisabled={index >= passedStepCount && index !== currentStepIndex && !canMarkSent}
                        shouldBeAccessible={false}
                    >
                        <MenuItem.Row>
                            <MenuItem.Content>
                                <MenuItem.Title>{translate(step.title)}</MenuItem.Title>
                                <MenuItem.Description>{translate(step.description)}</MenuItem.Description>
                                {index === currentStepIndex && <Text style={[styles.textMicroSupporting, styles.textMono, styles.mt1]}>{transferState}</Text>}
                            </MenuItem.Content>
                            <MenuItem.Trailing>
                                {index < passedStepCount && (
                                    <Icon
                                        src={icons.Checkmark}
                                        fill={theme.success}
                                    />
                                )}
                                {index === currentStepIndex && (
                                    <Badge
                                        text={translate('iou.wiseSandboxPanel.now')}
                                        success
                                        isCondensed
                                    />
                                )}
                                {canMarkSent && (
                                    <Button
                                        size={CONST.BUTTON_SIZE.SMALL}
                                        variant={CONST.BUTTON_VARIANT.SUCCESS}
                                        sentryLabel={CONST.SENTRY_LABEL.WISE_SANDBOX_PANEL.MARK_SENT}
                                        isLoading={pendingEvent === SIMULATION_EVENT.OUTGOING_PAYMENT_SENT}
                                        isDisabled={!!pendingEvent}
                                        onPress={() => simulateWiseEvent(reportID, SIMULATION_EVENT.OUTGOING_PAYMENT_SENT)}
                                    >
                                        <Button.Text>{translate('iou.wiseSandboxPanel.markSent')}</Button.Text>
                                    </Button>
                                )}
                            </MenuItem.Trailing>
                        </MenuItem.Row>
                    </MenuItem.Root>
                );
            })}
            <View style={[styles.sectionDividerLine, styles.mv2]} />
            {makeItFailLabel}
            {directDebitFailedRow}
            <WiseSandboxEventRow
                reportID={reportID}
                event={SIMULATION_EVENT.BOUNCED_BACK}
                title={translate('iou.wiseSandboxPanel.bouncedBack')}
                description={translate('iou.wiseSandboxPanel.bouncedBackDescription')}
                sentryLabel={CONST.SENTRY_LABEL.WISE_SANDBOX_PANEL.BOUNCED_BACK}
                lockedReason={transferState === TRANSFER_STATE.OUTGOING_PAYMENT_SENT ? undefined : translate('iou.wiseSandboxPanel.afterSent')}
            />
            <WiseSandboxEventRow
                reportID={reportID}
                event={SIMULATION_EVENT.PAYOUT_FAILURE}
                title={translate('iou.wiseSandboxPanel.payoutFailure')}
                description={translate('iou.wiseSandboxPanel.payoutFailureDescription')}
                sentryLabel={CONST.SENTRY_LABEL.WISE_SANDBOX_PANEL.PAYOUT_FAILURE}
                lockedReason={isBouncedBack ? undefined : translate('iou.wiseSandboxPanel.afterBouncedBack')}
                isDone={isFailureReasonKnown}
            />
            <WiseSandboxEventRow
                reportID={reportID}
                event={SIMULATION_EVENT.FUNDS_REFUNDED}
                title={translate('iou.wiseSandboxPanel.fundsRefunded')}
                description={translate('iou.wiseSandboxPanel.fundsRefundedDescription')}
                sentryLabel={CONST.SENTRY_LABEL.WISE_SANDBOX_PANEL.FUNDS_REFUNDED}
                lockedReason={isBouncedBack ? undefined : translate('iou.wiseSandboxPanel.afterBouncedBack')}
            />
        </View>
    );
}

export default WiseSandboxPanel;
export type {WiseSandboxPanelProps};

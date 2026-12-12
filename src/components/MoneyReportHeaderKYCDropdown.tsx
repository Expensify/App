import useLocalize from '@hooks/useLocalize';
import useNetwork from '@hooks/useNetwork';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useShouldDisplayButtonsInSeparateLine from '@hooks/useShouldDisplayButtonsInSeparateLine';
import useThemeStyles from '@hooks/useThemeStyles';

import {isSecondaryActionAPaymentOption, isSecondaryActionAWorkspacePolicyOption} from '@libs/PaymentUtils';
import type {KYCFlowEvent, TriggerKYCFlow} from '@libs/PaymentUtils';
import shouldPopoverUseScrollView from '@libs/shouldPopoverUseScrollView';

import CONST from '@src/CONST';
import ROUTES from '@src/ROUTES';
import type {Policy} from '@src/types/onyx';
import type {PaymentMethodType} from '@src/types/onyx/OriginalMessage';

import type {ValueOf} from 'type-fest';

import React from 'react';

import type {ButtonWithDropdownMenuRef, DropdownOption} from './ButtonWithDropdownMenu/types';
import type {KYCWallProps} from './KYCWall/types';

import ButtonWithDropdownMenu from './ButtonWithDropdownMenu';
import KYCWall from './KYCWall';

type MoneyReportHeaderKYCDropdownProps = Omit<KYCWallProps, 'children' | 'enablePaymentsRoute'> & {
    primaryAction: ValueOf<typeof CONST.REPORT.PRIMARY_ACTIONS> | '';

    applicableSecondaryActions: Array<DropdownOption<string>>;

    onPaymentSelect: (event: KYCFlowEvent, iouPaymentType: PaymentMethodType, triggerKYCFlow: TriggerKYCFlow) => void;

    headerText?: string;

    shouldPutHeaderTextAfterBackButton?: boolean;

    /**
     * Called when a workspace-policy sub-item is picked. The parent owns the full flow (guards, telemetry,
     * then invoking `triggerKYCFlow({policy})` when ready). If omitted, defaults to `triggerKYCFlow({policy})`.
     */
    onWorkspacePolicySelect?: (policy: Policy, triggerKYCFlow: TriggerKYCFlow) => void;

    customText?: string;

    shouldShowSuccessStyle?: boolean;
    dropdownMenuRef?: React.Ref<ButtonWithDropdownMenuRef>;

    /** Callback fired when the dropdown menu shows */
    onOptionsMenuShow?: () => void;

    /** Callback fired when the dropdown menu hides */
    onOptionsMenuHide?: () => void;

    /** Disables the "More" dropdown, e.g. while expenses are selected */
    isDisabled?: boolean;
};

function MoneyReportHeaderKYCDropdown({
    onSuccessfulKYC,
    primaryAction,
    chatReportID,
    applicableSecondaryActions,
    iouReport,
    onPaymentSelect,
    onWorkspacePolicySelect,
    customText,
    shouldShowSuccessStyle,
    dropdownMenuRef,
    onOptionsMenuShow,
    onOptionsMenuHide,
    isDisabled,
    ref,
    headerText = '',
    shouldPutHeaderTextAfterBackButton = false,
    ...props
}: MoneyReportHeaderKYCDropdownProps) {
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const {shouldUseNarrowLayout, isMediumScreenWidth} = useResponsiveLayout();
    const shouldDisplayButtonsInSeparateLine = useShouldDisplayButtonsInSeparateLine();
    const {isOffline} = useNetwork();

    const shouldDisplayNarrowVersion = shouldUseNarrowLayout || isMediumScreenWidth;
    // Without a primary action the More button fills a line of its own, but not the header or status row it shares with other content
    const shouldMoreButtonTakeRemainingWidth = (shouldDisplayButtonsInSeparateLine || isMediumScreenWidth) && !primaryAction && !customText;

    return (
        <KYCWall
            {...props}
            onSuccessfulKYC={onSuccessfulKYC}
            enablePaymentsRoute={ROUTES.ENABLE_PAYMENTS}
            isDisabled={isOffline}
            source={CONST.KYC_WALL_SOURCE.REPORT}
            chatReportID={chatReportID}
            iouReport={iouReport}
            anchorAlignment={{
                horizontal: CONST.MODAL.ANCHOR_ORIGIN_HORIZONTAL.LEFT, // button is at left, so horizontal anchor is at LEFT
                vertical: CONST.MODAL.ANCHOR_ORIGIN_VERTICAL.TOP, // we assume that popover menu opens below the button, anchor is at TOP
            }}
            ref={ref}
        >
            {(triggerKYCFlow, buttonRef) => (
                <ButtonWithDropdownMenu
                    ref={dropdownMenuRef}
                    variant={(shouldShowSuccessStyle ?? false) ? CONST.BUTTON_VARIANT.SUCCESS : undefined}
                    onPress={() => {}}
                    onSubItemSelected={(item, _index, event) => {
                        if (isSecondaryActionAWorkspacePolicyOption(item)) {
                            if (onWorkspacePolicySelect) {
                                onWorkspacePolicySelect(item.workspacePolicy, triggerKYCFlow);
                            } else {
                                triggerKYCFlow({policy: item.workspacePolicy});
                            }
                            return;
                        }
                        if (!isSecondaryActionAPaymentOption(item)) {
                            return;
                        }
                        onPaymentSelect(event, item.value, triggerKYCFlow);
                    }}
                    buttonRef={buttonRef}
                    shouldAlwaysShowDropdownMenu
                    isDisabled={isDisabled}
                    shouldPopoverUseScrollView={shouldPopoverUseScrollView(applicableSecondaryActions)}
                    customText={customText ?? translate('common.more')}
                    options={applicableSecondaryActions}
                    isSplitButton={false}
                    wrapperStyle={[shouldMoreButtonTakeRemainingWidth && styles.w100, shouldDisplayNarrowVersion && !!customText && styles.w100]}
                    style={shouldMoreButtonTakeRemainingWidth ? styles.w100 : undefined}
                    shouldUseModalPaddingStyle
                    onOptionsMenuShow={onOptionsMenuShow}
                    onOptionsMenuHide={onOptionsMenuHide}
                    sentryLabel={CONST.SENTRY_LABEL.MORE_MENU.MORE_BUTTON}
                    menuHeaderText={headerText}
                    shouldPutHeaderTextAfterBackButton={shouldPutHeaderTextAfterBackButton}
                />
            )}
        </KYCWall>
    );
}

export default MoneyReportHeaderKYCDropdown;

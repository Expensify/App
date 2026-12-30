/**
 * Popover limit-type picker for inline editing an Expensify card from the workspace cards table.
 */
import useAccountingSelectionDraft from '@hooks/useAccountingSelectionDraft';
import useEnvironment from '@hooks/useEnvironment';
import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useStyleUtils from '@hooks/useStyleUtils';
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';
import useWindowDimensions from '@hooks/useWindowDimensions';

import {getVisibleExpensifyCardLimitTypes} from '@libs/CardUtils';
import {canMemberRead, getApprovalWorkflow} from '@libs/PolicyUtils';

import variables from '@styles/variables';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type {Card, Policy} from '@src/types/onyx';
import type {CardLimitType} from '@src/types/onyx/Card';

import type {ComponentRef} from 'react';
import type {OnyxEntry} from 'react-native-onyx';

import {emailSelector} from '@selectors/Session';
import React, {useRef} from 'react';
import {View} from 'react-native';

import type PopoverWithMeasuredContentProps from './PopoverWithMeasuredContent/types';
import type {ListItem} from './SelectionList/types';

import Icon from './Icon';
import PopoverWithMeasuredContent from './PopoverWithMeasuredContent';
import RenderHTML from './RenderHTML';
import SelectionList from './SelectionList';
import SingleSelectListItem from './SelectionList/ListItem/SingleSelectListItem';

const DEFAULT_ANCHOR_ALIGNMENT = {
    horizontal: CONST.MODAL.ANCHOR_ORIGIN_HORIZONTAL.LEFT,
    vertical: CONST.MODAL.ANCHOR_ORIGIN_VERTICAL.TOP,
};

type LimitTypeListItem = ListItem<CardLimitType> & {
    value: CardLimitType;
};

type WorkspaceExpensifyCardLimitTypePickerModalProps = {
    onClose: () => void;

    /** The policy whose approval workflow gates the Smart Limit option */
    policy: OnyxEntry<Policy>;

    /** The card whose limit type is being edited */
    card: Card;

    selectedLimitType?: CardLimitType;

    onSelected?: (limitType: CardLimitType) => void;

    /** Height of the picker. Defaults to the height its limit types need. */
    popoverHeight?: number;
} & Omit<PopoverWithMeasuredContentProps, 'anchorRef' | 'children' | 'onClose'>;

/**
 * Inversion has to use the options this card can actually show. A fixed four-row height flips the menu when a shorter list still fits below the cell.
 */
function useWorkspaceExpensifyCardLimitTypePickerPopover({card, policy}: Pick<WorkspaceExpensifyCardLimitTypePickerModalProps, 'card' | 'policy'>) {
    const styles = useThemeStyles();
    const {windowHeight} = useWindowDimensions();
    const {isInLandscapeMode} = useResponsiveLayout();
    const areApprovalsConfigured = getApprovalWorkflow(policy) !== CONST.POLICY.APPROVAL_MODE.OPTIONAL;

    // Padding sits outside the list, matching workspace member roles, so it is not clipped into a scrollbar.
    const listHeight = styles.getSelectionListPopoverHeight({
        itemCount: getVisibleExpensifyCardLimitTypes(card, policy).length || 1,
        itemHeight: variables.optionRowHeight,
        windowHeight,
        isInLandscapeMode,
        hasButton: true,
        // One extra line keeps the wrapping Smart Limit subtitle from being clipped.
        // With approvals off that description is HTML and wraps once more, and a short menu opens scrolled to the selected type.
        extraHeight: variables.lineHeightNormal * (areApprovalsConfigured ? 1 : 2),
    }).height;
    const popoverHeight = listHeight + styles.pt4.paddingTop + styles.pb4.paddingBottom;

    return {popoverHeight};
}

type LimitTypeSelectionProps = {
    items: LimitTypeListItem[];
    onSelected?: (limitType: CardLimitType) => void;
    onClose: () => void;
};

function LimitTypeSelection({items, onSelected, onClose}: LimitTypeSelectionProps) {
    const styles = useThemeStyles();
    const draft = useAccountingSelectionDraft(items, (item) => {
        onSelected?.(item.value);
        onClose();
    });
    return (
        <SelectionList
            data={draft.data}
            ListItem={SingleSelectListItem}
            onSelectRow={draft.selectRow}
            confirmButtonOptions={draft.confirmButtonOptions}
            shouldStopPropagation
            initiallyFocusedItemKey={items.find((item) => item.isSelected)?.keyForList}
            shouldScrollToFocusedIndexOnMount={false}
            alternateNumberOfSupportedLines={2}
            style={{contentContainerStyle: [styles.pb0]}}
        />
    );
}

function WorkspaceExpensifyCardLimitTypePickerModal({
    isVisible,
    onClose,
    anchorPosition,
    policy,
    card,
    selectedLimitType,
    onSelected,
    anchorAlignment = DEFAULT_ANCHOR_ALIGNMENT,
    shouldMeasureAnchorPositionFromTop = false,
    shouldSwitchPositionIfOverflow = true,
    popoverHeight,
}: WorkspaceExpensifyCardLimitTypePickerModalProps) {
    const styles = useThemeStyles();
    const StyleUtils = useStyleUtils();
    const theme = useTheme();
    const {translate} = useLocalize();
    const {environmentURL} = useEnvironment();
    const expensifyIcons = useMemoizedLazyExpensifyIcons(['Lock']);
    const [currentUserLogin] = useOnyx(ONYXKEYS.SESSION, {selector: emailSelector});
    const anchorRef = useRef<ComponentRef<typeof View>>(null);
    const {popoverHeight: contentHeight} = useWorkspaceExpensifyCardLimitTypePickerPopover({card, policy});
    const resolvedHeight = popoverHeight ?? contentHeight;

    const areApprovalsConfigured = getApprovalWorkflow(policy) !== CONST.POLICY.APPROVAL_MODE.OPTIONAL;
    const canReadWorkflows = canMemberRead(policy, currentUserLogin ?? '', CONST.POLICY.POLICY_FEATURE.WORKFLOWS);
    const workspaceWorkflowsPageURL = canReadWorkflows ? `${environmentURL}/${ROUTES.WORKSPACE_WORKFLOWS.getRoute(policy?.id)}` : undefined;
    const visibleLimitTypes = getVisibleExpensifyCardLimitTypes(card, policy);
    const availableLimitTypeItems: LimitTypeListItem[] = [
        {
            value: CONST.EXPENSIFY_CARD.LIMIT_TYPES.SMART,
            text: translate('workspace.card.issueNewCard.smartLimit'),
            alternateText: areApprovalsConfigured ? translate('workspace.card.issueNewCard.smartLimitDescription') : undefined,
            alternateTextComponent: areApprovalsConfigured ? undefined : (
                <RenderHTML html={translate('workspace.card.issueNewCard.smartLimitDisabledDescription', workspaceWorkflowsPageURL)} />
            ),
            rightElement: areApprovalsConfigured ? undefined : (
                <Icon
                    src={expensifyIcons.Lock}
                    fill={theme.icon}
                />
            ),
            shouldHideSelectionButton: !areApprovalsConfigured,
            keyForList: CONST.EXPENSIFY_CARD.LIMIT_TYPES.SMART,
            isSelected: selectedLimitType === CONST.EXPENSIFY_CARD.LIMIT_TYPES.SMART,
            isDisabled: !areApprovalsConfigured,
            titleStyles: areApprovalsConfigured ? undefined : {color: theme.heading},
        },
        {
            value: CONST.EXPENSIFY_CARD.LIMIT_TYPES.MONTHLY,
            text: translate('workspace.card.issueNewCard.monthly'),
            alternateText: translate('workspace.card.issueNewCard.monthlyDescription'),
            keyForList: CONST.EXPENSIFY_CARD.LIMIT_TYPES.MONTHLY,
            isSelected: selectedLimitType === CONST.EXPENSIFY_CARD.LIMIT_TYPES.MONTHLY,
        },
        ...(visibleLimitTypes.includes(CONST.EXPENSIFY_CARD.LIMIT_TYPES.FIXED)
            ? [
                  {
                      value: CONST.EXPENSIFY_CARD.LIMIT_TYPES.FIXED,
                      text: translate('workspace.card.issueNewCard.fixedAmount'),
                      alternateText: translate('workspace.card.issueNewCard.fixedAmountDescription'),
                      keyForList: CONST.EXPENSIFY_CARD.LIMIT_TYPES.FIXED,
                      isSelected: selectedLimitType === CONST.EXPENSIFY_CARD.LIMIT_TYPES.FIXED,
                  } satisfies LimitTypeListItem,
              ]
            : []),
        ...(visibleLimitTypes.includes(CONST.EXPENSIFY_CARD.LIMIT_TYPES.SINGLE_USE)
            ? [
                  {
                      value: CONST.EXPENSIFY_CARD.LIMIT_TYPES.SINGLE_USE,
                      text: translate('workspace.card.issueNewCard.singleUse'),
                      alternateText: translate('workspace.card.issueNewCard.singleUseDescription'),
                      keyForList: CONST.EXPENSIFY_CARD.LIMIT_TYPES.SINGLE_USE,
                      isSelected: selectedLimitType === CONST.EXPENSIFY_CARD.LIMIT_TYPES.SINGLE_USE,
                  } satisfies LimitTypeListItem,
              ]
            : []),
    ];

    return (
        <PopoverWithMeasuredContent
            anchorRef={anchorRef}
            isVisible={isVisible}
            onClose={onClose}
            anchorPosition={anchorPosition}
            popoverDimensions={{
                width: CONST.POPOVER_DROPDOWN_WIDTH,
                height: resolvedHeight,
            }}
            anchorAlignment={anchorAlignment}
            innerContainerStyle={StyleUtils.getWidthStyle(CONST.POPOVER_DROPDOWN_WIDTH)}
            restoreFocusType={CONST.MODAL.RESTORE_FOCUS_TYPE.DELETE}
            shouldSwitchPositionIfOverflow={shouldSwitchPositionIfOverflow}
            shouldEnableNewFocusManagement
            shouldMeasureAnchorPositionFromTop={shouldMeasureAnchorPositionFromTop}
            shouldDisplayBelowModals
            enableEdgeToEdgeBottomSafeAreaPadding
        >
            <View style={[StyleUtils.getHeight(resolvedHeight), styles.flexColumn, styles.pv4]}>
                {isVisible && (
                    <LimitTypeSelection
                        items={availableLimitTypeItems}
                        onSelected={onSelected}
                        onClose={onClose}
                    />
                )}
            </View>
        </PopoverWithMeasuredContent>
    );
}

export default WorkspaceExpensifyCardLimitTypePickerModal;
export {useWorkspaceExpensifyCardLimitTypePickerPopover};

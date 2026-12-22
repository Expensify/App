/**
 * One expense in the violation fixer: who submitted it and a link to the full expense, the receipt, a two-line summary
 * with the report's status, then a fix row for each kind of violation the expense has, and the expense's comments.
 */
import UserAvatar from '@components/Avatar/UserAvatar';
import FSClassView from '@components/FSClassView';
import Icon from '@components/Icon';
import {PressableWithFeedback} from '@components/Pressable';
import ReceiptEmptyState from '@components/ReceiptEmptyState';
import ReportActionItemImage from '@components/ReportActionItem/ReportActionItemImage';
import StatusBadge from '@components/StatusBadge';
import Text from '@components/Text';

import {useCurrencyListActions} from '@hooks/useCurrencyList';
import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';

import DateUtils from '@libs/DateUtils';
import {getThumbnailAndImageURIs} from '@libs/ReceiptUtils';
import {getReportStatusColorStyle, getReportStatusTranslation, isExpenseReport} from '@libs/ReportUtils';
import {getAmount, getCategory, getCurrency, getExpenseTypeTranslationKey, getFormattedCreated, getMerchantName, getTransactionType, hasReceipt} from '@libs/TransactionUtils';

import variables from '@styles/variables';

import CONST from '@src/CONST';
import ROUTES from '@src/ROUTES';

import type {ComponentRef} from 'react';
import type {LayoutChangeEvent} from 'react-native';

import noop from 'lodash/noop';
import React from 'react';
import {View} from 'react-native';

import type ViolationFixProps from './fixes/types';
import type {ViolationFix} from './getViolationFixes';
import type {ViolationFixerDraft} from './useSaveViolationFixerDraft';
import type {ViolationFixerCardData} from './useViolationFixerCardData';

import attachViolationFixerReceipt from './attachViolationFixerReceipt';
import AmountFix from './fixes/AmountFix';
import AttendeesFix from './fixes/AttendeesFix';
import CategoryFix from './fixes/CategoryFix';
import DateFix from './fixes/DateFix';
import DescriptionFix from './fixes/DescriptionFix';
import DistanceRateFix from './fixes/DistanceRateFix';
import DraftToggleFix from './fixes/DraftToggleFix';
import DuplicateFix from './fixes/DuplicateFix';
import MessageFix from './fixes/MessageFix';
import ReceiptFix from './fixes/ReceiptFix';
import TagFix from './fixes/TagFix';
import TaxFix from './fixes/TaxFix';
import {VIOLATION_FIX_TYPE} from './getViolationFixes';
import navigateWithViolationFixerThread from './navigateWithViolationFixerThread';
import useTransactionWithDraft from './useTransactionWithDraft';
import ViolationFixerComments from './ViolationFixerComments';

type ViolationFixerCardProps = {
    data: ViolationFixerCardData;

    /** The card's unsaved edits */
    draft: ViolationFixerDraft;

    /** Merges an edit into the card's draft. The card behind the top one is a preview and doesn't take edits. */
    onDraftChange?: (changes: Partial<ViolationFixerDraft>) => void;

    onLayout?: (event: LayoutChangeEvent) => void;

    /** Called when the comment composer gains or loses focus, so the screen can keep it above the keyboard */
    onComposerFocusChange?: (isFocused: boolean) => void;

    /** Called with the view around a fix's text field when the field gains focus, so the screen can scroll it above the keyboard */
    onInputFocus?: (inputContainer: ComponentRef<typeof View> | null) => void;
};

function ViolationFixRow(props: ViolationFixProps) {
    switch (props.fix.type) {
        case VIOLATION_FIX_TYPE.CATEGORY:
            return <CategoryFix {...props} />;
        case VIOLATION_FIX_TYPE.TAG:
            return <TagFix {...props} />;
        case VIOLATION_FIX_TYPE.TAX:
            return <TaxFix {...props} />;
        case VIOLATION_FIX_TYPE.DISTANCE_RATE:
            return <DistanceRateFix {...props} />;
        case VIOLATION_FIX_TYPE.DESCRIPTION:
            return <DescriptionFix {...props} />;
        case VIOLATION_FIX_TYPE.DATE:
        case VIOLATION_FIX_TYPE.SCANNED_DATE:
            return <DateFix {...props} />;
        case VIOLATION_FIX_TYPE.AMOUNT:
        case VIOLATION_FIX_TYPE.SCANNED_AMOUNT:
            return <AmountFix {...props} />;
        case VIOLATION_FIX_TYPE.ATTENDEES:
            return <AttendeesFix {...props} />;
        case VIOLATION_FIX_TYPE.RECEIPT:
            return <ReceiptFix {...props} />;
        case VIOLATION_FIX_TYPE.DUPLICATE:
            return <DuplicateFix {...props} />;
        case VIOLATION_FIX_TYPE.MARK_AS_CASH:
            return (
                <DraftToggleFix
                    {...props}
                    draftKey="shouldMarkAsCash"
                    labelTranslationKey="iou.markAsCash"
                    isLoading={false}
                    sentryLabel={CONST.SENTRY_LABEL.VIOLATION_FIXER.MARK_AS_CASH}
                />
            );
        case VIOLATION_FIX_TYPE.REMOVE_HOLD:
            return (
                <DraftToggleFix
                    {...props}
                    draftKey="shouldRemoveHold"
                    labelTranslationKey="iou.unhold"
                    isLoading={props.data.isHoldActionLoading}
                    sentryLabel={CONST.SENTRY_LABEL.VIOLATION_FIXER.REMOVE_HOLD}
                />
            );
        default:
            return <MessageFix {...props} />;
    }
}

function getFixKey(fix: ViolationFix) {
    return `${fix.type}_${fix.tagListIndex ?? ''}`;
}

function ViolationFixerCard({data, draft, onDraftChange, onLayout, onComposerFocusChange, onInputFocus}: ViolationFixerCardProps) {
    const styles = useThemeStyles();
    const theme = useTheme();
    const {translate, dateFnsLocale} = useLocalize();
    const {convertToDisplayString} = useCurrencyListActions();
    const icons = useMemoizedLazyExpensifyIcons(['ArrowUpRight']);
    const currentUserPersonalDetails = useCurrentUserPersonalDetails();
    const {transaction, expenseReport, fixes} = data;
    // The summary shows the expense as Next will save it, with the amount and merchant a picked distance rate gives.
    const summaryTransaction = useTransactionWithDraft(data, draft);
    const statusColors = getReportStatusColorStyle(theme, expenseReport?.stateNum, expenseReport?.statusNum, false);
    const receiptURIs = hasReceipt(transaction) ? getThumbnailAndImageURIs(transaction) : undefined;
    const category = getCategory(summaryTransaction);
    const created = getFormattedCreated(summaryTransaction);
    // The same date format as the expense previews: the year shows only when it isn't the current one.
    const summaryParts = [created ? DateUtils.formatToMonthDayWithOptionalYearInUTC(created, dateFnsLocale) : '', category].filter(Boolean);
    const isPreview = !onDraftChange;

    // The expense itself lives in its thread, which is created first when the expense has none yet.
    const openExpense = () => navigateWithViolationFixerThread(data.ensureThread, (threadReportID) => ROUTES.REPORT_WITH_ID.getRoute(threadReportID));

    return (
        // The side padding adds to the 16 every row of the card keeps on its sides, including the shared expense fields.
        <View
            style={[styles.widgetContainer, styles.pv4, styles.ph1]}
            onLayout={onLayout}
        >
            <View style={[styles.flexRow, styles.alignItemsCenter, styles.justifyContentBetween, styles.mh4, styles.mb4]}>
                <View style={[styles.flexRow, styles.alignItemsCenter, styles.flexShrink1]}>
                    <UserAvatar
                        size={CONST.AVATAR_SIZE.XX_SMALL}
                        source={currentUserPersonalDetails.avatar}
                        accountID={currentUserPersonalDetails.accountID}
                        containerStyles={styles.mr2}
                    />
                    <Text
                        numberOfLines={1}
                        variant="labelStrong"
                        style={styles.flexShrink1}
                    >
                        {currentUserPersonalDetails.displayName}
                    </Text>
                </View>
                <View pointerEvents={isPreview ? 'none' : 'auto'}>
                    <PressableWithFeedback
                        onPress={openExpense}
                        style={[styles.flexRow, styles.alignItemsCenter, styles.gap1, styles.ml2]}
                        role={CONST.ROLE.BUTTON}
                        accessibilityLabel={translate('violationFixer.viewExpense')}
                        sentryLabel={CONST.SENTRY_LABEL.VIOLATION_FIXER.OPEN_EXPENSE}
                    >
                        <Text
                            variant="microStrong"
                            style={styles.textSupporting}
                        >
                            {translate('violationFixer.viewExpense')}
                        </Text>
                        <Icon
                            src={icons.ArrowUpRight}
                            fill={theme.textSupporting}
                            width={variables.iconSizeExtraSmall}
                            height={variables.iconSizeExtraSmall}
                        />
                    </PressableWithFeedback>
                </View>
            </View>
            <FSClassView forwardedFSClass={CONST.FULLSTORY.CLASS.MASK}>
                {receiptURIs ? (
                    <View style={[styles.getMoneyRequestViewImage(false), styles.mh4]}>
                        <ReportActionItemImage
                            thumbnail={receiptURIs.thumbnail}
                            fileExtension={receiptURIs.fileExtension}
                            isThumbnail={receiptURIs.isThumbnail}
                            image={receiptURIs.image}
                            isLocalFile={receiptURIs.isLocalFile}
                            filename={receiptURIs.filename}
                            transaction={transaction}
                            readonly
                        />
                    </View>
                ) : (
                    <ReceiptEmptyState
                        // As on the full expense, only a receipt the user may attach can be added from here.
                        disabled={isPreview || !data.canEditReceipt}
                        onPress={() => attachViolationFixerReceipt(data)}
                        sentryLabel={CONST.SENTRY_LABEL.VIOLATION_FIXER.RECEIPT_PLACEHOLDER}
                        // Without the plus badge, like a thumbnail, but sized like the receipt in the expense view. Filled a shade
                        // darker than the card, which it would otherwise blend into.
                        isThumbnail
                        isInMoneyRequestView
                        style={[styles.mh4, styles.hoveredComponentBG]}
                    />
                )}
            </FSClassView>
            <View style={[styles.mh4, styles.mt4, styles.mb2, styles.gap1]}>
                <View style={[styles.flexRow, styles.justifyContentBetween, styles.alignItemsCenter]}>
                    <Text
                        variant="text"
                        numberOfLines={1}
                        style={styles.flexShrink1}
                    >
                        {/* As in the expense lists: the scanning label while the receipt scans, and nothing for a placeholder merchant. */}
                        {summaryTransaction ? getMerchantName(summaryTransaction, translate) : ''}
                    </Text>
                    <Text
                        variant="text"
                        style={styles.ml2}
                    >
                        {convertToDisplayString(getAmount(summaryTransaction, isExpenseReport(expenseReport)), getCurrency(summaryTransaction))}
                    </Text>
                </View>
                <View style={[styles.flexRow, styles.justifyContentBetween, styles.alignItemsCenter]}>
                    <View style={[styles.flexRow, styles.alignItemsCenter, styles.gap1Half, styles.flexShrink1]}>
                        <StatusBadge
                            text={getReportStatusTranslation({
                                stateNum: expenseReport?.stateNum,
                                statusNum: expenseReport?.statusNum,
                                translate,
                            })}
                            backgroundColor={statusColors?.backgroundColor}
                            textColor={statusColors?.textColor}
                        />
                        <Text
                            numberOfLines={1}
                            style={[styles.textLabelSupporting, styles.flexShrink1]}
                        >
                            {summaryParts.join(` ${CONST.DOT_SEPARATOR} `)}
                        </Text>
                    </View>
                    <Text style={[styles.textLabelSupporting, styles.ml2]}>{translate(getExpenseTypeTranslationKey(getTransactionType(transaction)))}</Text>
                </View>
            </View>
            <View pointerEvents={isPreview ? 'none' : 'auto'}>
                {fixes.map((fix) => (
                    <ViolationFixRow
                        key={getFixKey(fix)}
                        fix={fix}
                        data={data}
                        draft={draft}
                        onDraftChange={onDraftChange ?? noop}
                        onInputFocus={onInputFocus ?? noop}
                    />
                ))}
            </View>
            <ViolationFixerComments
                data={data}
                isPreview={isPreview}
                onComposerFocusChange={onComposerFocusChange}
            />
        </View>
    );
}

export default ViolationFixerCard;
export type {ViolationFixerCardProps};

/**
 * One expense in a to-do stack: who submitted it and a link to the full expense, the receipt, a two-line summary with the
 * report's status, then what the stack asks of the expense, and the expense's comments.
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
import type {Transaction} from '@src/types/onyx';
import type {SentryLabel} from '@src/types/utils/SentryLabel';

import type {PropsWithChildren} from 'react';
import type {LayoutChangeEvent} from 'react-native';
import type {OnyxEntry} from 'react-native-onyx';

import React from 'react';
import {View} from 'react-native';

import type {TodoCardData} from './useTodoCardData';

import attachTodoCardReceipt from './attachTodoCardReceipt';
import navigateWithTransactionThread from './navigateWithTransactionThread';
import TodoCardComments from './TodoCardComments';

type TodoCardProps = PropsWithChildren<{
    data: TodoCardData;

    /** The expense as the card's action will save it, which the summary shows */
    summaryTransaction: OnyxEntry<Transaction>;

    /** Whether the empty receipt can be pressed to attach one, as on the full expense */
    canAttachReceipt: boolean;

    /** Whether the card is the preview behind the top one, which can't be pressed */
    isPreview: boolean;

    onLayout?: (event: LayoutChangeEvent) => void;

    /** Called when the comment composer gains or loses focus, so the screen can keep it above the keyboard */
    onComposerFocusChange?: (isFocused: boolean) => void;

    /** Label of the link to the full expense */
    openExpenseSentryLabel: SentryLabel;

    /** Label of the empty receipt */
    receiptPlaceholderSentryLabel: SentryLabel;

    /** Label of the toggle for the older comments */
    togglePreviousCommentsSentryLabel: SentryLabel;
}>;

function TodoCard({
    data,
    summaryTransaction,
    canAttachReceipt,
    isPreview,
    onLayout,
    onComposerFocusChange,
    openExpenseSentryLabel,
    receiptPlaceholderSentryLabel,
    togglePreviousCommentsSentryLabel,
    children,
}: TodoCardProps) {
    const styles = useThemeStyles();
    const theme = useTheme();
    const {translate, dateFnsLocale} = useLocalize();
    const {convertToDisplayString} = useCurrencyListActions();
    const icons = useMemoizedLazyExpensifyIcons(['ArrowUpRight']);
    const currentUserPersonalDetails = useCurrentUserPersonalDetails();
    const {transaction, expenseReport} = data;
    const statusColors = getReportStatusColorStyle(theme, expenseReport?.stateNum, expenseReport?.statusNum, false);
    const receiptURIs = hasReceipt(transaction) ? getThumbnailAndImageURIs(transaction) : undefined;
    const category = getCategory(summaryTransaction);
    const created = getFormattedCreated(summaryTransaction);
    // The same date format as the expense previews: the year shows only when it isn't the current one.
    const summaryParts = [created ? DateUtils.formatToMonthDayWithOptionalYearInUTC(created, dateFnsLocale) : '', category].filter(Boolean);

    // The expense itself lives in its thread, which is created first when the expense has none yet.
    const openExpense = () => navigateWithTransactionThread(data.ensureThread, (threadReportID) => ROUTES.REPORT_WITH_ID.getRoute(threadReportID));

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
                        accessibilityLabel={translate('todoStack.viewExpense')}
                        sentryLabel={openExpenseSentryLabel}
                    >
                        <Text
                            variant="microStrong"
                            style={styles.textSupporting}
                        >
                            {translate('todoStack.viewExpense')}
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
                        disabled={isPreview || !canAttachReceipt}
                        onPress={() => attachTodoCardReceipt(data)}
                        sentryLabel={receiptPlaceholderSentryLabel}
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
            <View pointerEvents={isPreview ? 'none' : 'auto'}>{children}</View>
            <TodoCardComments
                data={data}
                isPreview={isPreview}
                onComposerFocusChange={onComposerFocusChange}
                togglePreviousCommentsSentryLabel={togglePreviousCommentsSentryLabel}
            />
        </View>
    );
}

export default TodoCard;

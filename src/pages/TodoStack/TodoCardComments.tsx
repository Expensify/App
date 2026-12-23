/**
 * The comments at the bottom of a to-do card: the latest comments on the expense's thread, a toggle for the
 * older ones, and the app's chat composer, which posts to the thread right away.
 */
import Icon from '@components/Icon';
import {PressableWithFeedback} from '@components/Pressable';
import Text from '@components/Text';

import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useOnyxState from '@hooks/useOnyxState';
import useOpenReport from '@hooks/useOpenReport';
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';

import DateUtils from '@libs/DateUtils';
import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';
import {getSortedReportActions, isAddCommentAction, isDeletedAction, isPendingRemove, isWhisperActionTargetedToOthers} from '@libs/ReportActionsUtils';

import ComposerInputArea from '@pages/inbox/report/ReportActionCompose/ComposerInputArea';
import ComposerPlaceholderBox from '@pages/inbox/report/ReportActionCompose/ComposerPlaceholderBox';
import ComposerPlaceholderInput from '@pages/inbox/report/ReportActionCompose/ComposerPlaceholderInput';
import ComposerProvider from '@pages/inbox/report/ReportActionCompose/ComposerProvider';
import useComposerPlaceholder, {getAIPlaceholderKeyForReport} from '@pages/inbox/report/ReportActionCompose/useComposerPlaceholder';

import variables from '@styles/variables';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {ReportAction, ReportActions} from '@src/types/onyx';
import type {SentryLabel} from '@src/types/utils/SentryLabel';

import type {OnyxEntry} from 'react-native-onyx';

import React, {useEffect, useRef, useState} from 'react';
import {View} from 'react-native';

import type {TodoCardData} from './useTodoCardData';

import TodoCardComment from './TodoCardComment';

/** How many of the thread's latest comments show before the user asks for the older ones. Comments posted after the card opened show on top of these. */
const LATEST_COMMENT_COUNT = 2;

/**
 * How long the static copy of the composer stays on top of the real one after the real one has laid out. On native the
 * composer's icons are images, which are resized off the main thread and can show a few frames after the composer does.
 */
const STATIC_COMPOSER_HOLD_MS = 250;

/**
 * The thread's comments, oldest first. A comment a moderator is removing and a comment whispered to other people are left
 * out, as the chat leaves them out. The comments stay whole, since a row also shows whether its comment is still posting,
 * failed or was flagged.
 */
function selectThreadComments(reportActions: OnyxEntry<ReportActions>, currentUserAccountID: number): ReportAction[] {
    const comments = Object.values(reportActions ?? {}).filter(
        (reportAction) =>
            isAddCommentAction(reportAction) && !isDeletedAction(reportAction) && !isPendingRemove(reportAction) && !isWhisperActionTargetedToOthers(reportAction, currentUserAccountID),
    );
    return getSortedReportActions(comments);
}

type TodoCardCommentsProps = {
    data: TodoCardData;

    /** Whether the card is the preview behind the top one, which only shows the comments */
    isPreview: boolean;

    onComposerFocusChange?: (isFocused: boolean) => void;
    togglePreviousCommentsSentryLabel: SentryLabel;
};

function TodoCardComments({data, isPreview, onComposerFocusChange, togglePreviousCommentsSentryLabel}: TodoCardCommentsProps) {
    const styles = useThemeStyles();
    const theme = useTheme();
    const {translate} = useLocalize();
    const icons = useMemoizedLazyExpensifyIcons(['DownArrow', 'UpArrow']);
    const openReport = useOpenReport();
    const {expenseReport, isIOUActionLoading, transactionThreadReportID, canComment, ensureThread} = data;
    const hasTransactionThreadReport = !!data.transactionThreadReport;
    const comments = useOnyxState((state) =>
        selectThreadComments(
            state[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${getNonEmptyStringOnyxID(transactionThreadReportID)}`],
            state[ONYXKEYS.SESSION]?.accountID ?? CONST.DEFAULT_NUMBER_ID,
        ),
    );
    const [isShowingAllComments, setIsShowingAllComments] = useState(false);
    // Comments posted after the card opened add to the visible ones instead of pushing an earlier one behind the toggle.
    const [openedAt] = useState(() => DateUtils.getDBTime());
    const hasCreatedThreadRef = useRef(false);
    const hasOpenedExpenseReportRef = useRef(false);
    // The thread this card opened or created. The card stays mounted as it moves up, so the thread isn't opened again.
    const openedThreadReportIDRef = useRef<string | undefined>(undefined);
    const shouldShowComposer = !isPreview && !!transactionThreadReportID && canComment;
    const [isComposerDrawn, setIsComposerDrawn] = useState(false);
    const composerDrawnTimeoutRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
    // The prompt comes from the thread's ID, so the static copy on the card behind and the real composer that replaces it
    // on top show the same one, even though the card is drawn again when it moves up.
    const aiPlaceholderKey = transactionThreadReportID ? getAIPlaceholderKeyForReport(transactionThreadReportID) : undefined;
    const composerPlaceholder = useComposerPlaceholder(transactionThreadReportID, aiPlaceholderKey);

    // The composer posts to the expense's thread, so the top card creates the thread when the expense has none yet. A
    // thread that exists is loaded once, already while its card waits behind the top one, since its comments are only
    // stored after the thread was opened.
    useEffect(() => {
        if (!transactionThreadReportID) {
            // The IOU action names the thread the expense already has, so a new one is only made once the expense report's
            // actions have loaded without it.
            if (isIOUActionLoading) {
                if (hasOpenedExpenseReportRef.current || !expenseReport?.reportID) {
                    return;
                }
                hasOpenedExpenseReportRef.current = true;
                openReport({reportID: expenseReport.reportID, hasReportActions: false, shouldMarkAsRead: false, shouldKeepManualUnreadMarker: true});
                return;
            }
            if (isPreview || hasCreatedThreadRef.current) {
                return;
            }
            hasCreatedThreadRef.current = true;
            // Creating the thread already opens it
            openedThreadReportIDRef.current = ensureThread();
            return;
        }
        // A comment posts only to a thread that is stored, so the top card stores a thread it hasn't fetched yet before the
        // user can write.
        if (!isPreview && !hasTransactionThreadReport) {
            ensureThread();
        }
        if (openedThreadReportIDRef.current === transactionThreadReportID) {
            return;
        }
        openedThreadReportIDRef.current = transactionThreadReportID;
        openReport({reportID: transactionThreadReportID, hasReportActions: true, shouldMarkAsRead: false, shouldKeepManualUnreadMarker: true});
    }, [isPreview, isIOUActionLoading, expenseReport?.reportID, transactionThreadReportID, hasTransactionThreadReport, openReport, ensureThread]);

    useEffect(() => () => clearTimeout(composerDrawnTimeoutRef.current), []);

    // The composer lays out again as its text grows, so only its first layout starts the wait.
    const waitForComposerIcons = () => {
        if (composerDrawnTimeoutRef.current) {
            return;
        }
        composerDrawnTimeoutRef.current = setTimeout(() => setIsComposerDrawn(true), STATIC_COMPOSER_HOLD_MS);
    };

    const earlierComments = comments.filter((comment) => comment.created < openedAt);
    const olderCommentCount = Math.max(earlierComments.length - LATEST_COMMENT_COUNT, 0);
    const visibleComments = isShowingAllComments ? comments : comments.slice(olderCommentCount);
    const toggleLabel = translate(isShowingAllComments ? 'todoStack.hidePreviousComments' : 'todoStack.showPreviousComments');

    return (
        <View
            style={styles.mt2}
            pointerEvents={isPreview ? 'none' : 'auto'}
        >
            {/* The divider shows only above comments; without any, the composer follows the card's body. The composer sits closer
                to the card's sides than the comments. */}
            {!!transactionThreadReportID && visibleComments.length > 0 && (
                <View style={[styles.borderTop, styles.mh4, styles.pt4]}>
                    {olderCommentCount > 0 && (
                        <PressableWithFeedback
                            onPress={() => setIsShowingAllComments((isShowingAll) => !isShowingAll)}
                            style={[styles.flexRow, styles.alignItemsCenter, styles.alignSelfStart, styles.mb3]}
                            role={CONST.ROLE.BUTTON}
                            accessibilityLabel={toggleLabel}
                            accessibilityState={{expanded: isShowingAllComments}}
                            sentryLabel={togglePreviousCommentsSentryLabel}
                        >
                            <Text style={[styles.textLabelSupporting, styles.mr1]}>{toggleLabel}</Text>
                            <Icon
                                src={isShowingAllComments ? icons.UpArrow : icons.DownArrow}
                                fill={theme.icon}
                                width={variables.iconSizeSmall}
                                height={variables.iconSizeSmall}
                            />
                        </PressableWithFeedback>
                    )}
                    {visibleComments.map((comment) => (
                        <TodoCardComment
                            key={comment.reportActionID}
                            reportID={transactionThreadReportID}
                            comment={comment}
                        />
                    ))}
                </View>
            )}
            {/* A user who can't comment on the expense gets neither the composer nor its static copy, as on the full expense. */}
            {canComment && (
                <View style={styles.mh3}>
                    {/* The card behind the top one, and a top card whose thread is still being created, show a static copy of the
                        composer with the hint the real one will show. A thread that doesn't exist yet has no hint to show until it's
                        created. Only one real composer can be mounted, since each one registers for the app's composer focus and key
                        presses. */}
                    {shouldShowComposer && (
                        <View onLayout={waitForComposerIcons}>
                            <ComposerProvider
                                reportID={transactionThreadReportID}
                                aiPlaceholderKey={aiPlaceholderKey}
                                onFocusChange={onComposerFocusChange}
                            >
                                <ComposerInputArea />
                            </ComposerProvider>
                        </View>
                    )}
                    {/* The static copy stays on top of the real composer until its icons have had time to show, so they don't flash off
                        when the card moves up. It takes no touches, so the real composer works from the start. */}
                    {(!shouldShowComposer || !isComposerDrawn) && (
                        <View style={shouldShowComposer && [styles.pAbsolute, styles.t0, styles.l0, styles.r0]}>
                            <ComposerPlaceholderBox>
                                <ComposerPlaceholderInput placeholder={composerPlaceholder} />
                            </ComposerPlaceholderBox>
                        </View>
                    )}
                </View>
            )}
        </View>
    );
}

export default TodoCardComments;

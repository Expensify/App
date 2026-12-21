/**
 * The comments at the bottom of a violation fixer card: the latest comments on the expense's thread, a toggle for the
 * older ones, and the app's chat composer, which posts to the thread right away.
 */
import Icon from '@components/Icon';
import {PressableWithFeedback} from '@components/Pressable';
import Text from '@components/Text';

import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import useOpenReport from '@hooks/useOpenReport';
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';

import DateUtils from '@libs/DateUtils';
import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';
import {getReportActionMessageText, getSortedReportActions, isAddCommentAction, isDeletedAction} from '@libs/ReportActionsUtils';

import {useComposerState} from '@pages/inbox/report/ReportActionCompose/ComposerContext';
import ComposerInputArea from '@pages/inbox/report/ReportActionCompose/ComposerInputArea';
import ComposerPlaceholderBox from '@pages/inbox/report/ReportActionCompose/ComposerPlaceholderBox';
import ComposerProvider from '@pages/inbox/report/ReportActionCompose/ComposerProvider';
import useComposerPlaceholder, {getAIPlaceholderKeyForReport} from '@pages/inbox/report/ReportActionCompose/useComposerPlaceholder';

import variables from '@styles/variables';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {ReportActions} from '@src/types/onyx';
import getEmptyArray from '@src/types/utils/getEmptyArray';

import type {OnyxEntry} from 'react-native-onyx';

import React, {use, useEffect, useRef, useState} from 'react';
import {View} from 'react-native';

import type {ViolationFixerCardData} from './useViolationFixerCardData';
import type {ThreadComment} from './ViolationFixerComment';

import ViolationFixerComment from './ViolationFixerComment';
import ViolationFixerLoadedThreadsContext from './ViolationFixerLoadedThreadsContext';

/** How many of the thread's latest comments show before the user asks for the older ones. Comments posted after the card opened show on top of these. */
const LATEST_COMMENT_COUNT = 2;

/** The thread's comments, oldest first, with only what a comment row shows */
function selectThreadComments(reportActions: OnyxEntry<ReportActions>): ThreadComment[] {
    const comments = Object.values(reportActions ?? {}).filter((reportAction) => isAddCommentAction(reportAction) && !isDeletedAction(reportAction));
    return getSortedReportActions(comments).map((reportAction) => ({
        reportActionID: reportAction.reportActionID,
        actorAccountID: reportAction.actorAccountID,
        created: reportAction.created,
        text: getReportActionMessageText(reportAction),
    }));
}

type ComposerFocusObserverProps = {
    onFocusChange: (isFocused: boolean) => void;
};

/** Reports the chat composer's focus, which it keeps in its own state, so the card can keep the composer above the keyboard */
function ComposerFocusObserver({onFocusChange}: ComposerFocusObserverProps) {
    const {isFocused} = useComposerState();

    // The composer exposes its focus only through context, so the change is passed up after it renders.
    useEffect(() => {
        onFocusChange(isFocused);
    }, [isFocused, onFocusChange]);

    return null;
}

type ViolationFixerCommentsProps = {
    data: ViolationFixerCardData;

    /** Whether the card is the preview behind the top one, which only shows the comments */
    isPreview: boolean;

    onComposerFocusChange?: (isFocused: boolean) => void;
};

function ViolationFixerComments({data, isPreview, onComposerFocusChange}: ViolationFixerCommentsProps) {
    const styles = useThemeStyles();
    const theme = useTheme();
    const {translate} = useLocalize();
    const icons = useMemoizedLazyExpensifyIcons(['DownArrow', 'UpArrow']);
    const openReport = useOpenReport();
    const {transactionThreadReportID, ensureThread} = data;
    const [comments = getEmptyArray<ThreadComment>()] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${getNonEmptyStringOnyxID(transactionThreadReportID)}`, {
        selector: selectThreadComments,
    });
    const [isShowingAllComments, setIsShowingAllComments] = useState(false);
    // Comments posted after the card opened add to the visible ones instead of pushing an earlier one behind the toggle.
    const [openedAt] = useState(() => DateUtils.getDBTime());
    const loadedThreadReportIDs = use(ViolationFixerLoadedThreadsContext);
    const hasCreatedThreadRef = useRef(false);
    // The prompt comes from the thread's ID, so the static copy on the card behind and the real composer that replaces it
    // on top show the same one, even though the card is drawn again when it moves up.
    const aiPlaceholderKey = transactionThreadReportID ? getAIPlaceholderKeyForReport(transactionThreadReportID) : undefined;
    const composerPlaceholder = useComposerPlaceholder(transactionThreadReportID, aiPlaceholderKey);

    // The composer posts to the expense's thread, so the top card creates the thread when the expense has none yet. A
    // thread that exists is loaded once, already while its card waits behind the top one, since its comments are only
    // stored after the thread was opened.
    useEffect(() => {
        if (!transactionThreadReportID) {
            if (isPreview || hasCreatedThreadRef.current) {
                return;
            }
            hasCreatedThreadRef.current = true;
            ensureThread();
            return;
        }
        if (loadedThreadReportIDs.has(transactionThreadReportID)) {
            return;
        }
        loadedThreadReportIDs.add(transactionThreadReportID);
        openReport({reportID: transactionThreadReportID, hasReportActions: true, shouldMarkAsRead: false, shouldKeepManualUnreadMarker: true});
    }, [isPreview, transactionThreadReportID, loadedThreadReportIDs, openReport, ensureThread]);

    const earlierComments = comments.filter((comment) => comment.created < openedAt);
    const olderCommentCount = Math.max(earlierComments.length - LATEST_COMMENT_COUNT, 0);
    const visibleComments = isShowingAllComments ? comments : comments.slice(olderCommentCount);
    const toggleLabel = translate(isShowingAllComments ? 'violationFixer.hidePreviousComments' : 'violationFixer.showPreviousComments');

    return (
        <View
            style={styles.mt2}
            pointerEvents={isPreview ? 'none' : 'auto'}
        >
            {/* The divider shows only above comments; without any, the composer follows the fixes. The composer sits closer
                to the card's sides than the comments. */}
            {visibleComments.length > 0 && (
                <View style={[styles.borderTop, styles.mh4, styles.pt4]}>
                    {olderCommentCount > 0 && (
                        <PressableWithFeedback
                            onPress={() => setIsShowingAllComments((isShowingAll) => !isShowingAll)}
                            style={[styles.flexRow, styles.alignItemsCenter, styles.alignSelfStart, styles.mb3]}
                            role={CONST.ROLE.BUTTON}
                            accessibilityLabel={toggleLabel}
                            accessibilityState={{expanded: isShowingAllComments}}
                            sentryLabel={CONST.SENTRY_LABEL.VIOLATION_FIXER.TOGGLE_PREVIOUS_COMMENTS}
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
                        <ViolationFixerComment
                            key={comment.reportActionID}
                            comment={comment}
                        />
                    ))}
                </View>
            )}
            <View style={styles.mh3}>
                {/* The card behind the top one, and a top card whose thread is still being created, show a static copy of the
                    composer with the hint the real one will show, so nothing changes when the real composer mounts. A thread that
                    doesn't exist yet has no hint to show until it's created. Only one real composer can be mounted, since each one
                    registers for the app's composer focus and key presses. */}
                {!isPreview && !!transactionThreadReportID ? (
                    <ComposerProvider
                        reportID={transactionThreadReportID}
                        aiPlaceholderKey={aiPlaceholderKey}
                    >
                        {!!onComposerFocusChange && <ComposerFocusObserver onFocusChange={onComposerFocusChange} />}
                        <ComposerInputArea />
                    </ComposerProvider>
                ) : (
                    <ComposerPlaceholderBox placeholder={composerPlaceholder} />
                )}
            </View>
        </View>
    );
}

export default ViolationFixerComments;

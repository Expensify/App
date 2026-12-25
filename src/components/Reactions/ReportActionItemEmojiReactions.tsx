import {importEmojiLocale} from '@assets/emojis';
import type {Emoji} from '@assets/emojis/types';

import {useSession} from '@components/OnyxListItemProvider';

import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useLocalize from '@hooks/useLocalize';
import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';
import useThemeStyles from '@hooks/useThemeStyles';

import {getEmojiReactionDetails, mergeReactionsByEmoji} from '@libs/EmojiUtils';
import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';
import TransitionTracker from '@libs/Navigation/TransitionTracker';

import {hideContextMenu} from '@pages/inbox/report/ContextMenu/ReportActionContextMenu';

import toggleEmojiReaction from '@userActions/EmojiReactions';
import {isAnonymousUser, signOutAndRedirectToSignIn} from '@userActions/Session';

import CONST from '@src/CONST';
import {isFullySupportedLocale} from '@src/CONST/LOCALES';
import ONYXKEYS from '@src/ONYXKEYS';
import type {ReportAction, ReportActionReactions} from '@src/types/onyx';
import type {PendingAction} from '@src/types/onyx/OnyxCommon';
import {getEmptyObject, isEmptyObject} from '@src/types/utils/EmptyObject';

import sortBy from 'lodash/sortBy';
import React from 'react';
import {View} from 'react-native';
import Onyx from 'react-native-onyx';

import AddReactionBubble from './AddReactionBubble';
import ReportActionReactionBubble from './ReportActionReactionBubble';

type ReportActionItemEmojiReactionsProps = {
    reportAction: ReportAction;

    /** The ID of the chat report this action belongs to */
    reportID: string | undefined;

    /** True when this message is edited inline on a wide layout; right-aligns the reaction row under the composer. */
    isEditingInline: boolean;

    /** We disable reacting with emojis on report actions that have errors */
    shouldBlockReactions?: boolean;

    setIsEmojiPickerActive?: (state: boolean) => void;
};

type FormattedReaction = {
    /** The emoji codes to display in the bubble */
    emojiCodes: string[];

    userAccountIDs: number[];

    /** Total reaction count */
    reactionCount: number;

    /** Whether the current account has reacted to the report action */
    hasUserReacted: boolean;

    /** Oldest timestamp of when the emoji was added */
    oldestTimestamp: string;

    onPress: () => Promise<void>;
    reactionEmojiName: string;

    /** The type of action that's pending */
    pendingAction?: PendingAction;
};

function ReportActionItemEmojiReactions({reportAction, reportID, isEditingInline, shouldBlockReactions = false, setIsEmojiPickerActive}: ReportActionItemEmojiReactionsProps) {
    const styles = useThemeStyles();
    const {preferredLocale} = useLocalize();
    const {accountID: currentUserAccountID} = useCurrentUserPersonalDetails();
    const session = useSession();
    const {isOffline} = useNetwork();

    const reportActionID = reportAction.reportActionID;
    const [emojiReactions = getEmptyObject<ReportActionReactions>()] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS_REACTIONS}${reportActionID}`);
    // The actions are only read when a reaction is toggled, and that can't happen before the action has a reaction.
    // Every sent message updates them, so subscribing on rows without reactions would re-render all of them.
    // Removing the last reaction leaves the emoji entry with null users, so the users are checked instead of the entries.
    const hasActiveReactions = Object.values(emojiReactions).some((reaction) => Object.values(reaction?.users ?? {}).some((user) => !isEmptyObject(user?.skinTones)));
    const [reportActions] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${getNonEmptyStringOnyxID(hasActiveReactions ? reportID : undefined)}`);

    // Prime the locale emoji table when this action has reactions.
    // Skip the default locale since getLocalizedEmojiName never reads localeEmojis for it.
    if (preferredLocale && preferredLocale !== CONST.LOCALES.DEFAULT && emojiReactions !== CONST.EMPTY_OBJECT && isFullySupportedLocale(preferredLocale)) {
        importEmojiLocale(preferredLocale);
    }

    const toggleReaction = (emoji: Emoji, skinTone: number, ignoreSkinToneOnCompare?: boolean) => {
        if (isAnonymousUser(session)) {
            hideContextMenu(false);

            TransitionTracker.runAfterTransitions({
                callback: () => {
                    signOutAndRedirectToSignIn(session);
                },
            });
            return;
        }
        toggleEmojiReaction(reportID, reportAction, emoji, emojiReactions, skinTone, currentUserAccountID, reportActions, isOffline, ignoreSkinToneOnCompare);
    };

    // Each emoji is sorted by the oldest timestamp of user reactions so that they will always appear in the same order for everyone
    const formattedReactions: Array<FormattedReaction | null> = sortBy(
        Object.entries(mergeReactionsByEmoji(emojiReactions ?? {})).map(([emojiName, emojiReaction]) => {
            const {emoji, emojiCodes, reactionCount, hasUserReacted, userAccountIDs, oldestTimestamp} = getEmojiReactionDetails(emojiName, emojiReaction, currentUserAccountID);

            if (reactionCount === 0) {
                return null;
            }

            const toggleWithPreferredSkinTone = async () => {
                const preferredSkinTone = (await Onyx.get(ONYXKEYS.PREFERRED_EMOJI_SKIN_TONE)) ?? CONST.EMOJI_DEFAULT_SKIN_TONE;
                toggleReaction(emoji, preferredSkinTone, true);
            };

            return {
                emojiCodes,
                userAccountIDs,
                reactionCount,
                hasUserReacted,
                oldestTimestamp,
                onPress: toggleWithPreferredSkinTone,
                reactionEmojiName: emojiName,
                pendingAction: emojiReaction.pendingAction,
            };
        }),
        ['oldestTimestamp'],
    );

    const totalReactionCount = formattedReactions.reduce((prev, curr) => (curr === null ? prev : prev + curr.reactionCount), 0);

    if (totalReactionCount === 0) {
        return null;
    }

    const wrapperStyle = isEditingInline ? styles.chatItemReactionsDraftRight : {};

    return (
        <View style={wrapperStyle}>
            <View style={[styles.flexRow, styles.flexWrap, styles.gap1, styles.mt2]}>
                {formattedReactions.map((reaction) => {
                    if (reaction === null) {
                        return;
                    }

                    return (
                        <ReportActionReactionBubble
                            key={reaction.reactionEmojiName}
                            emojiCodes={reaction.emojiCodes}
                            reactionCount={reaction.reactionCount}
                            hasUserReacted={reaction.hasUserReacted}
                            userAccountIDs={reaction.userAccountIDs}
                            reactionEmojiName={reaction.reactionEmojiName}
                            onPress={reaction.onPress}
                            reportActionID={reportActionID}
                            reportActionPendingAction={reportAction.pendingAction}
                            pendingAction={reaction.pendingAction}
                            currentUserAccountID={currentUserAccountID}
                            shouldBlockReactions={shouldBlockReactions}
                        />
                    );
                })}
                {!shouldBlockReactions && (
                    <AddReactionBubble
                        onSelectEmoji={toggleReaction}
                        reportAction={reportAction}
                        setIsEmojiPickerActive={setIsEmojiPickerActive}
                    />
                )}
            </View>
        </View>
    );
}

export default ReportActionItemEmojiReactions;

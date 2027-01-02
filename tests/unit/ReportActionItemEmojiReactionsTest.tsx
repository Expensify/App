/**
 * Regression test for dual-format reaction key reads in getEmojiReactionDetails.
 * Validates that hex-keyed, name-keyed, and mixed reaction maps all produce the
 * correct bubble props (emojiCodes + reactionCount), which is the data shape
 * consumed by EmojiReactionBubble.
 */
import {act, fireEvent, render, screen} from '@testing-library/react-native';

import type {Emoji} from '@assets/emojis/types';

import ComposeProviders from '@components/ComposeProviders';
import {CurrentUserPersonalDetailsProvider} from '@components/CurrentUserPersonalDetailsProvider';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';
import EmojiReactionBubble from '@components/Reactions/EmojiReactionBubble';
import ReportActionItemEmojiReactions from '@components/Reactions/ReportActionItemEmojiReactions';

import {getEmojiReactionDetails, mergeReactionsByEmoji} from '@libs/EmojiUtils';

import type {showEmojiPicker} from '@userActions/EmojiPickerAction';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {ReportAction} from '@src/types/onyx';
import type {ReportActionReaction} from '@src/types/onyx/ReportActionReactions';

import React, {Profiler} from 'react';
import Onyx from 'react-native-onyx';

import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

const mockToggleEmojiReaction = jest.fn<void, unknown[]>();
jest.mock('@userActions/EmojiReactions', () => ({
    __esModule: true,
    default: (...args: unknown[]) => mockToggleEmojiReaction(...args),
}));

const USER_ACCOUNT_ID = 12345;
const USER_ID_KEY = String(USER_ACCOUNT_ID);

const makeReaction = (): ReportActionReaction => ({
    createdAt: '2024-01-01 00:00:00',
    oldestTimestamp: '2024-01-01 00:00:00',
    users: {
        [USER_ID_KEY]: {
            id: USER_ID_KEY,
            oldestTimestamp: '2024-01-01 00:00:00',
            skinTones: {[-1]: '2024-01-01 00:00:00'},
        },
    },
});

function renderBubble(emojiKey: string) {
    const reaction = makeReaction();
    const {emoji, emojiCodes, reactionCount, hasUserReacted} = getEmojiReactionDetails(emojiKey, reaction, USER_ACCOUNT_ID);

    return {
        rendered: render(
            <EmojiReactionBubble
                emojiCodes={emojiCodes}
                count={reactionCount}
                hasUserReacted={hasUserReacted}
                onPress={jest.fn()}
            />,
        ),
        emoji,
        emojiCodes,
        reactionCount,
    };
}

describe('ReportActionItemEmojiReactions — dual-format reaction keys', () => {
    it('hex-keyed reaction renders the correct glyph and count', () => {
        const {emojiCodes, reactionCount} = renderBubble('1F44D');
        expect(reactionCount).toBe(1);
        expect(emojiCodes.length).toBeGreaterThan(0);
        expect(emojiCodes.at(0)).toBe('👍');
        expect(screen.getByLabelText('👍')).toBeTruthy();
    });

    it('name-keyed reaction (legacy) renders the correct glyph and count', () => {
        const {emojiCodes, reactionCount} = renderBubble('+1');
        expect(reactionCount).toBe(1);
        expect(emojiCodes.at(0)).toBe('👍');
        expect(screen.getByLabelText('👍')).toBeTruthy();
    });

    it('mixed reaction map: hex key and name key resolve to the same emoji', () => {
        const hexDetails = getEmojiReactionDetails('1F44D', makeReaction(), USER_ACCOUNT_ID);
        const nameDetails = getEmojiReactionDetails('+1', makeReaction(), USER_ACCOUNT_ID);
        expect(hexDetails.emoji?.name).toBe(nameDetails.emoji?.name);
        expect(hexDetails.emojiCodes).toEqual(nameDetails.emojiCodes);
        expect(hexDetails.reactionCount).toBe(nameDetails.reactionCount);
    });
});

describe('mergeReactionsByEmoji', () => {
    const THUMBSUP_HEX = '1F44D';
    const THUMBSUP_NAME = '+1';
    const JOY_HEX = '1F602';
    const USER_A = '111';
    const USER_B = '222';
    const JAN = '2024-01-01T00:00:00.000Z';
    const FEB = '2024-02-01T00:00:00.000Z';

    function makeTimestampedReaction(userID: string, timestamp: string): ReportActionReaction {
        return {
            createdAt: timestamp,
            oldestTimestamp: timestamp,
            users: {
                [userID]: {id: userID, oldestTimestamp: timestamp, skinTones: {[-1]: timestamp}},
            },
        };
    }

    it('collapses a hex-keyed and a name-keyed entry for the same emoji into one bubble', () => {
        const reactions = {
            [THUMBSUP_NAME]: makeTimestampedReaction(USER_A, JAN),
            [THUMBSUP_HEX]: makeTimestampedReaction(USER_B, FEB),
        };
        const merged = mergeReactionsByEmoji(reactions);
        expect(Object.keys(merged)).toHaveLength(1);
        const entry = Object.values(merged).at(0);
        expect(entry?.users?.[USER_A]).toBeDefined();
        expect(entry?.users?.[USER_B]).toBeDefined();
        expect(entry?.oldestTimestamp).toBe(JAN);
    });

    it('keeps distinct emojis as separate entries', () => {
        const reactions = {
            [THUMBSUP_HEX]: makeTimestampedReaction(USER_A, JAN),
            [JOY_HEX]: makeTimestampedReaction(USER_B, FEB),
        };
        const merged = mergeReactionsByEmoji(reactions);
        expect(Object.keys(merged)).toHaveLength(2);
    });

    it('is a no-op when all keys are already canonical', () => {
        const reactions = {
            [THUMBSUP_HEX]: makeTimestampedReaction(USER_A, JAN),
        };
        const merged = mergeReactionsByEmoji(reactions);
        expect(merged).toEqual(reactions);
    });

    it('merges per-user skinTones when the same user appears under both keys', () => {
        const SKIN_TONE_1 = 1;
        const SKIN_TONE_3 = 3;
        const hexReaction: ReportActionReaction = {
            createdAt: JAN,
            oldestTimestamp: JAN,
            users: {
                [USER_A]: {id: USER_A, oldestTimestamp: JAN, skinTones: {[SKIN_TONE_1]: JAN}},
            },
        };
        const nameReaction: ReportActionReaction = {
            createdAt: FEB,
            oldestTimestamp: FEB,
            users: {
                [USER_A]: {id: USER_A, oldestTimestamp: FEB, skinTones: {[SKIN_TONE_3]: FEB}},
            },
        };
        const merged = mergeReactionsByEmoji({[THUMBSUP_HEX]: hexReaction, [THUMBSUP_NAME]: nameReaction});
        expect(Object.keys(merged)).toHaveLength(1);
        const entry = Object.values(merged).at(0);
        const skinTones = entry?.users?.[USER_A]?.skinTones ?? {};
        expect(Object.keys(skinTones)).toHaveLength(2);
        expect(skinTones[SKIN_TONE_1]).toBeDefined();
        expect(skinTones[SKIN_TONE_3]).toBeDefined();
    });
});

describe('ReportActionItemEmojiReactions bubble press', () => {
    const REPORT_ID = '1';
    const REPORT_ACTION_ID = '10';
    const THUMBS_UP_HEX = '1F44D';
    const PREVIOUS_SKIN_TONE = 2;
    const STORED_SKIN_TONE = 3;
    const reportAction: ReportAction = {
        reportActionID: REPORT_ACTION_ID,
        actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
        created: '2024-01-01 00:00:00',
    };
    const NEW_REPORT_ACTION_ID = '11';
    const newReportAction: ReportAction = {
        reportActionID: NEW_REPORT_ACTION_ID,
        actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
        created: '2024-01-01 00:01:00',
    };
    const PICKED_SKIN_TONE = 4;
    const joyEmoji: Emoji = {code: '😂', name: 'joy', hexcode: '1F602'};

    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        // Given an action with a thumbs up from another user, so the bubble shows and can be pressed
        await act(async () => {
            await Onyx.merge(ONYXKEYS.SESSION, {
                accountID: USER_ACCOUNT_ID,
                email: 'reactor@test.com',
            });
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS_REACTIONS}${REPORT_ACTION_ID}`, {[THUMBS_UP_HEX]: makeReaction()});
        });
        await waitForBatchedUpdatesWithAct();
    });

    afterEach(async () => {
        jest.restoreAllMocks();
        jest.clearAllMocks();
        await act(async () => {
            await Onyx.clear();
        });
        await waitForBatchedUpdatesWithAct();
    });

    async function renderReactions(onRender: () => void = jest.fn()) {
        render(
            <ComposeProviders components={[OnyxListItemProvider, CurrentUserPersonalDetailsProvider, LocaleContextProvider]}>
                <Profiler
                    id="ReportActionItemEmojiReactions"
                    onRender={onRender}
                >
                    <ReportActionItemEmojiReactions
                        reportAction={reportAction}
                        reportID={REPORT_ID}
                        isEditingInline={false}
                    />
                </Profiler>
            </ComposeProviders>,
        );
        await waitForBatchedUpdatesWithAct();
    }

    async function pressThumbsUpBubble() {
        fireEvent.press(screen.getByLabelText('👍'));
        await waitForBatchedUpdatesWithAct();
    }

    async function addMessageToReport() {
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${REPORT_ID}`, {[NEW_REPORT_ACTION_ID]: newReportAction});
        });
        await waitForBatchedUpdatesWithAct();
    }

    it('does not render again when a message is added to the report', async () => {
        // Given the reactions are shown on a message
        const onRender = jest.fn();
        await renderReactions(onRender);
        onRender.mockClear();

        // When someone sends another message in the same report, which writes to the report's actions
        await addMessageToReport();

        // Then the reactions do not render again, because they only need the report's actions when a reaction is toggled
        expect(onRender).not.toHaveBeenCalled();
    });

    it('toggles the reaction with the report actions stored at the press', async () => {
        // Given the reactions are shown on a message
        await renderReactions();

        // When someone sends another message in the same report, then the user presses the thumbs up bubble
        await addMessageToReport();
        await pressThumbsUpBubble();

        // Then the toggle gets the report's actions stored at the press (the seventh argument), including the new message,
        // because it uses them to find the report the reaction belongs to
        expect(mockToggleEmojiReaction).toHaveBeenCalledTimes(1);
        expect(mockToggleEmojiReaction.mock.lastCall?.[6]).toEqual({[NEW_REPORT_ACTION_ID]: newReportAction});
    });

    it('toggles an emoji picked from the picker with the report actions stored at the pick', async () => {
        // Given the reactions are shown on a message, and the emoji picker picks the joy emoji as soon as it opens
        jest.spyOn(jest.requireActual<{showEmojiPicker: typeof showEmojiPicker}>('@userActions/EmojiPickerAction'), 'showEmojiPicker').mockImplementation(({onEmojiSelected}) => {
            onEmojiSelected(joyEmoji.code, joyEmoji, PICKED_SKIN_TONE);
        });
        await renderReactions();

        // When someone sends another message in the same report, then the user adds a reaction with the picker
        await addMessageToReport();
        fireEvent.press(screen.getByLabelText('Add reaction'));
        await waitForBatchedUpdatesWithAct();

        // Then the toggle gets the picked emoji and skin tone, and the report's actions stored at the pick, including the new message
        expect(mockToggleEmojiReaction).toHaveBeenCalledTimes(1);
        expect(mockToggleEmojiReaction.mock.lastCall?.[2]).toBe(joyEmoji);
        expect(mockToggleEmojiReaction.mock.lastCall?.[4]).toBe(PICKED_SKIN_TONE);
        expect(mockToggleEmojiReaction.mock.lastCall?.[6]).toEqual({[NEW_REPORT_ACTION_ID]: newReportAction});
    });

    it('toggles the reaction with the skin tone stored at the press', async () => {
        // Given the reactions are shown while the user has a skin tone stored
        await act(async () => {
            await Onyx.merge(ONYXKEYS.PREFERRED_EMOJI_SKIN_TONE, PREVIOUS_SKIN_TONE);
        });
        await waitForBatchedUpdatesWithAct();
        await renderReactions();

        // When the user picks another skin tone, then presses the thumbs up bubble
        await act(async () => {
            await Onyx.merge(ONYXKEYS.PREFERRED_EMOJI_SKIN_TONE, STORED_SKIN_TONE);
        });
        await waitForBatchedUpdatesWithAct();
        await pressThumbsUpBubble();

        // Then the toggle uses the skin tone stored at the press, not the one stored when the reactions were shown (the fifth argument)
        expect(mockToggleEmojiReaction).toHaveBeenCalledTimes(1);
        expect(mockToggleEmojiReaction.mock.lastCall?.[4]).toBe(STORED_SKIN_TONE);
        // And it ignores the tone when it compares reactions (the ninth argument), because the bubble stands for the emoji in every tone
        expect(mockToggleEmojiReaction.mock.lastCall?.[8]).toBe(true);
    });

    it('toggles the reaction with the default skin tone when none is stored', async () => {
        // Given no skin tone was ever chosen, so the press has nothing stored to read

        // When the user presses the thumbs up bubble
        await renderReactions();
        await pressThumbsUpBubble();

        // Then the toggle uses the default skin tone
        expect(mockToggleEmojiReaction).toHaveBeenCalledTimes(1);
        expect(mockToggleEmojiReaction.mock.lastCall?.[4]).toBe(CONST.EMOJI_DEFAULT_SKIN_TONE);
    });
});

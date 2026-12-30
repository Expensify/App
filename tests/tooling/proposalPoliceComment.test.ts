/* eslint-disable @typescript-eslint/naming-convention */
import {beforeEach, describe, expect, it, jest, mock} from 'bun:test';

import {
    buildJobClaimReminderMessage,
    buildSubstantiveEditMessage,
    buildTemplateReminderMessage,
    DUPLICATE_CHECK_WITHDRAW_MESSAGE,
    SUBSTANTIVE_EDIT_MESSAGE_PREFIX,
} from '@prompts/proposalPolice/messages';

import type {ProposalComment} from '@scripts/utils/ProposalPolice/ProposalPoliceConversation';

import type {Conversation} from 'openai/resources/conversations/conversations';
import type {ConversationItem} from 'openai/resources/conversations/items';
import type {ResponseInputItem} from 'openai/resources/responses/responses';

import {CONTRIBUTOR_DETAILS_BODY, makeComment, VALID_PROPOSAL_BODY} from './proposalPoliceFixtures';

// Typed to the shape each caller actually uses. bun:test's jest.fn() is otherwise `any`, which makes every
// use of `.mock.calls` and every argument these are handed unsafe to the type-aware lint rules.
const mockGetAllCommentDetails = jest.fn<(issueNumber: number) => Promise<ProposalComment[]>>();
const mockCreateComment = jest.fn<(repo: string, issueNumber: number, body: string) => Promise<void>>();
const mockMinimizeCommentAsSpam = jest.fn<(commentNodeID: string) => Promise<void>>();
const mockUpdateComment = jest.fn<(params: {comment_id: number; body: string}) => Promise<void>>();
const mockGetIssue = jest.fn<(params: {issue_number: number}) => Promise<{data: {labels: Array<{name: string}>; assignees: Array<{login: string}>}}>>();
const mockSearchIssuesAndPullRequests = jest.fn<(params: {q: string; per_page: number}) => Promise<{data: {total_count: number; incomplete_results?: boolean}}>>();
const mockGetTeamMembership = jest.fn<(octokit: unknown, org: string, teamSlug: string, username: string) => Promise<boolean | undefined>>();

const mockPromptResponses = jest.fn<(params: {input: string}) => Promise<{text: string; responseID: string}>>();
const mockCreateConversation = jest.fn<(items?: ResponseInputItem[]) => Promise<Conversation>>();
const mockAddConversationItems = jest.fn<(conversationID: string, items: ResponseInputItem[]) => Promise<void>>();
const mockListConversationItems = jest.fn<(conversationID: string) => Promise<ConversationItem[]>>();
const mockDeleteConversationItem = jest.fn<(conversationID: string, itemID: string) => Promise<void>>();
const mockParseJSONResponse = jest.fn<(response: string) => unknown>();

// `context` is a singleton the action reads at call time, so tests mutate `context.payload` directly
// rather than re-importing per scenario.
const context = {
    eventName: 'issue_comment',
    repo: {owner: 'Expensify', repo: 'App'},
    payload: {} as Record<string, unknown>,
};

// Every mock.module() call has to run before the action is imported below, since that import is what pulls
// these modules into the registry.
await mock.module('@github/libs/GithubUtils', () => ({
    __esModule: true,
    default: {
        getAllCommentDetails: mockGetAllCommentDetails,
        createComment: mockCreateComment,
        minimizeCommentAsSpam: mockMinimizeCommentAsSpam,
        octokit: {
            issues: {updateComment: mockUpdateComment, get: mockGetIssue},
            search: {issuesAndPullRequests: mockSearchIssuesAndPullRequests},
        },
    },
}));

// A real class rather than a jest.fn() constructor: several tests call jest.clearAllMocks() partway
// through, which would strip a mock constructor's implementation and leave `new OpenAIUtils()` undefined.
await mock.module('@scripts/utils/OpenAIUtils', () => ({
    __esModule: true,
    default: class {
        promptResponses = mockPromptResponses;

        createConversation = mockCreateConversation;

        addConversationItems = mockAddConversationItems;

        listConversationItems = mockListConversationItems;

        deleteConversationItem = mockDeleteConversationItem;

        parseJSONResponse = mockParseJSONResponse;
    },
}));

await mock.module('@github/libs/isTeamMember', () => ({__esModule: true, default: jest.fn(), getTeamMembership: mockGetTeamMembership}));

await mock.module('@actions/github', () => ({context, getOctokit: () => ({rest: {}})}));

const {default: run, DUPLICATE_SIMILARITY_THRESHOLD, PROPOSAL_POLICE_MODEL} = await import('@github/actions/javascript/proposalPoliceComment/proposalPoliceComment');

/**
 * `GithubUtils.getAllCommentDetails` really returns Octokit's full comment schema, but this suite only
 * ever reads the fields captured by `ProposalComment`, so its test fixtures omit the rest (avatar URLs,
 * reaction counts, etc.).
 */
function mockComments(comments: ProposalComment[]) {
    mockGetAllCommentDetails.mockResolvedValue(comments);
}

function setPayload(overrides: {action: 'created' | 'edited'; comment?: ProposalComment; changes?: {body?: {from?: string}}}) {
    context.payload = {
        action: overrides.action,
        issue: {number: 1, state: 'open', labels: [{name: 'Help Wanted'}]},
        comment: overrides.comment ?? makeComment(),
        changes: overrides.changes,
    };
}

function duplicateCheckResult(overrides: Partial<{similarity: number; duplicateCommentID: number | null}> = {}) {
    return JSON.stringify({similarity: 0, duplicateCommentID: null, ...overrides});
}

/**
 * A stored Conversation item holding the proposal from `commentID`, shaped like what the API returns
 * when listing items (content split into parts) rather than the plain string used when writing them.
 */
function conversationMessage(itemID: string, commentID: number): ConversationItem {
    return {
        id: itemID,
        type: 'message',
        role: 'user',
        status: 'completed',
        content: [{type: 'input_text', text: `<proposal comment_id="${commentID}">\nsome proposal\n</proposal>`}],
    };
}

/**
 * Resets each mock by name rather than via resetAllMocks(), which under bun:test leaves these module-level
 * mocks' queued mockResolvedValueOnce values in place to be consumed by whichever test runs next.
 */
function resetMocks() {
    for (const mockFn of [
        mockGetAllCommentDetails,
        mockCreateComment,
        mockMinimizeCommentAsSpam,
        mockUpdateComment,
        mockGetIssue,
        mockSearchIssuesAndPullRequests,
        mockGetTeamMembership,
        mockPromptResponses,
        mockCreateConversation,
        mockAddConversationItems,
        mockListConversationItems,
        mockDeleteConversationItem,
        mockParseJSONResponse,
    ]) {
        mockFn.mockReset();
    }

    mockGetAllCommentDetails.mockResolvedValue([]);
    mockGetIssue.mockResolvedValue({data: {labels: [], assignees: []}});
    mockSearchIssuesAndPullRequests.mockResolvedValue({data: {total_count: 0}});
    mockGetTeamMembership.mockResolvedValue(false);
    mockCreateConversation.mockResolvedValue({id: 'conv_new', created_at: 0, metadata: null, object: 'conversation'});
    mockListConversationItems.mockResolvedValue([]);
    // Bypass the real JSON-schema validators here; OpenAIUtils.test.ts already covers parseJSONResponse itself.
    mockParseJSONResponse.mockImplementation((text) => JSON.parse(text));
}

describe('proposalPoliceComment', () => {
    beforeEach(() => {
        resetMocks();
        process.env.INPUT_PROPOSAL_POLICE_API_KEY = 'test-api-key';
        process.env.INPUT_OS_BOTIFY_TOKEN = 'test-org-token';
    });

    it('does nothing at all for a bot-authored comment', async () => {
        setPayload({action: 'created', comment: makeComment({login: 'github-actions[bot]', type: 'Bot'})});

        await run();

        expect(mockGetAllCommentDetails).not.toHaveBeenCalled();
        expect(mockPromptResponses).not.toHaveBeenCalled();
    });

    it('does nothing when a valid proposal is not a duplicate', async () => {
        // Use an already-tracked Conversation so the only comments under test are the nag/notice ones,
        // not the one-time tracking comment created alongside a brand-new Conversation.
        mockComments([makeComment({id: 5, login: 'github-actions[bot]', type: 'Bot', body: '<!-- proposal-police-conversation-id: conv_existing -->'})]);
        setPayload({action: 'created'});
        mockPromptResponses
            .mockResolvedValueOnce({text: duplicateCheckResult(), responseID: 'resp_dup'})
            .mockResolvedValueOnce({text: JSON.stringify({action: 'NO_ACTION'}), responseID: 'resp_tpl'});

        await run();

        expect(mockCreateComment).not.toHaveBeenCalled();
        expect(mockUpdateComment).not.toHaveBeenCalled();
    });

    it('uses PROPOSAL_POLICE_MODEL for the comment-intent, duplicate-check, and edit-check calls', async () => {
        mockComments([makeComment({id: 2, login: 'other-contributor', created_at: '2025-12-31T00:00:00Z'})]);
        setPayload({action: 'created'});
        mockPromptResponses.mockResolvedValueOnce({text: duplicateCheckResult(), responseID: 'resp_dup'});
        await run();
        expect(mockPromptResponses).toHaveBeenCalledWith(expect.objectContaining({model: PROPOSAL_POLICE_MODEL}));

        resetMocks();
        setPayload({action: 'created', comment: makeComment({body: 'I would like to work on this issue.'})});
        mockPromptResponses.mockResolvedValueOnce({text: JSON.stringify({intent: 'NOT_AN_ATTEMPT'}), responseID: 'resp_intent'});
        await run();
        expect(mockPromptResponses).toHaveBeenCalledWith(expect.objectContaining({model: PROPOSAL_POLICE_MODEL}));

        resetMocks();
        setPayload({action: 'edited', comment: makeComment({body: `${VALID_PROPOSAL_BODY}\nedited`}), changes: {body: {from: VALID_PROPOSAL_BODY}}});
        mockPromptResponses.mockResolvedValueOnce({text: JSON.stringify({action: 'NO_ACTION'}), responseID: 'resp_edit'});
        await run();
        expect(mockPromptResponses).toHaveBeenCalledWith(expect.objectContaining({model: PROPOSAL_POLICE_MODEL}));
    });

    it('never classifies a comment that already follows the template', async () => {
        // Template conformance is decided in code, so a valid proposal costs no intent call at all.
        mockComments([makeComment({id: 5, login: 'github-actions[bot]', type: 'Bot', body: '<!-- proposal-police-conversation-id: conv_existing -->'})]);
        setPayload({action: 'created'});
        mockPromptResponses.mockResolvedValueOnce({text: duplicateCheckResult(), responseID: 'resp_dup'});

        await run();

        // The single call is the duplicate check, against the Conversation - never an intent classification
        expect(mockPromptResponses).toHaveBeenCalledTimes(1);
        expect(mockPromptResponses).toHaveBeenCalledWith(expect.objectContaining({conversation: 'conv_existing'}));
        expect(mockCreateComment).not.toHaveBeenCalled();
        expect(mockMinimizeCommentAsSpam).not.toHaveBeenCalled();
    });

    it('reminds the author about the template but leaves a genuine attempt visible', async () => {
        setPayload({action: 'created', comment: makeComment({body: 'The root cause is that lastReadTime is updated before the unread marker is computed.'})});
        mockPromptResponses.mockResolvedValueOnce({text: JSON.stringify({intent: 'GENUINE_ATTEMPT'}), responseID: 'resp_intent'});

        await run();

        expect(mockCreateComment).toHaveBeenCalledWith('App', 1, buildTemplateReminderMessage('contributor'));
        expect(mockMinimizeCommentAsSpam).not.toHaveBeenCalled();
        // No Conversation work: the comment isn't a proposal, so it never enters duplicate detection
        expect(mockCreateConversation).not.toHaveBeenCalled();
    });

    it('minimizes a content-free claim on the issue as spam, and still explains the template', async () => {
        setPayload({action: 'created', comment: makeComment({id: 77, body: 'I would like to take on this issue. Please see my Upwork application.'})});
        mockPromptResponses.mockResolvedValueOnce({text: JSON.stringify({intent: 'SPAM'}), responseID: 'resp_intent'});

        await run();

        expect(mockMinimizeCommentAsSpam).toHaveBeenCalledWith('IC_node_77');
        // Copy for a claim on the job, not the proposal reminder: they proposed nothing to update
        expect(mockCreateComment).toHaveBeenCalledWith('App', 1, buildJobClaimReminderMessage('contributor'));
        // Minimizing collapses the comment; the body is never rewritten
        expect(mockUpdateComment).not.toHaveBeenCalled();
    });

    it('does not minimize a content-free claim from a trusted commenter', async () => {
        mockGetTeamMembership.mockResolvedValue(true);
        setPayload({action: 'created', comment: makeComment({body: 'I can take this.'})});
        mockPromptResponses.mockResolvedValueOnce({text: JSON.stringify({intent: 'NOT_AN_ATTEMPT'}), responseID: 'resp_intent'});

        await run();

        expect(mockPromptResponses.mock.calls.at(0)?.[0].input).toContain('<author_context>trusted:');
        expect(mockMinimizeCommentAsSpam).not.toHaveBeenCalled();
        expect(mockCreateComment).not.toHaveBeenCalled();
    });

    it('trusts a job claim that says which agency the commenter is from', async () => {
        // Given a partner engineer who isn't on a team we can check says which agency they're from
        setPayload({action: 'created', comment: makeComment({body: "I'm from Callstack and can take this."})});
        mockPromptResponses.mockResolvedValueOnce({text: JSON.stringify({intent: 'NOT_AN_ATTEMPT'}), responseID: 'resp_intent'});

        // When ProposalPolice classifies the comment
        await run();

        // Then the model is told the commenter is trusted, so the claim isn't collapsed as spam
        expect(mockPromptResponses.mock.calls.at(0)?.[0].input).toContain('<author_context>trusted:');
        expect(mockMinimizeCommentAsSpam).not.toHaveBeenCalled();
    });

    it('leaves the contributor details MelvinBot asks for alone, without asking the model', async () => {
        // MelvinBot asks first-time contributors for exactly this reply. It has no technical content and it
        // links to Upwork, so the model called it a claim on the job and the reply was collapsed as spam.
        setPayload({action: 'created', comment: makeComment({body: CONTRIBUTOR_DETAILS_BODY})});

        await run();

        expect(mockPromptResponses).not.toHaveBeenCalled();
        expect(mockGetTeamMembership).not.toHaveBeenCalled();
        expect(mockMinimizeCommentAsSpam).not.toHaveBeenCalled();
        expect(mockCreateComment).not.toHaveBeenCalled();
        expect(mockUpdateComment).not.toHaveBeenCalled();
    });

    it('leaves contributor details alone when they are filled in the way people really fill them in', async () => {
        // Given the angle brackets of the placeholders kept, the link from Upwork's share button, and stray blank lines
        const body =
            '\nContributor details\n\nYour Expensify account email: <first.last+expensify@mail.example.co.uk>\nUpwork Profile Link: https://www.upwork.com/freelancers/~0123456789abcdef01?mp_source=share\n';
        setPayload({action: 'created', comment: makeComment({body})});

        await run();

        expect(mockPromptResponses).not.toHaveBeenCalled();
        expect(mockMinimizeCommentAsSpam).not.toHaveBeenCalled();
        expect(mockCreateComment).not.toHaveBeenCalled();
    });

    it('still minimizes a claim on the job that comes with contributor details', async () => {
        // Adding the three lines must not carry a claim past the spam check, so anything beyond them is classified as before
        const body = `${CONTRIBUTOR_DETAILS_BODY}\n\nPlease assign me, I can start today.`;
        setPayload({action: 'created', comment: makeComment({id: 78, body})});
        mockPromptResponses.mockResolvedValueOnce({text: JSON.stringify({intent: 'SPAM'}), responseID: 'resp_intent'});

        await run();

        // The model is given the whole comment, not only what was added to the details
        expect(mockPromptResponses).toHaveBeenCalledTimes(1);
        expect(mockPromptResponses.mock.calls.at(0)?.[0].input).toContain(body);
        expect(mockMinimizeCommentAsSpam).toHaveBeenCalledWith('IC_node_78');
        expect(mockCreateComment).toHaveBeenCalledWith('App', 1, buildJobClaimReminderMessage('contributor'));
    });

    it('still treats a proposal that also holds contributor details as a proposal', async () => {
        mockComments([makeComment({id: 5, login: 'github-actions[bot]', type: 'Bot', body: '<!-- proposal-police-conversation-id: conv_existing -->'})]);
        setPayload({action: 'created', comment: makeComment({body: `${CONTRIBUTOR_DETAILS_BODY}\n\n${VALID_PROPOSAL_BODY}`})});
        mockPromptResponses.mockResolvedValueOnce({text: duplicateCheckResult(), responseID: 'resp_dup'});

        await run();

        // The single call is the duplicate check, so the proposal is compared and recorded like any other
        expect(mockPromptResponses).toHaveBeenCalledTimes(1);
        expect(mockPromptResponses).toHaveBeenCalledWith(expect.objectContaining({conversation: 'conv_existing'}));
        expect(mockMinimizeCommentAsSpam).not.toHaveBeenCalled();
        expect(mockCreateComment).not.toHaveBeenCalled();
    });

    it('leaves ordinary discussion alone', async () => {
        setPayload({action: 'created', comment: makeComment({body: 'Retested on staging 9.1.42, still reproducible on iOS but not on web.'})});
        mockPromptResponses.mockResolvedValueOnce({text: JSON.stringify({intent: 'NOT_AN_ATTEMPT'}), responseID: 'resp_intent'});

        await run();

        expect(mockCreateComment).not.toHaveBeenCalled();
        expect(mockMinimizeCommentAsSpam).not.toHaveBeenCalled();
    });

    it('leaves the comment alone when the intent response cannot be parsed', async () => {
        setPayload({action: 'created', comment: makeComment({body: 'I would like to take on this issue.'})});
        mockParseJSONResponse.mockReturnValue(null);
        mockPromptResponses.mockResolvedValueOnce({text: 'not json', responseID: 'resp_intent'});

        await run();

        expect(mockMinimizeCommentAsSpam).not.toHaveBeenCalled();
        expect(mockCreateComment).not.toHaveBeenCalled();
    });

    it('does not run the edit check on an edited comment that is not a proposal', async () => {
        // The edit check only grades how much a proposal changed, so a reworded discussion comment that
        // merely mentions "Proposal" must not reach the model and come back as a substantial edit.
        const discussion = '## Proposal Feedback\n@someone your proposal looks good, but could you clarify the testing strategy?';
        setPayload({action: 'edited', comment: makeComment({body: `${discussion} Rewritten entirely.`}), changes: {body: {from: discussion}}});

        await run();

        expect(mockPromptResponses).not.toHaveBeenCalled();
        expect(mockUpdateComment).not.toHaveBeenCalled();
    });

    it('does not run the edit check when the edit left the comment body unchanged', async () => {
        // Without a previous body there is nothing to compare against, and an empty original would
        // read as a full rewrite and get flagged as substantial.
        setPayload({action: 'edited', comment: makeComment(), changes: {}});

        await run();

        expect(mockPromptResponses).not.toHaveBeenCalled();
        expect(mockUpdateComment).not.toHaveBeenCalled();
    });

    it('edits the comment when a proposal edit is classified as substantial', async () => {
        const editedComment = makeComment({body: `${VALID_PROPOSAL_BODY}\nedited`});
        setPayload({action: 'edited', comment: editedComment, changes: {body: {from: VALID_PROPOSAL_BODY}}});
        mockPromptResponses.mockResolvedValueOnce({
            text: JSON.stringify({action: 'ACTION_EDIT'}),
            responseID: 'resp_edit',
        });

        await run();

        // Only the edit check runs for edited events - never the duplicate check
        expect(mockPromptResponses).toHaveBeenCalledTimes(1);
        // The flagged body is the bot's message followed by the comment it was applied to
        expect(mockUpdateComment).toHaveBeenCalledWith(
            // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment -- expect.stringContaining is typed as `any`
            expect.objectContaining({comment_id: 1, body: expect.stringContaining(SUBSTANTIVE_EDIT_MESSAGE_PREFIX)}),
        );
    });

    it('replaces the existing banner when an already-bannered proposal is edited again substantially', async () => {
        // A later substantive edit must update the timestamp, not stack a second banner on top of the first.
        const bannered = (proposal: string) => `${buildSubstantiveEditMessage('2026-01-01 00:00:00 UTC')}\n\n${proposal}`;
        const rewrittenProposal = `${VALID_PROPOSAL_BODY}\nyet another solution`;
        mockComments([makeComment({id: 5, login: 'github-actions[bot]', type: 'Bot', body: '<!-- proposal-police-conversation-id: conv_existing -->'})]);
        setPayload({
            action: 'edited',
            comment: makeComment({id: 7, body: bannered(rewrittenProposal)}),
            changes: {body: {from: bannered(VALID_PROPOSAL_BODY)}},
        });
        mockListConversationItems.mockResolvedValue([conversationMessage('item_7', 7)]);
        mockPromptResponses.mockResolvedValueOnce({text: JSON.stringify({action: 'ACTION_EDIT'}), responseID: 'resp_edit'});

        await run();

        expect(mockPromptResponses).toHaveBeenCalledTimes(1);
        const [{input}] = mockPromptResponses.mock.calls.at(0) ?? [{}];
        // Both sides of the comparison must be the proposal itself, not the banner wrapping it
        expect(input).not.toContain(SUBSTANTIVE_EDIT_MESSAGE_PREFIX);
        expect(input).toContain('yet another solution');

        expect(mockUpdateComment).toHaveBeenCalledTimes(1);
        const updatedBody = mockUpdateComment.mock.calls.at(0)?.at(0)?.body ?? '';
        expect(updatedBody.startsWith(SUBSTANTIVE_EDIT_MESSAGE_PREFIX)).toBe(true);
        expect(updatedBody.split(SUBSTANTIVE_EDIT_MESSAGE_PREFIX)).toHaveLength(2);
        expect(updatedBody).toContain(rewrittenProposal);
        expect(updatedBody).not.toContain('2026-01-01 00:00:00 UTC');

        expect(mockDeleteConversationItem).toHaveBeenCalledWith('conv_existing', 'item_7');
        const [, items] = mockAddConversationItems.mock.calls.at(0) ?? [];
        const storedItem = items?.at(0);
        const storedContent = storedItem && 'content' in storedItem && typeof storedItem.content === 'string' ? storedItem.content : '';
        expect(storedContent).toContain('yet another solution');
        expect(storedContent).not.toContain(SUBSTANTIVE_EDIT_MESSAGE_PREFIX);
    });

    it('refreshes the recorded proposal when an already-bannered comment is edited non-substantively', async () => {
        // The timestamp stays put, but the proposal underneath can still have changed, and the stored
        // copy would otherwise be stuck at whatever it said before this edit.
        const bannered = (proposal: string) => `${buildSubstantiveEditMessage('2026-01-01 00:00:00 UTC')}\n\n${proposal}`;
        mockComments([makeComment({id: 5, login: 'github-actions[bot]', type: 'Bot', body: '<!-- proposal-police-conversation-id: conv_existing -->'})]);
        setPayload({
            action: 'edited',
            comment: makeComment({id: 7, body: bannered(`${VALID_PROPOSAL_BODY}\nfixed a typo`)}),
            changes: {body: {from: bannered(VALID_PROPOSAL_BODY)}},
        });
        mockListConversationItems.mockResolvedValue([conversationMessage('item_7', 7)]);
        mockPromptResponses.mockResolvedValueOnce({text: JSON.stringify({action: 'NO_ACTION'}), responseID: 'resp_edit'});

        await run();

        expect(mockUpdateComment).not.toHaveBeenCalled();
        expect(mockPromptResponses).toHaveBeenCalledTimes(1);

        expect(mockDeleteConversationItem).toHaveBeenCalledWith('conv_existing', 'item_7');
        const [, items] = mockAddConversationItems.mock.calls.at(0) ?? [];
        const storedItem = items?.at(0);
        const storedContent = storedItem && 'content' in storedItem && typeof storedItem.content === 'string' ? storedItem.content : '';
        expect(storedContent).toContain('fixed a typo');
        expect(storedContent).not.toContain(SUBSTANTIVE_EDIT_MESSAGE_PREFIX);
    });

    it('does not run the edit check when only the banner changed', async () => {
        // Our own banner prepend comes back as another edited event. After stripping, the proposal
        // is the same, so classifying it would just spend a request on a difference we introduced.
        const bannered = (proposal: string) => `${buildSubstantiveEditMessage('2026-01-01 00:00:00 UTC')}\n\n${proposal}`;
        mockComments([makeComment({id: 5, login: 'github-actions[bot]', type: 'Bot', body: '<!-- proposal-police-conversation-id: conv_existing -->'})]);
        setPayload({
            action: 'edited',
            comment: makeComment({id: 7, body: bannered(VALID_PROPOSAL_BODY)}),
            changes: {body: {from: VALID_PROPOSAL_BODY}},
        });
        mockListConversationItems.mockResolvedValue([conversationMessage('item_7', 7)]);

        await run();

        expect(mockPromptResponses).not.toHaveBeenCalled();
        expect(mockUpdateComment).not.toHaveBeenCalled();
        expect(mockAddConversationItems).toHaveBeenCalled();
    });

    it('does not refresh the recorded proposal when a never-bannered edit is classified as non-substantive', async () => {
        // Minor rewording of a never-bannered comment is deliberately left as-is, including the stored copy.
        mockComments([makeComment({id: 5, login: 'github-actions[bot]', type: 'Bot', body: '<!-- proposal-police-conversation-id: conv_existing -->'})]);
        setPayload({
            action: 'edited',
            comment: makeComment({id: 7, body: `${VALID_PROPOSAL_BODY}\nfixed a typo`}),
            changes: {body: {from: VALID_PROPOSAL_BODY}},
        });
        mockListConversationItems.mockResolvedValue([conversationMessage('item_7', 7)]);
        mockPromptResponses.mockResolvedValueOnce({text: JSON.stringify({action: 'NO_ACTION'}), responseID: 'resp_edit'});

        await run();

        expect(mockUpdateComment).not.toHaveBeenCalled();
        expect(mockDeleteConversationItem).not.toHaveBeenCalled();
        expect(mockAddConversationItems).not.toHaveBeenCalled();
    });

    it('replaces the recorded proposal after a substantial edit so later duplicate checks see the new text', async () => {
        const editedBody = `${VALID_PROPOSAL_BODY}\ncompletely different solution`;
        mockComments([makeComment({id: 5, login: 'github-actions[bot]', type: 'Bot', body: '<!-- proposal-police-conversation-id: conv_existing -->'})]);
        setPayload({action: 'edited', comment: makeComment({id: 7, body: editedBody}), changes: {body: {from: VALID_PROPOSAL_BODY}}});
        mockListConversationItems.mockResolvedValue([conversationMessage('item_7', 7), conversationMessage('item_9', 9)]);
        mockPromptResponses.mockResolvedValueOnce({text: JSON.stringify({action: 'ACTION_EDIT'}), responseID: 'resp_edit'});

        await run();

        // The stale copy is removed before the refreshed one is added, so the Conversation never holds two
        // versions of the same comment
        expect(mockDeleteConversationItem).toHaveBeenCalledWith('conv_existing', 'item_7');
        const [, items] = mockAddConversationItems.mock.calls.at(0) ?? [];
        expect(items).toHaveLength(1);
        const storedItem = items?.at(0);
        const storedContent = storedItem && 'content' in storedItem && typeof storedItem.content === 'string' ? storedItem.content : '';
        expect(storedContent).toContain('completely different solution');
    });

    it('records a comment that only became a proposal on this edit', async () => {
        // It was not a proposal when posted, so the created path never recorded it. Nothing else will
        // ever add it, and duplicate checks only read the Conversation, so it has to be added here.
        mockComments([makeComment({id: 5, login: 'github-actions[bot]', type: 'Bot', body: '<!-- proposal-police-conversation-id: conv_existing -->'})]);
        setPayload({action: 'edited', comment: makeComment({id: 7, body: VALID_PROPOSAL_BODY}), changes: {body: {from: 'Proposal: I might write one later'}}});
        mockListConversationItems.mockResolvedValue([conversationMessage('item_9', 9)]);
        mockPromptResponses.mockResolvedValueOnce({text: JSON.stringify({action: 'ACTION_EDIT'}), responseID: 'resp_edit'});

        await run();

        // Nothing stored for this comment yet, so there is nothing to remove
        expect(mockDeleteConversationItem).not.toHaveBeenCalled();
        expect(mockAddConversationItems).toHaveBeenCalledWith('conv_existing', [
            // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment -- expect.stringContaining is typed as `any`
            expect.objectContaining({content: expect.stringContaining('comment_id="7"')}),
        ]);
    });

    it('drops the stored copy when a proposal is edited into something that is no longer one', async () => {
        // A retracted proposal must not go on matching future proposals from the Conversation
        mockComments([makeComment({id: 5, login: 'github-actions[bot]', type: 'Bot', body: '<!-- proposal-police-conversation-id: conv_existing -->'})]);
        setPayload({action: 'edited', comment: makeComment({id: 7, body: 'Proposal withdrawn, disregard this.'}), changes: {body: {from: VALID_PROPOSAL_BODY}}});
        mockListConversationItems.mockResolvedValue([conversationMessage('item_7', 7)]);
        mockPromptResponses.mockResolvedValueOnce({text: JSON.stringify({action: 'ACTION_EDIT'}), responseID: 'resp_edit'});

        await run();

        expect(mockDeleteConversationItem).toHaveBeenCalledWith('conv_existing', 'item_7');
        expect(mockAddConversationItems).not.toHaveBeenCalled();
    });

    it('withdraws and flags a duplicate proposal without ever running the template check', async () => {
        mockComments([makeComment({id: 42, login: 'other-contributor', created_at: '2025-12-31T00:00:00Z', html_url: 'https://github.com/Expensify/App/issues/1#issuecomment-42'})]);
        setPayload({action: 'created', comment: makeComment({id: 99})});
        mockPromptResponses.mockResolvedValueOnce({
            text: duplicateCheckResult({similarity: 95, duplicateCommentID: 42}),
            responseID: 'resp_dup',
        });

        await run();

        // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment -- expect.stringContaining is typed as `any`
        expect(mockUpdateComment).toHaveBeenCalledWith(expect.objectContaining({comment_id: 99, body: expect.stringContaining('withdrawn')}));
        expect(mockCreateComment).toHaveBeenCalledWith('App', 1, expect.stringContaining('https://github.com/Expensify/App/issues/1#issuecomment-42'));
        expect(mockPromptResponses).toHaveBeenCalledTimes(1);
    });

    it("does not withdraw a proposal as a duplicate of the same author's earlier one", async () => {
        // The prompt tells the model to skip same-author proposals, but a contributor revising their own
        // thinking must not be withdrawn even when the model reports the self-match anyway.
        mockComments([
            makeComment({id: 42, created_at: '2025-12-31T00:00:00Z'}),
            makeComment({id: 5, login: 'github-actions[bot]', type: 'Bot', body: '<!-- proposal-police-conversation-id: conv_existing -->'}),
        ]);
        setPayload({action: 'created', comment: makeComment({id: 99})});
        mockPromptResponses
            .mockResolvedValueOnce({text: duplicateCheckResult({similarity: 100, duplicateCommentID: 42}), responseID: 'resp_dup'})
            .mockResolvedValueOnce({text: JSON.stringify({action: 'NO_ACTION'}), responseID: 'resp_tpl'});

        await run();

        expect(mockUpdateComment).not.toHaveBeenCalled();
        expect(mockCreateComment).not.toHaveBeenCalled();
    });

    it('does not withdraw when the reported duplicate is no longer a live proposal', async () => {
        // Comment 42 was itself withdrawn earlier, so its body is the withdrawal notice rather than a
        // proposal. Trusting the model's ID here would destroy a proposal that nothing live duplicates.
        mockComments([
            makeComment({id: 42, body: DUPLICATE_CHECK_WITHDRAW_MESSAGE, created_at: '2025-12-31T00:00:00Z'}),
            makeComment({id: 5, login: 'github-actions[bot]', type: 'Bot', body: '<!-- proposal-police-conversation-id: conv_existing -->'}),
        ]);
        setPayload({action: 'created', comment: makeComment({id: 99})});
        mockPromptResponses
            .mockResolvedValueOnce({text: duplicateCheckResult({similarity: 99, duplicateCommentID: 42}), responseID: 'resp_dup'})
            .mockResolvedValueOnce({text: JSON.stringify({action: 'NO_ACTION'}), responseID: 'resp_tpl'});

        await run();

        expect(mockUpdateComment).not.toHaveBeenCalled();
        expect(mockCreateComment).not.toHaveBeenCalled();
    });

    it('does not withdraw when the model invents a duplicate comment ID', async () => {
        mockComments([
            makeComment({id: 42, created_at: '2025-12-31T00:00:00Z'}),
            makeComment({id: 5, login: 'github-actions[bot]', type: 'Bot', body: '<!-- proposal-police-conversation-id: conv_existing -->'}),
        ]);
        setPayload({action: 'created', comment: makeComment({id: 99})});
        mockPromptResponses
            .mockResolvedValueOnce({text: duplicateCheckResult({similarity: 99, duplicateCommentID: 123456}), responseID: 'resp_dup'})
            .mockResolvedValueOnce({text: JSON.stringify({action: 'NO_ACTION'}), responseID: 'resp_tpl'});

        await run();

        expect(mockUpdateComment).not.toHaveBeenCalled();
    });

    it('drops a withdrawn proposal from the Conversation so it cannot shadow the live original', async () => {
        mockComments([
            makeComment({id: 42, login: 'other-contributor', created_at: '2025-12-31T00:00:00Z'}),
            makeComment({id: 5, login: 'github-actions[bot]', type: 'Bot', body: '<!-- proposal-police-conversation-id: conv_existing -->'}),
        ]);
        setPayload({action: 'created', comment: makeComment({id: 99})});
        mockListConversationItems.mockResolvedValue([conversationMessage('item_42', 42), conversationMessage('item_99', 99)]);
        mockPromptResponses.mockResolvedValueOnce({text: duplicateCheckResult({similarity: 95, duplicateCommentID: 42}), responseID: 'resp_dup'});

        await run();

        expect(mockUpdateComment).toHaveBeenCalledWith(expect.objectContaining({comment_id: 99, body: DUPLICATE_CHECK_WITHDRAW_MESSAGE}));
        // The withdrawn proposal is removed; the one it duplicated stays
        expect(mockDeleteConversationItem).toHaveBeenCalledWith('conv_existing', 'item_99');
        expect(mockDeleteConversationItem).toHaveBeenCalledTimes(1);
    });

    it('does not withdraw a proposal scoring just below the similarity threshold', async () => {
        // Uses an already-tracked Conversation so the only comment activity under test is (or isn't) the withdrawal.
        mockComments([makeComment({id: 5, login: 'github-actions[bot]', type: 'Bot', body: '<!-- proposal-police-conversation-id: conv_existing -->'})]);
        setPayload({action: 'created', comment: makeComment({id: 99})});
        mockPromptResponses
            .mockResolvedValueOnce({text: duplicateCheckResult({similarity: DUPLICATE_SIMILARITY_THRESHOLD - 1, duplicateCommentID: 42}), responseID: 'resp_dup'})
            .mockResolvedValueOnce({text: JSON.stringify({action: 'NO_ACTION'}), responseID: 'resp_tpl'});

        await run();

        expect(mockUpdateComment).not.toHaveBeenCalled();
        expect(mockCreateComment).not.toHaveBeenCalled();
    });

    it('withdraws a proposal scoring exactly at the similarity threshold', async () => {
        mockComments([makeComment({id: 42, login: 'other-contributor', created_at: '2025-12-31T00:00:00Z'})]);
        setPayload({action: 'created', comment: makeComment({id: 99})});
        mockPromptResponses.mockResolvedValueOnce({
            text: duplicateCheckResult({similarity: DUPLICATE_SIMILARITY_THRESHOLD, duplicateCommentID: 42}),
            responseID: 'resp_dup',
        });

        await run();

        expect(mockUpdateComment).toHaveBeenCalledWith(expect.objectContaining({comment_id: 99, body: DUPLICATE_CHECK_WITHDRAW_MESSAGE}));
    });

    it('creates and seeds a new Conversation when the issue has no tracked one yet', async () => {
        mockComments([makeComment({id: 7, created_at: '2025-12-31T00:00:00Z'})]);
        setPayload({action: 'created', comment: makeComment({id: 8, created_at: '2026-01-02T00:00:00Z'})});
        mockPromptResponses
            .mockResolvedValueOnce({text: duplicateCheckResult(), responseID: 'resp_dup'})
            .mockResolvedValueOnce({text: JSON.stringify({action: 'NO_ACTION'}), responseID: 'resp_tpl'});

        await run();

        expect(mockCreateConversation).toHaveBeenCalledTimes(1);
        expect(mockCreateComment).toHaveBeenCalledWith('App', 1, expect.stringContaining('proposal-police-conversation-id: conv_new'));
        expect(mockPromptResponses).toHaveBeenNthCalledWith(1, expect.objectContaining({conversation: 'conv_new'}));
    });

    it('seeds a new Conversation in multiple batches when there are more than 20 prior proposals', async () => {
        const priorProposals = Array.from({length: 23}, (_unused, index) => makeComment({id: index + 1, created_at: '2025-12-31T00:00:00Z'}));
        mockComments(priorProposals);
        setPayload({action: 'created', comment: makeComment({id: 100, created_at: '2026-01-02T00:00:00Z'})});
        mockPromptResponses
            .mockResolvedValueOnce({text: duplicateCheckResult(), responseID: 'resp_dup'})
            .mockResolvedValueOnce({text: JSON.stringify({action: 'NO_ACTION'}), responseID: 'resp_tpl'});

        await run();

        expect(mockCreateConversation).toHaveBeenCalledTimes(1);
        const [firstBatch] = mockCreateConversation.mock.calls.at(0) ?? [];
        expect(firstBatch).toHaveLength(20);
        // The tracking comment must be posted before the remaining batch is sent, so a failure sending it
        // can't leave the Conversation untracked (see proposalPoliceComment.ts).
        const createCommentOrder = mockCreateComment.mock.invocationCallOrder.at(0);
        const addConversationItemsOrder = mockAddConversationItems.mock.invocationCallOrder.at(0);
        expect(createCommentOrder).toBeDefined();
        expect(addConversationItemsOrder).toBeDefined();
        expect(createCommentOrder).toBeLessThan(addConversationItemsOrder ?? Number.POSITIVE_INFINITY);
        expect(mockAddConversationItems).toHaveBeenCalledTimes(1);
        const [, secondBatch] = mockAddConversationItems.mock.calls.at(0) ?? [];
        expect(secondBatch).toHaveLength(3);
    });

    it('skips the duplicate-check call when the issue has no prior proposals at all', async () => {
        // mockGetAllCommentDetails already resolves [] by default (see beforeEach)
        setPayload({action: 'created'});

        await run();

        // A Conversation is still created (and tracked) so future proposals on this issue have something to attach to...
        expect(mockCreateConversation).toHaveBeenCalledTimes(1);
        // ...but with nothing yet to compare against, and the template checked in code, no model call runs at all.
        expect(mockPromptResponses).not.toHaveBeenCalled();
        // The proposal must still be recorded directly, since skipping promptResponses also skips its auto-append-to-Conversation behavior.
        // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment -- expect.stringContaining is typed as `any`
        expect(mockAddConversationItems).toHaveBeenCalledWith('conv_new', [expect.objectContaining({content: expect.stringContaining('comment_id="1"')})]);
    });

    it('records the first proposal so a near-duplicate second proposal can be caught', async () => {
        // First proposal on a fresh issue: no prior proposals, so the Conversation is created but the
        // duplicate-check call is skipped (and the proposal is recorded directly instead - see above).
        setPayload({action: 'created', comment: makeComment({id: 1, created_at: '2026-01-01T00:00:00Z'})});
        await run();
        expect(mockCreateConversation).toHaveBeenCalledTimes(1);

        // Second proposal on the same issue: the tracking comment now exists, so the Conversation is reused
        // and the duplicate-check call runs (proving the first proposal wasn't silently lost).
        resetMocks();
        mockComments([
            makeComment({id: 1, created_at: '2026-01-01T00:00:00Z'}),
            makeComment({id: 5, login: 'github-actions[bot]', type: 'Bot', body: '<!-- proposal-police-conversation-id: conv_new -->'}),
        ]);
        setPayload({action: 'created', comment: makeComment({id: 2, login: 'other-contributor', created_at: '2026-01-02T00:00:00Z'})});
        mockPromptResponses
            .mockResolvedValueOnce({text: duplicateCheckResult({similarity: 96, duplicateCommentID: 1}), responseID: 'resp_dup_2'})
            .mockResolvedValueOnce({text: JSON.stringify({action: 'NO_ACTION'}), responseID: 'resp_tpl_2'});
        await run();

        expect(mockPromptResponses).toHaveBeenNthCalledWith(1, expect.objectContaining({conversation: 'conv_new'}));
        expect(mockUpdateComment).toHaveBeenCalledWith(expect.objectContaining({comment_id: 2}));
    });

    it('reuses an already-tracked Conversation without creating a new one', async () => {
        mockComments([makeComment({id: 5, login: 'github-actions[bot]', type: 'Bot', body: '<!-- proposal-police-conversation-id: conv_existing -->'})]);
        setPayload({action: 'created'});
        mockPromptResponses
            .mockResolvedValueOnce({text: duplicateCheckResult(), responseID: 'resp_dup'})
            .mockResolvedValueOnce({text: JSON.stringify({action: 'NO_ACTION'}), responseID: 'resp_tpl'});

        await run();

        expect(mockCreateConversation).not.toHaveBeenCalled();
        expect(mockPromptResponses).toHaveBeenNthCalledWith(1, expect.objectContaining({conversation: 'conv_existing'}));
    });
});

describe('proposalPoliceComment on issues without Help Wanted', () => {
    function setPayloadWithoutHelpWanted(
        overrides: Partial<{action: 'created' | 'edited'; login: string; body: string; authorAssociation: string; issueState: string; issueAuthor: string; isPullRequest: boolean}> = {},
    ) {
        context.payload = {
            action: overrides.action ?? 'created',
            issue: {
                number: 1,
                state: overrides.issueState ?? 'open',
                labels: [{name: 'Bug'}],
                user: {login: overrides.issueAuthor ?? 'issue-author'},
                pull_request: overrides.isPullRequest ? {url: 'https://api.github.com/repos/Expensify/App/pulls/1'} : undefined,
            },
            comment: {...makeComment({id: 42, login: overrides.login ?? 'new-account', body: overrides.body}), author_association: overrides.authorAssociation ?? 'NONE'},
            changes: overrides.action === 'edited' ? {body: {from: 'old body'}} : undefined,
        };
    }

    beforeEach(() => {
        resetMocks();
        process.env.INPUT_PROPOSAL_POLICE_API_KEY = 'test-api-key';
        process.env.INPUT_OS_BOTIFY_TOKEN = 'test-org-token';
    });

    it('hides a comment from someone with no merged App PR', async () => {
        // Given a comment before Help Wanted from an account that never had an App PR merged
        setPayloadWithoutHelpWanted();

        // When ProposalPolice runs
        await run();

        // Then the comment is hidden, not deleted, and no bot reply or model call adds more noise
        expect(mockSearchIssuesAndPullRequests).toHaveBeenCalledWith(expect.objectContaining({q: 'repo:Expensify/App is:pr is:merged author:new-account', per_page: 1}));
        expect(mockMinimizeCommentAsSpam).toHaveBeenCalledWith('IC_node_42');
        expect(mockUpdateComment).not.toHaveBeenCalled();
        expect(mockCreateComment).not.toHaveBeenCalled();
        expect(mockPromptResponses).not.toHaveBeenCalled();
    });

    it('leaves the comment visible when the author has a merged App PR', async () => {
        // Given an author with at least one merged App PR
        setPayloadWithoutHelpWanted();
        mockSearchIssuesAndPullRequests.mockResolvedValue({data: {total_count: 1}});

        // When ProposalPolice runs
        await run();

        // Then one merged PR is enough to comment before Help Wanted
        expect(mockMinimizeCommentAsSpam).not.toHaveBeenCalled();
    });

    it('leaves the comment visible for a member of a trusted team without checking PRs', async () => {
        // Given an employee, C+, backend contributor, agency or Applause team member
        mockGetTeamMembership.mockResolvedValue(true);
        setPayloadWithoutHelpWanted();

        // When ProposalPolice runs
        await run();

        // Then the team membership is enough and no API calls are spent on the PR history
        expect(mockSearchIssuesAndPullRequests).not.toHaveBeenCalled();
        expect(mockMinimizeCommentAsSpam).not.toHaveBeenCalled();
    });

    it('checks every trusted team for the commenter', async () => {
        // Given a commenter who isn't on any trusted team
        setPayloadWithoutHelpWanted();

        // When ProposalPolice runs
        await run();

        // Then each trusted team was checked before the comment was hidden
        for (const teamSlug of ['expensify-expensify', 'contributor-plus', 'backend-contributors', 'external-expert-contributors', 'applause']) {
            expect(mockGetTeamMembership).toHaveBeenCalledWith(expect.anything(), 'Expensify', teamSlug, 'new-account');
        }
        expect(mockMinimizeCommentAsSpam).toHaveBeenCalled();
    });

    it('leaves the comment visible when there is no org token to check teams with', async () => {
        // Given the run has no read:org token, so concealed team members can't be seen
        delete process.env.INPUT_OS_BOTIFY_TOKEN;
        setPayloadWithoutHelpWanted();

        // When ProposalPolice runs
        await run();

        // Then nobody is hidden on a guess
        expect(mockGetTeamMembership).not.toHaveBeenCalled();
        expect(mockMinimizeCommentAsSpam).not.toHaveBeenCalled();
    });

    it('still hides a comment that only says which agency the commenter is from', async () => {
        // Given a new account says it's from an agency but isn't on a trusted team
        setPayloadWithoutHelpWanted({body: "I'm from Callstack, please assign me."});

        // When ProposalPolice runs
        await run();

        // Then text in a comment is not proof, so the comment is hidden
        expect(mockMinimizeCommentAsSpam).toHaveBeenCalledWith('IC_node_42');
    });

    it('leaves the comment visible when the team check failed', async () => {
        // Given the workflow could not confirm whether the commenter is on a trusted team
        mockGetTeamMembership.mockResolvedValue(undefined);
        setPayloadWithoutHelpWanted();

        // When ProposalPolice runs
        await run();

        // Then a real member is never hidden because of a GitHub API failure
        expect(mockMinimizeCommentAsSpam).not.toHaveBeenCalled();
    });

    it('leaves the comment visible when the author opened the issue', async () => {
        // Given the person who reported the issue replies on it
        setPayloadWithoutHelpWanted({login: 'reporter', issueAuthor: 'reporter'});

        // When ProposalPolice runs
        await run();

        // Then the reporter can answer questions about their own bug
        expect(mockSearchIssuesAndPullRequests).not.toHaveBeenCalled();
        expect(mockMinimizeCommentAsSpam).not.toHaveBeenCalled();
    });

    it('leaves the comment visible for an org member', async () => {
        // Given GitHub already marks the commenter as an Expensify org member
        setPayloadWithoutHelpWanted({authorAssociation: 'MEMBER'});

        // When ProposalPolice runs
        await run();

        // Then the comment stays without any extra API calls
        expect(mockGetIssue).not.toHaveBeenCalled();
        expect(mockMinimizeCommentAsSpam).not.toHaveBeenCalled();
    });

    it('leaves a bot comment visible', async () => {
        // Given a bot comments before Help Wanted
        setPayloadWithoutHelpWanted({login: 'github-actions[bot]'});

        // When ProposalPolice runs
        await run();

        // Then bots are never hidden
        expect(mockMinimizeCommentAsSpam).not.toHaveBeenCalled();
    });

    it('leaves the comment visible when Help Wanted was added after the comment was posted', async () => {
        // Given the event says no Help Wanted, but the label is on the issue by the time the run starts
        setPayloadWithoutHelpWanted();
        mockGetIssue.mockResolvedValue({data: {labels: [{name: 'Help Wanted'}], assignees: []}});

        // When ProposalPolice runs
        await run();

        // Then the current labels win, since the job is now open to everyone
        expect(mockMinimizeCommentAsSpam).not.toHaveBeenCalled();
    });

    it('leaves the comment visible when the author is now assigned to the issue', async () => {
        // Given an employee assigned the commenter to let them in
        setPayloadWithoutHelpWanted();
        mockGetIssue.mockResolvedValue({data: {labels: [], assignees: [{login: 'new-account'}]}});

        // When ProposalPolice runs
        await run();

        // Then assignees can always comment on their issue
        expect(mockSearchIssuesAndPullRequests).not.toHaveBeenCalled();
        expect(mockMinimizeCommentAsSpam).not.toHaveBeenCalled();
    });

    it('leaves the comment visible when the merged PR check fails', async () => {
        // Given GitHub search fails, for example because of a rate limit
        setPayloadWithoutHelpWanted();
        mockSearchIssuesAndPullRequests.mockRejectedValue(new Error('API rate limit exceeded'));

        // When ProposalPolice runs
        await run();

        // Then we can't tell whether they have a merged PR, so the comment stays
        expect(mockMinimizeCommentAsSpam).not.toHaveBeenCalled();
    });

    it('leaves the comment visible when the merged PR search is incomplete', async () => {
        // Given GitHub search timed out and returned no results
        setPayloadWithoutHelpWanted();
        mockSearchIssuesAndPullRequests.mockResolvedValue({data: {total_count: 0, incomplete_results: true}});

        // When ProposalPolice runs
        await run();

        // Then 0 results doesn't prove the commenter has no merged PR, so the comment stays
        expect(mockMinimizeCommentAsSpam).not.toHaveBeenCalled();
    });

    it('does not check comments on pull requests', async () => {
        // Given a comment on a PR, which GitHub also sends as an issue comment
        setPayloadWithoutHelpWanted({isPullRequest: true});

        // When ProposalPolice runs
        await run();

        // Then PR discussions are left alone
        expect(mockGetIssue).not.toHaveBeenCalled();
        expect(mockMinimizeCommentAsSpam).not.toHaveBeenCalled();
    });

    it('does not check comments on closed issues', async () => {
        // Given a comment on a closed issue
        setPayloadWithoutHelpWanted({issueState: 'closed'});

        // When ProposalPolice runs
        await run();

        // Then nothing is hidden, since there is no job to claim
        expect(mockGetIssue).not.toHaveBeenCalled();
        expect(mockMinimizeCommentAsSpam).not.toHaveBeenCalled();
    });

    it('does not check edited comments', async () => {
        // Given an employee showed a hidden comment again and its author then edits it
        setPayloadWithoutHelpWanted({action: 'edited'});

        // When ProposalPolice runs
        await run();

        // Then the edit doesn't hide the comment again
        expect(mockGetIssue).not.toHaveBeenCalled();
        expect(mockMinimizeCommentAsSpam).not.toHaveBeenCalled();
    });

    it('does not check the PR history of people commenting on Help Wanted issues', async () => {
        // Given a new account posts on an issue that already has Help Wanted
        setPayload({action: 'created', comment: makeComment({login: 'new-account', body: 'Retested on staging, still reproducible.'})});
        mockPromptResponses.mockResolvedValueOnce({text: JSON.stringify({intent: 'NOT_AN_ATTEMPT'}), responseID: 'resp_intent'});

        // When ProposalPolice runs
        await run();

        // Then anyone can comment once the job is open
        expect(mockSearchIssuesAndPullRequests).not.toHaveBeenCalled();
        expect(mockMinimizeCommentAsSpam).not.toHaveBeenCalled();
    });
});

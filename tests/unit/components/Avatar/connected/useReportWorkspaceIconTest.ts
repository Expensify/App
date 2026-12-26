import {renderHook} from '@testing-library/react-native';

import useReportWorkspaceIcon from '@components/Avatar/connected/useReportWorkspaceIcon';

import {getDefaultWorkspaceAvatar} from '@libs/ReportUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Policy} from '@src/types/onyx';

import type mockOnyxWithLivePersonalDetails from '../../../../utils/mockOnyxWithLivePersonalDetails';

const POLICY_ID = 'policy123';
const LIVE_POLICY_NAME = 'Renamed Workspace';
const LIVE_POLICY_AVATAR_URL = 'https://example.com/live-avatar.png';
const SNAPSHOT_POLICY_NAME = 'Searched Workspace';
const SNAPSHOT_POLICY_AVATAR_URL = 'https://example.com/snapshot-avatar.png';
const REPORT_POLICY_NAME = 'Carried Workspace';

const POLICY_KEY = `${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`;
// The key the hook subscribes to instead of the policy's own when it is not inside a Search scope
const SKIPPED_POLICY_KEY = `${ONYXKEYS.COLLECTION.POLICY}${CONST.POLICY.ID_FAKE}`;

// The hook reads the policy through `@hooks/useOnyx`, which a Search scope redirects to the snapshot, and inside a
// Search scope it also reads the live row through the unwrapped `useOnyx`. Two maps let a test hold one without the other.
let mockSnapshotOnyxData: Record<string, unknown> = {};
let mockLiveOnyxData: Record<string, unknown> = {};
let mockIsOnSearch = true;

jest.mock('@components/Search/SearchScopeProvider', () => ({useIsOnSearch: () => mockIsOnSearch}));

jest.mock('@hooks/useOnyx', () => (key: string, options?: {selector?: (value: unknown) => unknown}) => {
    const value = mockSnapshotOnyxData[key];
    return [options?.selector ? options.selector(value) : value, {status: 'loaded'}];
});

// This suite reads no personal details, hence the empty list.
jest.mock('react-native-onyx', () =>
    jest.requireActual<{default: typeof mockOnyxWithLivePersonalDetails}>('../../../../utils/mockOnyxWithLivePersonalDetails').default(
        () => undefined,
        () => mockLiveOnyxData,
    ),
);

jest.mock('@hooks/useLocalize', () =>
    jest.fn(() => ({
        formatPhoneNumber: (phoneNumber: string) => phoneNumber,
        translate: (key: string) => key,
        localeCompare: (first: string, second: string) => first.localeCompare(second),
    })),
);

const REPORT = {policyID: POLICY_ID, policyName: REPORT_POLICY_NAME};
const LIVE_POLICY: Partial<Policy> = {id: POLICY_ID, name: LIVE_POLICY_NAME, avatarURL: LIVE_POLICY_AVATAR_URL};
const SNAPSHOT_POLICY: Partial<Policy> = {id: POLICY_ID, name: SNAPSHOT_POLICY_NAME, avatarURL: SNAPSHOT_POLICY_AVATAR_URL};

// Both keys the hook can subscribe to are present but empty, standing for rows this device never loaded. Leaving a key
// out instead would make the mock read the real store.
const liveData = (overrides: Record<string, unknown> = {}) => ({[POLICY_KEY]: undefined, [SKIPPED_POLICY_KEY]: undefined, ...overrides});

describe('useReportWorkspaceIcon', () => {
    beforeEach(() => {
        mockIsOnSearch = true;
        mockSnapshotOnyxData = {};
        mockLiveOnyxData = liveData();
    });

    it('prefers the live policy row over the snapshot copy', () => {
        // Given a workspace renamed and given a new avatar after the search ran, so the snapshot still holds the old values
        mockLiveOnyxData = liveData({[POLICY_KEY]: LIVE_POLICY});
        mockSnapshotOnyxData = {[POLICY_KEY]: SNAPSHOT_POLICY};

        // When the icon is resolved
        const {result} = renderHook(() => useReportWorkspaceIcon(REPORT));

        // Then it shows the current name and avatar, because the snapshot is never patched after the search runs
        expect(result.current.name).toBe(LIVE_POLICY_NAME);
        expect(result.current.source).toBe(LIVE_POLICY_AVATAR_URL);
    });

    it('falls back to the snapshot copy when the policy is not in the local collection', () => {
        // Given a search result from a workspace whose policy row only exists in the snapshot
        mockSnapshotOnyxData = {[POLICY_KEY]: SNAPSHOT_POLICY};

        // When the icon is resolved
        const {result} = renderHook(() => useReportWorkspaceIcon(REPORT));

        // Then the snapshot still names and pictures the workspace, rather than the row degrading to the report's carried fields
        expect(result.current.name).toBe(SNAPSHOT_POLICY_NAME);
        expect(result.current.source).toBe(SNAPSHOT_POLICY_AVATAR_URL);
    });

    it('does not open a second policy subscription outside a Search scope', () => {
        // Given the same report rendered outside Search, where `@hooks/useOnyx` is itself the live read
        mockIsOnSearch = false;
        mockSnapshotOnyxData = {[POLICY_KEY]: SNAPSHOT_POLICY};
        mockLiveOnyxData = liveData({[POLICY_KEY]: LIVE_POLICY});

        // When the icon is resolved
        const {result} = renderHook(() => useReportWorkspaceIcon(REPORT));

        // Then the unwrapped read was keyed to the placeholder, so only the one row this hook needs is subscribed to
        expect(result.current.name).toBe(SNAPSHOT_POLICY_NAME);
        expect(result.current.source).toBe(SNAPSHOT_POLICY_AVATAR_URL);
    });

    it('falls back to the fields carried on the report when neither source has the policy', () => {
        // Given no policy row in either place

        // When the icon is resolved
        const {result} = renderHook(() => useReportWorkspaceIcon(REPORT));

        // Then the name the report carries is used, with the generated avatar for that name
        expect(result.current.name).toBe(REPORT_POLICY_NAME);
        expect(result.current.source).toBe(getDefaultWorkspaceAvatar(REPORT_POLICY_NAME));
    });

    it('reports the workspace icon type and the resolved policy ID', () => {
        // Given a policy that only the live row has
        mockLiveOnyxData = liveData({[POLICY_KEY]: LIVE_POLICY});

        // When the icon is resolved
        const {result} = renderHook(() => useReportWorkspaceIcon(REPORT));

        // Then callers can key off the icon without re-deriving the policy ID
        expect(result.current.id).toBe(POLICY_ID);
        expect(result.current.type).toBe(CONST.ICON_TYPE_WORKSPACE);
    });
});

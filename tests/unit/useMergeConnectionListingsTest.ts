import {act, renderHook} from '@testing-library/react-native';

import {ModalActions} from '@components/Modal/Global/ModalContext';

import {removePolicyConnection} from '@libs/actions/connections';
import Navigation from '@libs/Navigation/Navigation';

import useMergeConnectionListings from '@pages/workspace/connections/useMergeConnectionListings';
import type {MergeProviderCardDescriptor} from '@pages/workspace/merge/types';

import {enablePolicyFeatureForConnection} from '@userActions/Policy/Policy';

import CONST from '@src/CONST';
import ROUTES from '@src/ROUTES';
import type {Policy} from '@src/types/onyx';

import createRandomPolicy from '../utils/collections/policies';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

const mockShowConfirmModal = jest.fn();
let mockIsControlPolicy = true;
let mockHRCards: Array<Partial<MergeProviderCardDescriptor>> = [];
let mockRecruitingCards: Array<Partial<MergeProviderCardDescriptor>> = [];
let mockReusableMergeConnectionKeys: string[] = [];
let mockIsRecruitingBetaEnabled = false;

jest.mock('@hooks/useLocalize', () => () => ({
    translate: (key: string) => key,
    getLocalDateFromDatetime: jest.fn(),
    datetimeToRelative: () => '',
    formatPhoneNumber: (phone: string) => phone,
}));
jest.mock('@hooks/usePermissions', () => () => ({isBetaEnabled: () => mockIsRecruitingBetaEnabled}));
jest.mock('@hooks/useConfirmModal', () => () => ({showConfirmModal: mockShowConfirmModal}));
// Only the shareable providers come from a selector, so that call alone gets data
jest.mock('@hooks/useOnyx', () => (key: string, options?: {selector?: unknown}) => (options?.selector ? [mockReusableMergeConnectionKeys] : [undefined]));
jest.mock('@hooks/usePolicyFeatureWriteAccess', () => () => ({canWrite: true, showReadOnlyModal: jest.fn()}));
jest.mock('@hooks/useLazyAsset', () => ({useMemoizedLazyExpensifyIcons: () => ({})}));
jest.mock('@libs/actions/connections', () => ({removePolicyConnection: jest.fn()}));
jest.mock('@libs/Navigation/Navigation', () => ({__esModule: true, default: {navigate: jest.fn()}}));
jest.mock('@libs/PolicyUtils', () => ({isControlPolicy: () => mockIsControlPolicy}));
jest.mock('@pages/workspace/hr/utils', () => ({getHRCards: () => mockHRCards}));
jest.mock('@pages/workspace/recruiting/utils', () => ({getRecruitingCards: () => mockRecruitingCards}));
jest.mock('@userActions/Policy/Policy', () => ({enablePolicyFeatureForConnection: jest.fn()}));

const policy: Policy = {...createRandomPolicy(1, CONST.POLICY.TYPE.CORPORATE), id: 'policy-1'};

function buildCard(connectionName: MergeProviderCardDescriptor['connectionName'], isConnected: boolean): Partial<MergeProviderCardDescriptor> {
    return {key: connectionName, connectionName, displayName: connectionName, category: CONST.POLICY.CONNECTIONS.CATEGORY.HR, isConnected, setupLink: `https://merge.dev/${connectionName}`};
}

function renderListings() {
    const onStartSetup = jest.fn();
    const {result} = renderHook(() => useMergeConnectionListings(policy, onStartSetup));
    return {listings: result.current, onStartSetup};
}

describe('useMergeConnectionListings', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        mockIsControlPolicy = true;
        mockHRCards = [buildCard(CONST.POLICY.CONNECTIONS.NAME.GUSTO, false), buildCard(CONST.POLICY.CONNECTIONS.NAME.ZENEFITS, false)];
        mockRecruitingCards = [];
        mockReusableMergeConnectionKeys = [];
        mockIsRecruitingBetaEnabled = false;
    });

    it('should offer the workspaces already connected to the same Merge provider instead of starting a new connection', () => {
        // Given another workspace the admin runs that is connected to BambooHR, and one connected to Greenhouse
        mockHRCards = [{...buildCard(CONST.POLICY.CONNECTIONS.NAME.MERGE_HR, false), mergeSlug: 'bamboohr', displayName: 'BambooHR'}];
        mockRecruitingCards = [
            {...buildCard(CONST.POLICY.CONNECTIONS.NAME.MERGE_ATS, false), category: CONST.POLICY.CONNECTIONS.CATEGORY.RECRUITING, mergeSlug: 'greenhouse', displayName: 'Greenhouse'},
        ];
        mockReusableMergeConnectionKeys = ['merge_ats:greenhouse', 'merge_hris:bamboohr'];
        mockIsRecruitingBetaEnabled = true;
        const {listings, onStartSetup} = renderListings();

        // When the admin connects BambooHR and then Greenhouse
        listings.at(0)?.onConnect?.();
        listings.at(1)?.onConnect?.();

        // Then each opens the list of connections to share, and no new Linked Account is started
        expect(Navigation.navigate).toHaveBeenNthCalledWith(1, ROUTES.WORKSPACE_CONNECTIONS_MERGE_EXISTING.getRoute(policy.id, CONST.POLICY.CONNECTIONS.NAME.MERGE_HR, 'bamboohr'));
        expect(Navigation.navigate).toHaveBeenNthCalledWith(2, ROUTES.WORKSPACE_CONNECTIONS_MERGE_EXISTING.getRoute(policy.id, CONST.POLICY.CONNECTIONS.NAME.MERGE_ATS, 'greenhouse'));
        expect(onStartSetup).not.toHaveBeenCalled();
    });

    it('should start a new Merge connection when no other workspace uses that provider', () => {
        // Given another workspace that is connected to Workday, not BambooHR
        mockHRCards = [{...buildCard(CONST.POLICY.CONNECTIONS.NAME.MERGE_HR, false), mergeSlug: 'bamboohr', displayName: 'BambooHR'}];
        mockReusableMergeConnectionKeys = ['merge_hris:workday'];
        const {listings, onStartSetup} = renderListings();

        // When the admin connects BambooHR
        listings.at(0)?.onConnect?.();

        // Then Merge Link starts as before
        expect(Navigation.navigate).not.toHaveBeenCalled();
        expect(onStartSetup).toHaveBeenCalledWith(`https://merge.dev/${CONST.POLICY.CONNECTIONS.NAME.MERGE_HR}`, CONST.POLICY.CONNECTIONS.CATEGORY.HR);
    });

    it('should send a workspace that is not on Control to the upgrade page', () => {
        // Given a workspace that is not on the Control plan, which HR requires
        mockIsControlPolicy = false;
        const {listings, onStartSetup} = renderListings();

        // When the admin connects an HR provider
        listings.at(0)?.onConnect?.();

        // Then the upgrade page opens instead of the provider's setup
        expect(Navigation.navigate).toHaveBeenCalledTimes(1);
        expect(onStartSetup).not.toHaveBeenCalled();
    });

    it('should turn HR on and start the setup when no provider is connected yet', () => {
        // Given a Control workspace with no HR provider connected
        const {listings, onStartSetup} = renderListings();

        // When the admin connects Gusto
        listings.find((listing) => listing.key === CONST.POLICY.CONNECTIONS.NAME.GUSTO)?.onConnect?.();

        // Then HR is turned on and Gusto's setup starts, with nothing to replace
        expect(enablePolicyFeatureForConnection).toHaveBeenCalledWith(policy, CONST.POLICY.MORE_FEATURES.IS_HR_ENABLED);
        expect(onStartSetup).toHaveBeenCalledWith(`https://merge.dev/${CONST.POLICY.CONNECTIONS.NAME.GUSTO}`, CONST.POLICY.CONNECTIONS.CATEGORY.HR);
        expect(mockShowConfirmModal).not.toHaveBeenCalled();
    });

    it('should ask before replacing the connected provider, and leave it alone when the admin cancels', async () => {
        // Given a workspace with Gusto connected, since only one HR provider can be connected at a time
        mockHRCards = [buildCard(CONST.POLICY.CONNECTIONS.NAME.GUSTO, true), buildCard(CONST.POLICY.CONNECTIONS.NAME.ZENEFITS, false)];
        mockShowConfirmModal.mockResolvedValue({action: ModalActions.CLOSE});
        const {listings, onStartSetup} = renderListings();

        // When the admin connects another provider and cancels the Replace prompt
        await act(async () => {
            listings.find((listing) => listing.key === CONST.POLICY.CONNECTIONS.NAME.ZENEFITS)?.onConnect?.();
            await waitForBatchedUpdates();
        });

        // Then Gusto stays connected and no setup starts
        expect(mockShowConfirmModal).toHaveBeenCalledTimes(1);
        expect(removePolicyConnection).not.toHaveBeenCalled();
        expect(onStartSetup).not.toHaveBeenCalled();
    });

    it('should offer the shared connections after the admin confirms replacing another provider', async () => {
        // Given a workspace on Gusto while another workspace of the admin is connected to BambooHR
        mockHRCards = [buildCard(CONST.POLICY.CONNECTIONS.NAME.GUSTO, true), {...buildCard(CONST.POLICY.CONNECTIONS.NAME.MERGE_HR, false), mergeSlug: 'bamboohr', displayName: 'BambooHR'}];
        mockReusableMergeConnectionKeys = ['merge_hris:bamboohr'];
        mockShowConfirmModal.mockResolvedValue({action: ModalActions.CONFIRM});
        const {listings, onStartSetup} = renderListings();

        // When the admin connects BambooHR and confirms the Replace prompt
        await act(async () => {
            listings.find((listing) => listing.key === CONST.POLICY.CONNECTIONS.NAME.MERGE_HR)?.onConnect?.();
            await waitForBatchedUpdates();
        });

        // Then Gusto is removed and the admin picks a connection to share instead of starting a new Linked Account
        expect(removePolicyConnection).toHaveBeenCalledWith(policy, CONST.POLICY.CONNECTIONS.NAME.GUSTO);
        expect(Navigation.navigate).toHaveBeenCalledWith(ROUTES.WORKSPACE_CONNECTIONS_MERGE_EXISTING.getRoute(policy.id, CONST.POLICY.CONNECTIONS.NAME.MERGE_HR, 'bamboohr'));
        expect(onStartSetup).not.toHaveBeenCalled();
    });

    it('should mark a provider that needs reconnecting as broken', () => {
        // Given a connected provider whose authentication expired
        mockHRCards = [{...buildCard(CONST.POLICY.CONNECTIONS.NAME.GUSTO, true), needsReconnect: true}];

        // When the listings are built
        const {listings} = renderListings();

        // Then the card reads as broken, so the admin sees a Fix button
        expect(listings.at(0)?.status?.isBroken).toBe(true);
    });
});

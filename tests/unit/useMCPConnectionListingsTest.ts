import {renderHook} from '@testing-library/react-native';

import useMCPConnectionListings from '@pages/workspace/connections/useMCPConnectionListings';
import {MCP_CONNECTOR} from '@pages/workspace/connections/utils';

import {openExternalLink} from '@userActions/Link';
import {enablePolicyFeatureForConnection} from '@userActions/Policy/Policy';

import CONST from '@src/CONST';
import type {Policy} from '@src/types/onyx';

import createRandomPolicy from '../utils/collections/policies';

const mockShowReadOnlyModal = jest.fn();
let mockCanWrite = true;

jest.mock('@hooks/useLocalize', () => () => ({translate: (key: string) => key}));
jest.mock('@hooks/useLazyAsset', () => ({useMemoizedLazyExpensifyIcons: () => ({})}));
jest.mock('@hooks/usePolicyFeatureWriteAccess', () => () => ({canWrite: mockCanWrite, showReadOnlyModal: mockShowReadOnlyModal}));
jest.mock('@userActions/Link', () => ({openExternalLink: jest.fn()}));
jest.mock('@userActions/Policy/Policy', () => ({enablePolicyFeatureForConnection: jest.fn()}));

const policy: Policy = {...createRandomPolicy(1, CONST.POLICY.TYPE.CORPORATE), id: 'policy-1'};

describe('useMCPConnectionListings', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        mockCanWrite = true;
    });

    it('should turn MCP on and open the assistant when an admin connects one', () => {
        // Given an admin who can edit the workspace
        const {result} = renderHook(() => useMCPConnectionListings(policy));
        const claude = result.current.find((listing) => listing.key === 'claude');

        // When they connect Claude
        claude?.onConnect?.();

        // Then MCP is turned on and Claude's connect page opens, since Connections has no MCP toggle
        expect(enablePolicyFeatureForConnection).toHaveBeenCalledWith(policy, CONST.POLICY.MORE_FEATURES.IS_MCP_ENABLED);
        expect(openExternalLink).toHaveBeenCalledWith(CONST.CLAUDE_CONNECT_URL);
    });

    it('should open Grok connectors when an admin connects Grok', () => {
        // Given an admin and Grok, which now has its own connectors directory
        const {result} = renderHook(() => useMCPConnectionListings(policy));
        const grok = result.current.find((listing) => listing.key === 'grok');

        // When the admin connects Grok
        grok?.onConnect?.();

        // Then MCP is enabled and Grok's directory opens instead of the generic MCP help article
        expect(enablePolicyFeatureForConnection).toHaveBeenCalledWith(policy, CONST.POLICY.MORE_FEATURES.IS_MCP_ENABLED);
        expect(openExternalLink).toHaveBeenCalledWith(CONST.GROK_CONNECT_URL);
    });

    it('should open the MCP guide from the MCP card without turning anything on', () => {
        // Given the AI tab, which lists a general MCP card for clients without their own card
        const {result} = renderHook(() => useMCPConnectionListings(policy));
        const mcpGuide = result.current.find((listing) => listing.key === 'mcp');

        // When the admin presses "+" on it
        mcpGuide?.onConnect?.();

        // Then the guide opens, since the client is set up by following it rather than by connecting from here
        expect(openExternalLink).toHaveBeenCalledWith(CONST.MCP_HELP_URL);
        expect(enablePolicyFeatureForConnection).not.toHaveBeenCalled();
    });

    it('should open the MCP guide from the Copilot card without turning MCP on', () => {
        // Given the AI tab, where Copilot is set up by following the MCP guide rather than connecting from Expensify
        const {result} = renderHook(() => useMCPConnectionListings(policy));
        const copilot = result.current.find((listing) => listing.key === MCP_CONNECTOR.MICROSOFT_COPILOT);

        // When the admin presses "+" on the Copilot card
        copilot?.onConnect?.();

        // Then only the guide opens, so the workspace's MCP setting and connection state stay untouched
        expect(copilot?.category).toBe(CONST.TAB.CONNECTIONS.AI);
        expect(copilot?.title).toBe('workspace.mcp.microsoftCopilot.title');
        expect(openExternalLink).toHaveBeenCalledWith(CONST.MCP_HELP_URL);
        expect(enablePolicyFeatureForConnection).not.toHaveBeenCalled();
    });

    it('should open the MCP guide from the Copilot card for a member who cannot edit the workspace', () => {
        // Given a member without write access, who can still read how to set Copilot up
        mockCanWrite = false;
        const {result} = renderHook(() => useMCPConnectionListings(policy));
        const copilot = result.current.find((listing) => listing.key === MCP_CONNECTOR.MICROSOFT_COPILOT);

        // When they press "+" on the Copilot card
        copilot?.onConnect?.();

        // Then the guide opens without the read-only modal, since reading it changes nothing on the workspace
        expect(openExternalLink).toHaveBeenCalledWith(CONST.MCP_HELP_URL);
        expect(mockShowReadOnlyModal).not.toHaveBeenCalled();
        expect(enablePolicyFeatureForConnection).not.toHaveBeenCalled();
    });

    it('should only show the read-only modal to a member who cannot edit the workspace', () => {
        // Given a member without write access to the workspace features
        mockCanWrite = false;
        const {result} = renderHook(() => useMCPConnectionListings(policy));

        // When they try to connect an assistant
        result.current.at(0)?.onConnect?.();

        // Then they are told they can't, and nothing is turned on or opened
        expect(mockShowReadOnlyModal).toHaveBeenCalledTimes(1);
        expect(enablePolicyFeatureForConnection).not.toHaveBeenCalled();
        expect(openExternalLink).not.toHaveBeenCalled();
    });
});

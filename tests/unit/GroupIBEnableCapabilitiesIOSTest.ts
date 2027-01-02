import enableCapabilities from '@libs/FraudProtection/GroupIBSdkBridge/enableCapabilities/index.ios';

import {Capability, FP} from 'group-ib-fp';

describe('Group-IB iOS capabilities', () => {
    it.each([
        ['WebView', Capability.WebView],
        ['Behavior', Capability.Behavior],
    ])('enables Swizzle before %s', (_name, dependentCapability) => {
        // Given the Group-IB SDK, which rejects these capabilities while Swizzle is off
        const fp = FP.getInstance();
        const enableCapability = jest.spyOn(fp, 'enableCapability');

        // When the app enables the iOS capabilities
        enableCapabilities(fp);

        // Then Swizzle comes first, because otherwise the SDK reports the dependent capability as not enabled
        const enabledCapabilities = enableCapability.mock.calls.map(([capability]) => capability);
        expect(enabledCapabilities).toContain(Capability.Swizzle);
        expect(enabledCapabilities).toContain(dependentCapability);
        expect(enabledCapabilities.indexOf(Capability.Swizzle)).toBeLessThan(enabledCapabilities.indexOf(dependentCapability));
    });
});

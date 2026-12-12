import type {ProcessNodeResult} from '@components/HTMLEngineProvider/HTMLRenderers/VictoryChartRenderer/types';

function resolveDomainPadding(
    domainPadding: ProcessNodeResult['domainPadding'],
    isHorizontal: ProcessNodeResult['isHorizontal'],
    groupWidth: ProcessNodeResult['groupWidth'],
): ProcessNodeResult['domainPadding'] {
    if (!domainPadding) {
        return;
    }

    let resolvedDomainPadding: ProcessNodeResult['domainPadding'];
    if (typeof domainPadding === 'number') {
        resolvedDomainPadding = {
            left: domainPadding,
            right: domainPadding,
            top: domainPadding,
            bottom: domainPadding,
        };
    } else {
        resolvedDomainPadding = {...domainPadding};
    }

    // Offset by half the group height because victory-native-xl centers bars on ticks,
    // whereas legacy Victory measures domainPadding from the outer bar edges.
    if (isHorizontal && groupWidth) {
        if (!resolvedDomainPadding.top) {
            resolvedDomainPadding.top = 0;
        }
        if (!resolvedDomainPadding.bottom) {
            resolvedDomainPadding.bottom = 0;
        }
        resolvedDomainPadding.top += groupWidth / 2;
        resolvedDomainPadding.bottom += groupWidth / 2;
    }

    return resolvedDomainPadding;
}

export default resolveDomainPadding;

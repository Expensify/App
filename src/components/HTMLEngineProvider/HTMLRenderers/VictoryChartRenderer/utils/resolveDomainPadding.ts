import type {ProcessNodeResult} from '@components/HTMLEngineProvider/HTMLRenderers/VictoryChartRenderer/types';

/**
 * Expand domainPadding to account for bar group span, because victory-native-xl centers bars on
 * ticks whereas legacy Victory measured domainPadding from the outer bar edges.
 */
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

    // Offset by half the group span because victory-native-xl centers bars on ticks,
    // whereas legacy Victory measures domainPadding from the outer bar edges.
    if (groupWidth) {
        const halfGroup = groupWidth / 2;
        if (isHorizontal) {
            resolvedDomainPadding.top = (resolvedDomainPadding.top ?? 0) + halfGroup;
            resolvedDomainPadding.bottom = (resolvedDomainPadding.bottom ?? 0) + halfGroup;
        } else {
            resolvedDomainPadding.left = (resolvedDomainPadding.left ?? 0) + halfGroup;
            resolvedDomainPadding.right = (resolvedDomainPadding.right ?? 0) + halfGroup;
        }
    }

    return resolvedDomainPadding;
}

export default resolveDomainPadding;

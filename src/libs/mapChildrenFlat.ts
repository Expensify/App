import React from 'react';

/**
 * Maps over the children of a React component and extracts the result of the mapping if there is only one child.
 *
 * @param children The children to map over.
 * @param fn The callback to run for each child.
 * @returns The flattened result of mapping over the children.
 *
 * @example
 * // Usage example:
 * const result = mapChildrenFlat(children, (child, index) => {
 *   // Your mapping logic here
 *   return modifiedChild;
 * });
 */
const mapChildrenFlat = <T,>(element: React.ReactNode | ((arg: boolean) => React.ReactNode), fn: (child: React.ReactNode, index: number) => T) => {
    if (typeof element === 'function') {
        return element(false);
    }

    const mappedChildren = React.Children.map(element, fn);

    if (Array.isArray(mappedChildren) && mappedChildren.length === 1) {
        return mappedChildren.at(0);
    }

    return mappedChildren;
};

export default mapChildrenFlat;

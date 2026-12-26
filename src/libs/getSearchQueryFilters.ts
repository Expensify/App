/** Keeps parsed clauses in their original order so repeated filters retain their meaning. */
import type {ASTNode, QueryFilter, QueryFilters, SearchQueryJSON} from '@components/Search/types';

import CONST from '@src/CONST';

const SYNTAX_FILTER_KEY_VALUES = Object.values(CONST.SEARCH.SYNTAX_FILTER_KEYS);

function getSearchQueryFilters(queryJSON: SearchQueryJSON) {
    const filters: QueryFilters = [];

    function traverse(node: ASTNode) {
        if (!node.operator) {
            return;
        }

        if (typeof node.left === 'object' && node.left) {
            traverse(node.left);
        }

        if (typeof node.right === 'object' && node.right && !Array.isArray(node.right)) {
            traverse(node.right);
        }

        if (typeof node.left !== 'string') {
            return;
        }

        const nodeKey = node.left;

        if (!SYNTAX_FILTER_KEY_VALUES.includes(nodeKey) && !nodeKey.startsWith(CONST.SEARCH.REPORT_FIELD.GLOBAL_PREFIX)) {
            return;
        }

        const filterArray: QueryFilter[] = [];
        if (!Array.isArray(node.right)) {
            if (typeof node.right !== 'string' && typeof node.right !== 'number') {
                return;
            }
            filterArray.push({
                operator: node.operator,
                value: node.right,
            });
        } else {
            for (const element of node.right) {
                filterArray.push({
                    operator: node.operator,
                    value: element,
                });
            }
        }
        filters.push({key: nodeKey, filters: filterArray});
    }

    if (queryJSON.filters) {
        traverse(queryJSON.filters);
    }

    return filters;
}

export default getSearchQueryFilters;

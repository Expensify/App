// Swiping between tabs is a touch gesture of the native apps, so on web the page only renders its own results.
import type {SearchTabSwipeAreaProps} from './types';

function SearchTabSwipeArea({renderResults}: SearchTabSwipeAreaProps) {
    return renderResults({isCovered: false});
}

export default SearchTabSwipeArea;

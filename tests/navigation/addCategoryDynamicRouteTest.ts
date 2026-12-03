import {DYNAMIC_ROUTES} from '@src/ROUTES';
import SCREENS from '@src/SCREENS';

describe('Add category dynamic route', () => {
    it.each([SCREENS.REPORT, SCREENS.RIGHT_MODAL.SEARCH_REPORT, SCREENS.RIGHT_MODAL.EXPENSE_REPORT, SCREENS.RIGHT_MODAL.SEARCH_MONEY_REQUEST_REPORT])(
        'can be opened from the expense view on %s',
        (expenseViewScreen) => {
            // Given a saved expense, whose category list is anchored to its row on the expense view and has an add button
            // When reading which screens may open the add-category page
            // Then each screen that shows the expense view is allowed, so the add button doesn't land on Not Found
            expect(DYNAMIC_ROUTES.MONEY_REQUEST_STEP_CATEGORY_CREATE.entryScreens).toContain(expenseViewScreen);
        },
    );
});

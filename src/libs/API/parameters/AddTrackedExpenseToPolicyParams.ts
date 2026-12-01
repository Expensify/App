import type CategorizeTrackedExpenseParams from './CategorizeTrackedExpenseParams';

// AddTrackedExpenseToPolicy is a backend alias of CategorizeTrackedExpense, so they share parameters.
type AddTrackedExpenseToPolicyParams = CategorizeTrackedExpenseParams & {
    reimbursable?: boolean;
    distance?: number;
    shouldDeferAutoSubmit?: boolean;
};

export default AddTrackedExpenseToPolicyParams;

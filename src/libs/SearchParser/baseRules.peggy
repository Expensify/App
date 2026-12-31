// This file includes basic grammar rules that are used in both search parsers.
// It is not a complete grammar.
// Its main purpose is to remove duplicated rules and ensure similar behaviour in parsers.
//
// operator: rule to match pre-defined search syntax operators, e.g. !=, >, etc.
// quotedString: rule to match a quoted string pattern, e.g. "this is a quoted string".
// alphanumeric: rule to match unquoted alphanumeric characters, e.g. a-z, 0-9, _, @, etc.
// logicalAnd: rule to match whitespace and return it as a logical 'and' operator.
// whitespace: rule to match whitespaces.

// Per-parse initializer
{ 
  let nameOperator = false;
  let expectingNestedQuote = false;
  let isColumnsContext = false;
  let isExpenseTypeContext = false;
  let isStatusContext = false;
}

// rules to match re-defined search syntax keys.
date = "date"i { return "date"; }
amount = "amount"i { return "amount"; }
merchant = "merchant"i { return "merchant"; }
description = "description"i { return "description"; }
reportID = ("reportid"i / "report-id"i) { return "reportID"; }
transactionID = ("transactionid"i / "transaction-id"i) { return "transactionID"; }
keyword = "keyword"i { return "keyword"; }
in = "in"i { return "in"; }
currency = "currency"i { return "currency"; }
groupCurrency
  = "groupCurrency"
  / "group-currency"i { return "groupCurrency"; }
tag = "tag"i { return "tag"; }
tagLevel = "tagLevel"i / "tag-level"i { return "tagLevel"; }
tagParent = "tagParent"i / "tag-parent"i { return "tagParent"; }
excludedViolations = ("excludedViolations"i / "excluded-violations"i) { return "excludedViolations"; }
category = "category"i { return "category"; }
vendor = "vendor"i { return "vendor"; }
to = "to"i { return "to"; }
exporter = "exporter"i { return "exporter"; }
payer = "payer"i { return "payer"; }
paidBy
  = "paidBy"
  / "paid-by"i { return "paidBy"; }
taxRate
  = "taxRate"i
  / "tax-rate"i { return "taxRate"; }
cardID
  = "cardID"
  / "card"i { return "cardID"; }
bankAccount
  = "bankAccount"
  / "bank-account"i { return "bankAccount"; }
from = "from"i { return "from"; }
attendee = "attendee"i {return "attendee"}
expenseType
  = ("expenseType" / "expense-type"i) {
    isExpenseTypeContext = true;
    return "expenseType";
  }
receiptType
  = "receiptType"
  / "receipt-type"i { return "receiptType"; }
violationName
  = "violationName"
  / "violation"i { return "violationName"; }
transactionStatus
  = "transactionStatus"
  / "transaction-status"i { return "transactionStatus"; }
travelType
  = "travelType"
  / "travel-type"i { return "travelType"; }
travelPlatform
  = "travelPlatform"
  / "travel-platform"i { return "travelPlatform"; }
withdrawalType
  = "withdrawalType"
  / "withdrawal-type"i { return "withdrawalType"; }
withdrawalStatus
  = "withdrawalStatus"
  / "withdrawal-status"i { return "withdrawalStatus"; }
paidStatus
  = "paidStatus"
  / "paid-status"i { return "paidStatus"; }
approvalChange
  = "approvalChange"i { return "approvalChange"; }
  / "approval-change"i { return "approvalChange"; }
approvalType
  = "approvalType"i { return "approvalType"; }
  / "approval-type"i { return "approvalType"; }
withdrawalID
  = "withdrawalID"i
  / "withdrawal-id"i { return "withdrawalID"; }
billable = "billable"i { return "billable"; }
declined = "declined"i { return "declined"; }
declinedUnresolved = "declinedUnresolved"i { return "declinedUnresolved"; }
held = "held"i { return "held"; }
reimbursable = "reimbursable"i { return "reimbursable"; }
type = "type"i { return "type"; }
status = "status"i {
  isStatusContext = true;
  return "status";
}
sortBy
  = "sortBy"
  / "sort-by"i { return "sortBy"; }
sortOrder
  = "sortOrder"
  / "sort-order"i { return "sortOrder"; }
policyID
  = "policyID"
  / "workspace"i { return "policyID"; }
submitted = "submitted"i { return "submitted"; }
approved = "approved"i { return "approved"; }
anyApproval
  = "anyApproval"i { return "anyApproval"; }
  / "any-approval"i { return "anyApproval"; }
anySubmission
  = "anySubmission"i { return "anySubmission"; }
  / "any-submission"i { return "anySubmission"; }
paid = "paid"i { return "paid"; }
exported = "exported"i { return "exported"; }
exportFailed
  = "exportFailed"i { return "exportFailed"; }
  / "export-failed"i { return "exportFailed"; }
posted = "posted"i { return "posted"; }
withdrawn = "withdrawn"i { return "withdrawn"; }
workflowStage = "workflowStage"i / "workflow-stage"i { return "workflowStage"; }
groupBy = "groupBy"i / "group-by"i { return "groupBy"; }
limit = "limit"i { return "limit"; }
feed = "feed"i { return "feed"; }
title = "title"i { return "title"; }
submitterUserID = "submitterUserID"i / "submitter-user-id"i { return "submitterUserID"; }
submitterPayrollID = "submitterPayrollID"i / "submitter-payroll-id"i { return "submitterPayrollID"; }
orderDealNumbers = "orderDealNumbers"i / "order-deal-numbers"i { return "orderDealNumbers"; }
approver = "approver"i { return "approver"; }
assignee = "assignee"i { return "assignee"; }
createdBy = "createdBy"i  / "created-by"i { return "createdBy"; }
action = "action"i { return "action"; }
total = "total"i {return "total"; }
has = "has"i {return "has"; }
is = "is"i {return "is"; }
convertedAmount = ("convertedAmount"i / "converted-amount"i) {return "convertedAmount"}
purchaseAmount = "purchaseAmount"i / "purchase-amount"i {return "purchaseAmount"}
purchaseCurrency = "purchaseCurrency"i / "purchase-currency"i {return "purchaseCurrency"}
amountDebited = "amountDebited"i / "amount-debited"i {return "amountDebited"}
amountReimbursed = "amountReimbursed"i / "amount-reimbursed"i {return "amountReimbursed"}
columns = "columns"i {
  isColumnsContext = true;
  return "columns";
}
view = "view"i {return "view"}
compare = "compare"i {return "compare"}

// Value transformation rules
values
  = &{ return isColumnsContext; } columnsValues
  / &{ return isExpenseTypeContext; } perDiem
  / &{ return isStatusContext; } draft

columnsValues
  = originalAmount
  / convertedAmountColumn
  / taxRateValue
  / taxAmount
  / policyName
  / taxCode
  / categoryGLCode
  / tagGLCode
  / withdrawalId
  / bankAccountColumn
  / reportId
  / base62ReportId
  / transactionId
  / exportedToColumnValue
  / exportFailedColumnValue
  / exchangeRate
  / reimbursableTotal
  / nonReimbursableTotal
  / groupFrom
  / groupExpenses
  / groupTotal
  / groupCard
  / groupFeed
  / groupBankAccount
  / groupWithdrawn
  / groupWithdrawalId
  / groupWithdrawalStatus
  / groupAmountDebited
  / groupAmountReimbursed
  / amountDebitedColumn
  / amountReimbursedColumn
  / groupCategory
  / groupTag
  / groupMerchant
  / groupDay
  / groupMonth
  / groupWeek
  / groupYear
  / groupQuarter
  / groupApprover
  / groupViolation

perDiem                 = "per-diem"i &wordBoundary                 { return "perDiem"; }
draft                  = ("drafts"i / "draft"i) &wordBoundary       { return "drafts"; }
originalAmount          = "purchase-amount"i &wordBoundary          { return "originalamount"; }
convertedAmountColumn   = "converted-amount"i &wordBoundary         { return "convertedAmount"; }
taxAmount               = "tax"i &wordBoundary                      { return "taxAmount"; }
taxRateValue            = "tax-rate"i &wordBoundary                 { return "taxrate"; }
policyName              = "policy-name"i &wordBoundary              { return "policyname"; }
taxCode                 = "tax-code"i &wordBoundary                 { return "taxCode"; }
categoryGLCode          = "category-gl-code"i &wordBoundary         { return "categoryGLCode"; }
tagGLCode               = "tag-gl-code"i &wordBoundary              { return "tagGLCode"; }
withdrawalId            = "withdrawal-id"i &wordBoundary            { return "withdrawalID"; }
bankAccountColumn       = "bank-account"i &wordBoundary             { return "bankAccount"; }
reportId                = "long-report-id"i &wordBoundary           { return "reportID"; }
base62ReportId          = "report-id"i &wordBoundary                { return "base62ReportID"; }
exportedToTemplate
  = "exportedToTemplate"i &exportedToKeyEnd { return "exportedToTemplate"; }
  / "exported-to-template"i &exportedToKeyEnd { return "exportedToTemplate"; }
transactionId           = "transaction-id"i &wordBoundary           { return "transactionID"; }
exportedToColumnValue   = "exported-to"i &wordBoundary              { return "exportedto"; }
exportFailedColumnValue = "export-failed"i &wordBoundary            { return "exportFailed"; }
exportedToKeyEnd = wordBoundary / _ (":" / "=" / "!=")
exportedTo
  = "exportedTo"i &exportedToKeyEnd { return "exportedTo"; }
  / "exported-to"i &exportedToKeyEnd { return "exportedTo"; }
exchangeRate            = "exchange-rate"i &wordBoundary            { return "exchangeRate"; }
reimbursableTotal       = "reimbursable-total"i &wordBoundary       { return "reimbursableTotal"; }
nonReimbursableTotal    = "non-reimbursable-total"i &wordBoundary   { return "nonReimbursableTotal"; }
groupFrom               = "group-from"i &wordBoundary               { return "groupFrom"; }
groupExpenses           = "group-expenses"i &wordBoundary           { return "groupExpenses"; }
groupTotal              = "group-total"i &wordBoundary              { return "groupTotal"; }
groupCard               = "group-card"i &wordBoundary               { return "groupCard"; }
groupFeed               = "group-feed"i &wordBoundary               { return "groupFeed"; }
groupBankAccount        = "group-bank-account"i &wordBoundary       { return "groupBankAccount"; }
groupWithdrawn          = "group-withdrawn"i &wordBoundary          { return "groupWithdrawn"; }
groupWithdrawalId       = "group-withdrawal-id"i &wordBoundary      { return "groupWithdrawalID"; }
groupWithdrawalStatus   = "group-withdrawal-status"i &wordBoundary  { return "groupWithdrawalStatus"; }
groupAmountDebited      = "group-amount-debited"i &wordBoundary     { return "groupAmountDebited"; }
groupAmountReimbursed   = "group-amount-reimbursed"i &wordBoundary  { return "groupAmountReimbursed"; }
amountDebitedColumn     = "amount-debited"i &wordBoundary           { return "amountDebited"; }
amountReimbursedColumn  = "amount-reimbursed"i &wordBoundary        { return "amountReimbursed"; }
groupCategory           = "group-category"i &wordBoundary          { return "groupCategory"; }
groupTag                = "group-tag"i &wordBoundary               { return "groupTag"; }
groupMerchant           = "group-merchant"i &wordBoundary          { return "groupMerchant"; }
groupDay                = "group-day"i &wordBoundary               { return "groupday"; }
groupMonth              = "group-month"i &wordBoundary              { return "groupmonth"; }
groupWeek               = "group-week"i &wordBoundary               { return "groupweek"; }
groupYear               = "group-year"i &wordBoundary               { return "groupyear"; }
groupQuarter            = "group-quarter"i &wordBoundary            { return "groupquarter"; }
groupApprover           = "group-approver"i &wordBoundary           { return "groupApprover"; }
groupViolation          = "group-violation"i &wordBoundary          { return "groupViolation"; }


operator "operator"
  = "*:" { return "contains"; }
  / (":" / "=") { return "eq"; }
  / "!=" { return "neq"; }
  / ">=" { return "gte"; }
  / ">" { return "gt"; }
  / "<=" { return "lte"; }
  / "<" { return "lt"; }

filterOperator
  = o:operator {
      if (nameOperator) {
        expectingNestedQuote = (o === "eq" || o === "contains");
      }
      isColumnsContext = false;
      return o;
  }

// A backslash only escapes the characters the grammar would otherwise consume. Anything else keeps the backslash
// as a literal, so values already persisted in saved searches and shared URLs still parse the way they used to.
escapedChar = "\\" c:[,"”“\\] { return c; }

alphanumeric "word" = chars:(escapedChar / [^ ,\t\n\r\xA0])+ { return chars.join("").trim(); } //handle no-breaking space

logicalAnd = _ {
  isColumnsContext = false;
  isExpenseTypeContext = false;
  isStatusContext = false;
  return "and";
}

_ "whitespace" = [ \t\r\n\xA0]* //handle no-breaking space

// Base quotedString rule (conditional, based on parser state)
quotedString
  = &{ return expectingNestedQuote; } nestedQuotedString
  / simpleQuotedString

simpleQuotedString "quote"
  = start:[^ ,"”“\t\n\r\xA0]* ("“" / "\"" / "”") inner:(escapedChar / [^"”“\r\n])* ("“" / "\"" / "”") end:[^ ,\t\n\r\xA0]* { //handle no-breaking space
      return [...start, '"', ...inner, '"', ...end].join("");
    }

nestedQuotedString "quote"
  = start:[^ ,"”“\t\n\r\xA0]* ("“" / "\"" / "”")    // Opening quote
    inner:(escapedChar
    / [^"”“\r\n]
    / (!closingQuote "“" {return "“"}) / (!closingQuote "”" {return "”"}) / (!closingQuote "\"" {return "\""} )
    )*                                              // Allow anything inside, but exclude true closing quotes
    end:closingQuote                                // Detect the actual closing quote
{
    return [...start, '"', ...inner, '"'].join("");
}

closingQuote
  = ("“" / "\"" / "”") &validClosingCondition       // A quote that is followed by a valid closing pattern

validClosingCondition
  = [ \t\n\r\xA0a-zA-Z0-9]* [a-zA-Z0-9]* [ \t\n\r\xA0]* operator  // Case 1: Followed by WORD + OPERATOR (new key-value pair)
  / [ \t\n\r\xA0a-zA-Z]* !operator !.  // Case 2: Followed by any number of spaces, or words, with no operator, and then an END OF INPUT.
  / [,] // Case 3: Followed by a comma

wordBoundary
  = [ \t\n\r\xA0,]  // whitespace or comma
  / !.              // or end of input

// Spend footer display selections. Root keys, not filters: they change what the footer shows, never which rows match.
footerCount = ("footerCount"i / "footer-count"i) { return "footerCount"; }
footerCurrency = ("footerCurrency"i / "footer-currency"i) { return "footerCurrency"; }
footerTotal = ("footerTotal"i / "footer-total"i) { return "footerTotal"; }

leftPinnedColumns = ("leftPinnedColumns"i / "left-pinned-columns"i) {
  isColumnsContext = true;
  return "leftPinnedColumns";
}
rightPinnedColumns = ("rightPinnedColumns"i / "right-pinned-columns"i) {
  isColumnsContext = true;
  return "rightPinnedColumns";
}

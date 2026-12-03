import type {
  AccountDetailsResponse,
  CreateAccountPayload,
  CreateAccountResponse,
} from "@/types/AccountTyes";
import type { UserDetailsResponse } from "@/types/store";
import type {
  BudgetPayload,
  BudgetRecord,
  BudgetResponse,
} from "@/types/BudgetTypes";
import type {
  AccountTransaction,
  TransactionFilters,
  TransactionPayload,
  TransactionRecord,
  TransactionResponse,
} from "@/types/TransactionTypes";
import type {
  CategoryBudget,
  CategoryBudgetListResponse,
  CategoryBudgetResponse,
  CreateCategoryBudgetRequest,
  UpdateCategoryRequest,
  SetMonthlyBudgetRequest,
  UpdateMonthlyBudgetRequest,
  MonthlyBudgetResponse,
} from "@/types/CategoryBudgetTypes";
import { customApiCall } from "./service";

export async function getUserData() {
  const response = await customApiCall<unknown>("/api/App/user/Details", "GET", {
    withCredentials: true,
  });
  if (!isUserDetailsResponse(response)) {
    throw new Error("Invalid user profile response");
  }
  return response;
}

export interface UserProfileUpdate {
  firstName: string;
  lastName: string;
  dob: string;
}

export async function updateUserData(body: UserProfileUpdate) {
  const response = await customApiCall<unknown>(
    "/api/App/user/Details",
    "PUT",
    { body, withCredentials: true }
  );
  if (!isUserDetailsResponse(response)) {
    throw new Error("Invalid user profile response");
  }
  if (response.error || !response.data) {
    throw new Error(response.message || "Could not save your profile");
  }
  return response;
}

export async function getAccountdata() {
  return customApiCall<AccountDetailsResponse>(
    "/api/App/account/Details_by_userId",
    "GET",
    {
      withCredentials: true,
    }
  );
}

export async function getTransactionHistory() {
  const response = await customApiCall<unknown>(
    "/api/App/transaction/history",
    "GET",
    { withCredentials: true }
  );

  if (!Array.isArray(response) || !response.every(isAccountTransaction)) {
    throw new Error("Invalid transaction history response");
  }

  return response;
}

export async function getTransactions(filters: TransactionFilters = {}) {
  const search = new URLSearchParams();
  if (filters.startDate) search.set("startDate", filters.startDate);
  if (filters.endDate) search.set("endDate", filters.endDate);
  if (filters.accountId !== undefined) search.set("accountId", String(filters.accountId));
  if (filters.categoryId !== undefined) search.set("categoryId", String(filters.categoryId));
  const query = search.size > 0 ? `?${search.toString()}` : "";
  const response = await customApiCall<unknown>(`/api/App/transaction${query}`, "GET", {
    withCredentials: true,
  });
  if (!Array.isArray(response)) {
    throw new Error("Invalid transactions response");
  }
  return response as TransactionRecord[];
}

export async function createTransaction(body: TransactionPayload) {
  return customApiCall<TransactionResponse<TransactionRecord>>(
    "/api/App/transaction",
    "POST",
    { body, withCredentials: true }
  );
}

export async function updateTransaction(id: number, body: TransactionPayload) {
  return customApiCall<TransactionResponse<TransactionRecord>>(
    `/api/App/transaction/${id}`,
    "PUT",
    { body, withCredentials: true }
  );
}

export async function deleteTransaction(id: number) {
  return customApiCall<TransactionResponse<boolean>>(
    `/api/App/transaction/${id}`,
    "DELETE",
    { withCredentials: true }
  );
}

export async function getBudgets(year?: number, month?: number) {
  const search = new URLSearchParams();
  if (year !== undefined && month !== undefined) {
    search.set("year", String(year));
    search.set("month", String(month));
  }
  const query = search.size > 0 ? `?${search.toString()}` : "";
  const response = await customApiCall<unknown>(`/api/App/budget${query}`, "GET", {
    withCredentials: true,
  });
  if (!Array.isArray(response)) {
    throw new Error("Invalid budgets response");
  }
  return response as BudgetRecord[];
}

export async function createBudget(body: BudgetPayload) {
  return customApiCall<BudgetResponse<BudgetRecord>>(
    "/api/App/budget",
    "POST",
    { body, withCredentials: true }
  );
}

export async function updateBudget(id: string, body: BudgetPayload) {
  return customApiCall<BudgetResponse<BudgetRecord>>(
    `/api/App/budget/${id}`,
    "PUT",
    { body, withCredentials: true }
  );
}

export async function deleteBudget(id: string) {
  return customApiCall<BudgetResponse<boolean>>(
    `/api/App/budget/${id}`,
    "DELETE",
    { withCredentials: true }
  );
}

export async function createAccount(body: CreateAccountPayload) {
  return customApiCall<CreateAccountResponse>("/api/App/account/create_account", "POST", {
    body,
    withCredentials: true,
  });
}

export interface CreateCategoryPayload {
  name: string;
  type: string;
  icon: string;
  color: string;
}

export async function createCategory(body: CreateCategoryPayload) {
  return customApiCall("/api/App/category/create_category", "POST", {
    body,
    withCredentials: true,
  });
}

export interface UpdateCategoryPayload {
  id: number;
  name: string;
  type: string;
  icon: string;
  color: string;
}

export async function updateCategory(body: UpdateCategoryPayload) {
  return customApiCall("/api/App/category/update_category", "PUT", {
    body,
    withCredentials: true,
  });
}

export async function deleteCategory(id: number) {
  return customApiCall(`/api/App/category/delete_category/${id}`, "DELETE", {
    withCredentials: true,
  });
}

export interface Category {
  id: string;
  name: string;
  type: string;
  icon?: string;
  color?: string;
  budgetId?: string | null;
}

export interface GetCategoriesResponse {
  message: string;
  error: boolean;
  data: Category[];
}

export async function getCategories() {
  return customApiCall<GetCategoriesResponse>("/api/App/category/get_category", "GET", {
    withCredentials: true,
  });
}

// =============================================================================
// Unified Category-Budget API (New)
// =============================================================================

/**
 * Get all categories with their embedded budgets
 * @param year Optional year filter
 * @param month Optional month filter
 */
export async function getCategoriesWithBudgets(
  year?: number,
  month?: number
): Promise<CategoryBudget[]> {
  const search = new URLSearchParams();
  if (year !== undefined) {
    search.set("year", String(year));
  }
  if (month !== undefined) {
    search.set("month", String(month));
  }
  const query = search.size > 0 ? `?${search.toString()}` : "";
  const response = await customApiCall<CategoryBudgetListResponse>(
    `/api/App/category-budget/categories${query}`,
    "GET",
    { withCredentials: true }
  );
  if (response.error || !response.data) {
    throw new Error(response.message || "Failed to fetch categories with budgets");
  }
  return response.data;
}

/**
 * Create a new category with an optional initial budget
 */
export async function createCategoryWithBudget(
  payload: CreateCategoryBudgetRequest
): Promise<CategoryBudget> {
  const response = await customApiCall<CategoryBudgetResponse>(
    "/api/App/category-budget/categories",
    "POST",
    { body: payload, withCredentials: true }
  );
  if (response.error || !response.data) {
    throw new Error(response.message || "Failed to create category with budget");
  }
  return response.data;
}

/**
 * Update a category and/or its budget
 * @param id Category ID
 * @param payload Update payload
 */
export async function updateCategoryBudget(
  id: number,
  payload: UpdateCategoryRequest
): Promise<CategoryBudget> {
  const response = await customApiCall<CategoryBudgetResponse>(
    `/api/App/category-budget/categories/${id}`,
    "PUT",
    { body: payload, withCredentials: true }
  );
  if (response.error || !response.data) {
    throw new Error(response.message || "Failed to update category");
  }
  return response.data;
}

/**
 * Delete a category and all its budgets
 * @param id Category ID
 */
export async function deleteCategoryBudget(id: number): Promise<boolean> {
  const response = await customApiCall<CategoryBudgetResponse>(
    `/api/App/category-budget/categories/${id}`,
    "DELETE",
    { withCredentials: true }
  );
  if (response.error) {
    throw new Error(response.message || "Failed to delete category");
  }
  return true;
}

/**
 * Set a monthly budget for a category (creates or updates)
 */
export async function setMonthlyBudget(
  payload: SetMonthlyBudgetRequest
): Promise<MonthlyBudgetResponse> {
  const response = await customApiCall<MonthlyBudgetResponse>(
    "/api/App/category-budget/budgets",
    "POST",
    { body: payload, withCredentials: true }
  );
  if (response.error) {
    throw new Error(response.message || "Failed to set monthly budget");
  }
  return response;
}

/**
 * Update a monthly budget
 * @param id Budget ID
 * @param payload Update payload
 */
export async function updateMonthlyBudget(
  id: string,
  payload: UpdateMonthlyBudgetRequest
): Promise<MonthlyBudgetResponse> {
  const response = await customApiCall<MonthlyBudgetResponse>(
    `/api/App/category-budget/budgets/${id}`,
    "PUT",
    { body: payload, withCredentials: true }
  );
  if (response.error) {
    throw new Error(response.message || "Failed to update monthly budget");
  }
  return response;
}

/**
 * Delete a monthly budget
 * @param id Budget ID
 */
export async function deleteMonthlyBudget(id: string): Promise<boolean> {
  const response = await customApiCall<MonthlyBudgetResponse>(
    `/api/App/category-budget/budgets/${id}`,
    "DELETE",
    { withCredentials: true }
  );
  if (response.error) {
    throw new Error(response.message || "Failed to delete monthly budget");
  }
  return true;
}

function isAccountTransaction(value: unknown): value is AccountTransaction {
  if (typeof value !== "object" || value === null) return false;
  const transaction = value as Record<string, unknown>;
  return (
    isNullableNumber(transaction.id) &&
    isNullableNumber(transaction.accountId) &&
    isNullableNumber(transaction.amount) &&
    (transaction.debitCredit === null ||
      typeof transaction.debitCredit === "string") &&
    (transaction.created === null || typeof transaction.created === "string") &&
    isNullableNumber(transaction.accountBalance)
  );
}

function isNullableNumber(value: unknown): value is number | null {
  return value === null || (typeof value === "number" && Number.isFinite(value));
}

function isUserDetailsResponse(value: unknown): value is UserDetailsResponse {
  if (typeof value !== "object" || value === null) return false;
  const response = value as Record<string, unknown>;
  if (
    typeof response.error !== "boolean" ||
    (response.message !== null && typeof response.message !== "string")
  ) {
    return false;
  }
  if (response.data === null) return true;
  if (typeof response.data !== "object") return false;

  const user = response.data as Record<string, unknown>;
  return (
    (user.id === null || typeof user.id === "string" || typeof user.id === "number") &&
    isNullableString(user.firstName) &&
    isNullableString(user.lastName) &&
    isNullableString(user.dob) &&
    (user.email === undefined || isNullableString(user.email))
  );
}

function isNullableString(value: unknown): value is string | null {
  return value === null || typeof value === "string";
}




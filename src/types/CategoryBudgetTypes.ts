export interface CategoryBudget {
  id: string;
  userId: string;
  name: string;
  type: 'INCOME' | 'EXPENSE';
  icon: string;
  color: string;
  defaultBudgetAmount?: number;
  budgets: MonthlyBudget[];
  budgetUtilization?: BudgetUtilization;
}

export interface MonthlyBudget {
  id: string;
  categoryId: number;
  year: number;
  month: number;
  amount: number;
  spent: number;
  remaining: number;
  isActive: boolean;
  utilizationPercentage: number;
}

export interface BudgetUtilization {
  totalBudgeted: number;
  totalSpent: number;
  averageUtilization: number;
}

export interface CreateCategoryBudgetRequest {
  name: string;
  type: 'INCOME' | 'EXPENSE';
  icon: string;
  color: string;
  defaultBudgetAmount?: number;
  initialBudget?: {
    year: number;
    month: number;
    amount: number;
  };
}

export interface CategoryBudgetResponse {
  message: string;
  error: boolean;
  data?: CategoryBudget;
}

export interface SetMonthlyBudgetRequest {
  categoryId: number;
  year: number;
  month: number;
  amount: number;
}

export interface UpdateCategoryRequest {
  name?: string;
  type?: 'INCOME' | 'EXPENSE';
  icon?: string;
  color?: string;
  defaultBudgetAmount?: number;
}

export interface UpdateMonthlyBudgetRequest {
  categoryId: number;
  year: number;
  month: number;
  amount: number;
  isActive?: boolean;
}

export interface CategoryBudgetListResponse {
  message: string;
  error: boolean;
  data?: CategoryBudget[];
}

export interface MonthlyBudgetResponse {
  message: string;
  error: boolean;
  data?: MonthlyBudget;
}

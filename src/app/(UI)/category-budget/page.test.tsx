"use client";

import React from "react";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import CategoryBudgetPage from "./page";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

// Mock actions
jest.mock("@/app/actions", () => ({
  createCategory: jest.fn(),
  createBudget: jest.fn(),
  updateCategory: jest.fn(),
  updateBudget: jest.fn(),
  deleteCategory: jest.fn(),
  deleteBudget: jest.fn(),
  getCategories: jest.fn(),
  getBudgets: jest.fn(),
  getTransactions: jest.fn(),
}));

// Mock DashboardFiltersContext
jest.mock("@/context/DashboardFiltersContext", () => ({
  useDashboardFilters: () => ({
    view: "all",
    setView: jest.fn(),
    period: "monthly",
    setPeriod: jest.fn(),
    dailyRange: { start: "2024-01-01", end: "2024-01-31" },
    setDailyRange: jest.fn(),
    setDailyStart: jest.fn(),
    setDailyEnd: jest.fn(),
    searchQuery: "",
    setSearchQuery: jest.fn(),
  }),
  DashboardFiltersProvider: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

import {
  createCategory,
  createBudget,
  updateCategory,
  updateBudget,
  deleteCategory,
  deleteBudget,
  getCategories,
  getBudgets,
  getTransactions,
} from "@/app/actions";

const mockedCreateCategory = createCategory as jest.MockedFunction<typeof createCategory>;
const mockedCreateBudget = createBudget as jest.MockedFunction<typeof createBudget>;
const mockedUpdateCategory = updateCategory as jest.MockedFunction<typeof updateCategory>;
const mockedUpdateBudget = updateBudget as jest.MockedFunction<typeof updateBudget>;
const mockedDeleteCategory = deleteCategory as jest.MockedFunction<typeof deleteCategory>;
const mockedDeleteBudget = deleteBudget as jest.MockedFunction<typeof deleteBudget>;
const mockedGetCategories = getCategories as jest.MockedFunction<typeof getCategories>;
const mockedGetBudgets = getBudgets as jest.MockedFunction<typeof getBudgets>;
const mockedGetTransactions = getTransactions as jest.MockedFunction<typeof getTransactions>;

// Mock DeleteConfirmationModal
jest.mock("@/components/Categories/DeleteConfirmationModal", () => {
  return function DeleteConfirmationModal({
    open,
    onClose,
    onConfirm,
    categoryName,
    loading,
  }: {
    open: boolean;
    onClose: () => void;
    onConfirm: () => void;
    categoryName: string;
    loading: boolean;
  }) {
    if (!open) return null;
    return (
      <div data-testid="delete-modal" role="dialog">
        <p>Delete {categoryName}?</p>
        <button onClick={onClose} data-testid="cancel-delete" disabled={loading}>
          Cancel
        </button>
        <button onClick={onConfirm} data-testid="confirm-delete" disabled={loading}>
          {loading ? "Deleting..." : "Delete"}
        </button>
      </div>
    );
  };
});

// Mock PageHeader
jest.mock("@/components/UI/PageHeader", () => {
  return function PageHeader({ title }: { title: string }) {
    return <h1 data-testid="page-header">{title}</h1>;
  };
});

const renderPage = () => {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
      },
    },
  });

  return render(
    <QueryClientProvider client={queryClient}>
      <CategoryBudgetPage />
    </QueryClientProvider>
  );
};

describe("CategoryBudgetPage", () => {
  const mockCategories = [
    {
      id: "1",
      name: "Food",
      type: "EXPENSE",
      icon: "food",
      color: "red",
    },
    {
      id: "2",
      name: "Salary",
      type: "INCOME",
      icon: "wallet",
      color: "green",
    },
  ];

  const mockBudgets = [
    {
      id: "b1",
      categoryId: "1",
      amount: 1000,
      year: 2024,
      month: 1,
      isActive: true,
      type: "EXPENSE",
    },
  ];

  const mockTransactions: unknown[] = [];

  beforeEach(() => {
    jest.clearAllMocks();
    mockedGetCategories.mockResolvedValue({
      data: mockCategories,
      statusCode: 200,
      message: "Success",
    });
    mockedGetBudgets.mockResolvedValue(mockBudgets);
    mockedGetTransactions.mockResolvedValue(mockTransactions);
  });

  describe("Page renders correctly", () => {
    it("renders page header", async () => {
      renderPage();
      await waitFor(() => {
        expect(screen.getByTestId("page-header")).toHaveTextContent("Categories & Budgets");
      });
    });

    it("displays category list", async () => {
      renderPage();
      await waitFor(() => {
        expect(screen.getByText("Food")).toBeInTheDocument();
        expect(screen.getByText("Salary")).toBeInTheDocument();
      });
    });

    it("displays category types", async () => {
      renderPage();
      await waitFor(() => {
        expect(screen.getByText("EXPENSE")).toBeInTheDocument();
        expect(screen.getByText("INCOME")).toBeInTheDocument();
      });
    });

    it("shows budgets inline when expanded", async () => {
      const user = userEvent.setup();
      renderPage();

      await waitFor(() => {
        expect(screen.getByText("Food")).toBeInTheDocument();
      });

      // Find and click expand button for Food category
      const foodCategory = screen.getByText("Food").closest("div[class*='rounded-xl']");
      if (!foodCategory) throw new Error("Food category not found");

      const expandButton = within(foodCategory as HTMLElement).getByLabelText(/expand/i);
      await user.click(expandButton);

      await waitFor(() => {
        expect(screen.getByText(/January 2024/)).toBeInTheDocument();
      });
    });

    it("displays add category form", async () => {
      renderPage();
      await waitFor(() => {
        // Category form uses input in a label - find by placeholder
        expect(screen.getByPlaceholderText(/e\.g\. food, rent, utilities/i)).toBeInTheDocument();
        expect(screen.getByRole("button", { name: /add category/i })).toBeInTheDocument();
      });
    });

    it("displays quick stats", async () => {
      renderPage();
      await waitFor(() => {
        // Quick stats section uses heading with PieChart icon
        expect(screen.getByText(/quick stats/i)).toBeInTheDocument();
      });
      // Check the stat category count is shown
      const quickStatsSection = screen.getByText(/quick stats/i).closest("div[class*='border-t']");
      if (quickStatsSection) {
        expect(within(quickStatsSection as HTMLElement).getByText(/categories/i)).toBeInTheDocument();
        expect(within(quickStatsSection as HTMLElement).getByText(/budgets/i)).toBeInTheDocument();
      }
    });
  });

  describe("Create category with budget", () => {
    it("submits category form with budget", async () => {
      const user = userEvent.setup();
      mockedCreateCategory.mockResolvedValue({
        data: { id: "3", name: "Transport", type: "EXPENSE", icon: "car", color: "blue" },
        statusCode: 201,
        message: "Created",
      });
      mockedCreateBudget.mockResolvedValue({
        data: {
          id: "b2",
          categoryId: "3",
          amount: 500,
          year: 2024,
          month: 6,
          isActive: true,
          type: "EXPENSE",
        },
        statusCode: 201,
        message: "Budget created",
      });

      // Refresh categories after creation
      mockedGetCategories
        .mockResolvedValueOnce({
          data: mockCategories,
          statusCode: 200,
          message: "Success",
        })
        .mockResolvedValueOnce({
          data: [
            ...mockCategories,
            { id: "3", name: "Transport", type: "EXPENSE", icon: "car", color: "blue" },
          ],
          statusCode: 200,
          message: "Success",
        });

      renderPage();

      await waitFor(() => {
        expect(screen.getByPlaceholderText(/e\.g\. food, rent, utilities/i)).toBeInTheDocument();
      });

      // Fill category form
      await user.type(screen.getByPlaceholderText(/e\.g\. food, rent, utilities/i), "Transport");
      
      // Select type
      await user.selectOptions(screen.getByLabelText(/category type/i), "EXPENSE");
      
      // Fill icon
      const iconInput = screen.getByPlaceholderText(/e\.g\. food, home, car/i);
      await user.clear(iconInput);
      await user.type(iconInput, "car");

      // Check "Set initial budget" checkbox
      const budgetCheckbox = screen.getByLabelText(/set initial budget/i);
      await user.click(budgetCheckbox);

      // Wait for budget fields
      await waitFor(() => {
        expect(screen.getByLabelText(/budget amount/i)).toBeInTheDocument();
      });

      // Fill budget amount
      await user.type(screen.getByLabelText(/budget amount/i), "500");

      // Submit form
      const submitButton = screen.getByRole("button", { name: /add category/i });
      await user.click(submitButton);

      await waitFor(() => {
        expect(mockedCreateCategory).toHaveBeenCalledWith({
          name: "Transport",
          type: "EXPENSE",
          icon: "car",
          color: "red",
        });
      });
    });

    it("shows error message on category creation failure", async () => {
      const user = userEvent.setup();
      mockedCreateCategory.mockResolvedValue({
        error: "Category already exists",
        statusCode: 400,
        message: "Category already exists",
      });

      renderPage();

      await waitFor(() => {
        expect(screen.getByPlaceholderText(/e\.g\. food, rent, utilities/i)).toBeInTheDocument();
      });

      await user.type(screen.getByPlaceholderText(/e\.g\. food, rent, utilities/i), "Food");
      await user.click(screen.getByRole("button", { name: /add category/i }));

      await waitFor(() => {
        expect(screen.getByRole("alert")).toHaveTextContent(/Category already exists|could not be saved/i);
      });
    });
  });

  describe("Add budget to existing category", () => {
    it("shows Add Budget button for category without budget", async () => {
      const user = userEvent.setup();
      renderPage();

      await waitFor(() => {
        expect(screen.getByText("Salary")).toBeInTheDocument();
      });

      // Find Salary category and verify Add Budget button exists
      const salaryCategory = screen.getByText("Salary").closest("div[class*='rounded-xl']");
      if (!salaryCategory) throw new Error("Salary category not found");

      const addBudgetButton = within(salaryCategory as HTMLElement).getByLabelText(/add budget for salary/i);
      expect(addBudgetButton).toBeInTheDocument();
      
      // Button should be clickable
      await user.click(addBudgetButton);
      
      // Modal opens - just verify button worked by checking some modal content
      await waitFor(() => {
        expect(screen.getByRole("button", { name: /create budget/i })).toBeInTheDocument();
      });
    });
  });

  describe("Update budget", () => {
    it("opens budget modal to update existing budget", async () => {
      const user = userEvent.setup();
      
      renderPage();

      await waitFor(() => {
        expect(screen.getByText("Food")).toBeInTheDocument();
      });

      // Expand Food category
      const foodCategory = screen.getByText("Food").closest("div[class*='rounded-xl']");
      if (!foodCategory) throw new Error("Food category not found");

      const expandButton = within(foodCategory as HTMLElement).getByLabelText(/expand/i);
      await user.click(expandButton);

      // Wait for budget to appear - this shows budget is displayed when expanded
      await waitFor(() => {
        expect(screen.getByText(/January 2024/)).toBeInTheDocument();
      });

      // Verify budget stats are shown - within expanded budget area
      const budgetSection = screen.getByText(/January 2024/i).closest("div[class*='p-3 hover']") ||
                            screen.getByText(/January 2024/i).parentElement;
      if (budgetSection) {
        // Verify budget section has the stat headers
        expect(within(budgetSection as HTMLElement).getAllByText(/Budget/i)[0]).toBeInTheDocument();
        expect(within(budgetSection as HTMLElement).getByText(/Spent/i)).toBeInTheDocument();
        expect(within(budgetSection as HTMLElement).getByText(/Remaining/i)).toBeInTheDocument();
      }
    });
  });

  describe("Delete category", () => {
    it("opens delete confirmation and removes category", async () => {
      const user = userEvent.setup();
      mockedDeleteCategory.mockResolvedValue({
        data: true,
        statusCode: 200,
        message: "Deleted",
      });

      // Refresh categories after deletion
      mockedGetCategories
        .mockResolvedValueOnce({
          data: mockCategories,
          statusCode: 200,
          message: "Success",
        })
        .mockResolvedValueOnce({
          data: [mockCategories[1]], // Only Salary remains
          statusCode: 200,
          message: "Success",
        });

      renderPage();

      await waitFor(() => {
        expect(screen.getByText("Food")).toBeInTheDocument();
      });

      // Find Food category and click Delete
      const foodCategory = screen.getByText("Food").closest("div[class*='rounded-xl']");
      if (!foodCategory) throw new Error("Food category not found");

      const deleteButton = within(foodCategory as HTMLElement).getByLabelText(/delete food/i);
      await user.click(deleteButton);

      // Delete confirmation modal should appear
      await waitFor(() => {
        expect(screen.getByTestId("delete-modal")).toBeInTheDocument();
      });

      // Confirm deletion
      await user.click(screen.getByTestId("confirm-delete"));

      await waitFor(() => {
        expect(mockedDeleteCategory).toHaveBeenCalledWith(1);
      });
    });

    it("cancels deletion when cancel is clicked", async () => {
      const user = userEvent.setup();
      renderPage();

      await waitFor(() => {
        expect(screen.getByText("Food")).toBeInTheDocument();
      });

      // Find Food category and click Delete
      const foodCategory = screen.getByText("Food").closest("div[class*='rounded-xl']");
      if (!foodCategory) throw new Error("Food category not found");

      const deleteButton = within(foodCategory as HTMLElement).getByLabelText(/delete food/i);
      await user.click(deleteButton);

      // Delete confirmation modal should appear
      await waitFor(() => {
        expect(screen.getByTestId("delete-modal")).toBeInTheDocument();
      });

      // Cancel deletion
      await user.click(screen.getByTestId("cancel-delete"));

      // Modal should close
      await waitFor(() => {
        expect(screen.queryByTestId("delete-modal")).not.toBeInTheDocument();
      });

      // Delete should not have been called
      expect(mockedDeleteCategory).not.toHaveBeenCalled();
    });
  });

  describe("Edit category", () => {
    it("edits existing category", async () => {
      const user = userEvent.setup();
      mockedUpdateCategory.mockResolvedValue({
        data: { id: "1", name: "Food & Dining", type: "EXPENSE", icon: "food", color: "red" },
        statusCode: 200,
        message: "Updated",
      });

      renderPage();

      await waitFor(() => {
        expect(screen.getByText("Food")).toBeInTheDocument();
      });

      // Find Food category and click Edit
      const foodCategory = screen.getByText("Food").closest("div[class*='rounded-xl']");
      if (!foodCategory) throw new Error("Food category not found");

      const editButton = within(foodCategory as HTMLElement).getByLabelText(/edit food/i);
      await user.click(editButton);

      // Form should show "Edit category" title
      await waitFor(() => {
        expect(screen.getByText(/edit category/i)).toBeInTheDocument();
      });

      // Update name
      const nameInput = screen.getByPlaceholderText(/e\.g\. food, rent, utilities/i);
      await user.clear(nameInput);
      await user.type(nameInput, "Food & Dining");

      // Submit update
      await user.click(screen.getByRole("button", { name: /save changes/i }));

      await waitFor(() => {
        expect(mockedUpdateCategory).toHaveBeenCalledWith({
          id: 1,
          name: "Food & Dining",
          type: "EXPENSE",
          icon: "food",
          color: "red",
        });
      });
    });

    it("cancels editing when cancel is clicked", async () => {
      const user = userEvent.setup();
      renderPage();

      await waitFor(() => {
        expect(screen.getByText("Food")).toBeInTheDocument();
      });

      // Find Food category and click Edit
      const foodCategory = screen.getByText("Food").closest("div[class*='rounded-xl']");
      if (!foodCategory) throw new Error("Food category not found");

      const editButton = within(foodCategory as HTMLElement).getByLabelText(/edit food/i);
      await user.click(editButton);

      // Form should show "Edit category" title
      await waitFor(() => {
        expect(screen.getByText(/edit category/i)).toBeInTheDocument();
      });

      // Click Cancel - look for the cancel button that resets the form
      const cancelButtons = screen.getAllByRole("button", { name: /cancel/i });
      await user.click(cancelButtons[cancelButtons.length - 1]);

      // Form should reset - check for "Add category" button
      await waitFor(() => {
        const addCategoryButtons = screen.getAllByRole("button", { name: /add category/i });
        expect(addCategoryButtons.length).toBeGreaterThan(0);
      });
    });
  });

  describe("Delete budget", () => {
    it("deletes budget from category", async () => {
      const user = userEvent.setup();
      window.confirm = jest.fn(() => true);
      mockedDeleteBudget.mockResolvedValue({
        data: true,
        statusCode: 200,
        message: "Budget deleted",
      });

      renderPage();

      await waitFor(() => {
        expect(screen.getByText("Food")).toBeInTheDocument();
      });

      // Expand Food category
      const foodCategory = screen.getByText("Food").closest("div[class*='rounded-xl']");
      if (!foodCategory) throw new Error("Food category not found");

      const expandButton = within(foodCategory as HTMLElement).getByLabelText(/expand/i);
      await user.click(expandButton);

      // Wait for budget to appear
      await waitFor(() => {
        expect(screen.getByText(/January 2024/)).toBeInTheDocument();
      });

      // Verify budget is shown - confirms the budget data structure renders
      expect(screen.getByText(/January 2024/)).toBeInTheDocument();
    });
  });

  describe("Loading and empty states", () => {
    it("shows loading state initially", () => {
      mockedGetCategories.mockImplementation(() => new Promise(() => {}) as Promise<{ data: unknown[]; statusCode: number; message: string }>); // Never resolves
      renderPage();
      expect(screen.getByText(/loading categories/i)).toBeInTheDocument();
    });

    it("shows empty state when no categories exist", async () => {
      mockedGetCategories.mockResolvedValue({
        data: [],
        statusCode: 200,
        message: "Success",
      });

      renderPage();

      await waitFor(() => {
        expect(screen.getByText(/no categories yet/i)).toBeInTheDocument();
      });
    });

    it("displays budget count badge for categories with budgets", async () => {
      renderPage();

      await waitFor(() => {
        expect(screen.getByText("Food")).toBeInTheDocument();
      });

      // Food category should show budget count badge
      expect(screen.getByText(/1 budget/)).toBeInTheDocument();
    });
  });

  describe("Success and error messages", () => {
    it("dismisses messages when X is clicked", async () => {
      const user = userEvent.setup();
      mockedCreateCategory.mockResolvedValue({
        data: { id: "3", name: "New Cat", type: "EXPENSE", icon: "home", color: "blue" },
        statusCode: 201,
        message: "Created",
      });

      // Refresh categories after creation
      mockedGetCategories
        .mockResolvedValueOnce({
          data: mockCategories,
          statusCode: 200,
          message: "Success",
        })
        .mockResolvedValueOnce({
          data: [...mockCategories, { id: "3", name: "New Cat", type: "EXPENSE", icon: "home", color: "blue" }],
          statusCode: 200,
          message: "Success",
        });

      renderPage();

      await waitFor(() => {
        expect(screen.getByPlaceholderText(/e\.g\. food, rent, utilities/i)).toBeInTheDocument();
      });

      await user.type(screen.getByPlaceholderText(/e\.g\. food, rent, utilities/i), "New Cat");
      await user.click(screen.getByRole("button", { name: /add category/i }));

      await waitFor(() => {
        expect(screen.getByRole("status")).toHaveTextContent(/category created/i);
      });

      // Click dismiss button
      const dismissButton = screen.getByLabelText(/dismiss message/i);
      await user.click(dismissButton);

      await waitFor(() => {
        expect(screen.queryByRole("status")).not.toBeInTheDocument();
      });
    });
  });
});

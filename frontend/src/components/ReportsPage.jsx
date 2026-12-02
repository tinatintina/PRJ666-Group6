import { useEffect, useState } from "react";
import "./ReportsPage.css";
import { PageHeaderIcon } from "./NavIcon";
import BudgetHistory from "./BudgetHistory";
import {
    formatMoney as formatCurrency,
    getDisplayAmount,
} from "../utils/currency";

const months = [
    { value: "all", label: "All" },
    { value: "01", label: "Jan" },
    { value: "02", label: "Feb" },
    { value: "03", label: "Mar" },
    { value: "04", label: "Apr" },
    { value: "05", label: "May" },
    { value: "06", label: "Jun" },
    { value: "07", label: "Jul" },
    { value: "08", label: "Aug" },
    { value: "09", label: "Sep" },
    { value: "10", label: "Oct" },
    { value: "11", label: "Nov" },
    { value: "12", label: "Dec" },
];

const typeOptions = [
    { value: "all", label: "All" },
    { value: "Income", label: "Income" },
    { value: "Expense", label: "Expenses" },
];

const currentYear = String(new Date().getFullYear());

// Transaction dates come back as "YYYY-MM-DD..." strings
function getYear(transaction) {
    return String(transaction.transaction_date).slice(0, 4);
}

function getMonth(transaction) {
    return String(transaction.transaction_date).slice(5, 7);
}

const categoryColors = [
    "#22c55e",
    "#0f172a",
    "#3b82f6",
    "#f59e0b",
    "#ef4444",
    "#8b5cf6",
    "#64748b",
];

function ReportsPage({ userId, currency = "CAD" }) {
    const [transactions, setTransactions] =
        useState([]);
    const [selectedMonth, setSelectedMonth] =
        useState("all");
    const [selectedYear, setSelectedYear] =
        useState(currentYear);
    const [selectedType, setSelectedType] =
        useState("all");
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    // Budget vs. spending for the selected year (one entry per month)
    const [budgetMonths, setBudgetMonths] =
        useState([]);
    const [budgetLoading, setBudgetLoading] =
        useState(false);
    const [budgetError, setBudgetError] =
        useState("");

    useEffect(() => {
        async function loadTransactions() {
            try {
                const response = await fetch(
                    `/api/transactions/${userId}?currency=${currency}`
                );

                const data = await response.json();

                if (!response.ok) {
                    throw new Error(
                        data.message ||
                        "Could not load report data."
                    );
                }

                setTransactions(data.transactions);
            } catch (loadError) {
                console.error(
                    "Reports error:",
                    loadError
                );
                setError(
                    "Could not load report data."
                );
            } finally {
                setLoading(false);
            }
        }

        if (userId) {
            loadTransactions();
        }
    }, [userId, currency]);

    // Load budget vs. spending for every month of the selected year
    useEffect(() => {
        async function loadBudgets() {
            try {
                setBudgetLoading(true);
                setBudgetError("");

                const response = await fetch(
                    `/api/budgets/${userId}/history?from=${selectedYear}-01&to=${selectedYear}-12`
                );

                const data = await response.json();

                if (!response.ok) {
                    throw new Error(
                        data.message ||
                        "Could not load budget."
                    );
                }

                setBudgetMonths(data.months || []);
            } catch (loadError) {
                console.error(
                    "Reports budget error:",
                    loadError
                );
                setBudgetMonths([]);
                setBudgetError(
                    "Could not load budget."
                );
            } finally {
                setBudgetLoading(false);
            }
        }

        // "All years" shows no budget bar, so nothing to load
        if (userId && selectedYear !== "all") {
            loadBudgets();
        }
    }, [userId, selectedYear, currency]);

    // Years that have transactions, plus the current year, newest first
    const years = Array.from(
        new Set([
            currentYear,
            ...transactions.map(getYear),
        ])
    )
        .filter((year) => /^\d{4}$/.test(year))
        .sort((a, b) => b.localeCompare(a));

    // Filter by year and month (period) first
    const periodTransactions = transactions.filter(
        (transaction) =>
            (selectedYear === "all" ||
                getYear(transaction) ===
                selectedYear) &&
            (selectedMonth === "all" ||
                getMonth(transaction) ===
                selectedMonth)
    );

    // Then by type (All / Income / Expenses)
    const selectedTransactions =
        selectedType === "all"
            ? periodTransactions
            : periodTransactions.filter(
                (transaction) =>
                    transaction.transaction_type ===
                    selectedType
            );

    const showIncome = selectedType !== "Expense";
    const showExpense = selectedType !== "Income";

    // Category chart shows income categories when "Income"
    // is selected, otherwise expense categories
    const categoryType =
        selectedType === "Income"
            ? "Income"
            : "Expense";

    // ---- Budget bar ----
    // One month selected: that month's budget.
    // "All" months: total of every month that has a budget.
    const budgetedMonths = budgetMonths.filter(
        (month) =>
            month.hasBudget &&
            (selectedMonth === "all" ||
                month.month ===
                `${selectedYear}-${selectedMonth}`)
    );

    const budgetTotal = budgetedMonths.reduce(
        (total, month) =>
            total + Number(month.budgetAmount || 0),
        0
    );

    const budgetSpent = budgetedMonths.reduce(
        (total, month) =>
            total + Number(month.totalSpent || 0),
        0
    );

    const budgetPercent =
        budgetTotal > 0
            ? Math.round(
                (budgetSpent / budgetTotal) * 100
            )
            : 0;

    const budgetLeft = budgetTotal - budgetSpent;

    const budgetLevel =
        budgetPercent > 100
            ? "over"
            : budgetPercent >= 80
                ? "warning"
                : "good";

    const periodLabel =
        selectedMonth === "all"
            ? selectedYear
            : `${months.find(
                (month) =>
                    month.value === selectedMonth
            ).label} ${selectedYear}`;

    const totalIncome = selectedTransactions
        .filter(
            (transaction) =>
                transaction.transaction_type ===
                "Income"
        )
        .reduce(
            (total, transaction) =>
                total + getDisplayAmount(transaction),
            0
        );

    const totalExpense = selectedTransactions
        .filter(
            (transaction) =>
                transaction.transaction_type ===
                "Expense"
        )
        .reduce(
            (total, transaction) =>
                total + getDisplayAmount(transaction),
            0
        );

    const netAmount = totalIncome - totalExpense;
    const largestTotal = Math.max(
        totalIncome,
        totalExpense,
        1
    );

    const categoryTotals = {};

    const categoryTotal =
        categoryType === "Income"
            ? totalIncome
            : totalExpense;

    periodTransactions
        .filter(
            (transaction) =>
                transaction.transaction_type ===
                categoryType
        )
        .forEach((transaction) => {
            const category =
                transaction.category_name || "Other";

            categoryTotals[category] =
                (categoryTotals[category] || 0) +
                getDisplayAmount(transaction);
        });

    const categories = Object.entries(categoryTotals)
        .map(([name, amount]) => ({
            name,
            amount,
            percentage:
                categoryTotal > 0
                    ? (amount / categoryTotal) * 100
                    : 0,
        }))
        .sort((a, b) => b.amount - a.amount);

    const chartSections = categories.map(
        (category, index) => {
            const start = categories
                .slice(0, index)
                .reduce(
                    (total, previousCategory) =>
                        total +
                        previousCategory.percentage,
                    0
                );

            const end =
                start + category.percentage;

            return `${categoryColors[
                index % categoryColors.length
            ]} ${start}% ${end}%`;
        }
    );

    const donutBackground =
        chartSections.length > 0
            ? `conic-gradient(${chartSections.join(
                ", "
            )})`
            : "#e2e8f0";

    function formatMoney(amount) {
        return formatCurrency(amount, currency);
    }

    if (loading) {
        return (
            <main className="reports-page">
                <p className="reports-status">
                    Loading reports...
                </p>
            </main>
        );
    }

    return (
        <main className="reports-page">
            <header className="reports-header">
                <div>
                    <p className="reports-brand">
                        SMART SPEND
                    </p>
                    <h1>Reports</h1>
                    <p>
                        Understand your income and
                        spending.
                    </p>
                </div>

                <PageHeaderIcon name="reports" />
            </header>

            <section className="reports-content">
                {error && (
                    <p className="reports-error">
                        {error}
                    </p>
                )}

                <div className="report-filters">
                    <label className="report-filter-field">
                        <span>Year</span>
                        <select
                            value={selectedYear}
                            onChange={(event) =>
                                setSelectedYear(
                                    event.target.value
                                )
                            }
                        >
                            <option value="all">
                                All years
                            </option>

                            {years.map((year) => (
                                <option
                                    key={year}
                                    value={year}
                                >
                                    {year}
                                </option>
                            ))}
                        </select>
                    </label>

                    <div
                        className="type-filter"
                        role="group"
                        aria-label="Transaction type"
                    >
                        {typeOptions.map((option) => (
                            <button
                                key={option.value}
                                type="button"
                                className={
                                    selectedType ===
                                        option.value
                                        ? "active-type"
                                        : ""
                                }
                                aria-pressed={
                                    selectedType ===
                                    option.value
                                }
                                onClick={() =>
                                    setSelectedType(
                                        option.value
                                    )
                                }
                            >
                                {option.label}
                            </button>
                        ))}
                    </div>
                </div>

                <div className="month-filter">
                    {months.map((month) => (
                        <button
                            key={month.value}
                            type="button"
                            className={
                                selectedMonth ===
                                    month.value
                                    ? "active-month"
                                    : ""
                            }
                            onClick={() =>
                                setSelectedMonth(
                                    month.value
                                )
                            }
                        >
                            {month.label}
                        </button>
                    ))}
                </div>

                <section
                    className={
                        selectedType === "all"
                            ? "reports-summary"
                            : "reports-summary reports-summary-single"
                    }
                >
                    {showIncome && (
                        <article className="report-summary-card">
                            <p>Income</p>
                            <h2 className="report-income">
                                {formatMoney(totalIncome)}
                            </h2>
                        </article>
                    )}

                    {showExpense && (
                        <article className="report-summary-card">
                            <p>Expenses</p>
                            <h2 className="report-expense">
                                {formatMoney(totalExpense)}
                            </h2>
                        </article>
                    )}

                    {selectedType === "all" && (
                    <article className="report-summary-card">
                        <p>Net</p>
                        <h2
                            className={
                                netAmount >= 0
                                    ? "report-income"
                                    : "report-expense"
                            }
                        >
                            {formatMoney(netAmount)}
                        </h2>
                    </article>
                    )}
                </section>

                <article className="report-chart-card budget-bar-card">
                    <div className="report-card-heading">
                        <h2>Budget</h2>
                        <p>
                            {selectedYear === "all"
                                ? "Choose a year to see your budget."
                                : `Spending against your budget for ${periodLabel}.`}
                        </p>
                    </div>

                    {selectedYear === "all" ? null : budgetLoading ? (
                        <p className="reports-empty">
                            Loading budget...
                        </p>
                    ) : budgetError ? (
                        <p className="reports-error">
                            {budgetError}
                        </p>
                    ) : budgetTotal > 0 ? (
                        <div className="budget-bar-body">
                            <div className="budget-bar-numbers">
                                <strong>
                                    {formatMoney(budgetSpent)}
                                </strong>
                                <span>
                                    of{" "}
                                    {formatMoney(budgetTotal)}{" "}
                                    spent
                                </span>
                            </div>

                            <div
                                className="budget-bar-track"
                                role="progressbar"
                                aria-label="Budget used"
                                aria-valuemin={0}
                                aria-valuemax={100}
                                aria-valuenow={Math.min(
                                    budgetPercent,
                                    100
                                )}
                            >
                                <div
                                    className={`budget-bar-fill budget-bar-${budgetLevel}`}
                                    style={{
                                        width: `${Math.min(
                                            budgetPercent,
                                            100
                                        )}%`,
                                    }}
                                />
                            </div>

                            <div className="budget-bar-footer">
                                <span
                                    className={`budget-bar-percent budget-text-${budgetLevel}`}
                                >
                                    {budgetPercent}% used
                                </span>

                                <span
                                    className={
                                        budgetLeft < 0
                                            ? "budget-text-over"
                                            : ""
                                    }
                                >
                                    {budgetLeft < 0
                                        ? `${formatMoney(
                                            Math.abs(budgetLeft)
                                        )} over budget`
                                        : `${formatMoney(
                                            budgetLeft
                                        )} left`}
                                </span>
                            </div>

                            {selectedMonth === "all" && (
                                <p className="budget-bar-note">
                                    Total of{" "}
                                    {budgetedMonths.length}{" "}
                                    {budgetedMonths.length === 1
                                        ? "month"
                                        : "months"}{" "}
                                    with a budget in{" "}
                                    {selectedYear}.
                                </p>
                            )}
                        </div>
                    ) : (
                        <p className="reports-empty">
                            No budget set for{" "}
                            {periodLabel}.
                        </p>
                    )}
                </article>

                <section className="reports-grid">
                    <article className="report-chart-card">
                        <div className="report-card-heading">
                            <h2>
                                {selectedType === "all"
                                    ? "Income vs. Expenses"
                                    : selectedType === "Income"
                                        ? "Income"
                                        : "Expenses"}
                            </h2>
                            <p>
                                Financial comparison for
                                the selected period.
                            </p>
                        </div>

                        <div className="bar-chart">
                            {showIncome && (
                            <div className="bar-column">
                                <span>
                                    {formatMoney(
                                        totalIncome
                                    )}
                                </span>

                                <div
                                    className="chart-bar income-bar"
                                    style={{
                                        height: `${Math.max(
                                            (totalIncome /
                                                largestTotal) *
                                            180,
                                            totalIncome > 0
                                                ? 12
                                                : 0
                                        )}px`,
                                    }}
                                />

                                <strong>Income</strong>
                            </div>
                            )}

                            {showExpense && (
                            <div className="bar-column">
                                <span>
                                    {formatMoney(
                                        totalExpense
                                    )}
                                </span>

                                <div
                                    className="chart-bar expense-bar"
                                    style={{
                                        height: `${Math.max(
                                            (totalExpense /
                                                largestTotal) *
                                            180,
                                            totalExpense > 0
                                                ? 12
                                                : 0
                                        )}px`,
                                    }}
                                />

                                <strong>Expenses</strong>
                            </div>
                            )}
                        </div>
                    </article>

                    <article className="report-chart-card">
                        <div className="report-card-heading">
                            <h2>
                                {categoryType === "Income"
                                    ? "Income by Category"
                                    : "Spending by Category"}
                            </h2>
                            <p>
                                {categoryType === "Income"
                                    ? "Income"
                                    : "Expense"}{" "}
                                distribution for the
                                selected period.
                            </p>
                        </div>

                        {categories.length > 0 ? (
                            <div className="category-chart">
                                <div
                                    className="donut-chart"
                                    style={{
                                        background:
                                            donutBackground,
                                    }}
                                    aria-label="Expense category chart"
                                >
                                    <div>
                                        <span>Total</span>
                                        <strong>
                                            {formatMoney(
                                                categoryTotal
                                            )}
                                        </strong>
                                    </div>
                                </div>

                                <div className="category-legend">
                                    {categories.map(
                                        (
                                            category,
                                            index
                                        ) => (
                                            <div
                                                className="legend-row"
                                                key={
                                                    category.name
                                                }
                                            >
                                                <span
                                                    className="legend-color"
                                                    style={{
                                                        backgroundColor:
                                                            categoryColors[
                                                            index %
                                                            categoryColors.length
                                                            ],
                                                    }}
                                                />

                                                <span className="legend-name">
                                                    {
                                                        category.name
                                                    }
                                                </span>

                                                <strong>
                                                    {category.percentage.toFixed(
                                                        0
                                                    )}
                                                    %
                                                </strong>
                                            </div>
                                        )
                                    )}
                                </div>
                            </div>
                        ) : (
                            <p className="reports-empty">
                                No{" "}
                                {categoryType === "Income"
                                    ? "income"
                                    : "expense"}{" "}
                                data for this period.
                            </p>
                        )}
                    </article>
                </section>

                <BudgetHistory
                    userId={userId}
                    currency={currency}
                />
            </section>
        </main>
    );
}

export default ReportsPage;

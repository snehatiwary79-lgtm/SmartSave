/**
 * SmartSave – Analytics Page Module
 * Renders Chart.js visualizations (Doughnut, Line, Bar) and KPI summaries
 * using real transaction data stored in LocalStorage.
 */

(function (global) {
  'use strict';

  const S = global.SmartSaveStorage;

  let selectedMonth = S.getCurrentMonthKey();
  let categoryChart = null;
  let dailyChart = null;
  let budgetChart = null;

  /**
   * Returns theme-aware Chart.js colors from computed CSS variables.
   */
  function getChartTheme() {
    const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
    return {
      textColor: isDark ? '#CBD5E1' : '#475569',
      gridColor: isDark ? 'rgba(148, 163, 184, 0.14)' : 'rgba(15, 23, 42, 0.08)',
      tooltipBg: isDark ? '#0F172A' : '#1E293B',
      cardBg: isDark ? '#1E293B' : '#FFFFFF'
    };
  }

  /**
   * Populates the month selector on the Analytics page.
   */
  function populateAnalyticsMonthSelect(transactions) {
    const select = document.getElementById('analytics-month-select');
    if (!select) return;

    const months = S.getAvailableMonths(transactions);
    if (!months.includes(selectedMonth)) {
      selectedMonth = S.getCurrentMonthKey();
    }

    select.innerHTML = months
      .map((m) => `<option value="${S.escapeHtml(m)}">${S.escapeHtml(S.getMonthLabel(m))}</option>`)
      .join('');
    select.value = selectedMonth;
  }

  /**
   * Updates the 4 KPI summary cards on the Analytics page.
   */
  function renderAnalyticsSummary(summary) {
    const { monthTransactions, totalExpenses, count, categoryTotals } = summary;

    const topCatEl = document.getElementById('analytics-top-category');
    const topCatMetaEl = document.getElementById('analytics-top-category-meta');
    const txCountEl = document.getElementById('analytics-tx-count');
    const avgEl = document.getElementById('analytics-avg-expense');
    const maxEl = document.getElementById('analytics-max-expense');
    const maxMetaEl = document.getElementById('analytics-max-expense-meta');

    txCountEl.textContent = String(count);

    if (count === 0) {
      topCatEl.textContent = '—';
      topCatMetaEl.textContent = 'No expenses yet';
      avgEl.textContent = S.formatCurrency(0);
      maxEl.textContent = S.formatCurrency(0);
      maxMetaEl.textContent = '—';
      return;
    }

    // Highest spending category
    const sortedCats = Object.entries(categoryTotals).sort((a, b) => b[1] - a[1]);
    const [topCat, topCatAmt] = sortedCats[0];
    const pct = totalExpenses > 0 ? Math.round((topCatAmt / totalExpenses) * 100) : 0;
    topCatEl.textContent = topCat;
    topCatMetaEl.textContent = `${S.formatCurrency(topCatAmt)} (${pct}% of spend)`;

    // Average expense
    const avg = totalExpenses / count;
    avgEl.textContent = S.formatCurrency(avg);

    // Highest single expense
    const highestTx = monthTransactions.reduce((max, tx) => (tx.amount > max.amount ? tx : max), monthTransactions[0]);
    maxEl.textContent = S.formatCurrency(highestTx.amount);
    maxMetaEl.textContent = `${highestTx.title} (${highestTx.category})`;
  }

  /**
   * Destroys an existing Chart.js instance safely.
   */
  function destroyChart(instance) {
    if (instance && typeof instance.destroy === 'function') {
      instance.destroy();
    }
    return null;
  }

  /**
   * Renders Chart 1: Category-wise spending Doughnut chart.
   */
  function renderCategoryDoughnutChart(summary, theme) {
    const canvas = document.getElementById('category-doughnut-chart');
    const emptyEl = document.getElementById('category-chart-empty');
    if (!canvas) return;

    categoryChart = destroyChart(categoryChart);

    const catKeys = Object.keys(S.CATEGORIES);
    const values = catKeys.map((k) => summary.categoryTotals[k] || 0);
    const total = values.reduce((a, b) => a + b, 0);

    if (total <= 0) {
      canvas.classList.add('hidden');
      if (emptyEl) emptyEl.classList.remove('hidden');
      return;
    }

    canvas.classList.remove('hidden');
    if (emptyEl) emptyEl.classList.add('hidden');

    if (typeof global.Chart === 'undefined') return;

    const colors = catKeys.map((k) => S.CATEGORIES[k].color);

    categoryChart = new global.Chart(canvas.getContext('2d'), {
      type: 'doughnut',
      data: {
        labels: catKeys,
        datasets: [
          {
            data: values,
            backgroundColor: colors,
            borderColor: theme.cardBg,
            borderWidth: 2,
            hoverOffset: 8
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: '62%',
        plugins: {
          legend: {
            position: 'right',
            labels: {
              color: theme.textColor,
              usePointStyle: true,
              pointStyle: 'circle',
              padding: 14,
              font: { family: 'Inter, sans-serif', size: 12 }
            }
          },
          tooltip: {
            backgroundColor: theme.tooltipBg,
            padding: 12,
            callbacks: {
              label(ctx) {
                const val = Number(ctx.raw) || 0;
                const pct = total > 0 ? ((val / total) * 100).toFixed(1) : '0.0';
                return ` ${ctx.label}: ${S.formatCurrency(val)} (${pct}%)`;
              }
            }
          }
        }
      }
    });
  }

  /**
   * Renders Chart 2: Daily spending trend Line chart for the selected month.
   */
  function renderDailyLineChart(summary, monthKey, theme) {
    const canvas = document.getElementById('daily-line-chart');
    if (!canvas) return;

    dailyChart = destroyChart(dailyChart);
    if (typeof global.Chart === 'undefined') return;

    const [year, month] = monthKey.split('-').map(Number);
    const daysInMonth = new Date(year, month, 0).getDate();
    const dailyTotals = new Array(daysInMonth).fill(0);

    summary.monthTransactions.forEach((tx) => {
      const day = parseInt(tx.date.slice(8, 10), 10);
      if (day >= 1 && day <= daysInMonth) {
        dailyTotals[day - 1] += tx.amount;
      }
    });

    const labels = Array.from({ length: daysInMonth }, (_, i) => String(i + 1));
    const ctx = canvas.getContext('2d');
    const gradient = ctx.createLinearGradient(0, 0, 0, 280);
    gradient.addColorStop(0, 'rgba(99, 91, 255, 0.28)');
    gradient.addColorStop(1, 'rgba(99, 91, 255, 0.0)');

    dailyChart = new global.Chart(ctx, {
      type: 'line',
      data: {
        labels,
        datasets: [
          {
            label: 'Daily Spending',
            data: dailyTotals,
            borderColor: '#635BFF',
            backgroundColor: gradient,
            fill: true,
            tension: 0.35,
            borderWidth: 2.5,
            pointRadius: 3,
            pointHoverRadius: 6,
            pointBackgroundColor: '#635BFF'
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { mode: 'index', intersect: false },
        plugins: {
          legend: { display: false },
          tooltip: {
            backgroundColor: theme.tooltipBg,
            padding: 12,
            callbacks: {
              title(items) {
                const dayNum = items[0]?.label;
                const monthShort = S.getMonthLabel(monthKey).split(' ')[0];
                return `${dayNum} ${monthShort} ${year}`;
              },
              label(ctx) {
                return ` Spent: ${S.formatCurrency(ctx.raw)}`;
              }
            }
          }
        },
        scales: {
          x: {
            grid: { display: false },
            ticks: {
              color: theme.textColor,
              font: { family: 'Inter, sans-serif', size: 11 }
            },
            title: {
              display: true,
              text: 'Day of Month',
              color: theme.textColor,
              font: { family: 'Inter, sans-serif', size: 12, weight: '600' }
            }
          },
          y: {
            beginAtZero: true,
            grid: { color: theme.gridColor },
            ticks: {
              color: theme.textColor,
              font: { family: 'Inter, sans-serif', size: 11 },
              callback(value) {
                return `₹${Number(value).toLocaleString('en-IN')}`;
              }
            }
          }
        }
      }
    });
  }

  /**
   * Renders Chart 3: Budget vs Expenses vs Remaining Balance Bar chart.
   */
  function renderBudgetBarChart(summary, budget, theme) {
    const canvas = document.getElementById('budget-bar-chart');
    if (!canvas) return;

    budgetChart = destroyChart(budgetChart);
    if (typeof global.Chart === 'undefined') return;

    const { totalExpenses, remainingBalance } = summary;
    const balanceColor = remainingBalance >= 0 ? '#16A34A' : '#EF4444';
    const balanceLabel = remainingBalance >= 0 ? 'Remaining Balance' : 'Overspent (Deficit)';

    budgetChart = new global.Chart(canvas.getContext('2d'), {
      type: 'bar',
      data: {
        labels: ['Monthly Budget', 'Total Expenses', balanceLabel],
        datasets: [
          {
            label: 'Amount (₹)',
            data: [budget, totalExpenses, remainingBalance],
            backgroundColor: ['#635BFF', '#2563EB', balanceColor],
            borderRadius: 10,
            barPercentage: 0.55
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: {
            backgroundColor: theme.tooltipBg,
            padding: 12,
            callbacks: {
              label(ctx) {
                return ` ${ctx.label}: ${S.formatCurrency(ctx.raw)}`;
              }
            }
          }
        },
        scales: {
          x: {
            grid: { display: false },
            ticks: {
              color: theme.textColor,
              font: { family: 'Inter, sans-serif', size: 12, weight: '500' }
            }
          },
          y: {
            grid: { color: theme.gridColor },
            ticks: {
              color: theme.textColor,
              font: { family: 'Inter, sans-serif', size: 11 },
              callback(value) {
                return S.formatCurrency(value);
              }
            }
          }
        }
      }
    });
  }

  /**
   * Renders Essentials vs Discretionary balance indicator.
   */
  function renderNeedsWantsBalance(transactions, budget) {
    const pacing = S.calculatePacingAndHealth(transactions, budget, selectedMonth);
    const pill = document.getElementById('needs-wants-ratio-pill');
    const needsLabel = document.getElementById('needs-amount-label');
    const wantsLabel = document.getElementById('wants-amount-label');
    const needsFill = document.getElementById('needs-progress-fill');
    const wantsFill = document.getElementById('wants-progress-fill');

    if (pill) pill.textContent = `${pacing.essentialsPct}% Needs / ${pacing.discretionaryPct}% Wants`;
    if (needsLabel) needsLabel.textContent = `Essentials: ${S.formatCurrency(pacing.essentialsTotal)} (${pacing.essentialsPct}%)`;
    if (wantsLabel) wantsLabel.textContent = `Discretionary: ${S.formatCurrency(pacing.discretionaryTotal)} (${pacing.discretionaryPct}%)`;
    if (needsFill) needsFill.style.width = pacing.essentialsTotal + pacing.discretionaryTotal > 0 ? `${pacing.essentialsPct}%` : '50%';
    if (wantsFill) wantsFill.style.width = pacing.essentialsTotal + pacing.discretionaryTotal > 0 ? `${pacing.discretionaryPct}%` : '50%';
  }

  /**
   * Renders the full Analytics page (summary + all 3 charts).
   */
  function renderAnalyticsPage() {
    const transactions = S.getTransactions();
    const budget = S.getBudget();

    populateAnalyticsMonthSelect(transactions);

    const summary = S.calculateMonthSummary(transactions, budget, selectedMonth);
    const theme = getChartTheme();

    renderAnalyticsSummary(summary);
    renderCategoryDoughnutChart(summary, theme);
    renderBudgetBarChart(summary, budget, theme);
    renderDailyLineChart(summary, selectedMonth, theme);
    renderNeedsWantsBalance(transactions, budget);
  }

  /**
   * Initializes event listeners for Analytics controls.
   */
  function initAnalyticsEvents() {
    const monthSelect = document.getElementById('analytics-month-select');
    if (monthSelect) {
      monthSelect.addEventListener('change', (e) => {
        selectedMonth = e.target.value;
        renderAnalyticsPage();
      });
    }
  }

  global.SmartSaveAnalytics = {
    initAnalyticsEvents,
    renderAnalyticsPage
  };
})(window);

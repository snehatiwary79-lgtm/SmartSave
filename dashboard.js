/**
 * SmartSave – Dashboard View Module
 * Renders summary KPIs, budget progress bar, 5 latest transactions,
 * data-driven spending insights, and smart saving suggestions.
 */

(function (global) {
  'use strict';

  const S = global.SmartSaveStorage;
  let selectedMonth = S.getCurrentMonthKey();

  /**
   * Returns the currently selected month key on the Dashboard.
   */
  function getSelectedMonth() {
    return selectedMonth;
  }

  /**
   * Populates the Dashboard month selector while preserving selection when possible.
   */
  function populateDashboardMonthSelect(transactions) {
    const select = document.getElementById('dashboard-month-select');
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
   * Renders the Spending Insights list from actual month summary data.
   */
  function renderSpendingInsights(summary, budget) {
    const listEl = document.getElementById('spending-insights-list');
    if (!listEl) return;

    const { totalExpenses, remainingBalance, usedPercentage, categoryTotals, count } = summary;
    const insights = [];

    if (count === 0) {
      insights.push({
        tone: 'info',
        icon: 'info',
        text: `No expenses recorded for ${S.getMonthLabel(selectedMonth)} yet.`
      });
      insights.push({
        tone: 'success',
        icon: 'wallet',
        text: `Your full monthly budget of ${S.formatCurrency(budget)} is available.`
      });
      insights.push({
        tone: 'info',
        icon: 'plus-circle',
        text: 'Click "+ Add Expense" to begin tracking your daily spending.'
      });
    } else {
      if (budget > 0) {
        const pctTone = usedPercentage > 85 ? 'danger' : usedPercentage >= 60 ? 'warning' : 'info';
        insights.push({
          tone: pctTone,
          icon: 'pie-chart',
          text: `You have used ${usedPercentage}% of your monthly budget.`
        });
      } else {
        insights.push({
          tone: 'warning',
          icon: 'alert-circle',
          text: 'Your monthly budget is currently set to ₹0. Update it in Budget Settings to track percentage usage.'
        });
      }

      // Highest spending category
      const sortedCats = Object.entries(categoryTotals).sort((a, b) => b[1] - a[1]);
      if (sortedCats.length > 0 && sortedCats[0][1] > 0) {
        const [topCat, topAmount] = sortedCats[0];
        const share = totalExpenses > 0 ? Math.round((topAmount / totalExpenses) * 100) : 0;
        insights.push({
          tone: 'info',
          icon: 'trending-up',
          text: `${topCat} is your highest spending category (${S.formatCurrency(topAmount)}, ${share}% of expenses).`
        });
      }

      // Remaining vs overspending message
      if (remainingBalance < 0) {
        insights.push({
          tone: 'danger',
          icon: 'alert-triangle',
          text: `Your spending is ${S.formatCurrency(Math.abs(remainingBalance))} above your monthly budget.`
        });
      } else {
        insights.push({
          tone: 'success',
          icon: 'piggy-bank',
          text: `You have ${S.formatCurrency(remainingBalance)} remaining this month.`
        });
      }

      // Overall health message
      if (budget > 0 && usedPercentage <= 60) {
        insights.push({
          tone: 'success',
          icon: 'check-circle-2',
          text: 'Great! You are managing your budget well.'
        });
      } else if (budget > 0 && usedPercentage <= 85) {
        insights.push({
          tone: 'warning',
          icon: 'alert-circle',
          text: 'Keep an eye on discretionary expenses as you cross 60% of your budget.'
        });
      }
    }

    listEl.innerHTML = insights
      .map(
        (item) => `
          <li class="insight-item tone-${item.tone}">
            <i data-lucide="${item.icon}"></i>
            <span>${S.escapeHtml(item.text)}</span>
          </li>
        `
      )
      .join('');
  }

  /**
   * Renders the Smart Saving Suggestions card.
   */
  function renderSmartSuggestions(transactions, budget) {
    const listEl = document.getElementById('smart-suggestions-list');
    if (!listEl) return;

    const suggestions = S.generateSmartSuggestions(transactions, budget, selectedMonth);
    listEl.innerHTML = suggestions
      .map(
        (text) => `
          <li class="suggestion-item">
            <i data-lucide="lightbulb"></i>
            <span>${S.escapeHtml(text)}</span>
          </li>
        `
      )
      .join('');
  }

  /**
   * Renders the 5 latest transactions on the Dashboard.
   */
  function renderRecentTransactions(monthTransactions) {
    const container = document.getElementById('recent-transactions-list');
    if (!container) return;

    const latestFive = monthTransactions.slice(0, 5);

    if (latestFive.length === 0) {
      container.innerHTML = `
        <div class="empty-state" style="padding: 28px 16px;">
          <div class="empty-icon"><i data-lucide="receipt"></i></div>
          <h3>No expenses this month</h3>
          <p>Add an expense to see your recent transactions here.</p>
          <button type="button" class="btn btn-primary btn-sm" id="recent-empty-add-btn">
            <i data-lucide="plus"></i>
            <span>Add Expense</span>
          </button>
        </div>
      `;
      const emptyBtn = document.getElementById('recent-empty-add-btn');
      if (emptyBtn && global.SmartSaveApp) {
        emptyBtn.addEventListener('click', () => global.SmartSaveApp.openExpenseModal());
      }
      return;
    }

    container.innerHTML = latestFive
      .map((tx) => {
        const cat = S.CATEGORIES[tx.category] || S.CATEGORIES.Other;
        return `
          <div class="recent-item">
            <div class="recent-left">
              <div class="category-avatar" style="background-color: ${cat.bgColor}; color: ${cat.color};">
                <i data-lucide="${cat.icon}"></i>
              </div>
              <div class="recent-info">
                <p class="recent-title">${S.escapeHtml(tx.title)}</p>
                <div class="recent-meta">
                  <span>${S.escapeHtml(cat.label)}</span>
                  <span>•</span>
                  <span>${S.escapeHtml(S.formatDate(tx.date))}</span>
                </div>
              </div>
            </div>
            <div class="recent-right">
              <span class="recent-amount">${S.escapeHtml(S.formatCurrency(tx.amount))}</span>
              <button
                type="button"
                class="btn-icon-action delete"
                data-delete-id="${S.escapeHtml(tx.id)}"
                aria-label="Delete ${S.escapeHtml(tx.title)}"
                title="Delete transaction"
              >
                <i data-lucide="trash-2"></i>
              </button>
            </div>
          </div>
        `;
      })
      .join('');

    container.querySelectorAll('[data-delete-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-delete-id');
        if (global.SmartSaveApp) {
          global.SmartSaveApp.confirmDeleteTransaction(id);
        }
      });
    });
  }

  /**
   * Renders the Daily Safe-to-Spend, Month-End Forecast, and Financial Health Score.
   */
  function renderPacingAndHealth(transactions, budget) {
    const pacing = S.calculatePacingAndHealth(transactions, budget, selectedMonth);

    const safeEl = document.getElementById('pacing-daily-safe');
    const safeMetaEl = document.getElementById('pacing-daily-meta');
    const forecastEl = document.getElementById('pacing-forecast-val');
    const forecastMetaEl = document.getElementById('pacing-forecast-meta');
    const scoreEl = document.getElementById('health-score-val');
    const badgeEl = document.getElementById('health-score-badge');
    const barEl = document.getElementById('health-score-bar');

    if (safeEl) {
      safeEl.textContent = `${S.formatCurrency(pacing.dailySafeSpend)} / day`;
      safeEl.classList.toggle('text-danger', pacing.dailySafeSpend <= 0 && budget > 0);
    }
    if (safeMetaEl) {
      safeMetaEl.textContent = pacing.dailySafeSpend > 0
        ? `For ${pacing.daysRemaining} day${pacing.daysRemaining === 1 ? '' : 's'} left in month`
        : 'No remaining allowance for this month';
    }

    if (forecastEl) {
      forecastEl.textContent = S.formatCurrency(pacing.projectedMonthSpend);
      forecastEl.classList.toggle('text-danger', budget > 0 && pacing.projectedMonthSpend > budget);
    }
    if (forecastMetaEl) {
      if (budget <= 0) {
        forecastMetaEl.textContent = `Burn rate: ${S.formatCurrency(pacing.dailyBurnRate)}/day`;
      } else if (pacing.projectedVariance >= 0) {
        forecastMetaEl.textContent = `On track to save ${S.formatCurrency(pacing.projectedVariance)} by month-end`;
      } else {
        forecastMetaEl.textContent = `Pace alert: ${S.formatCurrency(Math.abs(pacing.projectedVariance))} above budget`;
      }
    }

    if (scoreEl) scoreEl.textContent = String(pacing.healthScore);
    if (badgeEl) {
      badgeEl.textContent = pacing.healthLabel;
      badgeEl.classList.remove('status-success', 'status-info', 'status-warning', 'status-danger');
      badgeEl.classList.add(`status-${pacing.healthTone}`);
    }
    if (barEl) {
      barEl.style.width = `${pacing.healthScore}%`;
      barEl.classList.remove('progress-green', 'progress-orange', 'progress-red');
      barEl.classList.add(
        pacing.healthScore >= 70 ? 'progress-green' : pacing.healthScore >= 45 ? 'progress-orange' : 'progress-red'
      );
    }
  }

  /**
   * Renders the Student Savings Goals card with quick +₹100 / +₹500 allocation buttons.
   */
  function renderSavingsGoals() {
    const container = document.getElementById('savings-goals-list');
    if (!container) return;

    const goals = S.getGoals();
    if (goals.length === 0) {
      container.innerHTML = `
        <p class="summary-meta" style="text-align:center;padding:12px 0;">
          No savings goals yet. Click <strong>Goal</strong> above to create one!
        </p>
      `;
      return;
    }

    container.innerHTML = goals
      .map((g) => {
        const pct = Math.min(100, Math.round((g.saved / g.target) * 100));
        const done = g.saved >= g.target;
        return `
          <div class="goal-item">
            <div class="goal-item-top">
              <span class="goal-name">${S.escapeHtml(g.name)}</span>
              <span class="status-pill ${done ? 'status-success' : 'status-info'}">${pct}%</span>
            </div>
            <p class="goal-amounts">${S.escapeHtml(S.formatCurrency(g.saved))} saved of ${S.escapeHtml(S.formatCurrency(g.target))}</p>
            <div class="progress-track progress-track-sm">
              <div class="progress-fill ${done ? 'progress-green' : 'progress-orange'}" style="width: ${pct}%;"></div>
            </div>
            <div class="goal-actions">
              <div class="goal-quick-btns">
                <button type="button" class="btn-chip" data-goal-add="${S.escapeHtml(g.id)}" data-amount="100">+₹100</button>
                <button type="button" class="btn-chip" data-goal-add="${S.escapeHtml(g.id)}" data-amount="500">+₹500</button>
              </div>
              <button type="button" class="btn-icon-action delete" data-goal-del="${S.escapeHtml(g.id)}" aria-label="Delete ${S.escapeHtml(g.name)}" title="Remove goal">
                <i data-lucide="trash-2"></i>
              </button>
            </div>
          </div>
        `;
      })
      .join('');
  }

  /**
   * Renders the entire Dashboard view from LocalStorage state.
   */
  function renderDashboard() {
    const transactions = S.getTransactions();
    const budget = S.getBudget();
    const profile = S.getProfile();

    populateDashboardMonthSelect(transactions);

    const greetingEl = document.getElementById('dashboard-greeting');
    if (greetingEl) {
      greetingEl.textContent = `Good Morning, ${profile.name}!`;
    }

    const summary = S.calculateMonthSummary(transactions, budget, selectedMonth);
    const { totalExpenses, remainingBalance, savingsRate, usedPercentage, count, monthTransactions } = summary;

    // 4 Summary Cards
    document.getElementById('card-monthly-budget').textContent = S.formatCurrency(budget);
    document.getElementById('card-total-expenses').textContent = S.formatCurrency(totalExpenses);
    document.getElementById('card-expenses-count').textContent = `${count} transaction${count === 1 ? '' : 's'}`;

    const balanceEl = document.getElementById('card-remaining-balance');
    const balanceWrap = document.getElementById('card-balance-icon-wrap');
    const balanceMeta = document.getElementById('card-balance-meta');

    balanceEl.textContent = S.formatCurrency(remainingBalance);
    if (remainingBalance >= 0) {
      balanceEl.classList.remove('text-danger');
      balanceEl.classList.add('text-success');
      balanceWrap.classList.remove('icon-red');
      balanceWrap.classList.add('icon-green');
      balanceMeta.textContent = 'Available to spend';
    } else {
      balanceEl.classList.remove('text-success');
      balanceEl.classList.add('text-danger');
      balanceWrap.classList.remove('icon-green');
      balanceWrap.classList.add('icon-red');
      balanceMeta.textContent = 'Over monthly budget';
    }

    const savingsRateEl = document.getElementById('card-savings-rate');
    const savingsMetaEl = document.getElementById('card-savings-meta');
    if (budget <= 0) {
      savingsRateEl.textContent = '0%';
      savingsRateEl.classList.remove('text-success', 'text-danger');
      savingsMetaEl.textContent = 'Set a budget to calculate';
    } else {
      savingsRateEl.textContent = `${savingsRate}%`;
      savingsRateEl.classList.toggle('text-success', savingsRate >= 0);
      savingsRateEl.classList.toggle('text-danger', savingsRate < 0);
      savingsMetaEl.textContent = savingsRate >= 0 ? 'Of monthly budget saved' : 'Budget deficit rate';
    }

    // Budget Progress Section
    document.getElementById('progress-budget-val').textContent = S.formatCurrency(budget);
    document.getElementById('progress-spent-val').textContent = S.formatCurrency(totalExpenses);

    const remLabel = document.getElementById('progress-remaining-label');
    const remVal = document.getElementById('progress-remaining-val');
    if (remainingBalance >= 0) {
      remLabel.textContent = 'Remaining';
      remVal.textContent = S.formatCurrency(remainingBalance);
      remVal.classList.remove('text-danger');
    } else {
      remLabel.textContent = 'Overspent By';
      remVal.textContent = S.formatCurrency(Math.abs(remainingBalance));
      remVal.classList.add('text-danger');
    }

    const progressBar = document.getElementById('budget-progress-bar');
    const progressTrack = document.getElementById('budget-progress-track');
    const pctBadge = document.getElementById('progress-percentage-badge');
    const visualWidth = Math.min(100, Math.max(0, usedPercentage));

    progressBar.style.width = `${visualWidth}%`;
    progressTrack.setAttribute('aria-valuenow', String(Math.round(visualWidth)));
    pctBadge.textContent = `${usedPercentage}% Used`;

    progressBar.classList.remove('progress-green', 'progress-orange', 'progress-red');
    pctBadge.classList.remove('status-success', 'status-warning', 'status-danger');

    if (usedPercentage < 60) {
      progressBar.classList.add('progress-green');
      pctBadge.classList.add('status-success');
    } else if (usedPercentage <= 85) {
      progressBar.classList.add('progress-orange');
      pctBadge.classList.add('status-warning');
    } else {
      progressBar.classList.add('progress-red');
      pctBadge.classList.add('status-danger');
    }

    const overspendBanner = document.getElementById('overspending-warning');
    const overspendText = document.getElementById('overspending-warning-text');
    if (totalExpenses > budget) {
      const overBy = totalExpenses - budget;
      overspendText.textContent = `Overspending Warning: Your expenses exceed your monthly budget by ${S.formatCurrency(overBy)}!`;
      overspendBanner.classList.remove('hidden');
    } else {
      overspendBanner.classList.add('hidden');
    }

    // Smart Pacing & Health, Recent Transactions, Insights, Suggestions & Goals
    renderPacingAndHealth(transactions, budget);
    renderRecentTransactions(monthTransactions);
    renderSpendingInsights(summary, budget);
    renderSmartSuggestions(transactions, budget);
    renderSavingsGoals();
  }

  /**
   * Binds Dashboard-specific events once at startup.
   */
  function initDashboardEvents() {
    const monthSelect = document.getElementById('dashboard-month-select');
    if (monthSelect) {
      monthSelect.addEventListener('change', (e) => {
        selectedMonth = e.target.value;
        renderDashboard();
        if (global.lucide) global.lucide.createIcons();
      });
    }

    const addBtn = document.getElementById('dashboard-add-expense-btn');
    if (addBtn) {
      addBtn.addEventListener('click', () => {
        if (global.SmartSaveApp) global.SmartSaveApp.openExpenseModal();
      });
    }

    const viewAllBtn = document.getElementById('view-all-transactions-btn');
    if (viewAllBtn) {
      viewAllBtn.addEventListener('click', () => {
        if (global.SmartSaveApp) global.SmartSaveApp.navigateTo('transactions');
      });
    }

    const addGoalBtn = document.getElementById('add-goal-btn');
    if (addGoalBtn) {
      addGoalBtn.addEventListener('click', () => {
        if (global.SmartSaveApp) global.SmartSaveApp.openGoalModal();
      });
    }

    const goalsContainer = document.getElementById('savings-goals-list');
    if (goalsContainer) {
      goalsContainer.addEventListener('click', (e) => {
        const target = e.target;
        if (!target || typeof target.closest !== 'function') return;

        const addBtnEl = target.closest('[data-goal-add]');
        if (addBtnEl) {
          const id = addBtnEl.getAttribute('data-goal-add');
          const inc = Number(addBtnEl.getAttribute('data-amount')) || 100;
          const goals = S.getGoals();
          const goal = goals.find((g) => g.id === id);
          if (goal) {
            goal.saved += inc;
            S.saveGoals(goals);
            renderSavingsGoals();
            if (global.lucide) global.lucide.createIcons();
            if (global.SmartSaveApp) {
              global.SmartSaveApp.showToast(`Added ${S.formatCurrency(inc)} toward "${goal.name}"!`, 'success');
            }
          }
          return;
        }

        const delBtnEl = target.closest('[data-goal-del]');
        if (delBtnEl) {
          const id = delBtnEl.getAttribute('data-goal-del');
          const updated = S.getGoals().filter((g) => g.id !== id);
          S.saveGoals(updated);
          renderSavingsGoals();
          if (global.lucide) global.lucide.createIcons();
          if (global.SmartSaveApp) {
            global.SmartSaveApp.showToast('Savings goal removed.', 'info');
          }
        }
      });
    }
  }

  global.SmartSaveDashboard = {
    initDashboardEvents,
    renderDashboard,
    getSelectedMonth
  };
})(window);

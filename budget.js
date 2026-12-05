/**
 * SmartSave – Budget Settings & Smart Alerts Module
 * Manages monthly budget configuration, student profile name,
 * threshold-based smart budget alerts (60%, 85%, 100%), and demo reset.
 */

(function (global) {
  'use strict';

  const S = global.SmartSaveStorage;

  /**
   * Computes current month's smart alert status object.
   */
  function getCurrentMonthAlertInfo() {
    const monthKey = S.getCurrentMonthKey();
    const transactions = S.getTransactions();
    const budget = S.getBudget();
    const summary = S.calculateMonthSummary(transactions, budget, monthKey);
    const { totalExpenses, usedPercentage, remainingBalance } = summary;

    if (budget <= 0 && totalExpenses > 0) {
      return {
        monthKey,
        level: 100,
        tone: 'danger',
        icon: 'alert-triangle',
        title: 'Overspending Alert',
        message: `You have spent ${S.formatCurrency(totalExpenses)} with a ₹0 monthly budget set.`
      };
    }

    if (usedPercentage >= 100 && totalExpenses > 0) {
      const extraText = remainingBalance < 0
        ? `exceeded your budget by ${S.formatCurrency(Math.abs(remainingBalance))}`
        : 'reached 100% of your monthly budget';
      return {
        monthKey,
        level: 100,
        tone: 'danger',
        icon: 'alert-triangle',
        title: 'Overspending Alert (100%+)',
        message: `Alert: You have ${extraText} for ${S.getMonthLabel(monthKey)}.`
      };
    }

    if (usedPercentage >= 85) {
      return {
        monthKey,
        level: 85,
        tone: 'warning',
        icon: 'alert-circle',
        title: 'High Budget Warning (85%+)',
        message: `Warning: You have used ${usedPercentage}% of your monthly budget. Only ${S.formatCurrency(remainingBalance)} remains.`
      };
    }

    if (usedPercentage >= 60) {
      return {
        monthKey,
        level: 60,
        tone: 'info',
        icon: 'info',
        title: 'Budget Checkpoint (60%+)',
        message: `Heads up: You have spent ${usedPercentage}% of your monthly budget (${S.formatCurrency(remainingBalance)} remaining).`
      };
    }

    return {
      monthKey,
      level: 0,
      tone: 'success',
      icon: 'check-circle-2',
      title: 'Healthy Budget Status',
      message: `You are on track! Only ${usedPercentage}% of your monthly budget has been used.`
    };
  }

  /**
   * Evaluates budget alerts, updates notification UI, and optionally triggers
   * a toast notification only when a new threshold (60, 85, 100) is crossed.
   */
  function evaluateBudgetAlerts(allowToast) {
    const info = getCurrentMonthAlertInfo();
    const badgeEl = document.getElementById('notification-badge');
    const listEl = document.getElementById('notification-list');

    // Update Notification Bell & Popover
    if (badgeEl) {
      if (info.level >= 60) {
        badgeEl.textContent = '1';
        badgeEl.classList.remove('hidden');
      } else {
        badgeEl.textContent = '0';
        badgeEl.classList.add('hidden');
      }
    }

    if (listEl) {
      const toneClass = info.tone === 'danger'
        ? 'alert-danger'
        : info.tone === 'warning'
          ? 'alert-warning'
          : info.tone === 'info'
            ? 'alert-info'
            : 'alert-success';

      listEl.innerHTML = `
        <div class="popover-item ${toneClass}">
          <i data-lucide="${info.icon}"></i>
          <div>
            <strong>${S.escapeHtml(info.title)}</strong>
            <p style="margin-top:2px;">${S.escapeHtml(info.message)}</p>
          </div>
        </div>
      `;
    }

    // Prevent repeatedly showing the same alert on page refresh
    const alertState = S.getAlertState();
    const lastNotifiedLevel = Number(alertState[info.monthKey] || 0);

    if (info.level < lastNotifiedLevel) {
      // Spending dropped below previous threshold (e.g., transaction deleted or budget raised)
      alertState[info.monthKey] = info.level;
      S.saveAlertState(alertState);
    } else if (allowToast && info.level >= 60 && info.level > lastNotifiedLevel) {
      alertState[info.monthKey] = info.level;
      S.saveAlertState(alertState);
      if (global.SmartSaveApp) {
        global.SmartSaveApp.showToast(info.message, info.tone);
      }
    }
  }

  /**
   * Renders the Budget Settings page.
   */
  function renderBudgetPage() {
    const budget = S.getBudget();
    const profile = S.getProfile();
    const transactions = S.getTransactions();
    const currentMonth = S.getCurrentMonthKey();
    const summary = S.calculateMonthSummary(transactions, budget, currentMonth);

    document.getElementById('settings-current-budget').textContent = S.formatCurrency(budget);
    document.getElementById('settings-current-spent').textContent = S.formatCurrency(summary.totalExpenses);

    const ruleSummaryEl = document.getElementById('budget-503020-summary');
    if (ruleSummaryEl) {
      ruleSummaryEl.textContent = `Recommended split for ${S.formatCurrency(budget)}: Needs ${S.formatCurrency(budget * 0.5)} • Wants ${S.formatCurrency(budget * 0.3)} • Savings ${S.formatCurrency(budget * 0.2)}`;
    }

    const nameInput = document.getElementById('settings-student-name');
    const budgetInput = document.getElementById('settings-monthly-budget');
    if (nameInput) nameInput.value = profile.name;
    if (budgetInput) budgetInput.value = budget;

    // Alert box inside Budget Settings
    const alertInfo = getCurrentMonthAlertInfo();
    const alertBox = document.getElementById('budget-alert-box');
    if (alertBox) {
      const cls = `alert-${alertInfo.tone}`;
      alertBox.innerHTML = `
        <div class="alert-banner ${cls}">
          <i data-lucide="${alertInfo.icon}"></i>
          <span>${S.escapeHtml(alertInfo.message)}</span>
        </div>
      `;
    }

    // Highlight reached thresholds
    const t60 = document.getElementById('threshold-60');
    const t85 = document.getElementById('threshold-85');
    const t100 = document.getElementById('threshold-100');
    if (t60) t60.classList.toggle('reached', alertInfo.level >= 60);
    if (t85) t85.classList.toggle('reached', alertInfo.level >= 85);
    if (t100) t100.classList.toggle('reached', alertInfo.level >= 100);

    // Smart saving suggestions list in Budget Settings
    const suggestionsEl = document.getElementById('budget-suggestions-list');
    if (suggestionsEl) {
      const suggestions = S.generateSmartSuggestions(transactions, budget, currentMonth);
      suggestionsEl.innerHTML = suggestions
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
  }

  /**
   * Binds Budget Settings form and action button listeners.
   */
  function initBudgetEvents() {
    const form = document.getElementById('budget-settings-form');
    const nameInput = document.getElementById('settings-student-name');
    const budgetInput = document.getElementById('settings-monthly-budget');
    const nameError = document.getElementById('settings-name-error');
    const budgetError = document.getElementById('settings-budget-error');

    if (form) {
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        let valid = true;

        nameError.textContent = '';
        budgetError.textContent = '';
        nameInput.classList.remove('is-invalid');
        budgetInput.classList.remove('is-invalid');

        const nameVal = String(nameInput.value ?? '').trim();
        const budgetRaw = String(budgetInput.value ?? '').trim();
        const budgetVal = Number(budgetRaw);

        if (!nameVal) {
          nameError.textContent = 'Please enter a student name.';
          nameInput.classList.add('is-invalid');
          valid = false;
        }

        if (budgetRaw === '' || !Number.isFinite(budgetVal) || budgetVal < 0) {
          budgetError.textContent = 'Please enter a valid monthly budget (₹0 or greater).';
          budgetInput.classList.add('is-invalid');
          valid = false;
        }

        if (!valid) return;

        const currentProfile = S.getProfile();
        S.saveProfile({ ...currentProfile, name: nameVal });
        S.saveBudget(budgetVal);

        if (global.SmartSaveApp) {
          global.SmartSaveApp.refreshAllViews(true);
          global.SmartSaveApp.showToast('Budget and profile settings saved.', 'success');
        }
      });
    }

    const exportBtn = document.getElementById('settings-export-csv-btn');
    if (exportBtn) {
      exportBtn.addEventListener('click', () => {
        const list = S.getTransactions();
        if (list.length === 0) {
          if (global.SmartSaveApp) {
            global.SmartSaveApp.showToast('No transactions available to export.', 'warning');
          }
          return;
        }
        S.exportTransactionsToCSV(list);
        if (global.SmartSaveApp) {
          global.SmartSaveApp.showToast(`Exported ${list.length} transaction(s) to CSV.`, 'success');
        }
      });
    }

    const exportJsonBtn = document.getElementById('settings-export-json-btn');
    if (exportJsonBtn) {
      exportJsonBtn.addEventListener('click', () => {
        S.exportBackupJSON();
        if (global.SmartSaveApp) {
          global.SmartSaveApp.showToast('Full SmartSave JSON backup downloaded.', 'success');
        }
      });
    }

    const resetBtn = document.getElementById('reset-demo-btn');
    if (resetBtn) {
      resetBtn.addEventListener('click', () => {
        if (global.SmartSaveApp) {
          global.SmartSaveApp.openConfirmModal({
            title: 'Reset Demo Data?',
            message: 'This will replace your current transactions and budget with the default ₹10,000 budget and 10 sample expenses.',
            confirmLabel: 'Reset Data',
            onConfirm: () => {
              S.resetDemoData();
              global.SmartSaveApp.refreshAllViews(false);
              global.SmartSaveApp.showToast('Demo data has been restored.', 'info');
            }
          });
        }
      });
    }
  }

  global.SmartSaveBudget = {
    initBudgetEvents,
    renderBudgetPage,
    evaluateBudgetAlerts
  };
})(window);

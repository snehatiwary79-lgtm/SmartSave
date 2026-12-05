/**
 * SmartSave – Main Application Controller
 * Coordinates navigation, theme toggling, expense modal, confirmation dialogs,
 * toast notifications, and cross-view synchronization.
 */

(function (global) {
  'use strict';

  const S = global.SmartSaveStorage;

  const PAGE_TITLES = {
    dashboard: 'Dashboard',
    transactions: 'Transactions',
    analytics: 'Analytics',
    budget: 'Budget Settings'
  };

  let currentPage = 'dashboard';
  let pendingConfirmCallback = null;

  /**
   * Re-renders Lucide icons safely if the CDN script is loaded.
   */
  function refreshIcons() {
    if (global.lucide && typeof global.lucide.createIcons === 'function') {
      global.lucide.createIcons();
    }
  }

  /**
   * Updates the top navigation bar (date, month/year, student name, avatar, theme icon).
   */
  function updateTopbar() {
    const profile = S.getProfile();
    const now = new Date();

    const dateEl = document.getElementById('topbar-date-display');
    const monthYearEl = document.getElementById('topbar-month-year');
    const nameEl = document.getElementById('topbar-student-name');
    const avatarEl = document.getElementById('topbar-avatar');

    if (dateEl) {
      dateEl.textContent = now.toLocaleDateString('en-IN', {
        weekday: 'short',
        day: '2-digit',
        month: 'short',
        year: 'numeric'
      });
    }

    if (monthYearEl) {
      monthYearEl.textContent = now.toLocaleDateString('en-IN', {
        month: 'long',
        year: 'numeric'
      });
    }

    if (nameEl) {
      nameEl.textContent = profile.name;
    }

    if (avatarEl) {
      const initials = profile.name
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((part) => part[0].toUpperCase())
        .join('') || 'S';
      avatarEl.textContent = initials;
    }

    applyTheme(profile.theme, false);
  }

  /**
   * Applies light or dark theme and updates the theme toggle icon.
   */
  function applyTheme(theme, persist = true) {
    const safeTheme = theme === 'dark' ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', safeTheme);

    const themeBtn = document.getElementById('theme-toggle-btn');
    if (themeBtn) {
      themeBtn.innerHTML = `<i data-lucide="${safeTheme === 'dark' ? 'sun' : 'moon'}"></i>`;
      themeBtn.setAttribute('title', safeTheme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode');
    }

    if (persist) {
      const profile = S.getProfile();
      S.saveProfile({ ...profile, theme: safeTheme });
      if (currentPage === 'analytics' && global.SmartSaveAnalytics) {
        global.SmartSaveAnalytics.renderAnalyticsPage();
      }
    }
    refreshIcons();
  }

  /**
   * Navigates to a target page view and updates sidebar + topbar state.
   */
  function navigateTo(pageName) {
    if (!PAGE_TITLES[pageName]) return;
    currentPage = pageName;

    document.querySelectorAll('.page-view').forEach((view) => {
      view.classList.toggle('active', view.id === `page-${pageName}`);
    });

    document.querySelectorAll('.nav-item').forEach((btn) => {
      btn.classList.toggle('active', btn.getAttribute('data-page') === pageName);
    });

    const titleEl = document.getElementById('topbar-page-title');
    if (titleEl) {
      titleEl.textContent = PAGE_TITLES[pageName];
    }

    closeSidebar();
    closeNotificationPopover();

    if (pageName === 'dashboard' && global.SmartSaveDashboard) {
      global.SmartSaveDashboard.renderDashboard();
    } else if (pageName === 'transactions' && global.SmartSaveTransactions) {
      global.SmartSaveTransactions.renderTransactionsPage();
    } else if (pageName === 'analytics' && global.SmartSaveAnalytics) {
      global.SmartSaveAnalytics.renderAnalyticsPage();
    } else if (pageName === 'budget' && global.SmartSaveBudget) {
      global.SmartSaveBudget.renderBudgetPage();
    }

    refreshIcons();
  }

  /**
   * Refreshes all pages and topbar/alerts after any data mutation.
   */
  function refreshAllViews(allowAlertToast = false) {
    updateTopbar();
    if (global.SmartSaveDashboard) global.SmartSaveDashboard.renderDashboard();
    if (global.SmartSaveTransactions) global.SmartSaveTransactions.renderTransactionsPage();
    if (global.SmartSaveAnalytics) global.SmartSaveAnalytics.renderAnalyticsPage();
    if (global.SmartSaveBudget) {
      global.SmartSaveBudget.renderBudgetPage();
      global.SmartSaveBudget.evaluateBudgetAlerts(allowAlertToast);
    }
    refreshIcons();
  }

  /**
   * Mobile Sidebar open/close helpers.
   */
  function openSidebar() {
    const sidebar = document.getElementById('sidebar');
    const backdrop = document.getElementById('sidebar-backdrop');
    const menuBtn = document.getElementById('menu-toggle-btn');
    if (sidebar) sidebar.classList.add('open');
    if (backdrop) backdrop.classList.add('visible');
    if (menuBtn) menuBtn.setAttribute('aria-expanded', 'true');
  }

  function closeSidebar() {
    const sidebar = document.getElementById('sidebar');
    const backdrop = document.getElementById('sidebar-backdrop');
    const menuBtn = document.getElementById('menu-toggle-btn');
    if (sidebar) sidebar.classList.remove('open');
    if (backdrop) backdrop.classList.remove('visible');
    if (menuBtn) menuBtn.setAttribute('aria-expanded', 'false');
  }

  /**
   * Notification popover toggle helpers.
   */
  function closeNotificationPopover() {
    const popover = document.getElementById('notification-popover');
    const btn = document.getElementById('notification-btn');
    if (popover) popover.classList.add('hidden');
    if (btn) btn.setAttribute('aria-expanded', 'false');
  }

  /**
   * Displays a toast notification at the bottom-right corner.
   */
  function showToast(message, tone = 'success') {
    const container = document.getElementById('toast-container');
    if (!container) return;

    const icons = {
      success: 'check-circle-2',
      warning: 'alert-triangle',
      danger: 'alert-octagon',
      info: 'info'
    };

    const toast = document.createElement('div');
    toast.className = `toast toast-${tone}`;
    toast.innerHTML = `
      <i data-lucide="${icons[tone] || 'info'}"></i>
      <span>${S.escapeHtml(message)}</span>
    `;
    container.appendChild(toast);
    refreshIcons();

    setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transform = 'translateY(8px)';
      toast.style.transition = 'opacity 0.2s ease, transform 0.2s ease';
      setTimeout(() => toast.remove(), 220);
    }, 3600);
  }

  /**
   * Populates Category and Payment Method dropdowns inside the Expense Modal.
   */
  function populateExpenseModalDropdowns() {
    const catSelect = document.getElementById('expense-category');
    const paySelect = document.getElementById('expense-payment');

    if (catSelect) {
      const catOptions = ['<option value="">Select category</option>'];
      Object.keys(S.CATEGORIES).forEach((key) => {
        catOptions.push(`<option value="${S.escapeHtml(key)}">${S.escapeHtml(S.CATEGORIES[key].label)}</option>`);
      });
      catSelect.innerHTML = catOptions.join('');
    }

    if (paySelect) {
      paySelect.innerHTML = S.PAYMENT_METHODS
        .map((method) => `<option value="${S.escapeHtml(method)}">${S.escapeHtml(method)}</option>`)
        .join('');
    }
  }

  /**
   * Clears validation errors on the Expense Modal form.
   */
  function clearExpenseFormErrors() {
    ['title', 'amount', 'category', 'date'].forEach((field) => {
      const errEl = document.getElementById(`error-${field}`);
      const inputEl = document.getElementById(`expense-${field}`);
      if (errEl) errEl.textContent = '';
      if (inputEl) inputEl.classList.remove('is-invalid');
    });
  }

  /**
   * Computes effective share amount if "Split with Friends" is checked.
   */
  function getEffectiveExpenseShare(rawAmount) {
    const splitToggle = document.getElementById('expense-split-toggle');
    const splitCountEl = document.getElementById('expense-split-count');
    if (!splitToggle || !splitToggle.checked || !Number.isFinite(rawAmount) || rawAmount <= 0) {
      return { share: rawAmount, isSplit: false, people: 1, owed: 0 };
    }
    const people = Math.max(2, Math.min(20, parseInt(splitCountEl?.value || '2', 10) || 2));
    const share = Math.round((rawAmount / people) * 100) / 100;
    const owed = Math.round((rawAmount - share) * 100) / 100;
    return { share, isSplit: true, people, owed };
  }

  /**
   * Updates Split preview and Live Budget Impact Preview inside the Expense Modal.
   */
  function updateExpenseModalPreviews() {
    const amountEl = document.getElementById('expense-amount');
    const splitPreview = document.getElementById('expense-split-preview');
    const impactBox = document.getElementById('expense-impact-preview');
    const impactText = document.getElementById('expense-impact-text');

    const rawAmount = Number(String(amountEl?.value ?? '').trim());
    const { share, isSplit, owed } = getEffectiveExpenseShare(rawAmount);

    if (splitPreview) {
      splitPreview.textContent = Number.isFinite(rawAmount) && rawAmount > 0
        ? `Your share: ${S.formatCurrency(share)} (${S.formatCurrency(owed)} owed)`
        : 'Your share: ₹0';
    }

    if (!impactBox || !impactText) return;
    if (!Number.isFinite(share) || share <= 0) {
      impactBox.classList.add('hidden');
      return;
    }

    const budget = S.getBudget();
    const monthKey = S.getCurrentMonthKey();
    const summary = S.calculateMonthSummary(S.getTransactions(), budget, monthKey);
    const editId = document.getElementById('expense-id')?.value.trim();
    const editingTx = editId ? S.getTransactions().find((t) => t.id === editId) : null;
    const currentSpent = summary.totalExpenses - (editingTx && editingTx.date.startsWith(monthKey) ? editingTx.amount : 0);
    const newRemaining = budget - (currentSpent + share);

    impactBox.classList.remove('hidden', 'impact-danger');
    if (budget > 0 && newRemaining < 0) {
      impactBox.classList.add('impact-danger');
      impactText.textContent = `Heads up: Recording ${isSplit ? 'your share of ' : ''}${S.formatCurrency(share)} puts you ${S.formatCurrency(Math.abs(newRemaining))} over budget.`;
    } else if (budget > 0) {
      const pacing = S.calculatePacingAndHealth(S.getTransactions(), budget, monthKey);
      const newDaily = Math.max(0, Math.round((newRemaining / pacing.daysRemaining) * 100) / 100);
      impactText.textContent = `Impact: Leaves ${S.formatCurrency(newRemaining)} remaining (${S.formatCurrency(newDaily)}/day for ${pacing.daysRemaining} days left).`;
    } else {
      impactText.textContent = `Recording ${S.formatCurrency(share)} under ${monthKey}.`;
    }
  }

  /**
   * Opens the Add/Edit Expense modal. Pass a transaction ID to edit.
   */
  function openExpenseModal(editId = null) {
    const modal = document.getElementById('expense-modal');
    const modalTitle = document.getElementById('expense-modal-title');
    const submitBtn = document.getElementById('expense-submit-btn');
    const quickEntryBox = document.getElementById('smart-quick-entry-box');
    const quickInput = document.getElementById('expense-quick-parse');
    const splitToggle = document.getElementById('expense-split-toggle');
    const splitControls = document.getElementById('expense-split-controls');
    const splitCount = document.getElementById('expense-split-count');

    const idInput = document.getElementById('expense-id');
    const titleInput = document.getElementById('expense-title');
    const amountInput = document.getElementById('expense-amount');
    const categoryInput = document.getElementById('expense-category');
    const dateInput = document.getElementById('expense-date');
    const paymentInput = document.getElementById('expense-payment');
    const notesInput = document.getElementById('expense-notes');

    clearExpenseFormErrors();
    if (quickInput) quickInput.value = '';
    if (splitToggle) splitToggle.checked = false;
    if (splitControls) splitControls.classList.add('hidden');
    if (splitCount) splitCount.value = '2';

    if (editId) {
      const tx = S.getTransactions().find((item) => item.id === editId);
      if (!tx) return;
      if (quickEntryBox) quickEntryBox.classList.add('hidden');
      modalTitle.textContent = 'Edit Expense';
      submitBtn.querySelector('span').textContent = 'Update Expense';
      idInput.value = tx.id;
      titleInput.value = tx.title;
      amountInput.value = tx.amount;
      categoryInput.value = tx.category;
      dateInput.value = tx.date;
      paymentInput.value = tx.paymentMethod;
      notesInput.value = tx.notes || '';
    } else {
      if (quickEntryBox) quickEntryBox.classList.remove('hidden');
      modalTitle.textContent = 'Add New Expense';
      submitBtn.querySelector('span').textContent = 'Save Expense';
      idInput.value = '';
      titleInput.value = '';
      amountInput.value = '';
      categoryInput.value = '';
      dateInput.value = S.getTodayISO();
      paymentInput.value = S.PAYMENT_METHODS[0];
      notesInput.value = '';
    }

    updateExpenseModalPreviews();
    modal.classList.remove('hidden');
    refreshIcons();
    setTimeout(() => titleInput.focus(), 50);
  }

  /**
   * Closes the Add/Edit Expense modal.
   */
  function closeExpenseModal() {
    const modal = document.getElementById('expense-modal');
    if (modal) modal.classList.add('hidden');
  }

  /**
   * Validates and submits the Add/Edit Expense form.
   */
  function handleExpenseFormSubmit(e) {
    e.preventDefault();
    clearExpenseFormErrors();

    const idVal = document.getElementById('expense-id').value.trim();
    const titleEl = document.getElementById('expense-title');
    const amountEl = document.getElementById('expense-amount');
    const categoryEl = document.getElementById('expense-category');
    const dateEl = document.getElementById('expense-date');
    const paymentEl = document.getElementById('expense-payment');
    const notesEl = document.getElementById('expense-notes');

    const title = String(titleEl.value ?? '').trim();
    const amountRaw = String(amountEl.value ?? '').trim();
    const amount = Number(amountRaw);
    const category = categoryEl.value;
    const date = dateEl.value;
    const paymentMethod = paymentEl.value || 'Other';
    const notes = String(notesEl.value ?? '').trim();

    let isValid = true;

    if (!title) {
      document.getElementById('error-title').textContent = 'Expense title cannot be empty.';
      titleEl.classList.add('is-invalid');
      isValid = false;
    }

    if (amountRaw === '' || !Number.isFinite(amount) || amount <= 0) {
      document.getElementById('error-amount').textContent = 'Amount must be greater than zero.';
      amountEl.classList.add('is-invalid');
      isValid = false;
    }

    if (!category || !S.CATEGORIES[category]) {
      document.getElementById('error-category').textContent = 'Please select a valid category.';
      categoryEl.classList.add('is-invalid');
      isValid = false;
    }

    if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(new Date(`${date}T00:00:00`).getTime())) {
      document.getElementById('error-date').textContent = 'Please choose a valid date.';
      dateEl.classList.add('is-invalid');
      isValid = false;
    }

    if (!isValid) return;

    const transactions = S.getTransactions();
    const { share, isSplit, people, owed } = getEffectiveExpenseShare(amount);
    const roundedAmount = Math.round(share * 100) / 100;
    let finalNotes = notes;
    if (isSplit) {
      const splitNote = `Split ${people} ways (Total ${S.formatCurrency(amount)}; ${S.formatCurrency(owed)} owed by friends)`;
      finalNotes = finalNotes ? `${finalNotes} • ${splitNote}` : splitNote;
    }

    if (idVal) {
      const idx = transactions.findIndex((tx) => tx.id === idVal);
      if (idx !== -1) {
        transactions[idx] = {
          ...transactions[idx],
          title,
          amount: roundedAmount,
          category,
          date,
          paymentMethod,
          notes: finalNotes
        };
      }
      S.saveTransactions(transactions);
      closeExpenseModal();
      refreshAllViews(true);
      showToast(`Updated "${title}" (${S.formatCurrency(roundedAmount)}).`, 'success');
    } else {
      const newTx = {
        id: S.generateId(),
        title,
        amount: roundedAmount,
        category,
        date,
        paymentMethod,
        notes: finalNotes,
        createdAt: Date.now()
      };
      transactions.unshift(newTx);
      S.saveTransactions(transactions);
      closeExpenseModal();
      refreshAllViews(true);
      showToast(`Added "${title}" (${S.formatCurrency(roundedAmount)}).`, 'success');
    }
  }

  /**
   * Opens and closes the Add Savings Goal modal.
   */
  function openGoalModal() {
    const modal = document.getElementById('goal-modal');
    const nameInput = document.getElementById('goal-name');
    const targetInput = document.getElementById('goal-target');
    const savedInput = document.getElementById('goal-saved');
    const nameErr = document.getElementById('goal-name-error');
    const targetErr = document.getElementById('goal-target-error');

    if (nameErr) nameErr.textContent = '';
    if (targetErr) targetErr.textContent = '';
    if (nameInput) {
      nameInput.value = '';
      nameInput.classList.remove('is-invalid');
    }
    if (targetInput) {
      targetInput.value = '';
      targetInput.classList.remove('is-invalid');
    }
    if (savedInput) savedInput.value = '0';

    if (modal) modal.classList.remove('hidden');
    refreshIcons();
    setTimeout(() => nameInput?.focus(), 50);
  }

  function closeGoalModal() {
    const modal = document.getElementById('goal-modal');
    if (modal) modal.classList.add('hidden');
  }

  function handleGoalFormSubmit(e) {
    e.preventDefault();
    const nameEl = document.getElementById('goal-name');
    const targetEl = document.getElementById('goal-target');
    const savedEl = document.getElementById('goal-saved');
    const nameErr = document.getElementById('goal-name-error');
    const targetErr = document.getElementById('goal-target-error');

    if (nameErr) nameErr.textContent = '';
    if (targetErr) targetErr.textContent = '';
    nameEl?.classList.remove('is-invalid');
    targetEl?.classList.remove('is-invalid');

    const name = String(nameEl?.value ?? '').trim();
    const target = Number(String(targetEl?.value ?? '').trim());
    const saved = Math.max(0, Number(String(savedEl?.value ?? '0').trim()) || 0);

    let ok = true;
    if (!name) {
      if (nameErr) nameErr.textContent = 'Please enter a goal name.';
      nameEl?.classList.add('is-invalid');
      ok = false;
    }
    if (!Number.isFinite(target) || target <= 0) {
      if (targetErr) targetErr.textContent = 'Target amount must be greater than ₹0.';
      targetEl?.classList.add('is-invalid');
      ok = false;
    }
    if (!ok) return;

    const goals = S.getGoals();
    goals.unshift({ id: S.generateId(), name, target: Math.round(target), saved: Math.round(saved) });
    S.saveGoals(goals);
    closeGoalModal();
    refreshAllViews(false);
    showToast(`Created savings goal "${name}".`, 'success');
  }

  /**
   * Opens the reusable confirmation modal.
   */
  function openConfirmModal({ title, message, confirmLabel = 'Delete', onConfirm }) {
    const modal = document.getElementById('confirm-modal');
    document.getElementById('confirm-modal-title').textContent = title;
    document.getElementById('confirm-modal-message').textContent = message;
    document.getElementById('confirm-ok-btn').textContent = confirmLabel;
    pendingConfirmCallback = typeof onConfirm === 'function' ? onConfirm : null;
    modal.classList.remove('hidden');
    refreshIcons();
  }

  function closeConfirmModal() {
    const modal = document.getElementById('confirm-modal');
    if (modal) modal.classList.add('hidden');
    pendingConfirmCallback = null;
  }

  /**
   * Prompts user before deleting a transaction.
   */
  function confirmDeleteTransaction(id) {
    const transactions = S.getTransactions();
    const target = transactions.find((tx) => tx.id === id);
    if (!target) return;

    openConfirmModal({
      title: 'Delete Expense?',
      message: `Are you sure you want to delete "${target.title}" (${S.formatCurrency(target.amount)})? This cannot be undone.`,
      confirmLabel: 'Delete',
      onConfirm: () => {
        const updated = S.getTransactions().filter((tx) => tx.id !== id);
        S.saveTransactions(updated);
        refreshAllViews(false);
        showToast(`Deleted "${target.title}".`, 'info');
      }
    });
  }

  /**
   * Binds global UI events on startup.
   */
  function initAppEvents() {
    // Sidebar navigation buttons
    document.querySelectorAll('.nav-item[data-page]').forEach((btn) => {
      btn.addEventListener('click', () => {
        navigateTo(btn.getAttribute('data-page'));
      });
    });

    const brandLink = document.querySelector('.brand[data-nav]');
    if (brandLink) {
      brandLink.addEventListener('click', (e) => {
        e.preventDefault();
        navigateTo(brandLink.getAttribute('data-nav'));
      });
    }

    // Mobile sidebar controls
    const menuBtn = document.getElementById('menu-toggle-btn');
    const closeBtn = document.getElementById('sidebar-close-btn');
    const backdrop = document.getElementById('sidebar-backdrop');
    if (menuBtn) menuBtn.addEventListener('click', openSidebar);
    if (closeBtn) closeBtn.addEventListener('click', closeSidebar);
    if (backdrop) backdrop.addEventListener('click', closeSidebar);

    // Theme toggle
    const themeBtn = document.getElementById('theme-toggle-btn');
    if (themeBtn) {
      themeBtn.addEventListener('click', () => {
        const current = document.documentElement.getAttribute('data-theme');
        applyTheme(current === 'dark' ? 'light' : 'dark', true);
      });
    }

    // Notification popover
    const notifBtn = document.getElementById('notification-btn');
    const notifPopover = document.getElementById('notification-popover');
    if (notifBtn && notifPopover) {
      notifBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        const isHidden = notifPopover.classList.toggle('hidden');
        notifBtn.setAttribute('aria-expanded', String(!isHidden));
      });

      document.addEventListener('click', (e) => {
        if (!notifPopover.classList.contains('hidden') && !e.target.closest('.notification-wrapper')) {
          closeNotificationPopover();
        }
      });
    }

    // Expense Modal
    populateExpenseModalDropdowns();
    const expenseForm = document.getElementById('expense-form');
    const expenseClose = document.getElementById('expense-modal-close');
    const expenseCancel = document.getElementById('expense-cancel-btn');
    const expenseModal = document.getElementById('expense-modal');
    const expenseAmountEl = document.getElementById('expense-amount');
    const quickParseInput = document.getElementById('expense-quick-parse');
    const quickApplyBtn = document.getElementById('expense-quick-apply-btn');
    const splitToggle = document.getElementById('expense-split-toggle');
    const splitControls = document.getElementById('expense-split-controls');
    const splitCount = document.getElementById('expense-split-count');

    const applyQuickParse = () => {
      const parsed = S.parseQuickExpenseText(quickParseInput?.value || '');
      if (!parsed) return;
      if (parsed.title) document.getElementById('expense-title').value = parsed.title;
      if (parsed.amount && parsed.amount > 0) document.getElementById('expense-amount').value = parsed.amount;
      if (parsed.category) document.getElementById('expense-category').value = parsed.category;
      if (parsed.paymentMethod) document.getElementById('expense-payment').value = parsed.paymentMethod;
      updateExpenseModalPreviews();
    };

    if (quickApplyBtn) quickApplyBtn.addEventListener('click', applyQuickParse);
    if (quickParseInput) {
      quickParseInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          applyQuickParse();
        }
      });
    }

    document.querySelectorAll('.preset-chip[data-preset-title]').forEach((chip) => {
      chip.addEventListener('click', () => {
        document.getElementById('expense-title').value = chip.getAttribute('data-preset-title') || '';
        document.getElementById('expense-amount').value = chip.getAttribute('data-preset-amount') || '';
        document.getElementById('expense-category').value = chip.getAttribute('data-preset-cat') || 'Other';
        updateExpenseModalPreviews();
      });
    });

    if (splitToggle && splitControls) {
      splitToggle.addEventListener('change', () => {
        splitControls.classList.toggle('hidden', !splitToggle.checked);
        updateExpenseModalPreviews();
      });
    }
    if (splitCount) splitCount.addEventListener('input', updateExpenseModalPreviews);
    if (expenseAmountEl) expenseAmountEl.addEventListener('input', updateExpenseModalPreviews);

    if (expenseForm) expenseForm.addEventListener('submit', handleExpenseFormSubmit);
    if (expenseClose) expenseClose.addEventListener('click', closeExpenseModal);
    if (expenseCancel) expenseCancel.addEventListener('click', closeExpenseModal);
    if (expenseModal) {
      expenseModal.addEventListener('click', (e) => {
        if (e.target === expenseModal) closeExpenseModal();
      });
    }

    // Goal Modal
    const goalForm = document.getElementById('goal-form');
    const goalClose = document.getElementById('goal-modal-close');
    const goalCancel = document.getElementById('goal-cancel-btn');
    const goalModal = document.getElementById('goal-modal');
    if (goalForm) goalForm.addEventListener('submit', handleGoalFormSubmit);
    if (goalClose) goalClose.addEventListener('click', closeGoalModal);
    if (goalCancel) goalCancel.addEventListener('click', closeGoalModal);
    if (goalModal) {
      goalModal.addEventListener('click', (e) => {
        if (e.target === goalModal) closeGoalModal();
      });
    }

    // Confirmation Modal
    const confirmCancel = document.getElementById('confirm-cancel-btn');
    const confirmOk = document.getElementById('confirm-ok-btn');
    const confirmModal = document.getElementById('confirm-modal');

    if (confirmCancel) confirmCancel.addEventListener('click', closeConfirmModal);
    if (confirmOk) {
      confirmOk.addEventListener('click', () => {
        const cb = pendingConfirmCallback;
        closeConfirmModal();
        if (cb) cb();
      });
    }
    if (confirmModal) {
      confirmModal.addEventListener('click', (e) => {
        if (e.target === confirmModal) closeConfirmModal();
      });
    }

    // Escape key closes modals / popovers / mobile sidebar
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        closeExpenseModal();
        closeGoalModal();
        closeConfirmModal();
        closeNotificationPopover();
        closeSidebar();
      }
    });
  }

  /**
   * Application entry point.
   */
  function init() {
    S.initDefaultDataIfNeeded();
    initAppEvents();

    if (global.SmartSaveDashboard) global.SmartSaveDashboard.initDashboardEvents();
    if (global.SmartSaveTransactions) global.SmartSaveTransactions.initTransactionsEvents();
    if (global.SmartSaveAnalytics) global.SmartSaveAnalytics.initAnalyticsEvents();
    if (global.SmartSaveBudget) global.SmartSaveBudget.initBudgetEvents();

    refreshAllViews(false);
    navigateTo('dashboard');
  }

  global.SmartSaveApp = {
    navigateTo,
    refreshAllViews,
    openExpenseModal,
    openGoalModal,
    confirmDeleteTransaction,
    openConfirmModal,
    showToast
  };

  document.addEventListener('DOMContentLoaded', init);
})(window);

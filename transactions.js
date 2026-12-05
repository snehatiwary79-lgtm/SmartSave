/**
 * SmartSave – Transactions Page Module
 * Handles searching, filtering by category/month, sorting, editing, deleting,
 * CSV export, and empty-state rendering.
 */

(function (global) {
  'use strict';

  const S = global.SmartSaveStorage;

  let initialized = false;

  const filterState = {
    search: '',
    category: 'all',
    month: 'all',
    sortBy: 'newest'
  };

  /**
   * Re-renders Lucide icons safely if available.
   */
  function refreshIcons() {
    if (global.lucide && typeof global.lucide.createIcons === 'function') {
      global.lucide.createIcons();
    }
  }

  /**
   * Populates the category filter dropdown.
   */
  function populateCategoryFilter() {
    const select = document.getElementById('tx-category-filter');
    if (!select) return;

    const currentVal = filterState.category;
    const options = ['<option value="all">All Categories</option>'];
    Object.keys(S.CATEGORIES).forEach((key) => {
      options.push(`<option value="${S.escapeHtml(key)}">${S.escapeHtml(S.CATEGORIES[key].label)}</option>`);
    });
    select.innerHTML = options.join('');
    select.value = currentVal;
  }

  /**
   * Populates the month filter dropdown based on existing transactions.
   */
  function populateMonthFilter(transactions) {
    const select = document.getElementById('tx-month-filter');
    if (!select) return;

    const months = S.getAvailableMonths(transactions);
    if (filterState.month !== 'all' && !months.includes(filterState.month)) {
      filterState.month = 'all';
    }

    const options = ['<option value="all">All Months</option>'];
    months.forEach((m) => {
      options.push(`<option value="${S.escapeHtml(m)}">${S.escapeHtml(S.getMonthLabel(m))}</option>`);
    });
    select.innerHTML = options.join('');
    select.value = filterState.month;
  }

  /**
   * Applies active search, category, month, and sort filters to transactions.
   */
  function getFilteredTransactions(transactions) {
    const q = filterState.search.trim().toLowerCase();

    const filtered = transactions.filter((tx) => {
      const txCategory = String(tx.category || '');
      const txDate = String(tx.date || '');

      if (filterState.category !== 'all' && txCategory !== filterState.category) {
        return false;
      }
      if (filterState.month !== 'all' && !txDate.startsWith(filterState.month)) {
        return false;
      }
      if (q) {
        const hay = `${tx.title || ''} ${tx.notes || ''} ${txCategory} ${tx.paymentMethod || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    filtered.sort((a, b) => {
      const dateA = String(a.date || '');
      const dateB = String(b.date || '');
      const amtA = Number(a.amount) || 0;
      const amtB = Number(b.amount) || 0;

      if (filterState.sortBy === 'oldest') {
        if (dateA !== dateB) return dateA.localeCompare(dateB);
        return (a.createdAt || 0) - (b.createdAt || 0);
      }
      if (filterState.sortBy === 'highest') {
        return amtB - amtA;
      }
      if (filterState.sortBy === 'lowest') {
        return amtA - amtB;
      }
      // Default: newest first
      if (dateB !== dateA) return dateB.localeCompare(dateA);
      return (b.createdAt || 0) - (a.createdAt || 0);
    });

    return filtered;
  }

  /**
   * Checks whether any filter is currently active.
   */
  function hasActiveFilters() {
    return (
      filterState.search.trim() !== '' ||
      filterState.category !== 'all' ||
      filterState.month !== 'all'
    );
  }

  /**
   * Syncs filter DOM controls with internal filterState.
   */
  function syncFilterInputs() {
    const searchInput = document.getElementById('tx-search-input');
    const catSelect = document.getElementById('tx-category-filter');
    const sortSelect = document.getElementById('tx-sort-filter');

    if (searchInput && searchInput.value !== filterState.search) {
      searchInput.value = filterState.search;
    }
    if (catSelect && catSelect.value !== filterState.category) {
      catSelect.value = filterState.category;
    }
    if (sortSelect && sortSelect.value !== filterState.sortBy) {
      sortSelect.value = filterState.sortBy;
    }
  }

  /**
   * Renders the Transactions table and filter summary.
   */
  function renderTransactionsPage() {
    if (!initialized) {
      initTransactionsEvents();
    }

    const allTransactions = S.getTransactions();
    populateMonthFilter(allTransactions);
    syncFilterInputs();

    const filtered = getFilteredTransactions(allTransactions);
    const totalAmount = filtered.reduce((sum, tx) => sum + (Number(tx.amount) || 0), 0);

    const countEl = document.getElementById('tx-result-count');
    const totalEl = document.getElementById('tx-result-total');
    if (countEl) {
      countEl.textContent = `Showing ${filtered.length} transaction${filtered.length === 1 ? '' : 's'}`;
    }
    if (totalEl) {
      totalEl.textContent = `Total: ${S.formatCurrency(totalAmount)}`;
    }

    const tableWrapper = document.getElementById('tx-table-wrapper');
    const tbody = document.getElementById('tx-table-body');
    const emptyState = document.getElementById('tx-empty-state');
    const emptyTitle = document.getElementById('tx-empty-title');
    const emptyDesc = document.getElementById('tx-empty-desc');
    const clearFiltersBtn = document.getElementById('tx-clear-filters-btn');

    if (!tableWrapper || !tbody || !emptyState) return;

    if (filtered.length === 0) {
      tableWrapper.classList.add('hidden');
      emptyState.classList.remove('hidden');

      if (allTransactions.length === 0) {
        if (emptyTitle) emptyTitle.textContent = 'No transactions yet';
        if (emptyDesc) emptyDesc.textContent = 'Start tracking your student expenses by adding your first transaction.';
        if (clearFiltersBtn) clearFiltersBtn.classList.add('hidden');
      } else {
        if (emptyTitle) emptyTitle.textContent = 'No matching transactions';
        if (emptyDesc) emptyDesc.textContent = 'Try adjusting your search query or category/month filters.';
        if (clearFiltersBtn) clearFiltersBtn.classList.remove('hidden');
      }
      tbody.innerHTML = '';
      refreshIcons();
      return;
    }

    tableWrapper.classList.remove('hidden');
    emptyState.classList.add('hidden');

    tbody.innerHTML = filtered
      .map((tx) => {
        const cat = S.CATEGORIES[tx.category] || S.CATEGORIES.Other;
        const noteHtml = tx.notes
          ? `<span class="tx-note-preview" title="${S.escapeHtml(tx.notes)}">${S.escapeHtml(tx.notes)}</span>`
          : '';

        return `
          <tr>
            <td class="tx-name-cell">
              ${S.escapeHtml(tx.title)}
              ${noteHtml}
            </td>
            <td>
              <span class="category-badge" style="background-color: ${cat.bgColor}; color: ${cat.color};">
                <i data-lucide="${cat.icon}"></i>
                <span>${S.escapeHtml(cat.label)}</span>
              </span>
            </td>
            <td>${S.escapeHtml(S.formatDate(tx.date))}</td>
            <td>
              <span class="payment-badge">${S.escapeHtml(tx.paymentMethod || 'Other')}</span>
            </td>
            <td class="text-right tx-amount-cell">${S.escapeHtml(S.formatCurrency(tx.amount))}</td>
            <td class="text-right actions-cell">
              <button
                type="button"
                class="btn-icon-action edit"
                data-edit-id="${S.escapeHtml(tx.id)}"
                aria-label="Edit ${S.escapeHtml(tx.title)}"
                title="Edit transaction"
              >
                <i data-lucide="pencil"></i>
              </button>
              <button
                type="button"
                class="btn-icon-action delete"
                data-delete-id="${S.escapeHtml(tx.id)}"
                aria-label="Delete ${S.escapeHtml(tx.title)}"
                title="Delete transaction"
              >
                <i data-lucide="trash-2"></i>
              </button>
            </td>
          </tr>
        `;
      })
      .join('');

    refreshIcons();
  }

  /**
   * Resets all transaction filters back to defaults.
   */
  function resetFilters() {
    filterState.search = '';
    filterState.category = 'all';
    filterState.month = 'all';
    filterState.sortBy = 'newest';

    syncFilterInputs();
    const monthSelect = document.getElementById('tx-month-filter');
    if (monthSelect) monthSelect.value = 'all';

    renderTransactionsPage();
  }

  /**
   * Handles exporting currently visible (filtered) or all transactions to CSV.
   */
  function handleExportCSV() {
    const all = S.getTransactions();
    const list = hasActiveFilters() ? getFilteredTransactions(all) : all;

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
  }

  /**
   * Initializes event listeners for the Transactions page once.
   */
  function initTransactionsEvents() {
    if (initialized) return;
    initialized = true;

    populateCategoryFilter();

    const searchInput = document.getElementById('tx-search-input');
    const catSelect = document.getElementById('tx-category-filter');
    const monthSelect = document.getElementById('tx-month-filter');
    const sortSelect = document.getElementById('tx-sort-filter');
    const clearBtn = document.getElementById('tx-clear-filters-btn');
    const addBtn = document.getElementById('transactions-add-btn');
    const emptyAddBtn = document.getElementById('tx-empty-add-btn');
    const exportBtn = document.getElementById('export-csv-btn');
    const tbody = document.getElementById('tx-table-body');

    if (searchInput) {
      const onSearchChange = (e) => {
        filterState.search = String(e.target.value || '');
        renderTransactionsPage();
      };
      searchInput.addEventListener('input', onSearchChange);
      searchInput.addEventListener('search', onSearchChange);
    }

    if (catSelect) {
      catSelect.addEventListener('change', (e) => {
        filterState.category = e.target.value;
        renderTransactionsPage();
      });
    }

    if (monthSelect) {
      monthSelect.addEventListener('change', (e) => {
        filterState.month = e.target.value;
        renderTransactionsPage();
      });
    }

    if (sortSelect) {
      sortSelect.addEventListener('change', (e) => {
        filterState.sortBy = e.target.value;
        renderTransactionsPage();
      });
    }

    if (clearBtn) {
      clearBtn.addEventListener('click', resetFilters);
    }

    [addBtn, emptyAddBtn].forEach((btn) => {
      if (btn) {
        btn.addEventListener('click', () => {
          if (global.SmartSaveApp) global.SmartSaveApp.openExpenseModal();
        });
      }
    });

    if (exportBtn) {
      exportBtn.addEventListener('click', handleExportCSV);
    }

    // Event delegation on table body for Edit and Delete buttons
    if (tbody) {
      tbody.addEventListener('click', (e) => {
        const target = e.target;
        if (!target || typeof target.closest !== 'function') return;

        const editBtn = target.closest('[data-edit-id]');
        if (editBtn) {
          const id = editBtn.getAttribute('data-edit-id');
          if (global.SmartSaveApp) global.SmartSaveApp.openExpenseModal(id);
          return;
        }

        const deleteBtn = target.closest('[data-delete-id]');
        if (deleteBtn) {
          const id = deleteBtn.getAttribute('data-delete-id');
          if (global.SmartSaveApp) global.SmartSaveApp.confirmDeleteTransaction(id);
        }
      });
    }
  }

  global.SmartSaveTransactions = {
    initTransactionsEvents,
    renderTransactionsPage
  };
})(window);

/**
 * SmartSave – Storage, Constants & Shared Financial Utilities
 * Handles LocalStorage persistence, safe data parsing, sample initialization,
 * currency/date formatting, CSV export, and rule-based saving suggestions.
 */

(function (global) {
  'use strict';

  const STORAGE_KEYS = {
    TRANSACTIONS: 'smartsave_transactions',
    BUDGET: 'smartsave_budget',
    PROFILE: 'smartsave_profile',
    ALERT_STATE: 'smartsave_alert_state',
    GOALS: 'smartsave_goals'
  };

  const ESSENTIAL_CATEGORIES = ['Food', 'Travel', 'Education', 'Healthcare', 'Bills'];
  const DISCRETIONARY_CATEGORIES = ['Shopping', 'Entertainment', 'Other'];

  const DEFAULT_BUDGET = 10000;
  const DEFAULT_PROFILE = {
    name: 'Student',
    theme: 'light'
  };

  const CATEGORIES = {
    Food: {
      label: 'Food',
      icon: 'utensils',
      color: '#F97316',
      bgColor: 'rgba(249, 115, 22, 0.14)'
    },
    Travel: {
      label: 'Travel',
      icon: 'bus',
      color: '#2563EB',
      bgColor: 'rgba(37, 99, 235, 0.14)'
    },
    Shopping: {
      label: 'Shopping',
      icon: 'shopping-bag',
      color: '#EC4899',
      bgColor: 'rgba(236, 72, 153, 0.14)'
    },
    Education: {
      label: 'Education',
      icon: 'graduation-cap',
      color: '#635BFF',
      bgColor: 'rgba(99, 91, 255, 0.14)'
    },
    Entertainment: {
      label: 'Entertainment',
      icon: 'film',
      color: '#8B5CF6',
      bgColor: 'rgba(139, 92, 246, 0.14)'
    },
    Healthcare: {
      label: 'Healthcare',
      icon: 'heart-pulse',
      color: '#EF4444',
      bgColor: 'rgba(239, 68, 68, 0.14)'
    },
    Bills: {
      label: 'Bills',
      icon: 'receipt',
      color: '#14B8A6',
      bgColor: 'rgba(20, 184, 166, 0.14)'
    },
    Other: {
      label: 'Other',
      icon: 'tag',
      color: '#64748B',
      bgColor: 'rgba(100, 116, 139, 0.14)'
    }
  };

  const PAYMENT_METHODS = ['UPI', 'Cash', 'Debit Card', 'Credit Card', 'Other'];

  /**
   * Returns local today's date as YYYY-MM-DD.
   */
  function getTodayISO() {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  /**
   * Returns current month key as YYYY-MM.
   */
  function getCurrentMonthKey() {
    return getTodayISO().slice(0, 7);
  }

  /**
   * Formats a YYYY-MM month key into readable text (e.g., "December 2026").
   */
  function getMonthLabel(monthKey) {
    if (!monthKey || !/^\d{4}-\d{2}$/.test(monthKey)) return 'Selected Month';
    const [year, month] = monthKey.split('-').map(Number);
    const date = new Date(year, month - 1, 1);
    return date.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
  }

  /**
   * Formats a YYYY-MM-DD date string into "DD Mon YYYY".
   */
  function formatDate(dateStr) {
    if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return dateStr || '—';
    const [year, month, day] = dateStr.split('-').map(Number);
    const date = new Date(year, month - 1, day);
    return date.toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric'
    });
  }

  /**
   * Formats a number into Indian Rupees (₹).
   */
  function formatCurrency(value) {
    const num = Number(value);
    const safeNum = Number.isFinite(num) ? num : 0;
    const isNegative = safeNum < 0;
    const absVal = Math.abs(safeNum);
    const hasDecimals = Math.round(absVal * 100) % 100 !== 0;

    const formatted = new Intl.NumberFormat('en-IN', {
      minimumFractionDigits: hasDecimals ? 2 : 0,
      maximumFractionDigits: 2
    }).format(absVal);

    return `${isNegative ? '-' : ''}₹${formatted}`;
  }

  /**
   * Escapes HTML special characters to prevent markup injection.
   */
  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  /**
   * Generates a unique transaction ID.
   */
  function generateId() {
    if (global.crypto && typeof global.crypto.randomUUID === 'function') {
      return global.crypto.randomUUID();
    }
    return `tx_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  }

  /**
   * Builds the 10 realistic sample transactions inside the current month.
   */
  function createSampleTransactions() {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const todayDay = now.getDate();

    const makeDateForOffset = (offset) => {
      const dayNum = Math.max(1, todayDay - offset);
      return `${year}-${month}-${String(dayNum).padStart(2, '0')}`;
    };

    const samples = [
      { title: 'College Lunch', amount: 120, category: 'Food', offset: 0, paymentMethod: 'UPI', notes: 'Canteen meal between lectures' },
      { title: 'Auto Fare', amount: 150, category: 'Travel', offset: 0, paymentMethod: 'Cash', notes: 'Ride from hostel to campus' },
      { title: 'Snacks', amount: 100, category: 'Food', offset: 1, paymentMethod: 'UPI', notes: 'Evening tea and samosa' },
      { title: 'Course Material', amount: 450, category: 'Education', offset: 1, paymentMethod: 'Debit Card', notes: 'Printed lab manual and reference book' },
      { title: 'Mobile Recharge', amount: 299, category: 'Bills', offset: 2, paymentMethod: 'UPI', notes: 'Monthly prepaid data plan' },
      { title: 'T-shirt', amount: 800, category: 'Shopping', offset: 2, paymentMethod: 'Debit Card', notes: 'Casual wear for college fest' },
      { title: 'Grocery Shopping', amount: 650, category: 'Food', offset: 3, paymentMethod: 'UPI', notes: 'Weekly fruits, milk, and oats' },
      { title: 'Movie Ticket', amount: 300, category: 'Entertainment', offset: 3, paymentMethod: 'UPI', notes: 'Weekend movie with friends' },
      { title: 'Notebook and Pens', amount: 250, category: 'Education', offset: 4, paymentMethod: 'Cash', notes: 'Semester stationery supplies' },
      { title: 'Bus Pass', amount: 500, category: 'Travel', offset: 4, paymentMethod: 'UPI', notes: 'Monthly student bus pass renewal' }
    ];

    const baseTime = Date.now();
    return samples.map((item, idx) => ({
      id: `demo_${idx + 1}`,
      title: item.title,
      amount: item.amount,
      category: item.category,
      date: makeDateForOffset(item.offset),
      paymentMethod: item.paymentMethod,
      notes: item.notes,
      createdAt: baseTime - idx * 60000
    }));
  }

  /**
   * Validates and normalizes a single transaction object.
   */
  function normalizeTransaction(raw) {
    if (!raw || typeof raw !== 'object') return null;
    const title = String(raw.title || '').trim();
    const amount = Number(raw.amount);
    const category = CATEGORIES[raw.category] ? raw.category : 'Other';
    const date = /^\d{4}-\d{2}-\d{2}$/.test(String(raw.date || '')) ? String(raw.date) : getTodayISO();
    const paymentMethod = PAYMENT_METHODS.includes(raw.paymentMethod) ? raw.paymentMethod : 'Other';
    const notes = String(raw.notes || '').trim();

    if (!title || !Number.isFinite(amount) || amount <= 0) return null;

    return {
      id: String(raw.id || generateId()),
      title,
      amount: Math.round(amount * 100) / 100,
      category,
      date,
      paymentMethod,
      notes,
      createdAt: Number(raw.createdAt) || Date.now()
    };
  }

  /**
   * Reads transactions safely from LocalStorage.
   */
  function getTransactions() {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.TRANSACTIONS);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      return parsed.map(normalizeTransaction).filter(Boolean);
    } catch (err) {
      console.warn('Failed to parse transactions from LocalStorage, returning empty list.', err);
      return [];
    }
  }

  /**
   * Saves transactions array to LocalStorage.
   */
  function saveTransactions(transactions) {
    try {
      const clean = Array.isArray(transactions)
        ? transactions.map(normalizeTransaction).filter(Boolean)
        : [];
      localStorage.setItem(STORAGE_KEYS.TRANSACTIONS, JSON.stringify(clean));
    } catch (err) {
      console.error('Could not save transactions to LocalStorage:', err);
    }
  }

  /**
   * Reads monthly budget safely from LocalStorage.
   */
  function getBudget() {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.BUDGET);
      if (raw === null) return DEFAULT_BUDGET;
      const parsed = Number(JSON.parse(raw));
      return Number.isFinite(parsed) && parsed >= 0 ? parsed : DEFAULT_BUDGET;
    } catch (err) {
      console.warn('Failed to parse budget from LocalStorage, using default.', err);
      return DEFAULT_BUDGET;
    }
  }

  /**
   * Saves monthly budget to LocalStorage.
   */
  function saveBudget(amount) {
    try {
      const num = Number(amount);
      const safeBudget = Number.isFinite(num) && num >= 0 ? Math.round(num * 100) / 100 : DEFAULT_BUDGET;
      localStorage.setItem(STORAGE_KEYS.BUDGET, JSON.stringify(safeBudget));
    } catch (err) {
      console.error('Could not save budget to LocalStorage:', err);
    }
  }

  /**
   * Reads student profile safely from LocalStorage.
   */
  function getProfile() {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.PROFILE);
      if (!raw) return { ...DEFAULT_PROFILE };
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') return { ...DEFAULT_PROFILE };
      return {
        name: String(parsed.name || DEFAULT_PROFILE.name).trim() || DEFAULT_PROFILE.name,
        theme: parsed.theme === 'dark' ? 'dark' : 'light'
      };
    } catch (err) {
      console.warn('Failed to parse profile from LocalStorage, using default.', err);
      return { ...DEFAULT_PROFILE };
    }
  }

  /**
   * Saves student profile to LocalStorage.
   */
  function saveProfile(profile) {
    try {
      const clean = {
        name: String(profile?.name || DEFAULT_PROFILE.name).trim() || DEFAULT_PROFILE.name,
        theme: profile?.theme === 'dark' ? 'dark' : 'light'
      };
      localStorage.setItem(STORAGE_KEYS.PROFILE, JSON.stringify(clean));
    } catch (err) {
      console.error('Could not save profile to LocalStorage:', err);
    }
  }

  /**
   * Reads alert state (tracks highest threshold notified per month).
   */
  function getAlertState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.ALERT_STATE);
      if (!raw) return {};
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch {
      return {};
    }
  }

  /**
   * Saves alert state to LocalStorage.
   */
  function saveAlertState(state) {
    try {
      localStorage.setItem(STORAGE_KEYS.ALERT_STATE, JSON.stringify(state || {}));
    } catch (err) {
      console.error('Could not save alert state:', err);
    }
  }

  /**
   * Reads savings goals safely from LocalStorage.
   */
  function createSampleGoals() {
    return [
      { id: 'goal_1', name: 'Headphones / Tech Gear', target: 3000, saved: 900 },
      { id: 'goal_2', name: 'College Fest & Trip Fund', target: 2500, saved: 600 }
    ];
  }

  function getGoals() {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.GOALS);
      if (raw === null) return createSampleGoals();
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      return parsed
        .filter((g) => g && typeof g === 'object' && String(g.name || '').trim())
        .map((g) => ({
          id: String(g.id || generateId()),
          name: String(g.name).trim(),
          target: Math.max(1, Number(g.target) || 1),
          saved: Math.max(0, Number(g.saved) || 0)
        }));
    } catch {
      return createSampleGoals();
    }
  }

  /**
   * Saves savings goals to LocalStorage.
   */
  function saveGoals(goals) {
    try {
      const clean = Array.isArray(goals) ? goals : [];
      localStorage.setItem(STORAGE_KEYS.GOALS, JSON.stringify(clean));
    } catch (err) {
      console.error('Could not save goals to LocalStorage:', err);
    }
  }

  /**
   * Initializes sample data ONLY on first launch when no stored app data exists.
   */
  function initDefaultDataIfNeeded() {
    const hasTx = localStorage.getItem(STORAGE_KEYS.TRANSACTIONS) !== null;
    const hasBudget = localStorage.getItem(STORAGE_KEYS.BUDGET) !== null;
    const hasProfile = localStorage.getItem(STORAGE_KEYS.PROFILE) !== null;
    const hasGoals = localStorage.getItem(STORAGE_KEYS.GOALS) !== null;

    if (!hasTx && !hasBudget && !hasProfile) {
      saveBudget(DEFAULT_BUDGET);
      saveProfile(DEFAULT_PROFILE);
      saveTransactions(createSampleTransactions());
      saveGoals(createSampleGoals());
      saveAlertState({});
    } else {
      if (!hasBudget) saveBudget(DEFAULT_BUDGET);
      if (!hasProfile) saveProfile(DEFAULT_PROFILE);
      if (!hasTx) saveTransactions([]);
      if (!hasGoals) saveGoals(createSampleGoals());
    }
  }

  /**
   * Resets all application data back to the initial demo state.
   */
  function resetDemoData() {
    const currentTheme = getProfile().theme;
    saveBudget(DEFAULT_BUDGET);
    saveProfile({ name: DEFAULT_PROFILE.name, theme: currentTheme });
    saveTransactions(createSampleTransactions());
    saveGoals(createSampleGoals());
    saveAlertState({});
  }

  /**
   * Sorts transactions by newest date first (and newest createdAt as tiebreaker).
   */
  function sortTransactionsNewest(list) {
    return [...list].sort((a, b) => {
      if (b.date !== a.date) return b.date.localeCompare(a.date);
      return (b.createdAt || 0) - (a.createdAt || 0);
    });
  }

  /**
   * Filters transactions belonging to a given YYYY-MM month key.
   */
  function getTransactionsForMonth(transactions, monthKey) {
    if (!monthKey || monthKey === 'all') return transactions;
    return transactions.filter((tx) => tx.date.startsWith(monthKey));
  }

  /**
   * Returns sorted unique YYYY-MM keys (always including current month).
   */
  function getAvailableMonths(transactions) {
  const set = new Set();
  const now = new Date();

  // Always include the current month + past 11 months (12 months total)
  for (let i = 0; i < 12; i++) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    set.add(key);
  }

  // Also include any older/future months from saved transactions
  (transactions || []).forEach((tx) => {
    if (tx.date && tx.date.length >= 7) {
      set.add(tx.date.slice(0, 7));
    }
  });

  return Array.from(set).sort((a, b) => b.localeCompare(a));
}

  /**
   * Calculates summary metrics for a specific month.
   */
  function calculateMonthSummary(transactions, budget, monthKey) {
    const monthTransactions = sortTransactionsNewest(
      getTransactionsForMonth(transactions, monthKey)
    );
    const totalExpenses = monthTransactions.reduce((sum, tx) => sum + tx.amount, 0);
    const remainingBalance = budget - totalExpenses;
    const savingsRate = budget > 0 ? (remainingBalance / budget) * 100 : 0;
    const usedPercentage = budget > 0 ? (totalExpenses / budget) * 100 : (totalExpenses > 0 ? 100 : 0);

    const categoryTotals = {};
    Object.keys(CATEGORIES).forEach((cat) => {
      categoryTotals[cat] = 0;
    });
    monthTransactions.forEach((tx) => {
      categoryTotals[tx.category] = (categoryTotals[tx.category] || 0) + tx.amount;
    });

    return {
      monthTransactions,
      count: monthTransactions.length,
      totalExpenses: Math.round(totalExpenses * 100) / 100,
      remainingBalance: Math.round(remainingBalance * 100) / 100,
      savingsRate: Math.round(savingsRate * 10) / 10,
      usedPercentage: Math.round(usedPercentage * 10) / 10,
      categoryTotals
    };
  }

  /**
   * Rule-based Smart Saving Assistant.
   * Analyzes real stored transactions & budget to return at least 3 useful suggestions.
   */
  function generateSmartSuggestions(transactions, budget, monthKey) {
    const summary = calculateMonthSummary(transactions, budget, monthKey);
    const { totalExpenses, usedPercentage, categoryTotals, count, remainingBalance } = summary;
    const suggestions = [];

    if (count === 0) {
      return [
        'Start logging even small daily purchases like snacks or auto rides to build awareness.',
        'Set a weekly spending checkpoint (25% of your monthly budget per week) to stay on track.',
        'Keep an emergency buffer of at least 15% of your allowance for unexpected academic expenses.'
      ];
    }

    if (budget > 0 && totalExpenses > budget) {
      suggestions.push(
        `You have exceeded your monthly budget by ${formatCurrency(Math.abs(remainingBalance))}. Pause non-essential purchases and review recurring expenses.`
      );
    } else if (budget > 0 && usedPercentage >= 85) {
      suggestions.push(
        `You have used ${usedPercentage}% of your monthly budget. Switch to essential-only spending for the rest of the month.`
      );
    } else if (budget > 0 && usedPercentage < 50) {
      suggestions.push(
        `Great progress! You are currently within your budget with ${formatCurrency(remainingBalance)} still available.`
      );
    }

    const foodRatio = budget > 0 ? (categoryTotals.Food / budget) * 100 : 0;
    const foodShare = totalExpenses > 0 ? (categoryTotals.Food / totalExpenses) * 100 : 0;
    if (foodRatio > 30 || foodShare > 35) {
      suggestions.push(
        'Your food expenses are relatively high. Consider planning your meals or using college mess/tiffin options to reduce spending.'
      );
    }

    const shoppingRatio = budget > 0 ? (categoryTotals.Shopping / budget) * 100 : 0;
    const shoppingShare = totalExpenses > 0 ? (categoryTotals.Shopping / totalExpenses) * 100 : 0;
    if (shoppingRatio >= 15 || shoppingShare >= 22 || categoryTotals.Shopping >= 1000) {
      suggestions.push(
        `Shopping accounts for ${formatCurrency(categoryTotals.Shopping)} this month. Try setting a strict shopping limit to control impulse purchases.`
      );
    }

    const travelRatio = budget > 0 ? (categoryTotals.Travel / budget) * 100 : 0;
    const travelShare = totalExpenses > 0 ? (categoryTotals.Travel / totalExpenses) * 100 : 0;
    if (travelRatio >= 12 || travelShare >= 18 || categoryTotals.Travel >= 700) {
      suggestions.push(
        'Transportation costs are noticeable. Consider using student bus passes, public transport, or shared rides with classmates.'
      );
    }

    if (categoryTotals.Entertainment > 0 && (categoryTotals.Entertainment / Math.max(totalExpenses, 1)) >= 0.15) {
      suggestions.push(
        'Look out for student discounts on movies, streaming, and events to lower entertainment costs without missing out.'
      );
    }

    // Ensure at least 3 helpful, non-generic suggestions backed by user numbers
    const fallbackCandidates = [
      `Your average expense is ${formatCurrency(totalExpenses / count)} across ${count} transaction${count === 1 ? '' : 's'}. Trimming small daily spends by 10% could save ${formatCurrency(totalExpenses * 0.1)} this month.`,
      remainingBalance > 0
        ? `Consider moving 20% of your remaining balance (${formatCurrency(remainingBalance * 0.2)}) into a dedicated savings goal.`
        : 'Track every cash and UPI payment immediately after checkout so small expenses do not go unnoticed.',
      'Review your top spending category weekly to spot easy opportunities for student discounts or shared costs.'
    ];

    for (const candidate of fallbackCandidates) {
      if (suggestions.length >= 3) break;
      if (!suggestions.includes(candidate)) {
        suggestions.push(candidate);
      }
    }

    return suggestions.slice(0, 4);
  }

  /**
   * Calculates Daily Safe-to-Spend, Month-End Forecast, Essentials vs Wants,
   * and a 0-100 Student Financial Health Score.
   */
  function calculatePacingAndHealth(transactions, budget, monthKey) {
    const summary = calculateMonthSummary(transactions, budget, monthKey);
    const { totalExpenses, remainingBalance, usedPercentage, categoryTotals, count } = summary;

    const [year, month] = (monthKey || getCurrentMonthKey()).split('-').map(Number);
    const daysInMonth = new Date(year, month, 0).getDate();
    const now = new Date();
    const currentKey = getCurrentMonthKey();

    let daysElapsed = daysInMonth;
    let daysRemaining = 1;

    if (monthKey === currentKey) {
      daysElapsed = Math.max(1, now.getDate());
      daysRemaining = Math.max(1, daysInMonth - now.getDate() + 1);
    } else if (monthKey > currentKey) {
      daysElapsed = 1;
      daysRemaining = daysInMonth;
    }

    const dailySafeSpend = remainingBalance > 0
      ? Math.round((remainingBalance / daysRemaining) * 100) / 100
      : 0;
    const dailyBurnRate = Math.round((totalExpenses / daysElapsed) * 100) / 100;
    const projectedMonthSpend = Math.round(dailyBurnRate * daysInMonth);
    const projectedVariance = Math.round(budget - projectedMonthSpend);

    const essentialsTotal = ESSENTIAL_CATEGORIES.reduce((s, c) => s + (categoryTotals[c] || 0), 0);
    const discretionaryTotal = DISCRETIONARY_CATEGORIES.reduce((s, c) => s + (categoryTotals[c] || 0), 0);
    const essentialsPct = totalExpenses > 0 ? Math.round((essentialsTotal / totalExpenses) * 100) : 0;
    const discretionaryPct = totalExpenses > 0 ? 100 - essentialsPct : 0;

    // Financial Health Score (0-100)
    let score = 100;
    if (budget <= 0) {
      score = totalExpenses > 0 ? 25 : 50;
    } else {
      // Budget adherence penalty/bonus (up to 50 pts weight)
      if (usedPercentage > 100) {
        score -= Math.min(55, 35 + Math.round((usedPercentage - 100) * 0.6));
      } else if (usedPercentage > 85) {
        score -= 22;
      } else if (usedPercentage > 60) {
        score -= 10;
      }

      // Discretionary ratio penalty (if non-essentials exceed 35% of spend)
      if (totalExpenses > 0 && discretionaryPct > 35) {
        score -= Math.min(20, Math.round((discretionaryPct - 35) * 0.5));
      }

      // Projected overspend penalty
      if (monthKey === currentKey && projectedMonthSpend > budget && usedPercentage <= 100) {
        score -= 10;
      }

      // Active tracking consistency bonus
      if (count >= 3 && usedPercentage <= 75) {
        score = Math.min(100, score + 4);
      }
    }

    score = Math.max(5, Math.min(100, Math.round(score)));
    let healthLabel = 'Excellent';
    let healthTone = 'success';
    if (score < 45) {
      healthLabel = 'At Risk';
      healthTone = 'danger';
    } else if (score < 70) {
      healthLabel = 'Needs Attention';
      healthTone = 'warning';
    } else if (score < 85) {
      healthLabel = 'Good';
      healthTone = 'info';
    }

    return {
      daysInMonth,
      daysElapsed,
      daysRemaining,
      dailySafeSpend,
      dailyBurnRate,
      projectedMonthSpend,
      projectedVariance,
      essentialsTotal,
      discretionaryTotal,
      essentialsPct,
      discretionaryPct,
      healthScore: score,
      healthLabel,
      healthTone
    };
  }

  /**
   * Parses natural-language student expense input like "180 canteen lunch via upi".
   */
  function parseQuickExpenseText(input) {
    const text = String(input || '').trim();
    if (!text) return null;

    const amountMatch = text.match(/(?:₹|rs\.?|inr)?\s*(\d+(?:\.\d{1,2})?)/i);
    const amount = amountMatch ? Number(amountMatch[1]) : null;

    const lower = text.toLowerCase();

    // Detect payment method
    let paymentMethod = 'UPI';
    if (/\bcash\b/.test(lower)) paymentMethod = 'Cash';
    else if (/\bcredit\b/.test(lower)) paymentMethod = 'Credit Card';
    else if (/\bdebit\b/.test(lower)) paymentMethod = 'Debit Card';
    else if (/\b(upi|gpay|phonepe|paytm|bhim)\b/.test(lower)) paymentMethod = 'UPI';

    // Detect category via student keywords
    const keywordMap = [
      { category: 'Food', words: ['lunch', 'dinner', 'breakfast', 'food', 'chai', 'tea', 'coffee', 'snack', 'snacks', 'canteen', 'mess', 'biryani', 'pizza', 'burger', 'maggi', 'samosa', 'momos', 'zomato', 'swiggy', 'grocery', 'groceries', 'meal'] },
      { category: 'Travel', words: ['bus', 'auto', 'metro', 'cab', 'uber', 'ola', 'rapido', 'train', 'ticket', 'fare', 'petrol', 'fuel', 'travel', 'rickshaw'] },
      { category: 'Education', words: ['book', 'books', 'pen', 'pens', 'notebook', 'notes', 'xerox', 'print', 'printout', 'course', 'tuition', 'exam', 'lab', 'stationery', 'assignment', 'college'] },
      { category: 'Entertainment', words: ['movie', 'cinema', 'netflix', 'spotify', 'game', 'concert', 'fest', 'outing', 'bowling'] },
      { category: 'Shopping', words: ['shirt', 't-shirt', 'tshirt', 'jeans', 'shoes', 'clothes', 'bag', 'amazon', 'flipkart', 'myntra', 'shopping', 'watch'] },
      { category: 'Healthcare', words: ['medicine', 'meds', 'doctor', 'pharmacy', 'clinic', 'hospital', 'health', 'tablet'] },
      { category: 'Bills', words: ['recharge', 'wifi', 'internet', 'bill', 'electricity', 'rent', 'hostel', 'mobile', 'data', 'water'] }
    ];

    let category = 'Other';
    for (const group of keywordMap) {
      if (group.words.some((w) => new RegExp(`\\b${w}\\b`, 'i').test(lower))) {
        category = group.category;
        break;
      }
    }

    // Clean title from filler words and amount/payment tokens
    let title = text
      .replace(/(?:₹|rs\.?|inr)\s*/gi, '')
      .replace(/\d+(?:\.\d{1,2})?/, '')
      .replace(/\b(via|by|using|on|paid|for|rs|inr)\b/gi, ' ')
      .replace(/\b(upi|gpay|phonepe|paytm|cash|debit card|credit card|debit|credit)\b/gi, ' ')
      .replace(/\s+/g, ' ')
      .trim();

    if (title) {
      title = title
        .split(' ')
        .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
        .join(' ');
    }

    return { amount, title, category, paymentMethod };
  }

  /**
   * Exports full app state as a JSON backup file.
   */
  function exportBackupJSON() {
    const payload = {
      app: 'SmartSave',
      version: '1.0',
      exportedAt: new Date().toISOString(),
      budget: getBudget(),
      profile: getProfile(),
      transactions: getTransactions(),
      goals: getGoals()
    };

    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `SmartSave_Backup_${getTodayISO()}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 500);
  }

  /**
   * Exports given transactions to a downloadable CSV file.
   */
  function exportTransactionsToCSV(transactions) {
    const sorted = sortTransactionsNewest(transactions);
    const headers = ['Title', 'Category', 'Date', 'Payment Method', 'Amount (INR)', 'Notes'];

    const csvEscape = (val) => {
      const str = String(val ?? '');
      if (/[",\n\r]/.test(str)) {
        return `"${str.replace(/"/g, '""')}"`;
      }
      return str;
    };

    const rows = sorted.map((tx) => [
      csvEscape(tx.title),
      csvEscape(tx.category),
      csvEscape(tx.date),
      csvEscape(tx.paymentMethod),
      csvEscape(tx.amount),
      csvEscape(tx.notes)
    ].join(','));

    const csvContent = '\uFEFF' + [headers.join(','), ...rows].join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);

    const link = document.createElement('a');
    link.href = url;
    link.download = `SmartSave_Expenses_${getTodayISO()}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 500);
  }

  global.SmartSaveStorage = {
    STORAGE_KEYS,
    DEFAULT_BUDGET,
    DEFAULT_PROFILE,
    CATEGORIES,
    PAYMENT_METHODS,
    getTodayISO,
    getCurrentMonthKey,
    getMonthLabel,
    formatDate,
    formatCurrency,
    escapeHtml,
    generateId,
    getTransactions,
    saveTransactions,
    getBudget,
    saveBudget,
    getProfile,
    saveProfile,
    getGoals,
    saveGoals,
    getAlertState,
    saveAlertState,
    initDefaultDataIfNeeded,
    resetDemoData,
    sortTransactionsNewest,
    getTransactionsForMonth,
    getAvailableMonths,
    calculateMonthSummary,
    calculatePacingAndHealth,
    parseQuickExpenseText,
    generateSmartSuggestions,
    exportTransactionsToCSV,
    exportBackupJSON
  };
})(window);
